// Horizontal radius bounds the whole footprint for any camera azimuth.
export function fitDistance(radius:number,halfHeight:number,aspect:number,elevation:number){
 const tan=Math.tan(43*Math.PI/360);
 const sin=Math.sin(elevation),cos=Math.cos(elevation);
 const horizontal=radius*Math.hypot(cos,1/(tan*aspect*.93))+halfHeight*sin;
 const vertical=radius*(cos+sin/(tan*.75))+halfHeight*(sin+cos/(tan*.75));
 return Math.max(horizontal,vertical);
}
export function heading(angle:number){
 return (Math.round(angle*180/Math.PI)%360+360)%360;
}
export function turn(delta:number,speed:number){
 return Math.min(delta,.12)*speed*2*Math.PI/36;
}
