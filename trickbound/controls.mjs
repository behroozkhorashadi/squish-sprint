// Standard Gamepad mapping uses physical positions; individual actions can be remapped.
export const defaultBindings={hop:0,bry:4,tailwhip:6,barspin:7,turn:5,spin360:3,flip:2,kickless:1,align:10,reset:9,quintKickless:12,dpadDown:13,dpadLeft:14,dpadRight:15};
export const trickNames={bry:'BRYFLIP',buttercup:'BUTTERCUP',superman:'SUPERMAN',freeWilly:'FREE WILLY',tailwhip:'TAILWHIP',barspin:'BARSPIN',turn:'180',spin360:'360',flip:'BACKFLIP',kickless:'KICKLESS',quintKickless:'FINGERWHIP',dpadDown:'INWARD BRI FLIP',dpadLeft:'360 TRIPLE TAILWHIP',dpadRight:'FLAIR DOUBLE TAILWHIP'};
export function rotateHalfTurn(heading,velocity){return {heading:heading+Math.PI,velocity:-velocity}}
// A quarter-pipe-like transition: steep at the coping, flat at the bottom.
export function dropHeight(t,height){const u=Math.max(0,Math.min(1,t));return height*(1-u)*(1-u)}
// Turn the rider toward the camera without moving the camera's world heading.
export function followCamera(heading,orbit,dt){const difference=Math.atan2(Math.sin(orbit),Math.cos(orbit));const turn=difference*(1-Math.exp(-5*dt));return {heading:heading+turn,orbit:orbit-turn}}
// A curved rail uses an S-shaped path; straight rails share the same interface.
export function railPoint(rail,along){
 if(rail.curve){let phase=along*Math.PI*2/rail.len,dx=rail.curve*Math.PI*2/rail.len*Math.cos(phase),scale=Math.hypot(dx,1);return {x:rail.x+rail.curve*Math.sin(phase),z:rail.z+along,tx:dx/scale,tz:1/scale,scale}}
 let tx=Math.sin(rail.rot),tz=Math.cos(rail.rot);return {x:rail.x+tx*along,z:rail.z+tz*along,tx,tz,scale:1};
}
// Match a descending rider to the local tangent of either kind of rail.
export function railLanding(rail,x,z,yBefore,yAfter,vx,vz){
 let along;
 if(rail.curve){let best=Infinity;for(let i=0;i<=48;i++){let a=-rail.len/2+rail.len*i/48,p=railPoint(rail,a),d=(x-p.x)**2+(z-p.z)**2;if(d<best){best=d;along=a}}}
 else{let p=railPoint(rail,0);along=(x-rail.x)*p.tx+(z-rail.z)*p.tz}
 let p=railPoint(rail,along),distance=Math.hypot(x-p.x,z-p.z),speed=Math.hypot(vx,vz),dot=vx*p.tx+vz*p.tz;
 if(Math.abs(along)>rail.len/2+.75||distance>1.85||speed<1.5||Math.abs(dot)/speed<.3||yBefore<.55||yAfter>1.4)return null;
 return {along,direction:dot>=0?1:-1};
}
export function slopeAcceleration(gx,gz,heading){return -17.6*(gx*Math.sin(heading)+gz*Math.cos(heading))}
// Landing quality combines unfinished trick timing with the scooter's pitch.
export function landingQuality(progress,pitchError){
 if((progress!==null&&progress<.72)||pitchError>.82)return 'crash';
 if((progress!==null&&progress<1)||pitchError>.32)return 'sketchy';
 return 'clean';
}
// Detect an obstacle crossed between frames, including thin poles at higher speed.
export function crossesBox(x0,z0,x1,z1,box,pad=.45){
 let lo=0,hi=1;
 for(const [start,end,min,max] of [[x0,x1,box.x-box.w/2-pad,box.x+box.w/2+pad],[z0,z1,box.z-box.d/2-pad,box.z+box.d/2+pad]]){
  const d=end-start;if(Math.abs(d)<1e-9){if(start<min||start>max)return false;continue}
  let a=(min-start)/d,b=(max-start)/d;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return false;
 }return true;
}
// A combo continues only while consecutive tricks finish within one second.
export function nextComboCount(count,now,last){return now-last<=1?count+1:1}

// Rotate the scooter forward around the hands, with its grips anchored in place.
export function inwardPose(t,gripRise=0){
 t=Math.max(0,Math.min(1,t));let eased=Math.max(0,Math.min(1,(t-.12)/.76));let rotation=-2*Math.PI*eased,arc=Math.sin(Math.PI*t),gripY=.35+gripRise,c=Math.cos(rotation),sn=Math.sin(rotation);
 return {rotation,pivotY:2.6+gripY-(gripY*c+.22*sn),pivotZ:.78-gripY*sn+.22*c,riderX:-2.05*arc,riderY:.55*arc,riderZ:-.35*arc};
}
