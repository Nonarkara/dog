/**
 * ONE SOLID DOG, WHATEVER DRAWING HE IS IN.
 *
 * The dogs are drawn in families: standing, sitting, lying, walking, running,
 * turning. Two things made every change of family look like a glitch, and no
 * layout gate could see either:
 *
 *  1. The families are drawn at different sizes. The gallop drawings are about
 *     0.7 of the standing dog, so he shrank by a third in one frame (87 size
 *     jumps over 8% in 75 seconds of the park, measured 5 December 2026). GAIT_ART
 *     holds each dog's correction, measured by matching his head.
 *  2. The change itself was a hard cut. An ordinary cross-fade shows a
 *     see-through second dog and was rejected. Here the SILHOUETTE moves from
 *     one drawing to the next as one opaque shape, with the face held on one
 *     path. Drawings too different for that still change in one frame, at one size.
 */
import * as THREE from 'three';
import {FRAGMENT} from './illustrationShaders';
import {poseAnchors,type ArtPose} from './illustratedRig';
import {MOTION_LAYOUT,FLOW_REACH,FLOW_EDGE,tileUv,smooth01,type MotionArtName,type MotionPlace} from './parkMotion';

type Point=[number,number];
/** fit: draw this gait this much bigger. face: where the eyes sit in its tile. */
export const GAIT_ART:Record<MotionArtName,Record<'walk'|'run',{fit:number;face:Point}>>={
 expo:{walk:{fit:1.064,face:[0.213,0.360]},run:{fit:1.401,face:[0.217,0.586]}},
 hachiku:{walk:{fit:1.136,face:[0.257,0.342]},run:{fit:1.493,face:[0.272,0.560]}},
 mali:{walk:{fit:1.042,face:[0.226,0.393]},run:{fit:1.447,face:[0.221,0.590]}},
 oreo:{walk:{fit:1.111,face:[0.221,0.453]},run:{fit:1.502,face:[0.237,0.625]}},
 paolo:{walk:{fit:1.176,face:[0.213,0.443]},run:{fit:1.471,face:[0.277,0.595]}},
};
export type Family='run'|'walk'|'turn'|'toward'|'away';
export const familyOf=(index:number):Family=>index<MOTION_LAYOUT.walkStart?'run':index<MOTION_LAYOUT.turnStart||index>=MOTION_LAYOUT.walkMidStart?'walk':index<MOTION_LAYOUT.towardStart?'turn':index<MOTION_LAYOUT.awayStart?'toward':'away';
/** How much bigger this frame must be drawn to be the same dog as the standing one. */
export const gaitFit=(name:MotionArtName,index:number)=>{const f=familyOf(index);return f==='run'||f==='walk'?GAIT_ART[name][f].fit:1;};
/** Where the face is in a still pose (tile coordinates, y down). */
export function poseFace(dogId:string,pose:ArtPose):Point{
 const [a,b]=poseAnchors(dogId,pose);
 return [(a[0]+b[0])/2,(a[1]+b[1])/2-(pose==='down'?.08:0)];
}
/** Where the face is in a motion frame, or null where he faces toward or away. */
export function frameFace(dogId:string,name:MotionArtName,index:number):Point|null{
 const f=familyOf(index);
 if(f==='run'||f==='walk')return GAIT_ART[name][f].face;
 if(f!=='turn')return null;
 const s=poseFace(dogId,'stand'),k=index-MOTION_LAYOUT.turnStart;
 return k<3||k>29?s:k>13&&k<19?[1-s[0],s[1]]:null;
}

