import type { PetReply } from '../domain/pet';
import {PoseBridge,BRIDGE_FRAGMENT,bridgeUniforms,showPlace,shapeField,prepareParkShape,atlasDrawing,poseFace,gaitFit} from './poseBridge';
import {loadMotionAtlas,loadMotionMap,readMotionFile,prepareSheet} from '../utils/motionAtlas';
import { publicFile } from '../utils/portal';
import React,{useEffect,useRef,useState} from 'react';
import {canopyAt,TREES} from '../domain/parkCanopy';
import * as THREE from 'three';
import {PLAY_PERSONALITIES} from './dogPlay';
import {PARK_VERTEX,frameDue,viewGap,GATHERED,MOTION_LAYOUT,MOTION_FLOOR,smooth01,walkIndex,motionPlace,turnTile,towardTile,towardFrames,placeRig,tileUv,unwarpMotionPoint,runNeckFor,turnAngle,sourceRig,gaitRig,registerWalkStance,writeRig,frameArt,WALK_STRIDE_RATIO,type MotionArtName,type MotionPlace} from './parkMotion';
import {landmarksFor,poseAnchors,type ArtPose} from './illustratedRig';
import {growthStage} from '../domain/growth';
import {friendLevel,gameState} from '../domain/companionGame';
import type {PetState} from '../domain/types';
import {DEFAULT_DOGS} from '../data/defaultDogs';
import type {DogProfile} from '../types/dog';
import type {MetaverseNeighborDog} from '../types/dog';
import {parkScenery,PARK_FOREGROUND_PROPS} from './parkScenery';
import {depthScale,touchFallback} from '../domain/parkDepth';
import {sound} from '../utils/proceduralAudio';
import {chooseActivity,personalityOf} from '../domain/parkPersonality';
import type {LiveIntent} from '../domain/parkProtocol';
import type {DogPlayKind} from '../utils/fluxDogPlay';

export interface ParkApi {spawnNeighbor:(dog:MetaverseNeighborDog)=>void;removeNeighbor:(id:string)=>void;pet:(id:string)=>void;
 /** Live park: move a friend's dog to where its owner's browser says it is going. */
 steer:(id:string,intent:LiveIntent)=>void;
 /** Live park: show a pet on a dog without counting it as yours (hearts only). */
 cheer:(id:string)=>void;
 /** Send your dog and a neighbour into a chase, and show the moment. */
 play:(id?:string)=>void;}
interface Props {appearance:DogProfile;dogId:string;name:string;petState?:PetState;neighbors:MetaverseNeighborDog[];zoom:number;focusId:string|null;onZoom:(zoom:number)=>void;onSelect:(id:string)=>void;onPet:()=>Promise<PetReply|undefined>;onSocialize:(friend:string)=>void;onClean?:()=>void;onWalk?:(distance:number,seconds:number)=>void;onReady:(api:ParkApi)=>void;onError:(message:string)=>void;
 /** Watch mode: the camera frames the whole pack and your dog plays on its own. */
 ambient?:boolean;
 /** Live park: your dog decided something (sent to friends' screens). */
 onIntent?:(intent:LiveIntent)=>void;
 /** Live park: you petted a friend's dog. */
 onPetRemote?:(id:string)=>void;
 /** Two dogs played: the panel shows the illustrated moment. */
 onDogPlay?:(moment:{kind:DogPlayKind;a:string;b:string})=>void;}
