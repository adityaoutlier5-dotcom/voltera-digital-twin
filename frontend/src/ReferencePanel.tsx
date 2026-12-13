import {apiFetch} from './endpoint';
import {useEffect,useState} from 'react';
type Test={test:number;mae:number;rmse:number;kept:number;trace:number[][]};
type Data={training:{kept:number};temp95:number;tests:Test[]};
export function useReference(){
 const [data,setData]=useState<Data>(),[index,setIndex]=useState(0),[test,setTest]=useState(0),[playing,setPlaying]=useState(false),[enabled,setEnabled]=useState(false);
 useEffect(()=>{apiFetch('/api/reference').then(r=>r.json()).then(d=>{if(d.tests?.length)setData(d);}).catch(()=>setData(undefined));},[]);
 const run=data?.tests[test],row=run?.trace[index];
 useEffect(()=>{
  if(!playing||!run)return;
  const id=setInterval(()=>setIndex(i=>(i+1)%run.trace.length),1000);
  return()=>clearInterval(id);
 },[playing,run]);
 return {data,index,setIndex,test,setTest,playing,setPlaying,run,row,setEnabled,enabled,hot:!!(enabled&&data&&row&&row[3]>data.temp95)};
}
export function ReferencePanel({state:r}:{state:ReturnType<typeof useReference>}){
 const {data,run,row}=r;
 if(!data||!run||!row)return <section className="panel">NORCE replay unavailable · local research data required. See docs/ALARMS.md.</section>;
 const peak=run.trace.findIndex(x=>x[3]>data.temp95);
 return <section className="panel reference"><span className="eyebrow">RESEARCH REPLAY · HISTORICAL MEASUREMENTS</span>
 <h3>NORCE · PEM test {run.test}</h3>
 <p>Cell voltage regression trained on {data.training.kept.toLocaleString()} samples from test 4. Held-out MAE {(run.mae*1000).toFixed(1)} mV over {run.kept.toLocaleString()} samples. Replay uses 240 ordered points per test at one per second.</p>
 <div className="ref-values">{['Current · A','H₂ · bar','O₂ · bar','Stack · °C','Measured · V','Predicted · V'].map((name,i)=><div key={name}>{name}<strong>{row[i].toFixed(i>3?3:2)}</strong></div>)}</div>
 <input type="range" aria-label="Reference sample" min="0" max={run.trace.length-1} value={r.index} onChange={e=>{r.setEnabled(true);r.setIndex(+e.target.value);}}/>
 <div className="actions">
 <select aria-label="Experiment" value={r.test} onChange={e=>{r.setIndex(0);r.setTest(+e.target.value);}}>{data.tests.map((t,i)=><option value={i} key={t.test}>Test {t.test}</option>)}</select>
 <button onClick={()=>{r.setEnabled(true);r.setPlaying(!r.playing);}}>{r.playing?'Pause replay':'Play replay'}</button>
 {peak>=0&&<button onClick={()=>{r.setPlaying(false);r.setIndex(peak);r.setEnabled(true);}}>Show high sample</button>}
 <button onClick={()=>{r.setEnabled(false);r.setPlaying(false);r.setIndex(0);}}>End replay</button>
 </div>
 <p>Demo alert above {data.temp95.toFixed(3)} °C, the training sample 95th percentile. This statistical marker does not diagnose a fault. Replay alerts remain visible across pages until the sample changes or replay ends.</p>
 <a href="https://github.com/NAICNO/wp7-UC2-pem-electrolyzer-digital-twin/tree/main/dataset">NORCE Norwegian Research Centre AS</a> · <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/">CC BY-NC-ND 4.0</a> · local research only
 </section>;
}
