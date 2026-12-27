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

// Snapshot values are authoritative. A positive inlet can replace consumption
// at a full tank without increasing inventory.
export function processState(f:Record<string,number>,running:boolean,connected:boolean){
 const valid=(v:number)=>Number.isFinite(v)&&v>=0;
 const value=(v:number)=>valid(v)?v:0;
 const water=waterState(f);
 const live=running&&connected;
 const stopped=!connected?'Offline':!running?'Paused':'';
 const hasWater=valid(f.water_level_pct);
 const inlet=live&&hasWater?water.inlet:0;
 const consumed=live?water.outlet:0;
 const gas=live?value(f.hydrogen_kg_h):0;
 const oxygen=live?value(f.oxygen_kg_h):0;
 const delivered=live?value(f.delivery_kg_h):0;
 const stored=value(f.stored_kg);
 const capacity=stored+value(f.available_kg);
 const fraction=capacity>0?Math.min(1,stored/capacity):0;
 const waterStatus=stopped||(!hasWater||!valid(f.inlet_kg_h)?'No data':
  water.status==='Full'&&inlet>0?'Full · replacing':water.status);
 const production=stopped||(!valid(f.hydrogen_kg_h)?'No data':gas>0?'Producing H₂':
  inlet>consumed&&hasWater&&water.level<1?'Water only':'No production');
 const storage=stopped||(!valid(f.stored_kg)?'No data':fraction>=1&&gas>=delivered?'Full':
  gas>delivered?'Storing':gas<delivered?'Delivering':gas>0?'Balanced':stored>0?'Holding':'Empty');
 return {live,hasWater,level:water.level,inlet,consumed,gas,oxygen,stored,delivered,capacity,fraction,waterStatus,production,storage};
}
