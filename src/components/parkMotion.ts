import * as THREE from 'three';
import {VERTEX,FRAGMENT} from './illustrationShaders';
import frames from './parkLocomotionArt.json';
import flow from './motionFlow.json';

type Point=[number,number];
export type MotionArtName=keyof typeof frames;
// 12 x 11 tiles of 320 px = 3840 x 3520: inside the 4096 px texture limit of older phones.
// Frames 0..111 never move. 112..127 are RIFE in-betweens for the walk: 112+j is
// the drawing between authored walk frames 32+j and 32+(j+1)%16.
export const MOTION_LAYOUT={columns:12,rows:11,frames:128,runStart:0,runFrames:32,walkStart:32,walkFrames:16,walkMidStart:112,walkSteps:32,turnStart:48,turnFrames:32,towardStart:80,awayStart:96,depthFrames:16} as const;
/** Atlas tile for step k (0..31) of the 32-drawing walk: even = authored, odd = in-between. */
export const walkIndex=(k:number)=>{const s=((k%32)+32)%32;return s%2?MOTION_LAYOUT.walkMidStart+(s-1)/2:MOTION_LAYOUT.walkStart+s/2;};
/** Atlas uv rectangle for a tile: scale (x,y) and offset (z,w). One place, so the layout is never repeated as a literal. */
export const tileUv=(index:number)=>[1/MOTION_LAYOUT.columns,1/MOTION_LAYOUT.rows,(index%MOTION_LAYOUT.columns)/MOTION_LAYOUT.columns,1-(Math.floor(index/MOTION_LAYOUT.columns)+1)/MOTION_LAYOUT.rows] as const;
/** A moment of movement: the drawing he is leaving, the one he is entering, and how far between them. */
export interface MotionPlace{index:number;next:number;part:number}
// The drawings each cycle really passes through, walked from one that is whole.
// Each dog has his own damaged drawings, so each has his own cycles.
const cycles=Object.fromEntries(Object.entries(flow.next).map(([name,next])=>{
 const ring=(start:number)=>{const tiles=[next[start]];for(let i=next[tiles[0]];i!==tiles[0];i=next[i])tiles.push(i);return tiles;};
 return [name,{next,toward:ring(MOTION_LAYOUT.towardStart),followed:new Set([MOTION_LAYOUT.runStart,MOTION_LAYOUT.walkStart,MOTION_LAYOUT.turnStart,MOTION_LAYOUT.towardStart,MOTION_LAYOUT.awayStart].flatMap(ring))}];
}));
/**
 * Where a continuous position falls among the drawings of one cycle. `tile` maps a
 * whole step to its atlas tile. Drawings nothing leads to are smeared: passed over.
 */
