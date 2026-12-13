type Row=Record<string,any>;
const fmt=(n:number)=>Number(n.toPrecision(4)).toString();

export default function Distributions({rows,metric,x,y}:{rows:Row[];metric:string;x:string;y?:string}){
 const points=rows.filter(r=>r.feasible!==false&&Number.isFinite(r[metric]));
 if(points.length<2)return null;
 const values=points.map(r=>r[metric] as number).sort((a,b)=>a-b);
 const min=values[0],max=values.at(-1)!,range=max-min;
 if(!range)return <p>Constant output · {fmt(min)}</p>;
 const scale=(v:number)=>(v-min)/range;
 const bins=Array<number>(Math.min(16,Math.ceil(Math.sqrt(values.length)))).fill(0);
 values.forEach(v=>bins[Math.min(bins.length-1,Math.floor(scale(v)*bins.length))]++);
 function quantile(f:number){
  const k=(values.length-1)*f;
  return values[Math.floor(k)]+(k%1)*(values[Math.ceil(k)]-values[Math.floor(k)]);
 }
 const [q1,median,q3]=[.25,.5,.75].map(quantile);
 const px=(v:number)=>30+540*scale(v);
 const keys=Array.from(new Set(['x','y',metric,'plant_kw','hydrogen_kg_h','efficiency_pct','lcoh','co2_kg_per_kg'])).filter(k=>points.every(p=>Number.isFinite(p[k])));
 function correlation(a:string,b:string){
  const mean=(k:string)=>points.reduce((s,r)=>s+r[k],0)/points.length;
  const ma=mean(a),mb=mean(b);
  let va=0,vb=0,cov=0;
  for(const r of points){const u=r[a]-ma,v=r[b]-mb;va+=u*u;vb+=v*v;cov+=u*v}
  return va*vb>1e-20?cov/Math.sqrt(va*vb):null;
 }
 const xs=Array.from(new Set<number>(points.map(r=>r.x))).sort((a,b)=>a-b);
 const ys=Array.from(new Set<number>(points.map(r=>r.y))).sort((a,b)=>b-a);
 return <details className="panel"><summary>Distribution and correlations · {metric} · {values.length} feasible trials before filters</summary>
 <svg viewBox="0 0 600 218" style={{maxWidth:760,width:'100%'}} role="img" aria-label={'Histogram and min-max box plot for '+metric}>
 {bins.map((n,i)=>{const h=110*n/Math.max(...bins);return <g key={i}><rect fill="#68cdb8" x={30+i*540/bins.length} width={540/bins.length-2} y={135-h} height={h}><title>{fmt(min+i*range/bins.length)} to {fmt(min+(i+1)*range/bins.length)}</title></rect><text textAnchor="middle" x={30+(i+.5)*540/bins.length} y={128-h} fill="white">{n}</text></g>})}
 <path d="M30 155v20m0 -10H570m0 -10v20" stroke="#cfdae6"/><rect x={px(q1)} width={px(q3)-px(q1)} y={150} height={30} fill="#4785b4"/>
 <path d={'M'+px(median)+' 148v34'} stroke="#ffdf87" strokeWidth={3}/>
 <text x={30} y={204} fill="white">{fmt(min)}</text><text x={570} y={204} textAnchor="end" fill="white">{fmt(max)}</text>
 </svg>
 <p>Q1 {fmt(q1)} · Median {fmt(median)} · Q3 {fmt(q3)} · Whiskers show the full range.</p>
 {y&&ys.length<=25&&xs.length<=25&&<><h4>Response heatmap · {y} by {x}</h4><div className="table-wrap"><table><thead><tr><th>Y / X</th>{xs.map(v=><th key={v}>{fmt(v)}</th>)}</tr></thead>
 <tbody>{ys.map(v=><tr key={v}><th>{fmt(v)}</th>{xs.map(u=>{const z=points.find(r=>r.x===u&&r.y===v)?.[metric];return <td key={u} style={{background:z==null?'transparent':'hsl('+(225-75*scale(z))+' 60% '+(17+17*scale(z))+'%)'}}>{z==null?'—':fmt(z)}</td>})}</tr>)}</tbody></table></div></>}
 <h4>Pearson correlation · X = {x} {y?' · Y = '+y:''}</h4>
 <div className="table-wrap"><table><thead><tr><th>Metric</th>{keys.map(k=><th key={k}>{k}</th>)}</tr></thead>
 <tbody>{keys.map(a=><tr key={a}><th>{a}</th>{keys.map(b=>{const v=correlation(a,b);return <td key={b} style={{background:v==null?'transparent':'hsl('+(v<0?10:165)+' 55% '+(10+21*Math.abs(v))+'%)'}}>{v==null?'—':v.toFixed(3)}</td>})}</tr>)}</tbody></table></div>
 </details>
}