interface Raster {shape:THREE.Texture;texture:THREE.Texture;pixels:Uint8ClampedArray;w:number;h:number;left:number;right:number;top:number;bottom:number;pixelWidth?:number;originX?:number;originY?:number;tile?:THREE.Vector4;alphaOnly?:boolean;}
const FILES:Record<string,string>={'expo-2021':'expo','mali-2022':'mali','oreo-frenchie':'oreo','paolo-pug':'paolo','shiba-chai':'hachiku'};
// A canopy is an elevated platform: a dog standing on one draws above every
// ground dog and casts no grass shadow.
const CANOPY_RENDER_ORDER=200000;
const NS='http://www.w3.org/2000/svg';
const attr=(element:Element,name:string,value:string)=>{if(element.getAttribute(name)!==value)element.setAttribute(name,value);};
const v3a=new THREE.Vector3(),v4a=new THREE.Vector4(),v4Tile=new THREE.Vector4(1,1,0,0);
/** An illustrated fallback visitor, not a pretend mesh of the friend's real dog. */
function visitorArt(d:MetaverseNeighborDog){
 const coat=d.avatarColors.base,cream=d.avatarColors.secondary||'#fbfaee',mask=d.avatarColors.mask||'#294434',short=/corgi|pug/i.test(d.breed),fluffy=/chow/i.test(d.breed);
 const svg=`<svg xmlns="${NS}" width="512" height="512" viewBox="0 0 512 512"><g stroke="#614c37" stroke-width="5" stroke-linejoin="round"><path d="M370 248Q477 129 454 269Q432 300 399 294" fill="${coat}"/><path d="M180 220Q284 173 397 233Q428 291 400 358L374 402H337L333 327L241 335L213 407H175L180 315Z" fill="${coat}"/><path d="M203 301Q296 318 340 282L324 338H240L210 395H183Z" fill="${cream}"/><path d="M94 197L99 110L161 161L213 126L218 225" fill="${coat}"/><path d="M107 191L112 139L141 176M180 178l24-27-1 49" stroke="#ccbaa0" stroke-width="9"/><path d="M86 190Q147 149 214 196L${fluffy?'239 234L224 252L241 277L218 292L221 317':'228 280'}Q178 335 111 284L67 251Z" fill="${coat}"/><path d="M71 229Q103 218 126 245L170 246Q159 289 112 278L69 257Z" fill="${cream}"/><path d="M65 236Q81 224 96 239L87 254Q67 256 65 236" fill="${mask}"/><path d="M92 267q21 22 40-1" fill="none"/><ellipse cx="128" cy="217" rx="10" ry="13" fill="${mask}"/><circle cx="125" cy="213" r="3.5" fill="#fbfaee"/>${short?'<path d="M242 338v48m91-54v53" fill="none"/>':''}<path d="M180 407h30M340 402h33" fill="none"/></g></svg>`;
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
export function IllustratedPark(props:Props){
 const mount=useRef<HTMLDivElement>(null),latest=useRef(props);latest.current=props;
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  const host=mount.current;if(!host)return;setReady(false);let disposed=false,frame=0,last=0;
  const motionRequests=new AbortController();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const unit=Math.min(1.35,Math.max(1,host.clientWidth/600));
  host.insertAdjacentHTML('beforeend',parkScenery());const scenery=host.querySelector<SVGSVGElement>('svg')!;
  const landmarks=scenery.querySelector<SVGGElement>('.park-landmarks')!;landmarks.setAttribute('transform',`scale(${unit})`);
  // Paw prints and shadows stay below the dogs. Names use the overlay.
  const labels=document.createElementNS(NS,'g');labels.setAttribute('class','park-dog-ground');scenery.append(labels);
  // The illustrated silhouettes already have soft alpha edges. Avoid
  // a multisample buffer for the park on touch-first devices.
  const antialias = !matchMedia('(pointer: coarse)').matches;
  let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({alpha:true,antialias});}catch{scenery.remove();setReady(true);latest.current.onError('The illustrated park needs WebGL. The dog list and visitor tools still work.');return;}
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));host.append(renderer.domElement);
  // Signals that must never be hidden behind a dog (the hungry bowl) live on
  // a layer above the canvas, sharing the scenery's coordinates.
  const overlay=document.createElementNS(NS,'svg');overlay.setAttribute('class','park-overlay');overlay.setAttribute('aria-hidden','true');host.append(overlay);
  // Upright props whose ground base sits in front of a dog draw above the canvas,
  // so a dog behind the sign or bench stands BEHIND it rather than on top of it.
  const fgPropsGroup=document.createElementNS(NS,'g');fgPropsGroup.setAttribute('class','park-foreground-props');fgPropsGroup.setAttribute('stroke-linecap','round');fgPropsGroup.setAttribute('stroke-linejoin','round');fgPropsGroup.setAttribute('transform',`scale(${unit})`);overlay.append(fgPropsGroup);
  const fgProps=PARK_FOREGROUND_PROPS.map(prop=>{const wrap=document.createElementNS(NS,'g');wrap.setAttribute('data-fg-prop',prop.id);wrap.setAttribute('opacity','0');wrap.innerHTML=prop.svg;fgPropsGroup.append(wrap);return {...prop,el:wrap};});
  // The names, in the overlay, so nothing in the scene can hide them.
  const names=document.createElementNS(NS,'g');names.setAttribute('class','park-dog-labels');overlay.append(names);
  const canvas=renderer.domElement;canvas.style.touchAction='none';canvas.dataset.renderer='illustrated-park';
  let messSite:{x:number;y:number;count:number}|null=null;
  type Box={left:number;right:number;top:number;bottom:number};
  // Keep annotations clear of the signboard, hoop and bowl.
  const furniture=PARK_FOREGROUND_PROPS.filter(prop=>['sign','hoop','bowl'].includes(prop.id)).map(prop=>({
   left:prop.left*unit,right:prop.right*unit,top:prop.topY*unit,bottom:(prop.id==='sign'?prop.topY+26:prop.groundY)*unit,
  }));
  const overlaps=(a:Box,b:Box)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const waste=document.createElementNS(NS,'svg');
  waste.setAttribute('class','park-ground-mess');
  waste.setAttribute('viewBox','0 0 48 48');
  waste.setAttribute('width',String(34*unit));
  waste.setAttribute('height',String(34*unit));
  waste.setAttribute('visibility','hidden');
  waste.innerHTML='<path class="park-poop" d="M13 33q-9-5 0-11q-1-7 8-9q6-3 3-8q15 6 9 15q13 4 7 12q9 8-3 10H12q-14-2-5-9Z" fill="#a77a4a" stroke="#614c37" stroke-width="2"/><path class="park-poop" d="M15 23h16M12 33h24" fill="none" stroke="#614c37" stroke-width="2"/><path class="park-pee" d="M7 30Q3 23 15 24Q11 13 25 18Q40 11 38 23Q51 26 39 35Q19 43 7 30Z" fill="#dfc577" stroke="#9b7a36" stroke-width="2"/>';
  labels.append(waste);
  const cleanup=document.createElement('button');
  cleanup.type='button';
  cleanup.className='park-cleanup';
  cleanup.setAttribute('aria-label','Clean up after your dog');
  cleanup.title='Clean up after your dog';
  cleanup.hidden=true;
  cleanup.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m13 11 7-8m-7 8c-3-1-6 1-7 4-1 2-2 3-3 3 3 3 8 3 11 0 2-2 2-5-1-7Z"/><path d="m8 15 4 4m-6-1 2 2"/></svg>';
  cleanup.onclick=()=>latest.current.onClean?.();
  host.append(cleanup);

  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-200,200,300,-300,.1,50);camera.position.z=10;
  const geometry=new THREE.PlaneGeometry(2,2,48,48),rasters=new Map<string,Promise<Raster>>(),scratch=document.createElement('canvas'),scratchCtx=scratch.getContext('2d',{willReadFrequently:true});
  const raster=(url:string,atlasSignal?:AbortSignal)=>{let found=rasters.get(url);if(found)return found;
   const loaded=async():Promise<{sheet:TexImageSource;flipY:boolean;small:CanvasImageSource}>=>{
    if(atlasSignal)return prepareSheet(await readMotionFile(url,atlasSignal),MOTION_LAYOUT.columns*64,MOTION_LAYOUT.rows*64,atlasSignal);
    const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Dog artwork could not load'));image.src=url;});
    return {sheet:image,flipY:true,small:image};
   };
   found=loaded().then(async({sheet,flipY,small})=>{
    if(disposed)throw new Error('Park closed');
    scratch.width=atlasSignal?MOTION_LAYOUT.columns*48:192;scratch.height=atlasSignal?MOTION_LAYOUT.rows*48:192;
    if(!scratchCtx)throw new Error('Could not read dog artwork');
    scratchCtx.clearRect(0,0,scratch.width,scratch.height);scratchCtx.drawImage(small,0,0,scratch.width,scratch.height);const rgba=scratchCtx.getImageData(0,0,scratch.width,scratch.height).data,pixels=new Uint8ClampedArray(scratch.width*scratch.height);for(let i=0;i<pixels.length;i++)pixels[i]=rgba[i*4+3];let left=0,right=scratch.width-1,top=0,bottom=scratch.height-1;if(!atlasSignal){left=scratch.width;right=0;top=scratch.height;bottom=0;
    for(let y=0;y<scratch.height;y++)for(let x=0;x<scratch.width;x++)if(pixels[y*scratch.width+x]>32){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
    }
    const w=scratch.width,h=scratch.height;
    const shape=atlasSignal?await prepareParkShape(small,MOTION_LAYOUT.columns,MOTION_LAYOUT.rows,atlasSignal):shapeField(small,1,1,128);
    const texture=new THREE.Texture(sheet);texture.flipY=flipY;texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;texture.userData.asset=url;
    return {texture,shape,pixels,w,h,alphaOnly:true,left:left/w,right:(right+1)/w,top:top/h,bottom:(bottom+1)/h};
   });const asked=found;rasters.set(url,asked);asked.catch(()=>{if(rasters.get(url)===asked)rasters.delete(url);}); // a failed sheet may be asked for again
   return asked;
  };
  type Actor={id:string;name:string;artId:string;source:string;own:boolean;phase:number;heading:number;/** The angle he is seen from, and the one he is turning to. Every drawing is picked from these, so no change of drawing skips a view. */view:number;goal:number;side:1|-1;depth:boolean;depthAt:number;turning:boolean;speed:number;stride:number;strideSize:number;nextBlink:number;blinkStarted:number;motionFile:MotionArtName|null;motionFrames:Raster[];motionFrame:number;motionMap:THREE.Texture|null;place:MotionPlace|null;shownTile:number;hasWalked:boolean;blend:number;baseRaster:Raster|null;poseRaster:Raster|null;contacts:SVGEllipseElement[];x:number;y:number;homeX:number;homeY:number;tx:number;ty:number;facing:number;until:number;petUntil:number;lastPet:number;sniffUntil:number;pose:ArtPose;poseAt:number;requestedPose:ArtPose;mode:'wander'|'visit'|'chase'|'flee'|'rest'|'sit'|'feed'|'nap'|'walkto';then:'sit'|'feed'|'nap'|null;partner:string|null;remote:boolean;grown:number;remoteAsleep:boolean;remoteHungry:boolean;bowUntil:number;bubble:SVGGElement|null;raster:Raster|null;mesh:THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;gait:'run'|'walk'|'depth'|'turn';gaitAt:number;bridge:PoseBridge;label:SVGTextElement;shadow:SVGEllipseElement;heart:SVGPathElement;w:number;h:number;onCanopy:string|null;};
  /** One size for every drawing of a dog: the width he has standing. */
  const standWidth=(a:Actor)=>a.baseRaster?a.baseRaster.right-a.baseRaster.left:.80;
  const actors=new Map<string,Actor>(),ownId=`you-${props.dogId}`;
  const uniformsFor=(id:string)=>{const r=landmarksFor(id,'stand');return {...bridgeUniforms(),blink:{value:0},wagT:{value:5},running:{value:0},runNeck:{value:new THREE.Vector2(.36,.72)},artTile:{value:new THREE.Vector4(1,1,0,0)},locomotion:{value:0},strideFrom:{value:Array.from({length:16},()=>new THREE.Vector2())},strideTo:{value:Array.from({length:16},()=>new THREE.Vector2())},art:{value:null as THREE.Texture|null},opacity:{value:1},time:{value:0},reduced:{value:0},puppy:{value:0},morphFrom:{value:poseAnchors(id,'stand').map(v=>new THREE.Vector2(...v))},morphTo:{value:poseAnchors(id,'stand').map(v=>new THREE.Vector2(...v))},morphAmount:{value:0},profile:{value:new THREE.Vector2(1,0)},motion:{value:new THREE.Vector4()},more:{value:new THREE.Vector4()},temperament:{value:new THREE.Vector4(.7,.4,.2,.2)},fun:{value:new THREE.Vector4(0,0,0,1)},lifeAct:{value:new THREE.Vector4()},gaze:{value:new THREE.Vector2()},headPivot:{value:new THREE.Vector2(...r.head)},tailPivot:{value:new THREE.Vector2(...r.tail)},feet:{value:new THREE.Vector4(...r.feet)},eyes:{value:new THREE.Vector4(...r.eyes)},legStart:{value:r.legStart},resting:{value:0},settling:{value:0}};};
  function applyPose(a:Actor,pose:ArtPose){if(a.requestedPose===pose)return;a.requestedPose=pose;const file=a.motionFile;if(!file)return;
   const url=pose==='stand'?publicFile(`dogs/${file}.webp`):publicFile(`dogs/${file}-${pose}.webp`);
   raster(url).then(r=>{if(disposed||a.requestedPose!==pose||!actors.has(a.id))return;const oldPose=a.pose;a.poseRaster=r;if(pose!=='stand'||!a.hasWalked)a.raster=r;a.pose=pose;a.poseAt=performance.now();const u=a.mesh.material.uniforms;poseAnchors(a.artId,pose).forEach((v,i)=>u.morphFrom.value[i].set(...v));poseAnchors(a.artId,oldPose).forEach((v,i)=>u.morphTo.value[i].set(...v));const rig=landmarksFor(a.artId,pose);u.art.value=r.texture;u.headPivot.value.set(...rig.head);u.tailPivot.value.set(...rig.tail);u.feet.value.set(...rig.feet);u.eyes.value.set(...rig.eyes);u.legStart.value=rig.legStart;u.resting.value=['sleep','down','sit'].includes(pose)?1:0;}).catch(()=>{/* Keep the available coherent drawing if an optional pose fails. */});
  }
  const hungerBubble=()=>{const g=document.createElementNS(NS,'g');g.setAttribute('class','park-hungry');g.setAttribute('opacity','0');
    g.innerHTML='<circle r="21" fill="#fbfaee" stroke="#614c37" stroke-width="2.5"/><circle cx="-12" cy="25" r="4.5" fill="#fbfaee" stroke="#614c37" stroke-width="2"/><circle cx="-18" cy="34" r="2.5" fill="#fbfaee" stroke="#614c37" stroke-width="1.6"/><path d="M-12 -2h24l-4 10h-16z" fill="#77624e" stroke="#614c37" stroke-width="2" stroke-linejoin="round"/><ellipse cy="-2" rx="12" ry="3.5" fill="#c9905b" stroke="#614c37" stroke-width="1.6"/>';
    overlay.append(g);return g;};
  const spawn=(id:string,name:string,artId:string,source:string,x:number,y:number,own=false)=>{
   if(actors.has(id))return;const material=new THREE.ShaderMaterial({vertexShader:PARK_VERTEX,fragmentShader:BRIDGE_FRAGMENT,uniforms:uniformsFor(artId),transparent:true,depthTest:false,depthWrite:false});const mesh=new THREE.Mesh(geometry,material);scene.add(mesh);
   const shadow=document.createElementNS(NS,'ellipse');shadow.setAttribute('class','park-contact-shadow');labels.append(shadow);
   const label=document.createElementNS(NS,'text');label.textContent=name;label.setAttribute('text-anchor','middle');label.setAttribute('font-size',String(14*unit));names.append(label);
   const heart=document.createElementNS(NS,'path');heart.setAttribute('d','M0 4C-18-8-11-19 0-11C11-19 18-8 0 4Z');heart.setAttribute('class','park-pet-heart');names.append(heart);
   const contacts=Array.from({length:4},()=>{const dot=document.createElementNS(NS,'ellipse');dot.setAttribute('class','park-contact-shadow');dot.setAttribute('rx',String(4*unit));dot.setAttribute('ry',String(1.6*unit));labels.append(dot);return dot;});
   const motionFile=source===publicFile(`dogs/${FILES[artId]}.webp`)?FILES[artId] as MotionArtName:null;
   const a:Actor={id,name,artId,source,own,heading:Math.PI,view:Math.PI,goal:Math.PI,side:1,depth:false,depthAt:-Infinity,turning:false,speed:0,stride:0,strideSize:76*unit,nextBlink:performance.now()+1600+Math.random()*1200,blinkStarted:-Infinity,motionFile,motionFrames:[],motionFrame:-1,motionMap:null,place:null,shownTile:0,hasWalked:false,blend:0,baseRaster:null,poseRaster:null,contacts,phase:[...id].reduce((sum,c)=>sum+c.charCodeAt(0),0)*.13,x:x*unit,y:y*unit,homeX:x*unit,homeY:y*unit,tx:x*unit,ty:y*unit,facing:1,until:performance.now()+3000+Math.random()*4000,petUntil:0,lastPet:-Infinity,sniffUntil:0,pose:'stand',poseAt:0,requestedPose:'stand',mode:'wander',then:null,partner:null,remote:false,grown:1,remoteAsleep:false,remoteHungry:false,bowUntil:0,bubble:null,raster:null,mesh,label,shadow,heart,w:0,h:0,onCanopy:null,gait:'turn',gaitAt:-Infinity,bridge:new PoseBridge()};actors.set(id,a);
   // A hungry dog says so without words: a bowl in a thought bubble.
   if(own)a.bubble=hungerBubble();
   raster(source).then(r=>{if(disposed||!actors.has(id))return;a.baseRaster=r;if(!a.poseRaster||a.requestedPose==='stand')a.poseRaster=r;if(!a.raster||a.requestedPose==='stand'){a.raster=r;material.uniforms.art.value=r.texture;}if(own)setReady(true);}).catch(()=>{if(!disposed&&own){setReady(true);latest.current.onError('The dog illustration could not load. Please try again.');}});
   if(motionFile)loadMotionAtlas(motionFile,own&&!matchMedia('(pointer: coarse)').matches&&renderer.capabilities.maxTextureSize>=3840,motionRequests.signal,raster).then(atlas=>{if(disposed||actors.get(id)!==a)return;atlas.texture.generateMipmaps=false;atlas.texture.minFilter=THREE.LinearFilter;
     // Upload the motion sheet to the GPU now, while the dog stands still, not on his first step (a 120 ms hitch mid-walk).
     renderer.initTexture(atlas.texture);
     void loadMotionMap(motionFile,motionRequests.signal).then(map=>{if(!map)return;if(disposed||actors.get(id)!==a){map.dispose();return;}renderer.initTexture(map);a.motionMap=map;});
    const tileSize=atlas.w/MOTION_LAYOUT.columns;a.motionFrames=Array.from({length:MOTION_LAYOUT.frames},(_,index)=>{const box=frameArt(motionFile,index).box;return {...atlas,w:tileSize,h:tileSize,left:box[0],right:box[0]+box[2],top:box[1],bottom:MOTION_FLOOR,pixelWidth:atlas.w,originX:(index%MOTION_LAYOUT.columns)*tileSize,originY:Math.floor(index/MOTION_LAYOUT.columns)*tileSize,tile:new THREE.Vector4(...tileUv(index))};});}).catch(()=>{/* Optional gait art never removes the available dog or blocks care. */});
  };
  const original=DEFAULT_DOGS.find(d=>d.id===props.dogId),authored=original&&!props.appearance.avatarConfig.customModelUrl&&(['pattern','baseColor','secondaryColor','maskColor'] as const).every(k=>original.avatarConfig[k]===props.appearance.avatarConfig[k]);
  const ownFallback:MetaverseNeighborDog={id:ownId,name:props.name,breed:props.appearance.breed,tribe:'Your dog',ownerName:'You',personality:'',avatarColors:{base:props.appearance.avatarConfig.baseColor,secondary:props.appearance.avatarConfig.secondaryColor,mask:props.appearance.avatarConfig.maskColor},earShape:'pricked',position:[0,0,0],action:'sitting',speed:0};
  spawn(ownId,props.name,authored?props.dogId:'',authored?publicFile(`dogs/${FILES[props.dogId]}.webp`):visitorArt(ownFallback),0,95,true);
  // The home pack gathers far enough inside the initial frame for ears and tail tips.
  const positions=[[-103,-24],[106,-23],[-96,207],[99,213],[-300,-90],[290,220],[-265,365],[310,-290],[0,-375]];
  const spawnNeighbor=(dog:MetaverseNeighborDog)=>{const known=dog.artId??(dog.id.startsWith('pack-')?dog.id.slice(5):''),file=FILES[known],i=actors.size-1,p=positions[i%positions.length];spawn(dog.id,dog.name,known||'expo-2021',file?publicFile(`dogs/${file}.webp`):visitorArt(dog),p[0]+Math.floor(i/positions.length)*35,p[1]);
   const a=actors.get(dog.id);if(a&&dog.remote){a.remote=true;a.grown=dog.grown??1;a.bubble=hungerBubble();}};
  props.neighbors.forEach(spawnNeighbor);
  const labelMetrics=new WeakMap<SVGTextElement,DOMRect>();
  void document.fonts.ready.then(()=>{if(!disposed)for(const a of actors.values())labelMetrics.delete(a.label);});
  const removeNeighbor=(id:string)=>{const a=actors.get(id);if(!a||a.own)return;scene.remove(a.mesh);a.mesh.material.dispose();a.motionMap?.dispose();a.label.remove();a.shadow.remove();a.heart.remove();a.bubble?.remove();a.contacts.forEach(dot=>dot.remove());actors.delete(id);};
  const steer=(id:string,i:LiveIntent)=>{const a=actors.get(id);if(!a||!a.remote)return;a.tx=i.x*unit;a.ty=i.y*unit;a.mode=i.mode;a.partner=null;a.then=null;a.remoteAsleep=i.asleep;a.remoteHungry=i.hungry;
   // A dog seen for the first time appears where it already is, not at a default spot.
   if(!a.hasWalked&&Math.hypot(a.x-a.tx,a.y-a.ty)>200*unit){a.x=a.tx;a.y=a.ty;}};
  const cheer=(id:string)=>{const a=actors.get(id);if(!a)return;const now=performance.now();a.petUntil=now+2200;a.tx=a.x;a.ty=a.y;sound.happyYip();};
  const play=(id?:string)=>{const a=actors.get(ownId),state=latest.current.petState;
   if(!a?.raster||a.mode==='chase'||state?.away||state?.sleep.asleep||state?.sick)return;
   const b=id&&id!==ownId?actors.get(id):[...actors.values()].filter(c=>!c.own&&canPlay(c)).sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y))[0];
   if(!b||!canPlay(b))return;
   const now=performance.now();a.mode='chase';a.partner=b.id;a.bowUntil=now+450;a.until=now+5600;a.sniffUntil=0;a.petUntil=0;face(a,b);
   b.mode='flee';b.partner=a.id;b.until=a.until;b.bowUntil=0;b.sniffUntil=0;b.petUntil=0;[b.tx,b.ty]=farPoint(b,a);b.heading=Math.atan2(b.ty-b.y,b.tx-b.x);
   a.tx=b.tx;a.ty=b.ty;a.heading=Math.atan2(b.y-a.y,b.x-a.x);
   latest.current.onDogPlay?.({kind:'chase',a:a.name,b:b.name});};
  let focus=props.focusId&&actors.has(props.focusId)?props.focusId:ownId,propFocus=props.focusId,cx=0,cy=35*unit,zoom=props.zoom,lastPet=-Infinity,lastSocial=-Infinity,lastMoment=new Map<string,number>(),manualSteering=false;
  const pet=async (id:string)=>{
   const a=actors.get(id);if(!a)return;
   focus=id;latest.current.onSelect(id);
   const now=performance.now();
   if(now-a.lastPet<(a.own?2300:700))return;
   a.lastPet=lastPet=now;
   if(a.own){
    const reply=await latest.current.onPet();
    if(disposed||reply?.reaction!=='welcomed')return;
    endGreeting(false);
   }
   a.speed=0;
   cheer(id);
   if(a.remote)latest.current.onPetRemote?.(id);
  };
  latest.current.onReady({spawnNeighbor,removeNeighbor,pet,steer,cheer,play});
  let width=1,height=1;
  let pendingResize=false;const resize=()=>{pendingResize=false;const w=host.clientWidth,h=host.clientHeight;if(w===width&&h===height)return;width=w;height=h;renderer.setSize(width,height);};const observer=new ResizeObserver(()=>{pendingResize=true;});observer.observe(host);resize();
  const point=(e:PointerEvent)=>{const b=canvas.getBoundingClientRect();return {x:cx+(e.clientX-b.left-width/2)/zoom,y:cy+(e.clientY-b.top-height/2)/zoom};};
  const hit=(p:{x:number;y:number})=>{
   // These meshes share a depth. Check the last-drawn dog first, including canopies.
   const frontToBack=[...actors.values()].sort((a,b)=>b.mesh.renderOrder-a.mesh.renderOrder||b.mesh.id-a.mesh.id);
   return frontToBack.find(a=>{
    const r=a.raster;if(!r)return false;
    const v=a.mesh.worldToLocal(v3a.set(p.x,-p.y,0));
    const [x,y]=unwarpMotionPoint([(v.x+1)/2,(1-v.y)/2],a.motionFrame);
    if(x<0||x>1||y<0||y>1)return false;
    const px=Math.min(r.w-1,Math.floor(x*r.w))+(r.originX||0);
    const py=Math.min(r.h-1,Math.floor(y*r.h))+(r.originY||0);
    const pixel=py*(r.pixelWidth||r.w)+px;
    return r.pixels[r.alphaOnly?pixel:pixel*4+3]>32;
   })??(()=>{
    // A far dog can draw smaller than a finger: 120 screen px at the zoom being drawn (parkDepth.touchFallback).
    const drawn=[...actors.values()].filter(a=>a.raster);
    return drawn[touchFallback(drawn,p.x,p.y,120/zoom)];
   })();
  };
  const pointers=new Map<number,{x:number;y:number;startX:number;startY:number;moved:boolean}>();let pinching=false,pinch=0,strokeId:string|null=null;
  const down=(e:PointerEvent)=>{if(!pointers.size){pinching=false;strokeId=null;}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false});canvas.setPointerCapture(e.pointerId);if(pointers.size>1){pinching=true;strokeId=null;const[a,b]=[...pointers.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);return;}const a=hit(point(e));if(a){strokeId=a.id;pet(a.id);}};
  const move=(e:PointerEvent)=>{if(!pointers.has(e.pointerId))return;const prior=pointers.get(e.pointerId)!;pointers.set(e.pointerId,{...prior,x:e.clientX,y:e.clientY,moved:prior.moved||Math.hypot(e.clientX-prior.startX,e.clientY-prior.startY)>=15});if(pointers.size===2){const[a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch&&d)latest.current.onZoom(zoom*d/pinch);pinch=d;}else if(!pinching&&strokeId&&hit(point(e))?.id===strokeId)pet(strokeId);};
  const up=(e:PointerEvent)=>{if(!pointers.has(e.pointerId))return;const start=pointers.get(e.pointerId)!;pointers.delete(e.pointerId);if(!pinching&&!strokeId&&!start.moved&&Math.hypot(e.clientX-start.startX,e.clientY-start.startY)<15){const own=actors.get(ownId)!;if(!latest.current.petState?.sleep.asleep&&!latest.current.petState?.sick){const p=point(e);endGreeting();own.tx=Math.max(-420*unit,Math.min(420*unit,p.x));own.ty=Math.max(-280*unit,Math.min(400*unit,p.y));const px=(own.tx/unit+275)/180,py=(own.ty/unit-90)/115,d=Math.hypot(px,py);if(d<1){own.tx=(-275+px/Math.max(d,.001)*180)*unit;own.ty=(90+py/Math.max(d,.001)*115)*unit;}focus=ownId;latest.current.onSelect(ownId);}}pinch=0;};
  const wheel=(e:WheelEvent)=>{e.preventDefault();latest.current.onZoom(zoom*Math.exp(-e.deltaY*.001));};
  // Direct care and steering take the dog back from Watch's autonomous acts.
  // Keep the pack and camera watching; resume his own choices only on arrival.
  const endGreeting=(clearPet=true)=>{
   const o=actors.get(ownId);if(!o)return;
   manualSteering=true;o.sniffUntil=0;o.bowUntil=0;if(clearPet)o.petUntil=0;
   const now=performance.now();
   if(o.mode!=='wander')settle(o,now);
   for(const pr of actors.values())if(pr.partner===o.id)settle(pr,now);
  };
  const keys=new Set<string>(),typing=(t:EventTarget|null)=>t instanceof HTMLInputElement||t instanceof HTMLTextAreaElement||(t instanceof HTMLElement&&t.isContentEditable);
  const keydown=(e:KeyboardEvent)=>{if(typing(e.target)||e.ctrlKey||e.metaKey)return;const key=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)){e.preventDefault();keys.add(key);focus=ownId;endGreeting();}};const stopKeyboard=(coast=false)=>{const own=actors.get(ownId);if(!own)return;const tail=coast&&!reduced.matches&&own.speed>1?8*unit:0;own.tx=own.x+Math.cos(own.heading)*tail;own.ty=own.y+Math.sin(own.heading)*tail;if(!coast)own.speed=0;};
  const keyup=(e:KeyboardEvent)=>{const held=keys.delete(e.key.toLowerCase());if(held&&!keys.size)stopKeyboard(true);};const blur=()=>{if(keys.size)stopKeyboard();keys.clear();};
  const cancel=(e:PointerEvent)=>{pointers.delete(e.pointerId);pinching=true;strokeId=null;};
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('wheel',wheel,{passive:false});window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);
  const contextLost=(event:Event)=>{event.preventDefault();cancelAnimationFrame(frame);canvas.dataset.contextLost='true';latest.current.onError('The graphics connection was interrupted. Try the alternate view, or reopen the garden.');};
  const contextRestored=()=>{if(disposed)return;canvas.dataset.contextLost='false';latest.current.onReady({spawnNeighbor,removeNeighbor,pet,steer,cheer,play});frame=requestAnimationFrame(animate);};
  canvas.addEventListener('webglcontextlost',contextLost);canvas.addEventListener('webglcontextrestored',contextRestored);
  // ---- PLAY ------------------------------------------------------------
  // Dogs in a park do four things: wander, go and sniff a friend, chase and
  // be chased, and flop down. Each dog picks its next activity when the last
  // one ends. In Watch mode your own dog joins in; otherwise it is yours to steer.
  // The playground follows the screen's shape: on a tall phone the pack
  // roams a taller, narrower field, so it fills the screen instead of a band.
  let roamX=400,roamTop=-250,roamBottom=380;
  const clampX=(x:number)=>Math.max(-roamX*unit,Math.min(roamX*unit,x)),clampY=(y:number)=>Math.max(roamTop*unit,Math.min(roamBottom*unit,y));
  const pick=<T,>(list:T[])=>list[Math.floor(Math.random()*list.length)];
  const hungry=()=>(latest.current.petState?.needs.hunger??100)<35;
  const ownFree=()=>!!latest.current.ambient&&!manualSteering&&!latest.current.petState?.away&&!latest.current.petState?.sleep.asleep&&!latest.current.petState?.sick&&!hungry();
  // Your own dog can be GREETED while it stands idle, awake and fed (not steered, not asleep, not sick, not away).
  // It is never dragged off by a greeting, so petting and steering stay yours.
  const ownAvailable=()=>{const o=actors.get(ownId),s=latest.current.petState;return !!o&&!!o.raster&&!!s&&!s.away&&!s.sleep.asleep&&!s.sick&&!hungry()&&o.mode==='wander'&&o.speed<2&&Math.hypot(o.tx-o.x,o.ty-o.y)<6&&!keys.size&&!pointers.size;};
  let greetings=0;
  // Only the household's own dogs: an imported visitor borrows Expo's drawing, not Expo's friendships.
  const known=(b:Actor)=>{const s=latest.current.petState;return s&&b.id.startsWith('pack-')?gameState(s).friends[b.artId]:undefined;},friendship=(b:Actor)=>friendLevel(known(b));
  const creditEncounter=(a:Actor,b:Actor,now:number)=>{
   if((!a.own&&!b.own)||a.remote||b.remote||now-lastSocial<=30000)return;
   const state=latest.current.petState;
   if(state?.away||state?.sleep.asleep||state?.sick)return;
   lastSocial=now;
   const other=a.own?b:a;
   // A friend's hello carries a heart.
   if(friendship(other)>1)other.petUntil=now+2200;
   latest.current.onSocialize(other.id.startsWith('pack-')?other.artId:'');
  };
  const canPlay=(b:Actor)=>!!b.raster&&!b.remote&&b.mode==='wander'&&(!b.own||ownFree());
  const farPoint=(b:Actor,from?:Actor):[number,number]=>{
   const base=from?Math.atan2(b.y-from.y,b.x-from.x)+(Math.random()-.5)*1.2:Math.random()*Math.PI*2;
   const r=(190+Math.random()*120)*unit;
   let tx=clampX(b.x+Math.cos(base)*r),ty=clampY(b.y+Math.sin(base)*r*.8);
   if(from&&Math.hypot(tx-from.x,ty-from.y)<140*unit){const alt=Math.atan2(-from.y,-from.x)+(Math.random()-.5)*1.0;tx=clampX(b.x+Math.cos(alt)*r);ty=clampY(b.y+Math.sin(alt)*r*.8);}
   return [tx,ty];
  };
  const settle=(a:Actor,now:number)=>{a.mode='wander';a.partner=null;a.tx=a.x;a.ty=a.y;a.until=now+1500+Math.random()*2500;};
  const face=(a:Actor,b:Actor)=>{a.side=b.x>a.x?-1:1;b.side=a.x>b.x?-1:1;};
  // Places in the drawn park a dog can go to on purpose (park units).
  const BOWL:[number,number]=[22,232],BENCH:[number,number]=[145,-96];
  // The two front lookouts sit beside the near trunks (TREES t3, t4).
  const LOOKOUTS:[number,number][]=[[-250,-150],[300,-40],[TREES[2].x+125,330],[TREES[3].x-30,330]];
  const still=(m:Actor['mode'])=>m==='rest'||m==='sit'||m==='feed'||m==='nap';
  const goTo=(a:Actor,[x,y]:[number,number],then:'sit'|'feed'|'nap',now:number)=>{a.mode='walkto';a.then=then;a.tx=clampX(x*unit);a.ty=clampY(y*unit);a.until=now+20000;};
  const choose=(a:Actor,now:number)=>{
   // Each dog picks from its own habits (src/domain/parkPersonality.ts).
   const me=personalityOf(a.artId),friends=[...actors.values()].filter(b=>b!==a&&canPlay(b));
   // Your dog goes first to the neighbour he knows best, once they are friends.
   const best=a.own?friends.filter(b=>friendship(b)>1).sort((x,y)=>known(y)!.met-known(x)!.met)[0]:undefined;
   const fav=best??friends.find(b=>b.artId===me.favourite);
   const friend=()=>fav&&Math.random()<.6?fav:pick(friends);
   const guest=!a.own&&!latest.current.ambient&&ownAvailable()?actors.get(ownId)!:null;
   const linger=(base:number)=>(base+Math.random()*base)*me.linger;
   const sociability=a.own&&latest.current.petState?.growth?latest.current.petState.personality.sociability:0;
   switch(chooseActivity(a.artId,Math.random(),friends.length>0||!!guest,sociability)){
    case 'chase':{if(!friends.length&&guest){a.mode='visit';a.partner=guest.id;a.tx=clampX(guest.x+(a.x<guest.x?-118:118)*unit*depthScale(guest.y/unit));a.ty=clampY(guest.y+8*unit);a.until=now+7000;return;}const b=friend();a.mode='chase';a.partner=b.id;b.mode='flee';b.partner=a.id;[b.tx,b.ty]=farPoint(b,a);b.heading=Math.atan2(b.ty-b.y,b.tx-b.x);a.tx=b.tx;a.ty=b.ty;a.heading=Math.atan2(b.y-a.y,b.x-a.x);a.bowUntil=now+600;a.until=b.until=now+5200;
     const key=[a.id,b.id].sort().join('|')+':chase';
     if(now-(lastMoment.get(key)??-Infinity)>30000){lastMoment.set(key,now);latest.current.onDogPlay?.({kind:'chase',a:a.name,b:b.name});}
     return;}
    case 'visit':{const b=guest&&(!friends.length||Math.random()<.45+friendship(a)*.12)?guest:friend();a.mode='visit';a.partner=b.id;a.tx=clampX(b.x+(a.x<b.x?-118:118)*unit*depthScale(b.y/unit));a.ty=clampY(b.y+8*unit);a.until=now+7000;return;}
    case 'rest':a.mode='rest';a.tx=a.x;a.ty=a.y;a.until=now+linger(7000);return;
    case 'nap':a.mode='nap';a.tx=a.x;a.ty=a.y;a.until=now+linger(9000);return;
    case 'lookout':{const spot=LOOKOUTS.reduce((best,p)=>Math.hypot(p[0]*unit-a.x,p[1]*unit-a.y)<Math.hypot(best[0]*unit-a.x,best[1]*unit-a.y)&&Math.random()<.7?p:best,pick(LOOKOUTS));goTo(a,spot,'sit',now);return;}
    case 'bowl':goTo(a,BOWL,'feed',now);return;
    case 'wait':goTo(a,BENCH,'sit',now);return;
    default:a.mode='wander';a.tx=clampX(a.homeX+(Math.random()-.5)*me.roam*unit);a.ty=clampY(a.homeY+(Math.random()-.5)*me.roam*.65*unit);a.until=now+3500+Math.random()*5000;
   }
  };
  const behave=(a:Actor,now:number)=>{
   const partner=a.partner?actors.get(a.partner):undefined;
   if((a.mode==='chase'||a.mode==='flee'||a.mode==='visit')&&!partner){settle(a,now);return;}
   if(a.mode==='chase'&&partner&&now>a.bowUntil){
    a.tx=partner.x;a.ty=partner.y;
    if(now>a.bowUntil+650&&Math.hypot(partner.x-a.x,partner.y-a.y)<58*unit*depthScale(partner.y/unit)){a.sniffUntil=partner.sniffUntil=now+1800;face(a,partner);creditEncounter(a,partner,now);
     const key=[a.id,partner.id].sort().join('|')+':tumble';
     if(now-(lastMoment.get(key)??-Infinity)>30000){lastMoment.set(key,now);latest.current.onDogPlay?.({kind:'tumble',a:a.name,b:partner.name});}
     settle(a,now);settle(partner,now);return;}
   }
   if(a.mode==='flee'&&Math.hypot(a.tx-a.x,a.ty-a.y)<20*unit)[a.tx,a.ty]=farPoint(a,partner);
   if(a.mode==='visit'&&partner&&Math.hypot(a.tx-a.x,a.ty-a.y)<10*unit){
    if(Math.hypot(partner.x-a.x,partner.y-a.y)<130*unit*depthScale(partner.y/unit)&&partner.mode!=='chase'&&partner.mode!=='flee'&&(!partner.own||ownAvailable())){a.bowUntil=now+800;partner.bowUntil=Math.max(partner.bowUntil,now+1000);a.sniffUntil=now+2400;partner.sniffUntil=Math.max(partner.sniffUntil,now+2400);face(a,partner);greetings++;canvas.dataset.greetings=String(greetings);
      if(partner.own||a.own){canvas.dataset.greetedOwn='true';creditEncounter(a,partner,now);}}
    settle(a,now);return;
   }
   if(a.mode==='walkto'&&Math.hypot(a.tx-a.x,a.ty-a.y)<10*unit){
    const me=personalityOf(a.artId),then=a.then||'sit';a.mode=then;a.then=null;
    if(then==='feed')a.side=-1; // face the bowl, to his right
    a.until=now+(then==='feed'?5000+Math.random()*3000:(10000+Math.random()*12000)*me.linger);return;
   }
   if(now<a.until)return;
   if(a.mode==='chase'||a.mode==='flee'){if(partner&&partner.partner===a.id)settle(partner,now);}
   choose(a,now);
  };
  let ambientZoom=props.zoom,lastIntentKey='',lastIntentAt=-Infinity,lastPawsJson='';
  let frames=0;const animate=(now:number)=>{frame=requestAnimationFrame(animate);if(document.visibilityState!=='visible'){last=0;blur();return;}
   let active=keys.size>0||pointers.size>0;if(!active)for(const a of actors.values())if(a.speed>.5||Math.hypot(a.tx-a.x,a.ty-a.y)>2||now<a.petUntil||now<a.sniffUntil||now<a.bowUntil){active=true;break;}
   const targetFps=reduced.matches?6:active?60:30;canvas.dataset.targetFps=String(targetFps);
   if(!frameDue(now,last,targetFps))return;const dt=last?Math.min(reduced.matches?.2:.08,(now-last)/1000):1/60; // reduced motion draws about six times a second
   last=now;
   if(pendingResize)resize();{const tall=height>width*1.15;roamX=tall?210:400;roamTop=-240;roamBottom=tall?620:380;}const p=latest.current;if(p.focusId!==propFocus){propFocus=p.focusId;focus=propFocus&&actors.has(propFocus)?propFocus:ownId;}zoom=Math.max(.85,Math.min(1.5,p.zoom));
   const own=actors.get(ownId)!,resting=!!p.petState?.sleep.asleep||!!p.petState?.sick;
   let dx=0,dy=0;if(!resting){if(keys.has('a')||keys.has('arrowleft'))dx--;if(keys.has('d')||keys.has('arrowright'))dx++;if(keys.has('w')||keys.has('arrowup'))dy--;if(keys.has('s')||keys.has('arrowdown'))dy++;}if(keys.size&&!dx&&!dy)stopKeyboard();if(dx||dy){own.tx=Math.max(-420*unit,Math.min(420*unit,own.x+dx*50));own.ty=Math.max(-280*unit,Math.min(400*unit,own.y+dy*50));}
   // PERSONAL SPACE: two dogs that are not playing together never stand on
   // top of each other. The one that is free to move steps aside, by walking.
   const placed=[...actors.values()].filter(a=>a.raster);
   for(let i=0;i<placed.length;i++)for(let j=i+1;j<placed.length;j++){
    const a=placed[i],b=placed[j];if((a.partner===b.id||b.partner===a.id)&&(a.mode==='chase'||a.mode==='flee'||a.mode==='visit'||b.mode==='visit'))continue;
    // Different elevations never press on each other: a dog up in a canopy
    // is not occupying the same ground as a dog on the lawn.
    if((a.onCanopy!==null)!==(b.onCanopy!==null))continue;
    const gx=b.x-a.x,gy=(b.y-a.y)*1.8,d=Math.hypot(gx,gy),min=(a.w+b.w)*.42;if(d>=min)continue;
    const nx=d>.01?gx/d:1,ny=d>.01?gy/d:0;
    // Even a dog that is sniffing or lying down is eased apart a little;
    // only a dog you are steering (or one asleep at home) holds its ground.
    const slides=(c:Actor)=>!c.remote&&(!c.own||ownFree());
    const sa=slides(a),sb=slides(b),share=sa&&sb?.5:1,push=(min-d)*Math.min(1,dt*4);
    if(sa){a.x=clampX(a.x-nx*push*share);a.y=clampY(a.y-ny*push*share*.55);}
    if(sb){b.x=clampX(b.x+nx*push*share);b.y=clampY(b.y+ny*push*share*.55);}
    const free=(c:Actor)=>slides(c)&&!still(c.mode)&&c.mode!=='chase'&&c.mode!=='flee'&&c.mode!=='walkto'&&Math.hypot(c.tx-c.x,c.ty-c.y)<3;
    const mover=free(b)?b:free(a)?a:null;if(!mover)continue;
    const sign=mover===b?1:-1,gap=min-d+18*unit;
    mover.tx=clampX(mover.x+sign*nx*gap);mover.ty=clampY(mover.y+sign*ny*gap*.6);
   }
   for(const a of actors.values()){
    if(!reduced.matches&&!a.remote&&(!a.own||ownFree()||a.mode==='chase'))behave(a,now);
    else if(a.own&&a.mode!=='wander')settle(a,now);
    if(a.own&&p.ambient&&!manualSteering&&hungry()&&!resting){a.tx=a.x;a.ty=a.y;}
    const distance=Math.hypot(a.tx-a.x,a.ty-a.y),moving=distance>2&&(a.own||!reduced.matches)&&!(a.own&&resting)&&now>a.petUntil&&now>a.sniffUntil&&now>a.bowUntil&&!still(a.mode);
    const desiredHeading=moving?Math.atan2(a.ty-a.y,a.tx-a.x):a.heading;
    const error=Math.atan2(Math.sin(desiredHeading-a.heading),Math.cos(desiredHeading-a.heading));
    a.heading=turnAngle(a.heading,desiredHeading,Math.min(dt*4.4,Math.abs(error)*(1-Math.exp(-dt*12))));
    const playSpeed=a.mode==='chase'?104:a.mode==='flee'?96:a.mode==='visit'||a.mode==='walkto'?52:null;
    // Leave keyboard steering direct. For a destination, shorten the final
    // steps so the body arrives with the feet instead of hitting a hard stop.
    const arrival=dx||dy?1:.28+.72*smooth01(2,32*unit,distance);
    const wantedSpeed=moving?(playSpeed??(a.own?(p.ambient&&!manualSteering&&!dx&&!dy?40:distance>100*unit||dx||dy?78:58):30))*unit*Math.min(1.08,PLAY_PERSONALITIES[a.artId]?.pace??1)*Math.max(0,Math.cos(error))*arrival*(a.turning?.25:1):0;
    a.speed+=(wantedSpeed-a.speed)*(1-Math.exp(-dt*(moving?7:11)));
    if(!moving&&(now<a.petUntil||now<a.sniffUntil||now<a.bowUntil||still(a.mode)||(a.own&&resting)))a.speed=0;
    const step=moving?Math.min(distance,a.speed*depthScale(a.y/unit)*dt):0;let traveled=0;
    if(step>.001){const oldX=a.x,oldY=a.y;let nx=a.x+Math.cos(a.heading)*step,ny=a.y+Math.sin(a.heading)*step;const px=(nx/unit+275)/180,py=(ny/unit-90)/115,d=Math.hypot(px,py);if(d<1){nx=(-275+px/Math.max(d,.001)*180)*unit;ny=(90+py/Math.max(d,.001)*115)*unit;}a.x=nx;a.y=ny;traveled=Math.hypot(a.x-oldX,a.y-oldY);a.stride+=traveled/a.strideSize;if(traveled<.01){a.tx=a.x;a.ty=a.y;a.speed=0;}a.hasWalked=true;if(a.own&&manualSteering&&a.mode==='wander'&&traveled>.01)p.onWalk?.(traveled/unit/depthScale(oldY/unit),dt);}
    else if(a.blend>.01){const nearest=Math.round(a.stride*2)/2;a.stride+=(nearest-a.stride)*Math.min(1,dt*10);}
    a.blend+=((traveled>.01?1:0)-a.blend)*(1-Math.exp(-dt*10));
    // The heart acknowledges touch immediately. Let the existing stance
    // settle before switching to the still pet drawing.
    const leanIntoPet=now<a.petUntil&&a.motionFile&&(reduced.matches||a.blend<.34||a.pose!=='stand');
    const wantedPose:ArtPose=(a.own&&p.petState?.sleep.asleep)||(a.remote&&a.remoteAsleep)?'sleep':a.own&&p.petState?.sick?'sick':leanIntoPet?'pet':now<a.bowUntil?'bow':a.mode==='rest'?'down':a.mode==='nap'?'sleep':a.mode==='sit'?'sit':a.mode==='feed'?'feed':a.own&&p.ambient&&!manualSteering&&hungry()?'sit':'stand';
    // ONE TURNING DOG. Sitting, sniffing, bowing and being petted are all drawn from the
    // side, and walking toward or away is drawn from the front or back. He used to change
    // between them in a single frame: away from you, then suddenly side-on and sitting.
    // Now he turns to the side first, and turns out of it when he gets up.
    const wantsStill=wantedPose!=='stand'||now<=a.sniffUntil||(a.own&&resting);
    const canTurn=!!a.motionFile&&a.motionFrames.length===MOTION_LAYOUT.frames&&!reduced.matches;
    if(moving&&!wantsStill){
     const deep=Math.abs(Math.sin(desiredHeading))>(a.depth?.70:.84);
     if(deep!==a.depth&&now-a.depthAt>320){a.depth=deep;a.depthAt=now;}
     if(Math.abs(Math.cos(desiredHeading))>.2)a.side=Math.cos(desiredHeading)>0?-1:1;
    }
    const sideView=a.side>0?Math.PI:0;
    if(wantsStill){a.goal=sideView;a.depth=false;}
    else if(moving)a.goal=a.depth?(Math.sin(desiredHeading)>0?1:-1)*Math.PI/2:sideView;
    const gap=viewGap(a.view,a.goal);
    if(!canTurn)a.view=a.goal;
    else if(a.pose==='stand')a.view+=Math.sign(gap)*Math.min(dt*7,Math.abs(gap)*(1-Math.exp(-dt*16)));
    a.turning=canTurn&&Math.abs(viewGap(a.view,a.goal))>.1;
    if(a.turning)a.hasWalked=true;
    applyPose(a,a.turning?'stand':wantedPose);
    // Puppies and far dogs draw smaller; hit() gives any dog under 120px a 120px touch box.
    const growth=a.own&&p.petState?growthStage(p.petState):{scale:.62+.38*a.grown,progress:a.grown};
    // One-point perspective (parkDepth.ts): the same ground line that sizes the trees and props.
    const perspective=depthScale(a.y/unit);
        a.w=(a.own?166:142)*unit*growth.scale*perspective;
    const u=a.mesh.material.uniforms,petting=now<a.petUntil;
    // Each resting dog blinks on its own clock; moving atlas eyes are drawn
    // into their directional pose and must not inherit the standing-eye mask.
    if(now>a.nextBlink){a.blinkStarted=now;a.nextBlink=now+3200+Math.random()*4200;}
    const blinkPhase=(now-a.blinkStarted)/190;
    const animated=a.motionFile&&a.motionFrames.length===MOTION_LAYOUT.frames&&a.hasWalked&&a.pose==='stand'&&(a.turning||!(a.own&&resting)&&now>a.sniffUntil&&(a.blend>.08||a.depth||reduced.matches)); // standing side-on he is the still drawing, which blinks and wags
    u.blink.value=!animated&&!reduced.matches&&a.pose!=='sleep'&&blinkPhase>=0&&blinkPhase<1?Math.sin(blinkPhase*Math.PI):0;
    if(a.own)canvas.dataset.blink=u.blink.value.toFixed(3);
    let motionPoints:[number,number][]|null=null,contactFlags:boolean[]=[];
    if(animated){
     const wasWalk=a.motionFrame>=0&&(a.motionFrame<48||a.motionFrame>=80);
     const traveling=a.blend>(wasWalk?.08:.15)&&!reduced.matches&&!a.turning;
     const side=traveling&&!a.depth,depth=traveling&&a.depth;
     let running=side&&(a.mode==='chase'||a.mode==='flee'?a.speed>58*unit:a.speed>(a.motionFrame>=0&&a.motionFrame<32?78:92)*unit);
     // He commits to a gait. Chasing dogs used to flicker run-turn-run within
     // a sixth of a second as the target moved, and each flicker was a new drawing.
     if(side&&(a.gait==='run'||a.gait==='walk')&&now-a.gaitAt<320)running=a.gait==='run';
     const gaitNow=side?running?'run':'walk':depth?'depth':'turn';
     if(gaitNow!==a.gait){
      // He breaks into a run with his legs gathered: the run drawing nearest to the one he leaves.
      if(gaitNow==='run')a.stride=Math.floor(a.stride)+GATHERED;
      a.gait=gaitNow;a.gaitAt=now;
     }
     const turnView=(((Math.PI-a.view)/(Math.PI*2))%1+1)%1*32,turned=motionPlace(a.motionFile!,turnView,step=>turnTile(a.motionFile!,step)),map=a.motionMap;
     const place=map?side?motionPlace(a.motionFile!,a.stride*32,running?step=>((step%32)+32)%32:walkIndex):depth?Math.sin(a.view)>0?motionPlace(a.motionFile!,a.stride*towardFrames(a.motionFile!),step=>towardTile(a.motionFile!,step)):motionPlace(a.motionFile!,a.stride*16,step=>96+((step%16)+16)%16):turned:null;
     const index=place?place.index:side?(running?Math.floor(a.stride*32)%32:walkIndex(Math.floor(a.stride*32))):depth?(Math.sin(a.view)>0?80:96)+Math.floor(a.stride*16)%16:turned.part<.5?turned.index:turned.next;
     a.place=place;a.shownTile=place&&place.part>.5?place.next:index;
     a.motionFrame=index;a.raster=a.motionFrames[index];a.facing=side&&Math.cos(a.view)>0?-1:1;
     const from=place?placeRig(a.motionFile!,place):sourceRig(a.motionFile!,index),gait=gaitRig(from,a.stride,0,a.heading,index===56||index===72,a.w/standWidth(a));
     // IN-BETWEENS: a walk has 32 drawings (16 authored, 16 RIFE in-betweens), about 16 a second. Between two drawings the
     // legs are warped from this drawing's joints toward the next one's, so the stride
     // moves every frame instead of in stop-motion steps.
     {const walking=side&&!running,cycle=side?32:depth?16:0,strideEase=smooth01(.06,.56,a.blend);if(cycle){const f=a.stride*cycle,t=(f-Math.floor(f))*strideEase,base=index-(Math.floor(f)%cycle),next=place?from:sourceRig(a.motionFile!,walking?walkIndex(Math.floor(f)+1):base+(Math.floor(f)+1)%cycle),standRig=sourceRig(a.motionFile!,48+Math.round(turnView)%32);for(let j=4;j<16;j++){const gx=from[j][0]+(next[j][0]-from[j][0])*t,gy=from[j][1]+(next[j][1]-from[j][1])*t;gait.points[j][0]=standRig[j][0]+(gx-standRig[j][0])*strideEase;gait.points[j][1]=standRig[j][1]+(gy-standRig[j][1])*strideEase;}}}
     if(side&&!running)registerWalkStance(a.motionFile!,a.stride*32,gait.points,smooth01(.06,.56,a.blend));
     a.strideSize=(running?.46:WALK_STRIDE_RATIO)*(a.own?166:142)*unit*growth.scale/standWidth(a)*gaitFit(a.motionFile!,index);motionPoints=gait.points;contactFlags=frameArt(a.motionFile!,index).feet.map(point=>point[1]>.883);
     u.running.value=running?1:0;u.runNeck.value.set(...runNeckFor(index));u.settling.value=!reduced.matches?Math.sin(smooth01(0,1,a.blend)*Math.PI)*.09:0;
     if(petting){motionPoints[0][0]+=.006;motionPoints[0][1]+=.003;}
     writeRig(u.strideFrom.value,u.strideTo.value,from,motionPoints);u.locomotion.value=1;u.morphAmount.value=0;
    }else{a.motionFrame=-1;a.facing=Math.cos(a.view)>0?-1:1;a.raster=a.poseRaster||a.raster;u.locomotion.value=0;u.running.value=0;u.settling.value=0;}
    const r=a.raster;if(r){u.art.value=r.texture;u.artTile.value.copy(r.tile||v4Tile);u.flowing.value=0;if(animated&&a.place)showPlace(u as never,a.place,a.motionMap);}
    u.profile.value.set(a.artId==='mali-2022'?1.08:a.artId==='paolo-pug'?1.05:1,a.artId==='mali-2022'&&a.pose==='stand'?.65:0);u.morphAmount.value=0;u.time.value=reduced.matches?0:now/1000+a.phase;u.reduced.value=reduced.matches?1:0;u.puppy.value=1-growth.progress;
    u.motion.value.lerp(v4a.set(petting?1:0,moving?1:0,0,0),1-Math.exp(-dt*7));u.more.value.lerp(v4a.set(0,now<a.sniffUntil?1:0,a.own&&p.petState?.sick?1:0,0),1-Math.exp(-dt*5));
    const personality=PLAY_PERSONALITIES[a.artId]||PLAY_PERSONALITIES['expo-2021'];u.fun.value.set(petting?personality.wag*.65:0,0,!moving&&(now+a.phase*1000)%12000<2200?.4:0,personality.pace);if(a.own&&p.petState)u.temperament.value.lerp(v4a.set(p.petState.trust/100,p.petState.arousal/100,1-p.petState.needs.energy/100,1-p.petState.needs.hunger/100),1-Math.exp(-dt*4));
    // Park tails spool like stage tails: quick to speed up, slow to settle.
    const wagTarget=u.motion.value.x>.1||u.fun.value.x>.05?13:3+u.temperament.value.y*5;
    u.wagT.value+=(wagTarget-u.wagT.value)*(1-Math.exp(-dt*(wagTarget>u.wagT.value?9:1.8)));
    // Trees are solid trunks on the lawn, not elevated platforms: dogs walk
    // behind a tree's trunk base (drawn behind the foreground tree overlay),
    // never on top of its leaves.
    const on=null;a.onCanopy=on;
    a.mesh.renderOrder=on?CANOPY_RENDER_ORDER:Math.round(a.y+1000);if(r){const size=(a.motionFile?a.w/standWidth(a):a.w/(r.right-r.left))*(animated?gaitFit(a.motionFile!,a.motionFrame):1),tall=size*(r.bottom-r.top);a.h=a.h?a.h+(tall-a.h)*(1-Math.exp(-dt*12)):tall;a.mesh.scale.set(a.facing*size/2,size/2,1);a.mesh.position.set(a.x-(a.motionFile?0:((r.left+r.right)/2-.5)*size*a.facing),-a.y+(r.bottom-.5)*size,0);a.mesh.updateMatrixWorld();
     a.bridge.draw(u as never,a.mesh,animated?atlasDrawing(a.artId,a.motionFile!,a.shownTile,r.texture,r.shape):{key:a.motionFile?a.pose:'one',art:r.texture,tile:[1,1,0,0],shape:r.shape,face:a.motionFile?poseFace(a.artId,a.pose):null},now,!reduced.matches,animated?220:360);
     for(let i=0;i<4;i++){const point=motionPoints?.[12+i];attr(a.contacts[i],'cx',String(a.x+(point?point[0]-.5:0)*size*a.facing));attr(a.contacts[i],'cy',String(a.y+(point?point[1]-MOTION_FLOOR:0)*size+1));attr(a.contacts[i],'rx',String(4*unit*perspective));attr(a.contacts[i],'ry',String(1.6*unit*perspective));attr(a.contacts[i],'opacity',!on&&point&&contactFlags[i]&&a.blend>.2?'.18':'0');}
    }
    if(a.own){const pawsJson=JSON.stringify(a.contacts.map(dot=>[Number(dot.getAttribute('cx')),Number(dot.getAttribute('cy')),dot.getAttribute('opacity')==='.18']));if(pawsJson!==lastPawsJson){lastPawsJson=pawsJson;canvas.dataset.paws=pawsJson;}canvas.dataset.gaitBlend=String(a.blend);}
    attr(a.shadow,'cx',String(a.x));attr(a.shadow,'cy',String(a.y+2));attr(a.shadow,'rx',String(a.w*.33));attr(a.shadow,'ry',String(6*unit*perspective));attr(a.shadow,'opacity',on&&a.raster?'0':(a.raster?'.12':'0'));
    attr(a.shadow,'data-selected',String(a.id===focus));
    attr(a.heart,'transform',`translate(${a.x} ${a.y-a.h-14*perspective-(reduced.matches?0:(2200-Math.max(0,a.petUntil-now))*.014)}) scale(${unit*perspective})`);attr(a.heart,'opacity',petting?'1':'0');
    if(a.bubble){attr(a.bubble,'transform',`translate(${a.x+a.w*.3} ${a.y-a.h-30*unit*perspective}) scale(${unit*perspective})`);attr(a.bubble,'opacity',(a.remote?a.remoteHungry&&!a.remoteAsleep:hungry()&&!resting)&&a.raster?'1':'0');}
   }
   for(const prop of fgProps){
    let behind=false,front=false;
    for(const a of actors.values()){
     if(!a.raster||a.onCanopy!==null)continue;
     const ax=a.x/unit,ay=a.y/unit,hw=(a.w/unit)*.42,top=ay-a.h/unit;
     if(ax+hw<=prop.left||ax-hw>=prop.right||top>=prop.groundY||ay<=prop.topY)continue;
     if(ay<prop.groundY)behind=true;else front=true;
    }
    attr(prop.el,'opacity',behind&&!front?'1':'0');
   }
   // LIVE: tell friends' screens what your dog decided, not where every frame
   // is. A new message only when the goal moves 20 units or the activity
   // changes, at most every 0.7 s.
   if(manualSteering&&!keys.size&&!pointers.size&&now>=own.petUntil&&Math.hypot(own.tx-own.x,own.ty-own.y)<=2&&own.speed<2)manualSteering=false;
   if(p.onIntent){const asleep=!!p.petState?.sleep.asleep,h=hungry(),key=`${Math.round(own.tx/unit/20)}|${Math.round(own.ty/unit/20)}|${own.mode}|${h}|${asleep}`;
    if(key!==lastIntentKey&&now-lastIntentAt>700){lastIntentKey=key;lastIntentAt=now;p.onIntent({x:own.tx/unit,y:own.ty/unit,mode:own.mode,hungry:h,asleep});}}
   const target=actors.get(focus)||own;
   if(p.ambient){
    // WATCH FROM AFAR: frame the whole pack and drift slowly as they move.
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const a of actors.values())if(a.raster){minX=Math.min(minX,a.x-a.w*.6);maxX=Math.max(maxX,a.x+a.w*.6);minY=Math.min(minY,a.y-a.h);maxY=Math.max(maxY,a.y+24*unit);}
    if(minX<Infinity){const fit=Math.max(.4,Math.min(.95,Math.min(width/(maxX-minX+160*unit),height/(maxY-minY+140*unit))));
     const slow=reduced.matches?1:1-Math.exp(-dt*.7);ambientZoom+=(fit-ambientZoom)*slow;zoom=ambientZoom;cx+=((minX+maxX)/2-cx)*slow;cy+=((minY+maxY)/2-cy)*slow;}
   }else{
   ambientZoom=zoom;
   // Keep the opening pack framed in rails narrower than the 390px phone layout.
   zoom*=Math.min(1,width/380);
   zoom=Math.min(zoom,Math.max(.85,(height-72)/Math.max(1,target.h)));
   const halfView=height/(2*zoom),wantedY=Math.max(target.y-halfView+45/zoom,Math.min(target.y-65*unit,target.y-target.h+halfView-18/zoom));
   const ease=reduced.matches?1:1-Math.exp(-dt*6);cx+=(target.x-cx)*ease;cy+=(wantedY-cy)*ease;
   }
   camera.left=cx-width/(2*zoom);camera.right=cx+width/(2*zoom);camera.top=-cy+height/(2*zoom);camera.bottom=-cy-height/(2*zoom);camera.updateProjectionMatrix();attr(scenery,'viewBox',`${cx-width/(2*zoom)} ${cy-height/(2*zoom)} ${width/zoom} ${height/zoom}`);attr(overlay,'viewBox',scenery.getAttribute('viewBox')!);
   let visible=0;for(const a of actors.values())if(a.raster){const x=(a.x-cx)*zoom+width/2,y=(a.y-a.h/2-cy)*zoom+height/2;if(x>a.w*zoom*.3&&x<width-a.w*zoom*.3&&y>a.h*zoom*.25&&y<height-a.h*zoom*.25)visible++;}
   const near=[...actors.values()].find(a=>!a.own&&canPlay(a)&&Math.hypot(a.x-own.x,a.y-own.y)<86*unit);
   if(near&&ownAvailable()&&now-lastSocial>30000){
    near.sniffUntil=own.sniffUntil=now+2200;face(own,near);creditEncounter(own,near,now);
   }
   // Reserve space for ground actions first, then the selected dog's name.
   // Work in world units so these tests follow the same camera as the artwork.
   const left=cx-width/(2*zoom),right=cx+width/(2*zoom);
   const top=cy-height/(2*zoom),bottom=cy+height/(2*zoom);
   const occupied:Box[]=[...furniture];
   for(const a of actors.values())if(a.raster&&a.w>0){
    occupied.push({left:a.x-a.w/2,right:a.x+a.w/2,top:a.y-a.h,bottom:a.y});
   }
   const clear=(box:Box)=>box.left>=left&&box.right<=right&&box.top>=top&&box.bottom<=bottom&&
     !occupied.some(other=>overlaps(box,other));
   const mess=(p.petState?.poopCount??0)+(p.petState?.life?.peeCount??0);
   if(mess&&(!messSite||mess>messSite.count))messSite={x:own.x+own.w*.5,y:own.y+28*unit,count:mess};
   if(!mess)messSite=null;
   attr(waste,'visibility',messSite?'visible':'hidden');
   attr(waste,'data-kind',(p.petState?.poopCount??0)>0?'poop':'pee');
   if(messSite){
    attr(waste,'x',String(messSite.x-17*unit));
    attr(waste,'y',String(messSite.y-17*unit));
   }
   let marker:Box|undefined;
   if(messSite&&p.onClean){
    const radius=22/zoom,spacing=50/zoom;
    const {x,y}=messSite;
    const candidates=[[x,y],[x+spacing,y],[x-spacing,y],[x,y+spacing],[x,y+spacing*2],
      [right-radius-4,bottom-radius-4],[left+radius+4,bottom-radius-4]];
    for(const [mx,my] of candidates){
     const box={left:mx-radius,right:mx+radius,top:my-radius,bottom:my+radius};
     if(!clear(box))continue;
     marker=box;
     attr(cleanup,'data-offset',String(mx!==x||my!==y));
     cleanup.style.left=`${(mx-left)*zoom}px`;
     cleanup.style.top=`${(my-top)*zoom}px`;
     occupied.push(box);
     break;
    }
   }
   cleanup.hidden=!marker;
   for(const a of [target,...actors.values()].filter((a,index)=>index===0||a!==target)){
    if(!a.raster){attr(a.label,'opacity','0');continue;}
    let metrics=labelMetrics.get(a.label);
    if(!metrics){
     const bounds=a.label.getBBox();
     metrics=new DOMRect(bounds.x-Number(a.label.getAttribute('x')),bounds.y-Number(a.label.getAttribute('y')),bounds.width,bounds.height);
     labelMetrics.set(a.label,metrics);
    }
    const below=a.y+17*unit;
    const above=a.y-a.h-metrics.bottom-6*unit;
    let placed=false;
    const shift=Math.min(a.w*.25,30*unit);
    const labelSpots=[[a.x,below],[a.x,above],[a.x+shift,below],[a.x-shift,below],[a.x+shift,above],[a.x-shift,above]];

    for(const [x,baseline] of labelSpots){
     const box={left:x+metrics.x-3,right:x+metrics.right+3,top:baseline+metrics.top-2,bottom:baseline+metrics.bottom+2};
     if(!clear(box))continue;
     attr(a.label,'x',String(x));attr(a.label,'y',String(baseline));
     occupied.push(box);placed=true;break;
    }
    attr(a.label,'opacity',placed?'1':'0');
   }

   renderer.render(scene,camera);canvas.dataset.frames=String(++frames);canvas.dataset.motionReady=String(own.motionFrames.length===MOTION_LAYOUT.frames);canvas.dataset.motionFrame=String(own.motionFrame);canvas.dataset.motionMap=String(!!own.motionMap);canvas.dataset.motionPart=String(own.place?.part??0);canvas.dataset.heading=String(own.heading);canvas.dataset.stride=String(own.stride);canvas.dataset.speed=String(own.speed);canvas.dataset.contacts=String(own.contacts.filter(c=>c.getAttribute('opacity')==='.18').length);canvas.dataset.focusX=String((target.x-cx)*zoom+width/2);canvas.dataset.focusY=String((target.y-target.h/2-cy)*zoom+height/2);canvas.dataset.focusWidth=String(target.w*zoom);canvas.dataset.focusHeight=String(target.h*zoom);canvas.dataset.zoom=zoom.toFixed(3);canvas.dataset.dogX=String((own.x-cx)*zoom+width/2);canvas.dataset.dogY=String((own.y-own.h/2-cy)*zoom+height/2);canvas.dataset.dogWidth=String(own.w*zoom);canvas.dataset.dogHeight=String(own.h*zoom);canvas.dataset.dogWorldX=String(own.x);canvas.dataset.dogWorldY=String(own.y);canvas.dataset.visibleDogs=String(visible);canvas.dataset.artPose=own.pose;canvas.dataset.artSource=own.mesh.material.uniforms.art.value?.userData.asset||'';canvas.dataset.dogCount=String(actors.size);canvas.dataset.smallestDogWidth=String(Math.min(...[...actors.values()].map(a=>a.w*zoom)));if(frames%10===0)canvas.dataset.dogBoxes=JSON.stringify([...actors.values()].filter(a=>a.raster).map(a=>({id:a.id,x:Math.round((a.x-cx)*zoom+width/2),y:Math.round((a.y-cy)*zoom+height/2),w:Math.round(a.w*zoom),h:Math.round(a.h*zoom),pet:now<a.petUntil})));canvas.dataset.petDog=focus;canvas.dataset.lastPet=String(lastPet);canvas.dataset.drawCalls=String(renderer.info.render.calls);canvas.dataset.triangles=String(renderer.info.render.triangles);canvas.dataset.ownCanopy=String(own.onCanopy??'');
  };frame=requestAnimationFrame(animate);
  return()=>{disposed=true;motionRequests.abort();for(const a of actors.values())a.motionMap?.dispose();cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);canvas.removeEventListener('webglcontextlost',contextLost);canvas.removeEventListener('webglcontextrestored',contextRestored);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('wheel',wheel);actors.forEach(a=>a.mesh.material.dispose());geometry.dispose();rasters.forEach(p=>p.then(r=>{r.texture.dispose();r.shape.dispose();}).catch(()=>{}));renderer.dispose();cleanup.remove();canvas.remove();scenery.remove();overlay.remove();};
 },[props.dogId,props.name,props.appearance.avatarConfig.pattern,props.appearance.avatarConfig.baseColor,props.appearance.avatarConfig.secondaryColor,props.appearance.avatarConfig.maskColor,props.appearance.avatarConfig.customModelUrl]);
 return <div ref={mount} className="illustrated-park" aria-label="Illustrated dog park" aria-busy={!ready}>{!ready&&<p data-workspace-loading="true" className="park-loading" role="status">Opening the garden…</p>}</div>;
}