export function motionPlace(name:string,position:number,tile:(step:number)=>number):MotionPlace{
 const {next,followed}=cycles[name];let from=Math.floor(position),to=from+1;
 while(!followed.has(tile(from)))from--;
 while(!followed.has(tile(to)))to++;
 const index=tile(from);return {index,next:next[index],part:(position-from)/(to-from)};
}
/** The whole drawings of him walking toward you, in order; played backwards he backs away. */
export const towardTile=(name:string,step:number)=>{const toward=cycles[name]?.toward,n=toward?.length;return toward?toward[((step%n)+n)%n]:MOTION_LAYOUT.towardStart+step%MOTION_LAYOUT.depthFrames;};
export const towardFrames=(name:string)=>cycles[name]?.toward.length??MOTION_LAYOUT.depthFrames;
/** Hachiku's views from behind are drawn in each other's place, so his far side is read the other way. */
export const turnTile=(name:string,step:number)=>{const k=((step%32)+32)%32;return MOTION_LAYOUT.turnStart+(k>16&&flow.swapped.includes(name)?48-k:k);};
/** Joints at this moment, so the leg rig describes the blended drawing and not the one before it. */
export function placeRig(name:MotionArtName,place:MotionPlace):Point[]{
 const from=sourceRig(name,place.index),to=sourceRig(name,place.next);
 return from.map((p,i)=>[p[0]+(to[i][0]-p[0])*place.part,p[1]+(to[i][1]-p[1])*place.part] as Point);
}
export const hasFlow=(name:string)=>flow.dogs.includes(name);
/** He has whole drawings on both legs, so he can back away to where the floor is longer. */
export const backsUp=(name:string)=>flow.backs.includes(name);
export const FLOW_REACH=flow.reach,FLOW_EDGE=.5/flow.cell;
export const MOTION_FLOOR=348/384;
/** The run drawing closest to a standing dog (legs gathered under him): where a gallop begins, turns and ends. */
export const GATHERED=.44;
/** Signed angle from one view to another. A full about-face goes round by the front, where his face is. */
export function viewGap(view:number,goal:number){
 const gap=Math.atan2(Math.sin(goal-view),Math.cos(goal-view));
 return Math.abs(gap)<3?gap:Math.cos(view)<0?-Math.abs(gap):Math.abs(gap);
}
export const turnAngle=(from:number,to:number,limit:number)=>from+Math.max(-limit,Math.min(limit,Math.atan2(Math.sin(to-from),Math.cos(to-from))));
// A stride is advanced by distance, never by a free-running animation clock.
// During stance, a paw travels backwards by exactly the root's forward travel.
export function pawCycle(phase:number,offset=0){
 const q=((phase+offset)%1+1)%1,stance=.58;
 if(q<stance)return {x:q/stance-.5,lift:0,contact:true};
 const t=(q-stance)/(1-stance);
 return {x:.5-t,lift:Math.sin(t*Math.PI),contact:false};
}
export function frameArt(name:MotionArtName,index:number){return frames[name][index];}
export function sourceRig(name:MotionArtName,index:number):Point[]{
 const art=frameArt(name,index),front=index===56||index===72;
 const feet=art.feet.map(p=>[p[0],p[1]] as Point);
 const roots:Point[]=front?[[.40,.66],[.44,.65],[.61,.66],[.56,.65]]:[[.36,.61],[.32,.60],[.74,.61],[.66,.61]];
 const knees=feet.map((p,i)=>[roots[i][0]*.42+p[0]*.58+(i<2?.012:-.018),roots[i][1]*.42+p[1]*.58] as Point);
 return [...(front?[[.5,.30],[.5,.49],[.37,.52],[.63,.52]]:[[.25,.36],[.50,.49],[.72,.48],[.79,.31]]).map(p=>p as Point),...roots,...knees,...feet];
}
const WALK_STEPS=MOTION_LAYOUT.walkSteps;
export const WALK_STRIDE_RATIO=.30;
// Distances are relative to the width of the atlas tile. A few walk drawings
// hold the painted toe at the same place while the dog moves across the floor.
// Correct short spans where the toe hardly moves in the drawing. A toe
// already taking a step (or switching to a different contour) ends the span.
const walkRegistration=Object.fromEntries((Object.keys(frames) as MotionArtName[]).map(name=>{
 const feet=Array.from({length:WALK_STEPS},(_,step)=>frameArt(name,walkIndex(step)).feet);
 const offsets=feet.map(()=>[0,0,0,0]);
 for(let leg=0;leg<4;leg++){
  const planted=(step:number)=>feet[(step+WALK_STEPS)%WALK_STEPS][leg][1]>.883;
  const linked=(step:number)=>planted(step)&&planted(step-1)
   &&Math.abs(feet[step%WALK_STEPS][leg][0]-feet[(step+WALK_STEPS-1)%WALK_STEPS][leg][0])<.004;
  for(let start=0;start<WALK_STEPS;start++){
   if(!planted(start)||linked(start))continue;
   let length=1;
   while(length<WALK_STEPS&&linked(start+length))length++;
   if(length<4||length>12)continue;
   const middle=Math.floor(length/2);
   const anchor=feet[(start+middle)%WALK_STEPS][leg][0]-middle*WALK_STRIDE_RATIO/WALK_STEPS;
   for(let i=0;i<length;i++){
    const step=(start+i)%WALK_STEPS;
    const correction=anchor+i*WALK_STRIDE_RATIO/WALK_STEPS-feet[step][leg][0];
    offsets[step][leg]=Math.max(-.032,Math.min(.032,correction));
   }
  }
 }
 return [name,offsets];
})) as Record<MotionArtName,number[][]>;

export function registerWalkStance(name:MotionArtName,frame:number,points:Point[],weight:number){
 const step=Math.floor(frame)%WALK_STEPS,t=frame-Math.floor(frame);
 const offsets=walkRegistration[name],from=offsets[step],to=offsets[(step+1)%WALK_STEPS];
 for(let leg=0;leg<4;leg++){
  const shift=(from[leg]+(to[leg]-from[leg])*t)*weight;
  points[12+leg][0]+=shift;
  points[8+leg][0]+=shift*.55;
 }
}
export function gaitRig(source:Point[],phase:number,amount:number,heading:number,front:boolean,size:number):{points:Point[];contacts:boolean[];stride:number}{
 const points=source.map(p=>[...p] as Point),contacts:boolean[]=[];
 // Authored/interpolated walk/run pixels supply the large anatomical movement.
 // Directional views need only short placement steps: never force a bent drawing
 // onto a generic neutral skeleton (that stretches knees and smears the chest).
 for(let leg=0;leg<4;leg++){
  const cycle=pawCycle(phase,[0,.5,.5,0][leg]);contacts.push(cycle.contact);
  const lift=cycle.lift*.028*amount;
  points[12+leg][1]-=lift;points[8+leg][1]-=lift*.45;
  points[12+leg][0]+=cycle.lift*(leg<2?.008:-.008)*amount;
 }
 return {points,contacts,stride:.36*size};
}

