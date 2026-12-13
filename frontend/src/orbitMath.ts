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

// Centre the projected near floor edge and far roof edge rather than the bounding box.
// This keeps the model close without allowing a corner to clip during a full revolution.
export function stageFit(radius:number,halfHeight:number,aspect:number,pitch:number){
 const t=Math.tan(43*Math.PI/360),s=Math.sin(pitch),c=Math.cos(pitch);
 const vertical=t*.735;
 const shift=Math.min(halfHeight*.91, Math.max(0,(radius*c-halfHeight*s)*vertical/c));
 const top=halfHeight+shift,bottom=halfHeight-shift;
 const width=radius*Math.hypot(c,1/(t*aspect*.925))+top*s;
 const above=radius*Math.abs(c-s/vertical)+top*(s+c/vertical);
 const below=radius*(c+s/vertical)+bottom*(c/vertical-s);
 return {shift,distance:Math.max(width,above,below)};
}
