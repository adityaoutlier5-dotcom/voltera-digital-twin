export function waterState(f:Record<string,number>){
 const level=Math.min(1,Math.max(0,(f.water_level_pct||0)/100));
 const outlet=Math.max(0,f.water_kg_h||0);
 const inlet=Number.isFinite(f.inlet_kg_h)?Math.max(0,f.inlet_kg_h):0;
 const net=inlet-outlet;
 return {level,inlet,outlet,net,status:level>=.999999&&net>=0?'Full':net>.0001?'Filling':net<-.0001?'Draining':'Steady'};
}
// Linear travel between authoritative samples. Never predict an unseen level.
export function advanceLevel(current:number,target:number,dt:number,remaining:number){
 return current+(target-current)*(remaining>0?Math.min(1,Math.max(0,dt)/remaining):1);
}
// Visual travel speed, intentionally compressed to keep arrows legible.
export function visualRate(rate:number,speed:number){
 return rate>0?Math.min(2.4,(.28+.42*Math.log1p(rate))*Math.pow(speed||1,.19)):0;
}