/** Distance to the edge of the drawing, one field per tile: above .5 is inside. Half a tile of reach. */
const REACH=.25;
function* shapeTiles(image:CanvasImageSource,columns:number,rows:number,cell:number):Generator<void,THREE.DataTexture>{
 const w=columns*cell,h=rows*cell,c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d',{willReadFrequently:true})!;g.drawImage(image,0,0,w,h);
 const rgba=g.getImageData(0,0,w,h).data,data=new Uint8Array(w*h),reach=REACH*cell;
 const inside=new Float32Array(cell*cell),outside=new Float32Array(cell*cell);
 // Two-pass chamfer: exact enough for a quarter-second change, and fast.
 const spread=(d:Float32Array)=>{
  const at=(x:number,y:number,v:number)=>x<0||y<0||x>=cell||y>=cell?1e6:d[y*cell+x]+v;
  for(let y=0;y<cell;y++)for(let x=0;x<cell;x++)d[y*cell+x]=Math.min(d[y*cell+x],at(x-1,y,1),at(x,y-1,1),at(x-1,y-1,1.414),at(x+1,y-1,1.414));
  for(let y=cell-1;y>=0;y--)for(let x=cell-1;x>=0;x--)d[y*cell+x]=Math.min(d[y*cell+x],at(x+1,y,1),at(x,y+1,1),at(x+1,y+1,1.414),at(x-1,y+1,1.414));
 };
 for(let r=0;r<rows;r++)for(let q=0;q<columns;q++){
  const ox=q*cell,oy=r*cell;
  for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){const solid=rgba[((oy+y)*w+ox+x)*4+3]>127;inside[y*cell+x]=solid?1e6:0;outside[y*cell+x]=solid?0:1e6;}
  spread(inside);spread(outside);
  // Image rows run down, texture rows run up.
  for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){const d=inside[y*cell+x]-outside[y*cell+x];data[(h-1-oy-y)*w+ox+x]=Math.max(0,Math.min(255,Math.round(127.5+127.5*d/reach)));}
  yield;
 }
 const t=new THREE.DataTexture(data,w,h,THREE.RedFormat);t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t;
}

export function shapeField(image:CanvasImageSource,columns=1,rows=1,cell=96):THREE.DataTexture{
 const tiles=shapeTiles(image,columns,rows,cell);
 for(let tile=tiles.next();;tile=tiles.next())if(tile.done)return tile.value;
}

/** Build the park's many distance fields in short bursts between frames and input. */
export async function prepareParkShape(image:CanvasImageSource,columns:number,rows:number,signal:AbortSignal):Promise<THREE.DataTexture>{
 const tiles=shapeTiles(image,columns,rows,64);
 let deadline=performance.now()+4;
 for(let tile=tiles.next();;tile=tiles.next()){
  signal.throwIfAborted();
  if(tile.done)return tile.value;
  if(performance.now()<deadline)continue;
  await new Promise<void>(resolve=>setTimeout(resolve,0));
  signal.throwIfAborted();
  deadline=performance.now()+4;
 }
}

