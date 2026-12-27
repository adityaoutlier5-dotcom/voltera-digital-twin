import {useEffect,useState} from 'react';
import LiveProcess from './LiveProcess';
import {assets} from './plantCatalog';
import './startup.css';

// Browser illustration only. No preview values are written to the live session.
export default function Startup({message}:{message?:string}){
 const [tag,select]=useState('TK-101');
 const [feed,setFeed]=useState(true);
 const [{water,made},update]=useState({water:65,made:0});
 useEffect(()=>{
  const clock=setInterval(()=>update(previous=>{
   const available=previous.water+(feed?102/60:0);
   const consumed=Math.min(available,3.56/60,(10-previous.made)*3.56/.398);
   return {water:Math.min(100,available-consumed),made:Math.min(10,previous.made+consumed*.398/3.56)};
  }),1000);
  return ()=>clearInterval(clock);
 },[feed]);
 const item=assets.find(a=>a.id===tag)!;
 const used=water>0&&made<10?3.56:0;
 const frame={water_level_pct:water,inlet_kg_h:feed?(water>=100?used:102):0,water_kg_h:used,
  hydrogen_kg_h:used ? .398 : 0,hydrogen_total_kg:made,stored_kg:made,available_kg:10-made,speed:60};
 return <main className="demo-start">
  <div className="demo-brand">VOLTERA</div>
  <div role="status">{message||'Connecting to the shared simulation…'}</div>
  <h1>Hydrogen plant</h1>
  <p>Interactive preview · 60× · Separate from the shared plant</p>
  <LiveProcess frame={frame} connected running inspect={select}/>
  <div className="lp-controls"><button onClick={()=>setFeed(!feed)}>{feed?'Close':'Open'} preview inlet</button>
   <span>Select a tank or the stack to explore</span></div>
  <strong>{item.id} · {item.name}</strong><p>{item.description}</p>
  <small>Live controls open automatically when connected. Preview changes stay here.</small>
 </main>;
}