/**
 * Is it time to draw again? Every drawn frame lasts a whole number of screen refreshes.
 * The old fixed 16.7 ms grid fitted only 60 and 120 Hz screens: a 90 Hz phone showed
 * half its frames for one refresh and half for two, which reads as stutter.
 * "fps" is the pace on a 60 Hz screen; faster screens may draw a little more often.
 */
export const frameDue=(now:number,last:number,fps:number)=>!last||now-last>=1000/fps-6.2;

/** Smooth 0..1 ramp between two edges (GLSL smoothstep). */
export const smooth01=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/**
 * Body drop added to the torso while the pose changes. Lowering himself he first
 * rises a hair (anticipation), then sinks past the new pose and is eased back (settle).
 * Zero at both ends, so it can never leave a pop behind.
 */
export function poseSettling(t:number,lowering:boolean):number{
 const c=Math.min(1,Math.max(0,t)),dip=Math.sin(c*Math.PI)*.28;
 return lowering?dip-.5*Math.sin(Math.min(1,c*4)*Math.PI)*(1-c):dip;
}

export function writeRig(from:THREE.Vector2[],to:THREE.Vector2[],source:Point[],target:Point[]){for(let i=0;i<16;i++){from[i].set(...source[i]);to[i].set(...target[i]);}}

// Preserve the home rig. The park adds a separate 16-joint skin only when its
// authored motion atlas is available. Full-opacity art avoids ghost/double paws.
export const PARK_VERTEX=VERTEX.replace('varying vec2 vUv;',`varying vec2 vUv;
 uniform vec2 strideFrom[16],strideTo[16];uniform float locomotion,running;uniform vec2 runNeck;`).replace('gl_Position=projectionMatrix',`
 if(locomotion>.001){
   vec2 displacement=vec2(0.);float weight=0.;
   for(int j=0;j<16;j++){vec2 d=original-strideFrom[j];float d2=dot(d,d);float w=1./(d2*d2*d2+.00000002);displacement+=(strideTo[j]-strideFrom[j])*w;weight+=w;}
   // Gait in-betweens belong to the legs, never the face or upper torso.
   vec2 legShift=clamp(displacement/max(weight,.001),vec2(-.035),vec2(.035));
   p=original+legShift*smoothstep(.56,.70,original.y);
   // Preserve the authored head size at every gait; no run-to-idle inflation.
   float chest=(1.-smoothstep(.59,.72,original.y));
   p.y+=sin(time*1.7)*.002*chest*(1.-reduced);
 }
 gl_Position=projectionMatrix`);
export const PARK_FRAGMENT=FRAGMENT.replace('uniform float opacity;', 'uniform float opacity;uniform vec4 artTile;').replace('texture2D(art,vUv)','texture2D(art,vUv*artTile.xy+artTile.zw)');

/** The touch mask stays in source-art coordinates while the running head grows. */
export function runNeckFor(frame:number):Point {
 const keys:Point[]=[[.36,.72],[.38,.73],[.40,.76],[.40,.72]],q=((frame%32)+32)%32/8,k=Math.floor(q),t=q-k;
 return [keys[k][0]*(1-t)+keys[(k+1)%4][0]*t,keys[k][1]*(1-t)+keys[(k+1)%4][1]*t];
}
/** Rendering preserves the authored face, so pointer coordinates do too. */
export function warpMotionPoint(point:Point,_frame:number):Point {return [...point];}
export function unwarpMotionPoint(point:Point,_frame:number):Point {return [...point];}
/** Keep learned touch preferences meaningful when the dog faces us or turns away. */
export function motionTouchPart(x:number,y:number,frame:number):'cheeks'|'chest'|'shoulders'|'back'|null {
 const front=()=>y<.54?'cheeks':(x<.35||x>.65)&&y<.72?'shoulders':'chest';
 if(frame>=80&&frame<96)return front();
 if(frame>=96&&frame<112)return y<.32?'shoulders':'back';
 if(frame>=48&&frame<80){const angle=frame-48;if(angle>=6&&angle<=10)return front();if(angle>=22&&angle<=26)return y<.32?'shoulders':'back';if(angle>10&&angle<22)x=1-x;return x<.37&&y<.55?'cheeks':x<.48&&y>=.55?'chest':x<.58?'shoulders':'back';}
 if(frame>=0&&frame<32){const [nx,ny]=runNeckFor(frame);return x<nx+.01&&y<ny-.06?'cheeks':x<nx+.06&&y>=ny-.08?'chest':x<.6?'shoulders':'back';}
 return null;
}