export const bridgeUniforms=()=>({bridge:{value:1},legs:{value:0},fromArt:{value:null as THREE.Texture|null},fromShape:{value:null as THREE.Texture|null},toShape:{value:null as THREE.Texture|null},fromTile:{value:new THREE.Vector4(1,1,0,0)},fromMap:{value:new THREE.Vector4(1,1,0,0)},faces:{value:new THREE.Vector4()},flow:{value:null as THREE.Texture|null},flowing:{value:0},part:{value:0},nextTile:{value:new THREE.Vector4(1,1,0,0)}});
/** Show this moment of movement. Without a motion map he holds the drawing he is in. */
export function showPlace(u:{artTile:{value:THREE.Vector4}}&Pick<ReturnType<typeof bridgeUniforms>,'flow'|'flowing'|'part'|'nextTile'>,place:MotionPlace,map:THREE.Texture|null){
 u.artTile.value.set(...tileUv(place.index));u.nextTile.value.set(...tileUv(place.next));u.part.value=place.part;u.flow.value=map;u.flowing.value=map?1:0;
}
export const BRIDGE_FRAGMENT=FRAGMENT.replace('uniform float opacity;',`uniform float opacity,bridge,legs,flowing,part;uniform vec4 artTile,nextTile,fromTile,fromMap,faces;uniform sampler2D fromArt,fromShape,toShape,flow;
 float edge(sampler2D s,vec4 t,vec2 u){return (texture2D(s,clamp(u,.012,.988)*t.xy+t.zw).r-.5)*${(REACH*2).toFixed(2)};}
 // Inside the drawing, the drawing itself, ink line and all. Beyond it, the nearest fur.
 vec3 fur(sampler2D a,sampler2D s,vec4 t,vec2 u){
  for(int i=0;i<3;i++){float d=edge(s,t,u);if(d<-.004){vec2 g=vec2(edge(s,t,u+vec2(.02,0.))-edge(s,t,u-vec2(.02,0.)),edge(s,t,u+vec2(0.,.02))-edge(s,t,u-vec2(0.,.02)));u+=g/max(length(g),.0001)*(.02-d);}}
  return texture2D(a,clamp(u,.004,.996)*t.xy+t.zw).rgb;}
 float raw(sampler2D a,vec4 t,vec2 u){vec2 q=step(vec2(.002),u)*step(u,vec2(.998));return texture2D(a,clamp(u,.004,.996)*t.xy+t.zw).a*q.x*q.y;}
 vec4 tap(vec4 t,vec2 u){vec2 q=step(vec2(0.),u)*step(u,vec2(1.));vec4 c=texture2D(art,clamp(u,.002,.998)*t.xy+t.zw);c.a*=q.x*q.y;return vec4(c.rgb*c.a,c.a);}
 // Every part of him travels toward its place in the next drawing (scripts/illustrated/build-flow.py),
 // so the two drawings agree wherever they are mixed. Where they do not, one replaces the other at once.
 vec4 motion(vec2 u){
  if(flowing<.5)return texture2D(art,u*artTile.xy+artTile.zw);
  vec3 m=texture2D(flow,clamp(u,${FLOW_EDGE},${1-FLOW_EDGE})*artTile.xy+artTile.zw).rgb;
  vec2 d=(m.rg*255.-128.)/127.*vec2(${FLOW_REACH},-${FLOW_REACH});
  // .4995, not .5: where the drawings disagree and he stops exactly halfway, one of them must win.
  vec4 c=mix(tap(artTile,u-d*part),tap(nextTile,u+d*(1.-part)),clamp((part-.4995)/(m.b>.6?m.b:.001)+.5,0.,1.));
  c.rgb/=max(c.a,.001);
  // The drawings were cut from a green screen; no dog is green.
  c.g=min(c.g,max(c.r,c.b));return c;}`)
 .replace('gl_FragColor=texture2D(art,vUv);',`if(bridge>=1.)gl_FragColor=motion(vUv);
 else{
  // Both drawings lean so their faces share one path; the planted feet do not move.
  vec2 face=mix(faces.xy,faces.zw,bridge);float lean=smoothstep(face.y-.57,face.y-.12,vUv.y);
  vec2 b=vUv-(face-faces.zw)*lean,a=(vUv-(face-faces.xy)*lean)*fromMap.xy+fromMap.zw;
  float d=mix(edge(fromShape,fromTile,a),edge(toShape,artTile,b),bridge),aa=max(fwidth(d),.002);
  float ends=smoothstep(0.,.12,bridge)*(1.-smoothstep(.88,1.,bridge));
  vec4 now=motion(b);vec2 inTile=step(vec2(.002),b)*step(b,vec2(.998));
  // The change runs through him from head to tail. Each part steps over once, face whole, so nothing is
  // ever see-through (a blend of two dogs is a ghost) and no single frame changes all of him.
  float behind=smoothstep(.16,.80,abs(vUv.x-face.x)),at=.36+.28*behind,soft=.002+.015*min(1.,behind*8.),swap=smoothstep(at-soft,at+soft,bridge);
  float was=raw(fromArt,fromTile,a),is=now.a*inTile.x*inTile.y;
  // What both drawings share never thins: ear tips stay sharp.
  float alpha=mix(mix(was,is,swap),max(smoothstep(-aa,aa,d),min(was,is)),ends);
  // Thin legs in two places cancel out and leave stubs: into and out of a walk they step over in one frame.
  // Ears ride on the aligned face, so they change the same way.
  float ears=smoothstep(.07,.12,vUv.y-face.y)*(1.-smoothstep(.13,.19,abs(vUv.x-face.x)));
  alpha=mix(alpha,mix(was,is,swap),max(ears,legs*(1.-smoothstep(.30,.42,vUv.y))));
  gl_FragColor=vec4(mix(fur(fromArt,fromShape,fromTile,a),mix(fur(art,toShape,artTile,b),now.rgb,is),swap),alpha);
 }`);

export interface Drawing{key:string;art:THREE.Texture;tile:readonly [number,number,number,number];shape:THREE.Texture|null;face:Point|null}
type Placed=Drawing&{x:number;y:number;sx:number;sy:number};
type Uniforms=ReturnType<typeof bridgeUniforms>;
/**
 * An outline can only be carried between drawings that agree: the same side of
 * the dog, the face known in both, and not far apart. Mirrored or distant
 * drawings tear him into pieces on the way, so those change in one frame.
 */
const REACHABLE=.24;
const side=(d:Placed)=>(d.face&&d.face[0]>=.5?1:-1)*Math.sign(d.sx);
function carries(a:Placed,b:Placed):boolean{
 // A gallop is a different body: carried, his tongue and paws smear.
 if(!a.shape||!b.shape||!a.face||!b.face||a.key==='run'||b.key==='run')return false;
 if(side(a)!==side(b))return false;
 const wide=Math.abs(2*b.sx),high=Math.abs(2*b.sy);
 const dx=(a.x+(a.face[0]-.5)*2*a.sx)-(b.x+(b.face[0]-.5)*2*b.sx),dy=(a.y+(.5-a.face[1])*2*a.sy)-(b.y+(.5-b.face[1])*2*b.sy);
 return Math.hypot(dx/wide,dy/high)<REACHABLE;
}
export const BRIDGE_MS=260;
/** Remembers what was on screen, and carries it into whatever is drawn next. */
export class PoseBridge{
 private last:Placed|null=null;private from:Placed|null=null;private started=-Infinity;private ms=BRIDGE_MS;
 draw(u:Uniforms,mesh:THREE.Object3D,next:Drawing,now:number,enabled=true,ms=BRIDGE_MS){
  const at:Placed={...next,x:mesh.position.x,y:mesh.position.y,sx:mesh.scale.x,sy:mesh.scale.y},last=this.last;
  if(last&&last.key!==next.key){
   // Interrupted early: carry on from the drawing that is mostly on screen.
   // `from` is stored relative to the dog, so put it back on the floor first.
   const early=this.from&&now-this.started<this.ms*.5?{...this.from,x:this.from.x+last.x,y:this.from.y+last.y}:null;
   const from=early??last;
   // A turn changes its drawing all the way round, and starts and ends on the standing one.
   const turning=(next.key==='turn'&&from.key!=='walk')||(from.key==='turn'&&next.key==='stand');
   this.from=enabled&&!turning&&from.key!==next.key&&carries(from,at)?{...from,x:from.x-at.x,y:from.y-at.y}:null;
   this.started=now;this.ms=ms;
  }
  this.last=at;
  const t=this.from?(now-this.started)/this.ms:1;
  // He turned to the other side on the way: stop, rather than fold him over.
  if(!enabled||t>=1||!this.from||!at.shape||!at.face||side(this.from)!==side(at)){this.from=null;u.bridge.value=1;return;}
  const f=this.from,mx=at.sx/f.sx,my=at.sy/f.sy,ox=.5-f.x/(2*f.sx)-.5*mx,oy=.5-f.y/(2*f.sy)-.5*my;
  u.bridge.value=Math.min(.999,smooth01(0,1,t));u.fromArt.value=f.art;u.fromShape.value=f.shape;u.legs.value=f.key==='walk'||at.key==='walk'?1:0;u.toShape.value=at.shape;
  u.fromTile.value.set(...f.tile);u.fromMap.value.set(mx,my,ox,oy);
  // Faces are stored y-down in their own tile; the shader works in the new drawing's y-up uv.
  const own=f.face&&at.face?[(f.face[0]-ox)/mx,(1-f.face[1]-oy)/my] as Point:null,to=at.face?[at.face[0],1-at.face[1]] as Point:[.5,.7] as Point;
  u.faces.value.set(...(own??to),...to);
 }
}
export const atlasDrawing=(dogId:string,name:MotionArtName,index:number,art:THREE.Texture,shape:THREE.Texture|null):Drawing=>({key:familyOf(index),art,tile:tileUv(index),shape,face:frameFace(dogId,name,index)});
