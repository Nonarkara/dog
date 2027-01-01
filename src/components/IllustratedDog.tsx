import {loadMotionAtlas,loadMotionMap,readMotionFile,prepareSheet} from '../utils/motionAtlas';
import {PoseBridge,BRIDGE_FRAGMENT,bridgeUniforms,showPlace,shapeField,prepareParkShape,atlasDrawing,poseFace,gaitFit} from './poseBridge';
import {PARK_VERTEX,frameDue,GATHERED,poseSettling,smooth01,MOTION_LAYOUT,MOTION_FLOOR,WALK_STRIDE_RATIO,walkIndex,motionPlace,turnTile,towardTile,towardFrames,hasFlow,placeRig,unwarpMotionPoint,motionTouchPart,runNeckFor,frameArt,sourceRig,registerWalkStance,writeRig,type MotionArtName,type MotionPlace} from './parkMotion';
import {nextStep} from '../domain/nextStep';
import {growthStage} from '../domain/growth';
import {chooseBehaviour,type DogBehaviour,type Starts} from './dogBehaviour';
import {fetchLearned,touchPart,TOUCH_PREFERENCES,type TouchPart} from '../domain/companionGame';
import {nextTeachable,isLearned} from '../domain/capture';
import {BEHAVIOURS,type BehaviourName} from '../domain/types';
import React, { useEffect, useRef, useState } from 'react';
import {createPortal} from 'react-dom';
import * as THREE from 'three';
import type { DogProfile } from '../types/dog';
import type { PetState } from '../domain/types';
import { dailyLife, dailyMood } from '../domain/dailyLife';
import { sickCause, type Interaction, type PetReply } from '../domain/pet';
import type { AvatarPose, AvatarInteractionTrigger } from './DogAvatar3D';
import { artPoseFor, landmarksFor, poseAnchors, type ArtPose } from './illustratedRig';
import {Hand,Heart,Music2,Wind,Bone,ChevronsDown,Moon,Thermometer,Droplets,Footprints,Utensils,Battery,Broom,RotateCw,Shapes,House,X} from 'lucide-react';
import {TreatGame} from './TreatGame';
import {PLAY_PERSONALITIES,type Trick} from './dogPlay';
import { sound } from '../utils/proceduralAudio';
import {trainingMotion,type PerformanceProps} from './trainingMotion';
import {clockMinutes,floorReach,homeProps,homeScene,isHome,keepsakeWall,HOMES,type HomeId} from './homeScenes';
import {daylight} from '../domain/daylight';

interface Props extends PerformanceProps {
  controlsHost?: HTMLElement|null;
  carePending?: boolean;
  cupsRequest?: number;
  /** What he has started by himself; the care panel is told the same. */
  starts?: Starts;
  dog: DogProfile; petState: PetState; pose?: AvatarPose;
  interactionTrigger: AvatarInteractionTrigger; onInteractionEnd?: () => void;
  onCare?: (action: Interaction) => void;
  onBed?: () => void;
  /** Play visits every room. Own a dog uses the same picker; locked rooms preview until bought. */
  onRoom?: (home:HomeId) => void;
  onFetchIntro?: (open:boolean) => void;
  /** Labels for the stage picker. Own a dog adds the coin price on a locked room. */
  roomChoices?: {id:HomeId;label:string}[];
  onTeachFetch?:(behaviour:BehaviourName)=>void;
  onPet?: (part?:TouchPart) => Promise<PetReply|undefined>; onClean?: () => void; onMiniGameComplete?: (won: boolean,kind?:'catch'|'find-treat') => void;
  fallback: React.ReactNode;
}
import {illustrationFor} from '../data/dogIllustrations';
export {ILLUSTRATIONS} from '../data/dogIllustrations';

// A textured 2D skin, articulated on a fine mesh. The artwork stays one coherent
// character per authored pose; motion between display frames comes from the rig.
export {VERTEX,FRAGMENT} from './illustrationShaders';

/**
 * Reuse temporary vectors across the synchronous render callbacks rather than
 * allocate them for every channel on every frame.
 */
const v4a=new THREE.Vector4(),v4b=new THREE.Vector4(),v2a=new THREE.Vector2();

/** Walking pace in world units per second, and the same for a trot. */
const PACE_WALK=0.48,PACE_TROT=0.78;
/** How long a turn takes. The authored pivot frames cover the whole turn. */
// He lifts his nose and crouches for this long before he bolts.
const GATHER_MS=180;
const TURN_MS=640,REST_MS=900;
const APPROACH_SECONDS=1.8;
// A quarter turn is eight drawings. Spread over the half turn's 640 ms each one sat still for 80 ms.
const QUARTER_TURN=.34;
/** On a narrow stage he turns, walks this long to the back of the room, and turns side-on to stroll there. */
const STEP_BACK_SECONDS=1.5;
/** Unhurried (4 November): one there-and-back for most dogs, half a lap more for the quick one. */
const ZOOM_HALF_LAPS=(pace:number)=>pace>=1?3:2;
/** Each end of a lap is an authored turn; the straight between them is the gallop. */
const TURN_EDGE=.35,RUN_EDGE=Math.sqrt(1-TURN_EDGE*TURN_EDGE);
/** Behaviours with no visible motion beyond breathing: thirty frames is enough. */
const STILL_BEHAVIOURS=['watching','looking','sitting','resting','sighing'];

export function IllustratedDog(props: Props) {
  const url=illustrationFor(props.dog);
  if(!url)return <>{props.fallback}</>;
  return <IllustratedStage key={props.dog.id+url} {...props} url={url}/>;
}

function IllustratedStage(props: Props & {url:string}) {
  const { dog, fallback, url } = props;
  const dock=(node:React.ReactNode)=>props.controlsHost?createPortal(node,props.controlsHost):node;
  const mount = useRef<HTMLDivElement>(null);
  const pawTarget=useRef<HTMLButtonElement>(null);
  const latest = useRef(props); latest.current = props;
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [motionReady,setMotionReady]=useState(false);
  /* The tricks start CLOSED, on every screen.
     On a wide stage they used to open by themselves, and seven icons stood
     over the picture like a strip left on the floor. The dog is the hero:
     the tricks belong under him or at his edge, not over the room. The
     first-use guide is already waiting for the click that opens them, so
     nothing is hidden that the owner was going to be shown anyway. */
  const [toysOpen,setToysOpen]=useState(false);
  const [game, setGame] = useState<{round:number; score:number; target:'left'|'right'; busy:boolean; result:string}|null>(null);
  const gameRef=useRef(game); gameRef.current=game;
  const gameTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const leap=useRef({direction:0,started:0});
  const reaction=useRef({petUntil:0,lastPet:-Infinity,aimX:0,aimY:0,pets:0});
  const readyRef=useRef(ready);readyRef.current=ready;
  const personality=PLAY_PERSONALITIES[dog.id]||PLAY_PERSONALITIES['expo-2021'];
  const fun=useRef<{kind:Trick;started:number;until:number}|null>(null);
  const [trick,setTrick]=useState<typeof fun.current>(null);
  const [highFiveReady,setHighFiveReady]=useState(false);
  const funTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const cheerTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const [cheer,setCheer]=useState<{id:number;text:string}|null>(null);
  const [fetchConfused,setFetchConfused]=useState(false);
  useEffect(()=>{props.onFetchIntro?.(fetchConfused);return()=>props.onFetchIntro?.(false);},[fetchConfused]);
  /** THE PROMISE THE BUTTON MAKES. Fetch opens only after sit, down, paw and
      come are taught, so the gate names the word the reader can teach NEXT
      and opens exactly that — a "Teach fetch" button that quietly landed on
      sit was a promise the product could not keep. */
  const teachNext=nextTeachable(props.petState);
  const teachLabel=BEHAVIOURS.find(b=>b.name===teachNext)?.label??teachNext;
  const [touchMessage,setTouchMessage]=useState('');
  const touchTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const touchRef=useRef('');
  const [ambient,setAmbient]=useState('watching');
  const [toileting,setToileting]=useState(false);
  const toiletUntil=useRef(0),lastPee=useRef(dailyLife(props.petState).lastPeedAt);
  const mood=dailyMood(props.petState),life=dailyLife(props.petState);
  useEffect(()=>{
    const at=life.lastPeedAt;
    if(at&&at!==lastPee.current&&Date.now()-at<20000&&!props.petState.sleep?.asleep&&!props.petState.sick){
      toiletUntil.current=performance.now()+3200;setToileting(true);stopFun();closeGame();closeFinding();clearCheer();
      const timer=setTimeout(()=>setToileting(false),3200);lastPee.current=at;return()=>clearTimeout(timer);
    }
    lastPee.current=at;
  },[life.lastPeedAt]);
  const [finding,setFinding]=useState(false);const findingRef=useRef(false);
  // A pet never cancels a wiggle, or the boop that the same cheek touch started; anything else it replaces.
  const boop=useRef(false);
  const petKeeps=()=>fun.current?.kind==='wiggle'||(fun.current?.kind==='tilt'&&boop.current);
  const stopFun=()=>{if(funTimer.current)clearTimeout(funTimer.current);fun.current=null;setTrick(null);};
  const clearCheer=()=>{if(cheerTimer.current)clearTimeout(cheerTimer.current);setCheer(null);};
  const showCheer=(text:string)=>{if(cheerTimer.current)clearTimeout(cheerTimer.current);setCheer({id:performance.now(),text});cheerTimer.current=setTimeout(()=>setCheer(null),2000);};
  const canPlay=()=>{const p=latest.current;return readyRef.current&&!p.petState.sick&&!p.petState.sleep?.asleep&&p.petState.calmSince===undefined&&(!p.pose||p.pose==='stand')&&!p.interactionTrigger&&p.petState.needs.energy>15;};
  const runTrick=(kind:Trick,fromGame=false,quiet=false)=>{
    const p=latest.current;if(!readyRef.current||p.petState.sick||p.petState.sleep?.asleep||p.pose&&p.pose!=='stand')return;
    if(!fromGame&&(!canPlay()||gameRef.current||findingRef.current))return;
    if(funTimer.current)clearTimeout(funTimer.current);if(!fromGame)setFetchConfused(false);
    const now=performance.now(),next={kind,started:now,until:now+(kind==='highfive'?8000:kind==='zoomies'||kind==='come'?4000:kind==='turn'?2000:kind==='stepback'?(STEP_BACK_SECONDS+2*QUARTER_TURN)*1000:kind==='away'?60000:kind==='back'?600:2400)};
    fun.current=next;setTrick(next);boop.current=false;
    const text=kind==='highfive'?'Tap my paw!':kind==='bow'?'Come on, let’s play!':kind==='zoomies'?(dog.id==='paolo-pug'?'Tiny pug zoomies!':'Zoomies!'):kind==='tilt'?'Did you say… treat?':kind==='come'?'Let me have a sniff!':kind==='turn'?'A little look around.':personality.greeting;
    if(!quiet&&!findingRef.current&&kind!=='away'&&kind!=='back'&&kind!=='stepback')showCheer(text);
    // The renderer may start the trick's clock late (he stands up first), so ask again at the end.
    const finish=()=>{const left=next.until-performance.now();if(left>8){funTimer.current=setTimeout(finish,left);return;}fun.current=null;setTrick(null);};
    funTimer.current=setTimeout(finish,next.until-now);
  };
  const highFive=()=>{
    if(!highFiveReady||fun.current?.kind!=='highfive'||performance.now()-fun.current.started<650)return;
    stopFun();runTrick('wiggle',true);pet('High five!');
  };
  const startFinding=()=>{if(!canPlay()||gameRef.current||findingRef.current)return;stopFun();setCheer(null);findingRef.current=true;setFinding(true);};
  const handledCups=useRef(props.cupsRequest);
  useEffect(()=>{
    if(props.cupsRequest===handledCups.current)return;
    handledCups.current=props.cupsRequest;
    if(canPlay())startFinding();
    else if(!findingRef.current)showCheer(`${dog.name} needs a break before playing.`);
  },[props.cupsRequest]);
  const closeFinding=()=>{findingRef.current=false;setFinding(false);};
  useEffect(()=>{setHighFiveReady(false);if(trick?.kind!=='highfive')return;const t=setTimeout(()=>setHighFiveReady(true),650);return()=>clearTimeout(t);},[trick]);
  useEffect(()=>()=>{if(funTimer.current)clearTimeout(funTimer.current);if(cheerTimer.current)clearTimeout(cheerTimer.current);},[]);

  useEffect(() => {
    const action=props.interactionTrigger;
    if(!action||!ready||failed)return;
    closeFinding();
    if(action!=='play')setFetchConfused(false);
    if(action==='settle'||action==='scold'||action==='rewardCalm')closeGame();
    if(action!=='pet'||!petKeeps())stopFun();
    if(action!=='pet')clearCheer();
    if(action==='pet'||action==='groom'||action==='communicate')sound.happyYip();
    if(action==='pet'){reaction.current.pets++;if(reaction.current.pets%3===0&&fun.current?.kind!=='wiggle')runTrick('wiggle',true);else if(!fun.current)showCheer(touchRef.current||`${dog.name} loves that!`);}
    if(action==='groom')showCheer('Fresh and fluffy!');
    if(action==='feed')sound.eatCrunch();
    if(action==='rewardCalm')sound.eatCrunch();
    if(action==='walk')sound.bark();
    if(action==='clean')sound.sweepClean();
    if(action==='medicine')sound.medicineChime();
    if(action==='play'){
      if(!fetchLearned(latest.current.petState)){runTrick('bow',true);setFetchConfused(true);reaction.current.aimX=.4;showCheer('A romp! The ball is a mystery for now.');sound.ballBounce();return;}
      setFetchConfused(false);
      if(gameTimer.current)clearTimeout(gameTimer.current);
      leap.current={direction:0,started:0};
      setGame({round:1,score:0,target:Math.random()<.5?'left':'right',busy:false,result:''});
      sound.ballBounce();
    }
    const timer=setTimeout(()=>latest.current.onInteractionEnd?.(),2200);
    return()=>clearTimeout(timer);
  },[props.interactionTrigger,ready,failed]);

  useEffect(()=>()=>{if(gameTimer.current)clearTimeout(gameTimer.current);},[]);

  const pet=async (message?:string,part?:TouchPart)=>{
    const now=performance.now();
    if(now-reaction.current.lastPet<=2300)return;
    reaction.current.lastPet=now;
    touchRef.current='';
    const reply=await latest.current.onPet?.(part);
    if(latest.current.dog.id!==dog.id||!mount.current||document.hidden||reply?.reaction!=='welcomed')return;
    if(fun.current&&!petKeeps())stopFun();
    const favorite=part===(TOUCH_PREFERENCES[dog.id]??'chest');
    reaction.current.petUntil=performance.now()+(favorite?2400:1800);
    if(part==='cheeks'){runTrick('tilt',true);boop.current=true;}
    const caption=message??reply.note;
    touchRef.current=caption;
    setTouchMessage(caption);
    if(touchTimer.current)clearTimeout(touchTimer.current);
    touchTimer.current=setTimeout(()=>setTouchMessage(''),2200);
    showCheer(part==='cheeks'?'Boop!':caption);
  };
  const closeGame=()=>{
    if(gameTimer.current)clearTimeout(gameTimer.current);
    gameRef.current=null;setGame(null);leap.current={direction:0,started:0};
  };
  useEffect(()=>{if(failed){closeGame();closeFinding();stopFun();}},[failed]);
  useEffect(()=>{if(props.petState.sick||props.petState.sleep?.asleep){setFetchConfused(false);closeGame();closeFinding();stopFun();clearCheer();}else if(props.pose&&props.pose!=='stand'){closeGame();closeFinding();stopFun();}},[props.petState.sick,props.petState.sleep?.asleep,props.pose]);
  const choose=(direction:'left'|'right')=>{
    const current=gameRef.current;if(!current||current.busy)return;
    const hit=current.target===direction,score=current.score+(hit?1:0);
    const next={...current,score,busy:true,result:hit?'Caught!':'Missed!'};
    gameRef.current=next;setGame(next);
    leap.current={direction:direction==='left'?-1:1,started:performance.now()};
    if(hit)sound.chimeSuccess();else sound.ballBounce();
    gameTimer.current=setTimeout(()=>{
      if(current.round===5){gameRef.current=null;setGame(null);latest.current.onMiniGameComplete?.(score>=3);}
      else{const round={round:current.round+1,score,target:Math.random()<.5?'left' as const:'right' as const,busy:false,result:''};gameRef.current=round;setGame(round);}
      leap.current={direction:0,started:0};
    },850);
  };

  useEffect(()=>{
    const container=mount.current;if(!container||!url||failed)return;
    let disposed=false,frame=0;
    const motionRequests=new AbortController();
    const textures=new Map<ArtPose,THREE.Texture>();
    let shownPose:ArtPose='stand',desiredPose:ArtPose='stand',poseChangedAt=-Infinity,transitionDuration=560,settleKind=0;
    let poseRun={id:0,settledAt:null as number|null,reported:false};
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});}catch{setFailed(true);return;}
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.setClearColor(0x000000,0);container.appendChild(renderer.domElement);
    const canvas=renderer.domElement;
    canvas.dataset.renderer='illustrated-2d';canvas.dataset.dog=dog.id;
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);camera.position.z=3;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const rig=landmarksFor(dog.id,'stand');
    const uniforms={...bridgeUniforms(),wagT:{value:5},phased:{value:1},phases:{value:new THREE.Vector2()},artTile:{value:new THREE.Vector4(1,1,0,0)},locomotion:{value:0},running:{value:0},runNeck:{value:new THREE.Vector2(.36,.72)},strideFrom:{value:Array.from({length:16},()=>new THREE.Vector2())},strideTo:{value:Array.from({length:16},()=>new THREE.Vector2())},puppy:{value:0},fun:{value:new THREE.Vector4(0,0,0,personality.pace)},morphFrom:{value:poseAnchors(dog.id,'stand').map(p=>new THREE.Vector2(...p))},morphTo:{value:poseAnchors(dog.id,'stand').map(p=>new THREE.Vector2(...p))},morphAmount:{value:0},opacity:{value:1},temperament:{value:new THREE.Vector4()},feet:{value:new THREE.Vector4(...rig.feet)},eyes:{value:new THREE.Vector4(...rig.eyes)},headPivot:{value:new THREE.Vector2(...rig.head)},tailPivot:{value:new THREE.Vector2(...rig.tail)},legStart:{value:rig.legStart},resting:{value:0},settling:{value:0},art:{value:null as THREE.Texture|null},time:{value:0},blink:{value:0},profile:{value:new THREE.Vector2(dog.id==='mali-2022'?1.08:dog.id==='paolo-pug'?1.05:1,dog.id==='mali-2022'?.65:0)},reduced:{value:reduced.matches?1:0},motion:{value:new THREE.Vector4()},lifeAct:{value:new THREE.Vector4()},more:{value:new THREE.Vector4()},gaze:{value:new THREE.Vector2()}};
    renderer.info.autoReset=false;
    const material=new THREE.ShaderMaterial({vertexShader:PARK_VERTEX,fragmentShader:BRIDGE_FRAGMENT,uniforms,transparent:true,depthTest:false,depthWrite:false});
    const geometry=new THREE.PlaneGeometry(2,2,80,80);// 12.8k triangles: the dissolve draws two skins at once, and the pair stays under the 35k budget.
    const floorGeometry=new THREE.CircleGeometry(1,48);
    const stageInk=getComputedStyle(container.closest('.cockpit')||container).getPropertyValue('--text-main').trim()||'#294434';
    const floorMaterial=new THREE.MeshBasicMaterial({color:stageInk,transparent:true,opacity:.08,depthWrite:false});
    const floor=new THREE.Mesh(floorGeometry,floorMaterial);floor.scale.set(.63,.045,1);floor.position.y=-.85;floor.renderOrder=0;scene.add(floor);
    const shapes=new Map<ArtPose,THREE.Texture>(),bridge=new PoseBridge();
    const skin=new THREE.Mesh(geometry,material);skin.renderOrder=2;scene.add(skin);
    const toyGeometry=new THREE.SphereGeometry(.055,10,8),toyMaterial=new THREE.MeshBasicMaterial({color:'#b37736',depthTest:false});
    const trainingToy=new THREE.Mesh(toyGeometry,toyMaterial);trainingToy.renderOrder=3;trainingToy.visible=false;scene.add(trainingToy);
    const setRig=(u:typeof uniforms,pose:ArtPose)=>{
      const r=landmarksFor(dog.id,pose);u.feet.value.set(...r.feet);u.eyes.value.set(...r.eyes);u.headPivot.value.set(...r.head);u.tailPivot.value.set(...r.tail);u.legStart.value=r.legStart;
      u.resting.value=['stand','sit','paw','pet','bow'].includes(pose)?0:1;
      u.profile.value.y=['stand','pet'].includes(pose)&&dog.id==='mali-2022'?.65:0;
    };
    // Rear paws render behind the torso when the skin folds into a seated pose.
    const index=geometry.getIndex()!,uv=geometry.getAttribute('uv');
    const cells:Array<{indices:number[];order:number}>=[];
    for(let i=0;i<index.count;i+=3){const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);const x=(uv.getX(a)+uv.getX(b)+uv.getX(c))/3,y=1-(uv.getY(a)+uv.getY(b)+uv.getY(c))/3;cells.push({indices:[a,b,c],order:y>.6&&x>.55?0:y>.6?2:1});}
    cells.sort((a,b)=>a.order-b.order);geometry.setIndex(cells.flatMap(c=>c.indices));
    let pixels:Uint8ClampedArray|null=null,imageW=0,imageH=0;
    const masks=new Map<ArtPose,{pixels:Uint8ClampedArray,w:number,h:number}>();
    const maskCanvas=document.createElement('canvas');maskCanvas.width=maskCanvas.height=192;
    const maskCtx=maskCanvas.getContext('2d',{willReadFrequently:true});
    const loader=new THREE.TextureLoader();
    let atlas:{texture:THREE.Texture;shape:THREE.Texture;map:THREE.Texture|null;alpha:Uint8ClampedArray;width:number;tile:number}|null=null,hitAtlasFrame=-1,shownTile=0,motionPhase=0,lastMotionX=0;
    // The widest the dog ever draws, measured once from the atlas. The floor
    // he stands on is fixed to that, so the clamp never moves from under his
    // feet and a stride always advances by the ground he truly covered.
    const artName=url.split('/').pop()!.replace('.webp','') as MotionArtName;
    // Metadata is already local: reserve the same drawing envelope before the
    // optional atlas arrives. A texture loading must never relocate the dog.
    const floorBox={half:0,top:1};
    for(let i=0;i<MOTION_LAYOUT.frames;i++){
      const ink=frameArt(artName,i).displayBox;
      floorBox.half=Math.max(floorBox.half,.5-ink[0],ink[0]+ink[2]-.5);
      floorBox.top=Math.min(floorBox.top,ink[1]);
    }
    // Limit fit once per gait family. A wider drawing within one stride
    // should never shrink the dog to fit the room for a single frame.
    let runHalf=0,walkInk=0;
    for(let i=0;i<32;i++){
      const run=frameArt(artName,i).box;
      runHalf=Math.max(runHalf,.5-run[0],run[0]+run[2]-.5);
      walkInk=Math.max(walkInk,frameArt(artName,walkIndex(i)).box[2]);
    }
    const facingE={v:1,from:1};
    // Load optional movement after the base dog is usable; actions never rebuild
    // the renderer or wait for this atlas, and a failed atlas preserves care.
    const atlasTimer=window.setTimeout(()=>{
      const motionMap=loadMotionMap(artName,motionRequests.signal);
      void loadMotionAtlas(artName,!matchMedia('(pointer: coarse)').matches&&renderer.capabilities.maxTextureSize>=3840,motionRequests.signal,readMotionFile).then(async file=>{
        const {sheet,flipY,small}=await prepareSheet(file,MOTION_LAYOUT.columns*64,MOTION_LAYOUT.rows*64,motionRequests.signal);
        if(disposed)return;
        const mask=document.createElement('canvas');mask.width=MOTION_LAYOUT.columns*48;mask.height=MOTION_LAYOUT.rows*48;
        const context=mask.getContext('2d');if(!context)return;
        context.drawImage(small,0,0,mask.width,mask.height);
        const rgba=context.getImageData(0,0,mask.width,mask.height).data,alpha=new Uint8ClampedArray(mask.width*mask.height);
        for(let i=0;i<alpha.length;i++)alpha[i]=rgba[i*4+3];
        const texture=new THREE.Texture(sheet);texture.flipY=flipY;
        texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;texture.needsUpdate=true;
        // The outlines are measured in short bursts, so the dog keeps breathing while they are.
        const shape=await prepareParkShape(small,MOTION_LAYOUT.columns,MOTION_LAYOUT.rows,motionRequests.signal);
        // Upload before the first step so walking never waits on the GPU transfer.
        if(disposed)return;
        renderer.initTexture(texture);const loaded:typeof atlas={texture,shape,map:null,alpha,width:mask.width,tile:mask.width/MOTION_LAYOUT.columns};
        atlas=loaded;setMotionReady(true);
        // The motion map is an extra: he walks without it and smooths out when it lands.
        void motionMap.then(map=>{if(!map)return;if(disposed){map.dispose();return;}renderer.initTexture(map);loaded.map=map;});
      }).catch(()=>{/* The base dog and care poses still work if both sheets fail. */});
    },1200);
    let optionalPoseTimer=0;
    const loadPose=(key:ArtPose)=>{
      const source=key==='stand'?url:url.replace('.webp',`-${key}.webp`);
      loader.load(source,t=>{
        if(disposed){t.dispose();return;}t.colorSpace=THREE.SRGBColorSpace;renderer.initTexture(t);textures.set(key,t);
        const image=t.image as HTMLImageElement;shapes.set(key,shapeField(image,1,1,128));
        if(maskCtx){maskCtx.clearRect(0,0,192,192);maskCtx.drawImage(image,0,0,192,192);const rgba=maskCtx.getImageData(0,0,192,192).data,alpha=new Uint8ClampedArray(192*192);for(let i=0;i<alpha.length;i++)alpha[i]=rgba[i*4+3];masks.set(key,{pixels:alpha,w:192,h:192});}
        if(key==='stand'){
          uniforms.art.value=t;const m=masks.get(key);if(m){pixels=m.pixels;imageW=m.w;imageH=m.h;}setReady(true);
          // Fetch the immediate care poses first. The remaining poses can
          // wait for the standing dog to be drawn and ready for touch.
          optionalPoseTimer=window.setTimeout(()=>{
            for(const pose of ['sit','down','paw','bow'] as const)loadPose(pose);
          },250);
        }
      },undefined,()=>{if(!disposed&&key==='stand')setFailed(true);});
    };
    loadPose('stand');
    loadPose('pet');
    loadPose('feed');
    loadPose('sleep');
    loadPose('sick');
    let pendingResize=false,lastWidth=0,lastHeight=0,barSpace=.23,lastChromeRead=-Infinity;
    const measureChrome=()=>{const canvasBox=canvas.getBoundingClientRect(),toysBox=container.closest('.illustrated-stage')?.querySelector('.dog-toys')?.getBoundingClientRect();barSpace=toysBox?(canvasBox.right-toysBox.left+6)/Math.max(1,canvasBox.width)*(camera.right-camera.left):.23;};
    const resize=()=>{pendingResize=false;const w=container.clientWidth,h=container.clientHeight;if(!w||!h||w===lastWidth&&h===lastHeight)return;lastWidth=w;lastHeight=h;renderer.setSize(w,h);const v=Math.max(1.08,1.0/(w/h));camera.left=-v*w/h;camera.right=v*w/h;camera.top=v;camera.bottom=-v;camera.updateProjectionMatrix();container.parentElement?.style.setProperty('--dog-floor',`${(.5+.82/(camera.top-camera.bottom))*h-8}px`);};
    // THE RESIZE BELONGS TO A FRAME. Setting canvas.width clears the buffer,
    // and a ResizeObserver callback is delivered outside the animation frame,
    // so the dog blinked out for a paint whenever the panel changed size.
    // The observer only asks; the frame below does the work, resizing and
    // drawing in the same frame so a cleared buffer is never shown.
    const observer=new ResizeObserver(()=>{pendingResize=true;});observer.observe(container);resize();
    const point=(event:PointerEvent)=>{const r=canvas.getBoundingClientRect();return{x:(event.clientX-r.left)/r.width,y:(event.clientY-r.top)/r.height};};
    const hit=(event:PointerEvent)=>{
      const q=point(event),[x,y]=unwarpMotionPoint([(((q.x-.5)*(camera.right-camera.left)-skin.position.x)/skin.scale.x+1)/2,(((q.y-.5)*(camera.top-camera.bottom)+skin.position.y)/skin.scale.y+1)/2],hitAtlasFrame);
      if(x<0||x>1||y<0||y>1||!pixels)return false;
      // Mid-change the drawing on screen is not yet the one the mask describes: any touch on him counts.
      if(uniforms.bridge.value<1)return true;
      if(hitAtlasFrame>=0&&atlas){const ox=(hitAtlasFrame%MOTION_LAYOUT.columns)*atlas.tile,oy=Math.floor(hitAtlasFrame/MOTION_LAYOUT.columns)*atlas.tile;return atlas.alpha[(Math.min(atlas.tile-1,Math.floor(y*atlas.tile))+oy)*atlas.width+Math.min(atlas.tile-1,Math.floor(x*atlas.tile))+ox]>24;}
      return pixels[Math.min(imageH-1,Math.floor(y*imageH))*imageW+Math.min(imageW-1,Math.floor(x*imageW))]>24;
    };
    const petAt=(event:PointerEvent)=>{
      const q=point(event),[x,y]=unwarpMotionPoint([(((q.x-.5)*(camera.right-camera.left)-skin.position.x)/skin.scale.x+1)/2,(((q.y-.5)*(camera.top-camera.bottom)+skin.position.y)/skin.scale.y+1)/2],hitAtlasFrame);
      const part=motionTouchPart(x,y,hitAtlasFrame)||touchPart(x,y),favorite=TOUCH_PREFERENCES[dog.id]??'chest';
      const message=part===favorite?`${dog.name} melts into those ${part} scratches!`:`A gentle ${part} stroke… try another spot?`;
      void pet(message,part);
    };
    let stroking=false;
    const down=(event:PointerEvent)=>{if(hit(event)){
      stroking=true;canvas.setPointerCapture(event.pointerId);petAt(event);
    }else{const parent=canvas.closest('.illustrated-stage');const button=parent?.querySelector<HTMLButtonElement>('.dog-daily-status button');if(button){const b=button.getBoundingClientRect();if(event.clientX>=b.left&&event.clientX<=b.right&&event.clientY>=b.top&&event.clientY<=b.bottom)button.click();}}};
    const move=(event:PointerEvent)=>{const q=point(event);reaction.current.aimX=(q.x-.5)*2;reaction.current.aimY=(q.y-.5)*2;if(stroking&&hit(event))petAt(event);};
    const up=()=>{stroking=false;};
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
    const stopHiddenTrick=()=>{
      if(!document.hidden)return;
      stroking=false;
      const kind=fun.current?.kind;
      // Away/back represent an ongoing care state. Player gestures end on exit.
      if(kind&&kind!=='away'&&kind!=='back'){stopFun();boop.current=false;}
      clearCheer();
    };
    document.addEventListener('visibilitychange',stopHiddenTrick);
    let renders=0,last=0,start=performance.now();
    const times:number[]=[];let ambientLabel='watching',dailyAct:DogBehaviour='watching',dailyUntil=4,wasSleeping=false,wakePending=false,wakeStarted=-Infinity;let wasTravelling=false,wasLocomoting=false,wasMoving=false,locomotionChangedAt=-Infinity,movementStartedAt=-Infinity,driftX=0,paceX=0,paceGoal=1,paceDir=1,pacePhase='idle',paceTurnUntil=0,fitRatio=1,strideShown=0,nextBlink=performance.now()+2500,blinkStarted=-Infinity,nextGreeting=performance.now()+18000,nextDream=performance.now()+5000;
    let timedTrick:typeof fun.current=null,poseWait=0,gatherTime=0;
    let runDepth=1,stepDepth=1,depthFrom=1,paceWalkAt=0,nextStepBack=0;
    let approachScale=1,zoomFun:typeof fun.current=null,zoomFrom=0;
    const animate=(now:number)=>{
      frame=requestAnimationFrame(animate);if(document.hidden){last=0;times.length=0;return;}
      // Spend frames on motion. Quiet breathing needs fewer; hidden tabs render none.
      const state=latest.current;
      // A still dog only breathes, and breathing survives thirty frames a
      // second. Everything else — every expression, every step — runs at
      // sixty, so a movement is never sampled twice on the same beat.
      const still=!state.interactionTrigger&&!state.poseRequest&&!fun.current&&!gameRef.current&&!findingRef.current&&now>=reaction.current.petUntil&&now-poseChangedAt>=transitionDuration&&now-locomotionChangedAt>=260&&STILL_BEHAVIOURS.includes(dailyAct)&&now-blinkStarted>=220;
      const targetFps=reduced.matches?6:state.petState.sleep?.asleep?12:still?30:60;
      canvas.dataset.targetFps=String(targetFps);
      if(pendingResize)resize();
      if(!frameDue(now,last,targetFps))return;
      const dt=last?Math.min((now-last)/1000,.1):1/60;last=now;
      if(!uniforms.art.value)return;
      if(now-lastChromeRead>350){measureChrome();lastChromeRead=now;}
      uniforms.art.value=textures.get(shownPose)||uniforms.art.value;uniforms.artTile.value.set(1,1,0,0);uniforms.flowing.value=0;uniforms.locomotion.value=0;uniforms.running.value=0;hitAtlasFrame=-1;
      const p=latest.current,asleep=!!p.petState.sleep?.asleep,t=(now-start)/1000;
      if(now>nextBlink){blinkStarted=now;nextBlink=now+3200+Math.random()*4200;}
      const blinkPhase=(now-blinkStarted)/190;uniforms.blink.value=!asleep&&!reduced.matches&&blinkPhase<1?Math.sin(Math.max(0,blinkPhase)*Math.PI):0;canvas.dataset.blink=uniforms.blink.value.toFixed(2);
      // The parent owns the care action lifecycle; avoid a second competing clock.
      const action=p.interactionTrigger;
      const activeFun=fun.current&&now<fun.current.until&&!asleep&&!p.petState.sick&&(!p.pose||p.pose==='stand')?fun.current:null;
      // He gets to his feet before he sets off. Counting from the tap skipped
      // the first half of the turn and dropped him into the middle of it.
      if(timedTrick!==activeFun){timedTrick=activeFun;poseWait=0;gatherTime=0;}
      if(activeFun&&['zoomies','come','turn','stepback'].includes(activeFun.kind)&&!reduced.matches){
        const settlingPose=poseWait<1500&&(shownPose!=='stand'||now-poseChangedAt<transitionDuration);
        if(settlingPose||activeFun.kind==='zoomies'&&gatherTime<GATHER_MS){
          const wait=now-activeFun.started;
          if(settlingPose)poseWait+=wait;
          else gatherTime+=wait;
          activeFun.started=now;
          activeFun.until+=wait;
        }
      }
      const mood=dailyMood(p.petState),toilet=now<toiletUntil.current&&!asleep&&!p.petState.sick;
      const free=p.petState.calmSince===undefined&&!p.carePending&&!action&&!gameRef.current&&!findingRef.current&&!activeFun&&(!p.pose||p.pose==='stand')&&now>reaction.current.petUntil;
      // Keep the household's earlier spontaneous greetings alongside daily life.
      const midWalk=pacePhase==='walk'||pacePhase==='turn';
      if(now>nextGreeting&&!midWalk){nextGreeting=now+18000+Math.random()*12000;if(free&&mood==='content'&&!toilet&&!reduced.matches&&canPlay()&&p.petState.needs.energy>35)runTrick(growthStage(p.petState).progress<.35&&atlas?'turn':personality.idle);}
      if(wasSleeping&&!asleep)wakePending=true;wasSleeping=asleep;
      if(asleep||p.petState.sick)wakePending=false;
      if(free&&!asleep&&!p.petState.sick&&wakePending){wakePending=false;wakeStarted=t;}
      // He finishes the walk he is on: stopping dead in mid-stride reads as a glitch.
      if(free&&t>=dailyUntil&&!midWalk){const act=chooseBehaviour(p.petState,dailyAct);dailyAct=act.kind;dailyUntil=t+act.duration/personality.pace;}
      const atBack=stepDepth<1&&runDepth<=stepDepth+.01&&(dailyAct==='wandering'||dailyAct==='trotting');
      let idle:string=free?(mood==='sleeping'?'sleeping':mood==='sick'?'sick':toilet?'toileting':mood==='toilet'?'toilet':t-wakeStarted<2.3?'stretching':t-wakeStarted<4.6?'yawning':runDepth<.97&&!atBack?'watching':dailyAct):'watching';
      if(reduced.matches&&!['sleeping','sick','resting','sitting'].includes(idle))idle='watching';
      const growth=growthStage(p.petState);
      const stageFit=Math.min((camera.top+.82-.07)/(2*(.90625-floorBox.top)),(camera.right-camera.left-barSpace-.10)/(4*floorBox.half));
      const baseSize=Math.min(growth.scale,stageFit);
      const walkingRoom=camera.right-camera.left-barSpace-.10-4*floorBox.half*baseSize*(atBack?runDepth:1);
      // A phone may have room to sniff but not to complete a stride. Do not
      // advertise walking or cycle feet against a wall when there is no floor.
      // On a phone the floor is long enough only further back, so he walks there first.
      if((idle==='wandering'||idle==='trotting')&&atlas&&walkingRoom<.25&&!reduced.matches&&hasFlow(artName)&&t>=nextStepBack){
        const back=(camera.right-camera.left-barSpace-.10-.5)/(4*floorBox.half*baseSize);
        if(back>=.55&&runDepth===1&&shownPose==='stand'&&now-poseChangedAt>=transitionDuration&&canPlay()){stepDepth=Math.min(.9,back);dailyUntil+=STEP_BACK_SECONDS+2*QUARTER_TURN;nextStepBack=t+12;runTrick('stepback');}
      }
      if((idle==='wandering'||idle==='trotting')&&(!atlas||walkingRoom<.25))idle='sniffing';
      // A tired dog lies down and dozes where he stands: eyes closed, still
      // awake — anything that needs him brings him straight up.
      if(free&&mood==='tired'&&!asleep&&['resting','sighing','yawning'].includes(idle)){uniforms.blink.value=1;}
      const actEase=Math.min(1,Math.max(0,Math.min(dailyUntil-t,1)))*(!free||asleep||p.petState.sick||reduced.matches?0:1);
      // DREAMING: a sleeping dog twitches — an ear, a jowl, a paw — every few
      // seconds, because real dogs dream. The ear channel carries it; the
      // next twitch is scheduled 3–8 s out.
      let dreamEase=0;
      if(asleep&&now>nextDream){nextDream=now+3000+Math.random()*5000;dreamEase=1;}
      if(!asleep)nextDream=Math.min(nextDream,now+2500);
      uniforms.lifeAct.value.lerp(v4a.set(idle==='yawning'?actEase:0,idle==='ear-twitch'?actEase:dreamEase,idle==='scratch'?actEase:0,idle==='shake'?actEase:0),1-Math.exp(-dt*(asleep?9:5)));
      if(ambientLabel!==idle){ambientLabel=idle;setAmbient(idle);}
      const strolling=free&&!reduced.matches&&(idle==='wandering'||idle==='trotting'||idle==='toilet');
      const sniffing=free&&(idle==='sniffing'||idle==='toilet');
      const kind=activeFun?.kind,zoomies=kind==='zoomies',wiggling=kind==='wiggle';
      // An indoor trot is the walk at a brisker pace. The gallop drawings are
      // about 0.7 of the standing dog's size, so he shrank in a single frame.
      const fastGait=zoomies,gathering=zoomies&&activeFun!.started===now;
      const travelling=!!activeFun&&['zoomies','come','turn','away','back','stepback'].includes(activeFun.kind);
      if((wasTravelling||travelling)&&zoomFun!==activeFun)paceX=lastMotionX;
      wasTravelling=travelling;
      const petting=now<reaction.current.petUntil||action==='pet'||wiggling;
      uniforms.fun.value.lerp(v4a.set(wiggling||idle==='tail-wag'?personality.wag:0,zoomies?1:0,kind==='tilt'||idle==='head-tilt'?1:0,personality.pace),1-Math.exp(-dt*9));
      const play=!!gameRef.current||action==='play';
      const target=v4b.set(petting?1:0,(action==='walk'&&!p.petState.sick)||zoomies||strolling?(idle==='trotting'?1.6:1):0,action==='feed'?1:0,play||idle==='stretching'||idle==='play-bow'?1:0);
      uniforms.temperament.value.lerp(v4a.set(p.petState.trust/100,p.petState.arousal/100,1-p.petState.needs.energy/100,1-p.petState.needs.hunger/100),1-Math.exp(-dt*3));
      uniforms.motion.value.lerp(target,1-Math.exp(-dt*10));
      uniforms.more.value.lerp(v4a.set(action==='groom'||idle==='shake'?1:0,action==='communicate'||action==='medicine'||sniffing||idle==='nose-nudge'?1:0,p.petState.sick?1:0,0),1-Math.exp(-dt*9));
      uniforms.gaze.value.lerp(v2a.set(asleep?0:reaction.current.aimX,asleep?0:reaction.current.aimY),1-Math.exp(-dt*4.9));
      if(idle==='looking')uniforms.gaze.value.lerp(v2a.set(Math.sin(t*.9)*.8,Math.sin(t*.6)*.3),1-Math.exp(-dt*2.2));
      // The tail spools: tempo rises fast when excitement arrives, and coasts
      // down slowly after it passes — a real tail never jumps between speeds.
      const wagTarget=uniforms.motion.value.x>.1||uniforms.fun.value.x>.05?13:3+uniforms.temperament.value.y*5;
      uniforms.wagT.value+=(wagTarget-uniforms.wagT.value)*(1-Math.exp(-dt*(wagTarget>uniforms.wagT.value?9:1.8)));
      // Breath and tail are phases, integrated from their tempo. The tempo eases;
      // the phase never leaps. (Doing time*tempo in the shader jumped by
      // time*dTempo radians on every change of mood.)
      const breathRate=(1.4+uniforms.temperament.value.y)*(1-uniforms.temperament.value.z*.35);
      uniforms.phases.value.x+=breathRate*dt;uniforms.phases.value.y+=uniforms.wagT.value*dt;
      
      const requested:ArtPose=asleep?'sleep':p.petState.sick?'sick':action==='feed'||action==='rewardCalm'?'feed':p.petState.calmSince!==undefined?'down':p.pose&&p.pose!=='stand'?artPoseFor(p.pose):kind==='highfive'||idle==='paw-screen'?'paw':kind==='bow'||idle==='play-bow'?'bow':petting?'pet':toilet?'sit':free&&['sick','tired','resting','sighing'].includes(idle)?'down':free&&['sitting','bored'].includes(idle)?'sit':idle==='stretching'?'bow':'stand';
      desiredPose=requested;
      // The next step of a chain may begin as the last one settles: stopping dead between stand, sit and down is a hitch.
      const complete=reduced.matches||now-poseChangedAt>=transitionDuration*.92;
      let step=desiredPose;
      const path:ArtPose[]=['stand','sit','down','sleep'];
      const category=(v:ArtPose)=>v==='pet'?'stand':v==='paw'?'sit':v==='feed'?'down':v==='bow'?'stand':v==='sick'?'down':v;
      const a=path.indexOf(category(shownPose)),b=path.indexOf(category(desiredPose));
      if(!reduced.matches&&a>=0&&b>=0&&Math.abs(b-a)>1)step=path[a+Math.sign(b-a)];
      if(complete&&step!==shownPose&&textures.has(step)){
        const lowering=['sit','down','sleep','feed','sick'].includes(step)&&!['sit','down','sleep','feed','sick'].includes(shownPose);
        settleKind=lowering?1:0;
        transitionDuration=shownPose==='pet'||step==='pet'?300:560;
        shownPose=step;uniforms.art.value=textures.get(shownPose)!;setRig(uniforms,shownPose);poseChangedAt=now;
        const m=masks.get(shownPose);if(m){pixels=m.pixels;imageW=m.w;imageH=m.h;}
      }
      const transition=reduced.matches?1:Math.min(1,(now-poseChangedAt)/transitionDuration);
      const request=p.poseRequest;
      if((request?.id??0)!==poseRun.id)poseRun={id:request?.id??0,settledAt:null,reported:false};
      const posed=!!request&&!asleep&&!p.petState.sick&&!action&&shownPose===artPoseFor(request.pose)&&transition===1;
      if(posed&&poseRun.settledAt===null)poseRun.settledAt=now;
      const lesson=request?trainingMotion(request.pose,poseRun.settledAt===null?0:now-poseRun.settledAt,reduced.matches):null;
      if(lesson){uniforms.gaze.value.x=lesson.gaze;uniforms.motion.value.y=Math.max(uniforms.motion.value.y,lesson.run);}
      // Exactly one solid dog: his outline moves from drawing to drawing (poseBridge.ts).
      uniforms.settling.value=transition<1?poseSettling(transition,settleKind===1):gathering?.6*smooth01(0,GATHER_MS,gatherTime):0;

      uniforms.reduced.value=reduced.matches?1:0;uniforms.time.value=reduced.matches?0:t;
      
      const jump=leap.current.direction?Math.min(1,(now-leap.current.started)/700):0;
      const elapsed=activeFun?Math.max(0,(now-activeFun.started)/1000):0;
      const zoom=uniforms.fun.value.y*(reduced.matches?0:1);
      // Integrate a short speed ramp at each end. The last stride no longer
      // ends at the speed of a full gallop just because the trick timer fired.
      const launch=Math.min(elapsed,.20),brake=THREE.MathUtils.clamp(elapsed-3.64,0,.36);
      const orbitTime=elapsed-launch+launch*launch/.40-brake*brake/.72;
      // A whole number of half laps, so he pulls up in the middle of the room.
      const zTime=orbitTime*ZOOM_HALF_LAPS(personality.pace)*Math.PI/3.72;
      // He sets off the way he is already facing.
      if(activeFun!==zoomFun){zoomFun=activeFun;zoomFrom=facingE.v>=0?Math.PI:0;}
      const zLap=zTime+zoomFrom;
      const approachTurn=QUARTER_TURN;
      const approachTime=elapsed-approachTurn;
      // One depth path drives both perspective and the front-facing stride.
      // He turns at the far end and takes two steps toward the near end.
      const approachProgress=smooth01(0,APPROACH_SECONDS,approachTime);
      const canApproach=kind==='come'&&shownPose==='stand'&&transition===1&&!reduced.matches;
      if(canApproach){
        approachScale=approachTime<0?1-.06*smooth01(0,approachTurn,elapsed):.94+.06*approachProgress;
      }else{
        approachScale=reduced.matches?1:THREE.MathUtils.lerp(approachScale,1,1-Math.exp(-dt*7));
      }
      uniforms.puppy.value=1-growth.progress;
      // ZOOMIES NEED FLOOR. Drawn full size the gallop is as wide as the stage, so
      // he ran on the spot. He dashes to the back of the room, where the same room
      // is long enough to run in, and comes forward again as he pulls up.
      const runFloor=camera.right-camera.left-barSpace-.12,galloping=4*runHalf*gaitFit(artName,0)*baseSize;
      const farRun=THREE.MathUtils.clamp((runFloor-.72)/galloping,.58,.88);
      if(zoomies&&!reduced.matches){
        if(elapsed===0)depthFrom=runDepth;
        runDepth=THREE.MathUtils.lerp(THREE.MathUtils.lerp(depthFrom,farRun,smooth01(0,.6,elapsed)),1,smooth01(3.2,3.95,elapsed));
      }else if(kind==='stepback'&&!reduced.matches){
        runDepth=THREE.MathUtils.lerp(1,stepDepth,smooth01(0,STEP_BACK_SECONDS,elapsed-QUARTER_TURN));
      }else if(runDepth<1&&!strolling){
        // Caught at the back of the room he stays under your hand, then walks up to you.
        if(canApproach){if(approachTime<=0)depthFrom=runDepth;runDepth=THREE.MathUtils.lerp(depthFrom,1,approachProgress);}
        else if(asleep||p.petState.sick||p.petState.needs.energy<=15||request||reduced.matches||runDepth>.97)runDepth=Math.min(1,runDepth+dt*.5);
        else if(free&&shownPose==='stand'&&transition===1&&canPlay()){dailyUntil=Math.min(dailyUntil,t);runTrick('come',false,true);}
      }
      // Further back on the floor is higher on the screen.
      const floorLift=.34*(1-runDepth);
      const desiredSize=growth.scale*runDepth*(lesson?.scale??1);
      const size=Math.min(stageFit,Math.min(growth.scale,stageFit)*runDepth*(lesson?.scale??1))*approachScale;
      const room=Math.max(0,camera.right-(dog.id==='mali-2022'?1:.96)*size-(camera.right-camera.left)*.025);
      fitRatio=size/desiredSize;
      // THE PACE. He owns a stretch of floor: he turns to face the way he is
      // going, walks to a spot, turns, and walks back. A stride advances by
      // distance travelled and never by a clock, so his feet cannot slide —
      // his speed alone sets his cadence.
      const paceSpeed=(idle==='trotting'?PACE_TROT:PACE_WALK)*Math.min(1.3,.55+.55*personality.pace);
      // The floor he can actually walk on: the stage, less his own width,
      // less the toy basket. Too short and he turns before a stride is done.
      const inkHalf=floorBox.half*2*size;
      // Held sideways, a phone shows more than the room: he stays between its side walls.
      const reach=floorReach(latest.current.petState.home),tall=camera.top-camera.bottom;
      const floorLo=Math.max(camera.left+.05,reach?-reach.left*tall:-Infinity)+inkHalf,floorHi=Math.max(floorLo,Math.min(camera.right-barSpace-.05,reach?reach.right*tall:Infinity)-inkHalf);
      const paceSpan=floorHi-floorLo;
      const runAnchor=THREE.MathUtils.clamp(paceX,floorLo,floorHi);
      const runRoom=camera.right-Math.max(barSpace/2,Math.abs(runAnchor));
      const runFit=Math.min(size*gaitFit(artName,0),runRoom/(2*runHalf));
      const runLimit=camera.right-2*runHalf*runFit;
      // Shorten the orbit before drawing it. Clamping a long orbit against
      // the edge made the dog run on a treadmill until the turn caught up.
      const orbitLeft=Math.max(floorLo,-runLimit,runAnchor-.4);
      const orbitRight=Math.min(floorHi,runLimit,runAnchor+.4);
      const orbitCenter=(orbitLeft+orbitRight)/2;
      const orbitRadius=Math.max(0,(orbitRight-orbitLeft)/2);
      const orbitTarget=orbitCenter+Math.sin(zLap)*orbitRadius;
      const orbitX=THREE.MathUtils.lerp(runAnchor,orbitTarget,smooth01(0,.50,elapsed));
      const pacing=strolling&&!!atlas&&paceSpan>.25&&shownPose==='stand'&&transition===1;
      if(pacing){
        // He turns before he sets off. A dog that starts walking without
        // turning flips his face in a single frame, and that frame is a pop.
        if(pacePhase==='idle'){paceGoal=paceX<(floorLo+floorHi)/2?1:-1;paceDir=paceGoal>0?1:-1;pacePhase=(facingE.v<0)===(paceDir>0)?'walk':'turn';paceWalkAt=now;paceTurnUntil=now+TURN_MS;facingE.from=facingE.v;}
        if(pacePhase==='rest'){if(now>=paceTurnUntil){paceDir=-paceDir;pacePhase='turn';paceTurnUntil=now+TURN_MS;facingE.from=facingE.v;}}
        else if(pacePhase==='turn'){if(now>=paceTurnUntil){pacePhase='walk';paceWalkAt=now;}}
        else{
          const goalX=paceGoal>0?floorHi:floorLo,dx=goalX-paceX;
          const step=paceSpeed*dt*Math.min(.62+.38*smooth01(0,.08,Math.abs(dx)),.62+.38*smooth01(0,260,now-paceWalkAt));
          if(Math.abs(dx)<=step){paceX=goalX;paceGoal=-paceGoal;pacePhase='rest';paceTurnUntil=now+REST_MS;}
          else paceX+=Math.sign(dx)*step;
        }
        driftX=paceX;
      }else{pacePhase='idle';driftX=paceX;} // Stop where touched and keep the last stance phase.
      // Facing progress selects authored turn views. It never squeezes the
      // mesh through zero width, including when an atlas is unavailable.
      // He keeps the side he is on unless something asks him to change it:
      // a turn he did not ask for is a pop, not a movement.
      const faceTarget=lesson?.facing??(zoomies&&zoom>.2?(Math.cos(zLap)>0?-1:1):pacing?(paceDir>0?-1:1):(facingE.v>=0?1:-1));
      // The turn drawings are spread over the whole turn. An exponential ease
      // showed ten of them in 130ms and then held the last few for 400ms.
      if(pacing&&pacePhase==='turn')facingE.v=facingE.from+(faceTarget-facingE.from)*smooth01(0,1,1-(paceTurnUntil-now)/TURN_MS);
      else facingE.v+=(faceTarget-facingE.v)*(1-Math.exp(-dt*10));
      // Where he wants to be, and where the floor actually lets him stand.
      // The floor is fixed to the widest he ever draws, so it never moves
      // from under his feet mid-stride.
      const rawX=leap.current.direction*Math.sin(jump*Math.PI)*Math.min(.24,room)+(zoomies?orbitX:driftX)+(lesson?.x??0)*room;
      // The mirror follows the smoothed facing, never the raw target. A flip
      // mid-stride is a pop; a flip during the authored turn is hidden by the
      // front view the turn passes through.
      skin.scale.set((facingE.v<0?-1:1)*size,size,1);
      skin.position.x=THREE.MathUtils.clamp(rawX,floorLo,Math.max(floorLo,floorHi));
      skin.position.y=(leap.current.direction&&!reduced.matches?Math.sin(jump*Math.PI)*Math.min(.2,Math.max(0,camera.top-.94*size)):0)+Math.abs(Math.sin(zTime*3))*.055*zoom*personality.bounce-.82*(1-size)+floorLift;
      const turning=pacing&&pacePhase==='turn';
      const pivoting=!reduced.matches&&!!atlas&&shownPose==='stand'&&transition===1&&!request&&(Math.abs(facingE.v)<.96||turning);
      const movement=!!atlas&&!reduced.matches&&!gathering&&!asleep&&!p.petState.sick&&shownPose==='stand'&&transition===1&&(!request||request.pose==='stand')&&(!action||action==='walk')&&!turning&&(zoomies||(pacing&&pacePhase==='walk')||kind==='come'||kind==='turn'||kind==='away'||kind==='back'||kind==='stepback');
      const locomoting=!!(movement||pivoting)&&!!atlas;
      if(locomoting!==wasLocomoting){wasLocomoting=locomoting;locomotionChangedAt=now;}
      if(movement&&!wasMoving)movementStartedAt=now;
      wasMoving=movement;
      if(!reduced.matches&&now-locomotionChangedAt<260){
        uniforms.settling.value+=poseSettling((now-locomotionChangedAt)/260,false)*.42;
        
      }
      canvas.dataset.motionReady=String(!!atlas);canvas.dataset.motionFrame=canvas.dataset.shownFrame='-1';canvas.dataset.pivoting='false';canvas.dataset.strideBlend='0';
      if(locomoting&&atlas){
        const delta=skin.position.x-lastMotionX;
        // The stride is measured against the drawing, not against a guess: the
        // park advances a walk by 0.30 of a tile's width and a run by 0.46.
        // A stride is advanced by distance travelled and never by a clock, so
        // his feet cannot slide and his speed alone sets his cadence.
        const stride=WALK_STRIDE_RATIO*2*size*gaitFit(artName,MOTION_LAYOUT.walkStart);
        const runTurning=zoomies&&Math.abs(Math.cos(zLap))<TURN_EDGE;
        // Two strides to each crossing, read from where he is on it: the gallop
        // starts, meets both turns and pulls up with his legs gathered under him.
        const crossing=THREE.MathUtils.clamp(Math.sin(zLap)/RUN_EDGE,-1,1)*Math.sign(Math.cos(zLap));
        const runStride=orbitRadius*RUN_EDGE;
        if(zoomies){if(!runTurning)motionPhase=GATHERED+1+crossing;}
        else if(movement&&pacing)motionPhase+=Math.min(.1,Math.abs(delta))/stride;
        strideShown=zoomies?runStride:stride;
        const map=atlas.map;
        // With a motion map the position between drawings is kept; without one he shows the nearest drawing.
        const turnAt=(view:number)=>{const place=motionPlace(artName,view,step=>turnTile(artName,step));return map?place:{index:place.part<.5?place.index:place.next,next:0,part:0};};
        const cycleAt=(position:number,tile:(step:number)=>number)=>map?motionPlace(artName,position,tile):{index:tile(Math.floor(position)),next:0,part:0};
        let depthWalked=approachProgress,place:MotionPlace,face=facingE.v<0?-1:1;
        if(pivoting&&!movement)place=turnAt(faceTarget<0?(1-facingE.v)*8:16+(1+facingE.v)*8); // the turn ends on the standing drawing, not one short of it
        else if(kind==='turn')place=turnAt(smooth01(0,1.5,elapsed)*32);
        // Three cups: turn until his back is to you (frame 24 of the turn), hold, then turn home.
        else if(kind==='away')place=turnAt(smooth01(0,1,elapsed)*24);
        else if(kind==='back')place=turnAt(24+Math.min(1,elapsed/.5)*8);
        else if(kind==='stepback'){
          const side=facingE.v>=0?0:16,walked=smooth01(0,STEP_BACK_SECONDS,elapsed-QUARTER_TURN),home=smooth01(0,QUARTER_TURN,elapsed-QUARTER_TURN-STEP_BACK_SECONDS);
          if(elapsed<QUARTER_TURN||home>0)place=turnAt(THREE.MathUtils.lerp(side,8,home>0?1-home:smooth01(0,QUARTER_TURN,elapsed)));
          else{place=cycleAt((1-walked)*2*towardFrames(artName),step=>towardTile(artName,step));depthWalked=walked;}
        }
        else if(kind==='come'){
          const side=faceTarget<0?16:0,front=8;
          const returnProgress=THREE.MathUtils.clamp((elapsed-3)/approachTurn,0,1);
          if(approachTime<0)place=turnAt(THREE.MathUtils.lerp(side,front,smooth01(0,approachTurn,elapsed)));
          else if(approachTime<APPROACH_SECONDS)place=cycleAt(approachProgress*2*towardFrames(artName),step=>towardTile(artName,step));
          else place=turnAt(THREE.MathUtils.lerp(front,side,smooth01(0,1,returnProgress)));
        }else{
          const d=zoomies?Math.cos(zLap):delta;
          if(runTurning){
            // The atlas starts on his left side. Turn through the front
            // (16 → 8 → 0) or the back (32 → 24 → 16), meeting each run side-on.
            const offset=8*d/TURN_EDGE;
            const view=Math.sin(zLap)>0?8+offset:24-offset;
            place=turnAt(view);
          }
          else place=cycleAt(motionPhase*32,fastGait?step=>((step%32)+32)%32:walkIndex);
        }
        const index=place.index;
        // The toward and away drawings face the viewer: a mirror on them is a
        // ghost, not a turn.
        if(index>=MOTION_LAYOUT.turnStart&&index<MOTION_LAYOUT.walkMidStart)face=1;
        const from=map?placeRig(artName,place):sourceRig(artName,index);
        // Interpolate the leg joints between authored stride drawings, as in
        // the park: animation advances each display frame without new textures.
        // The walk is 32 drawings (16 authored + 16 in-betweens at 112..127), so its
        // legs blend between neighbouring drawings; toward/away use four.
        const walking=(index>=MOTION_LAYOUT.walkStart&&index<MOTION_LAYOUT.turnStart)||index>=MOTION_LAYOUT.walkMidStart;
        const depthKind=index>=MOTION_LAYOUT.towardStart&&index<MOTION_LAYOUT.walkMidStart;
        const cycle=index<32||walking?32:depthKind?16:0;
        const gaitFrame=(depthKind?depthWalked*2:motionPhase)*cycle;
        const target=from.map(point=>[...point] as [number,number]);
        const strideEase=reduced.matches?1:smooth01(0,1,Math.min(1,(now-movementStartedAt)/160));
        if(cycle&&!map&&!(depthKind&&hasFlow(artName))){const f=gaitFrame,part=(f-Math.floor(f))*strideEase,base=index-Math.floor(f)%cycle,nextRig=sourceRig(artName,walking?walkIndex(Math.floor(f)+1):base+(Math.floor(f)+1)%cycle);for(let j=4;j<16;j++){target[j][0]+=(nextRig[j][0]-from[j][0])*part;target[j][1]+=(nextRig[j][1]-from[j][1])*part;}}
        if(walking)registerWalkStance(artName,gaitFrame,target,strideEase);
        writeRig(uniforms.strideFrom.value,uniforms.strideTo.value,from,target);
        canvas.dataset.strideBlend=String(map?place.part:cycle?gaitFrame%1:0);canvas.dataset.motionMap=String(!!map);canvas.dataset.pivoting=String(pivoting&&!movement);
        uniforms.art.value=atlas.texture;showPlace(uniforms,place,map);shownTile=map&&place.part>.5?place.next:index;uniforms.locomotion.value=1;uniforms.running.value=index<32?1:0;
        if(index<32)uniforms.runNeck.value.set(...runNeckFor(index));
        // Every authored view uses one fit, rather than changing the dog's
        // size and the floor clamp on each stride/turn drawing.
        // Each gait is drawn to the standing dog's size, as far as the stage is wide.
        const fit=index<MOTION_LAYOUT.runFrames?runFit:walking
          ?Math.min(size*gaitFit(artName,index),Math.max(size,(camera.right-camera.left-.06)/(2*walkInk)))
          :size;
        skin.scale.set(face*fit,fit,1);skin.position.y=-.82+(MOTION_FLOOR-.5)*2*fit+floorLift;
        hitAtlasFrame=index;canvas.dataset.motionFrame=String(index);canvas.dataset.shownFrame=String(shownTile);
      }
      // The distance he actually covered on the floor, after the floor has
      // clamped it. Advancing the stride from the unclamped intent makes his
      // feet slide exactly when he reaches the edge of the room.
      lastMotionX=skin.position.x;
      const pickup=request?.pose==='fetch'&&poseRun.settledAt!==null?(now-poseRun.settledAt)/1800:0;
      trainingToy.visible=!!lesson?.toy&&!(pickup>.45&&pickup<.6);
      if(trainingToy.visible){
        const carry=!!lesson?.carrying;
        trainingToy.position.set(carry?skin.position.x-.56*size*(lesson?.facing??1):request?.pose==='fetch'?room*.65+.56:-Math.min(.72,camera.right-.1),carry?skin.position.y+.08*size:-.78,.02);
      }
      floor.position.x=skin.position.x;floor.position.y=-.85+floorLift;floor.scale.x=.63*size;floorMaterial.opacity=.08*(1-Math.sin(jump*Math.PI)*.55);
      if(pawTarget.current){
        // The touch target travels with the drawing, including its mirror and
        // fitted scale. Stopping a walk must not leave a paw button behind.
        const x=.5+(skin.position.x+(.21-.5)*2*skin.scale.x)/(camera.right-camera.left);
        const y=.5+((.53-.5)*2*skin.scale.y-skin.position.y)/(camera.top-camera.bottom);
        pawTarget.current.style.left=`${x*100}%`;pawTarget.current.style.top=`${y*100}%`;
      }
      bridge.draw(uniforms,skin,hitAtlasFrame>=0&&atlas?atlasDrawing(dog.id,artName,shownTile,atlas.texture,atlas.shape)
        :{key:shownPose,art:uniforms.art.value!,tile:[1,1,0,0],shape:shapes.get(shownPose)??null,face:poseFace(dog.id,shownPose)},now,!reduced.matches,hitAtlasFrame>=0?220:360);
      canvas.dataset.bridge=uniforms.bridge.value.toFixed(2);
      renderer.info.reset();renderer.render(scene,camera);
      canvas.dataset.performanceId=String(request?.id??0);canvas.dataset.performancePose=request?.pose??'none';
      canvas.dataset.performanceDone=String(!!request&&poseRun.reported);
      if(posed&&lesson?.done&&!poseRun.reported){poseRun.reported=true;canvas.dataset.performanceDone='true';canvas.dataset.completedAt=String(now);p.onPoseComplete?.(request!.id,now);}
      times.push(now);while(times.length&&now-times[0]>3000)times.shift();
      canvas.dataset.frames=String(++renders);canvas.dataset.triangles=String(renderer.info.render.triangles);canvas.dataset.drawCalls=String(renderer.info.render.calls);
      canvas.dataset.fps=times.length>2?((times.length-1)*1000/(now-times[0])).toFixed(1):'0';
      canvas.dataset.growth=growth.name;canvas.dataset.growthScale=growth.scale.toFixed(3);canvas.dataset.touchResponse=touchRef.current;canvas.dataset.dailyWeight=uniforms.lifeAct.value.length().toFixed(3);canvas.dataset.mood=mood;canvas.dataset.behaviour=toilet?'toileting':idle;canvas.dataset.travelX=driftX.toFixed(3);canvas.dataset.trick=kind||'idle';canvas.dataset.personality=String(personality.pace);canvas.dataset.transitionMs=String(transitionDuration);canvas.dataset.transition=transition<1?transition.toFixed(3):'0';canvas.dataset.artPose=shownPose;canvas.dataset.action=action||'idle';canvas.dataset.pose=asleep?'sleep':p.pose||'stand';canvas.dataset.reduced=String(reduced.matches);canvas.dataset.facing=facingE.v.toFixed(3);canvas.dataset.turning=String(turning);canvas.dataset.stride=strideShown.toFixed(3);canvas.dataset.phase=motionPhase.toFixed(3);canvas.dataset.fit=fitRatio.toFixed(3);canvas.dataset.x=skin.position.x.toFixed(4);
    };
    renderer.compile(scene,camera);
    frame=requestAnimationFrame(animate);
    return()=>{disposed=true;motionRequests.abort();clearTimeout(atlasTimer);clearTimeout(optionalPoseTimer);atlas?.texture.dispose();atlas?.map?.dispose();if(touchTimer.current)clearTimeout(touchTimer.current);cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',stopHiddenTrick);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);textures.forEach(t=>t.dispose());masks.clear();geometry.dispose();material.dispose();shapes.forEach(t=>t.dispose());atlas?.shape.dispose();floorGeometry.dispose();floorMaterial.dispose();toyGeometry.dispose();toyMaterial.dispose();renderer.dispose();canvas.remove();};
  },[dog.id,url,failed]);

  const roomPick=props.onRoom&&!props.petState.away?<label className="room-pick" title="Change room"><House size={16} aria-hidden="true"/><span className="room-pick-word" aria-hidden="true">Rooms</span><select aria-label="Room" value={isHome(props.petState.home)?props.petState.home:'house'} onChange={e=>props.onRoom?.(e.target.value as HomeId)}>{(props.roomChoices??HOMES).map(h=><option key={h.id} value={h.id}>{h.label}</option>)}</select></label>:null;
  // The picker stays on the stage even when the dog drawing is late or WebGL is missing.
  if(failed||!url)return <div className="relative w-full h-full">{fallback}{roomPick}</div>;
  const asleep=!!props.petState.sleep?.asleep;
  const needs={
    sleeping:{Icon:Moon,text:'Dreaming…',action:undefined},
    sick:sickCause(props.petState)==='mess'?{Icon:Broom,text:'Ill from the mess · clean up, then medicine',action:'clean' as const}:{Icon:Thermometer,text:sickCause(props.petState)==='hunger'?'Feeling poorly · medicine, then food':'Feeling poorly · medicine',action:'medicine' as const},
    toilet:{Icon:Footprints,text:'Need to go! · walk',action:'walk' as const},
    bored:{Icon:Bone,text:'Bored… play with me?',action:'play' as const},
    hungry:{Icon:Utensils,text:'A little hungry · feed',action:'feed' as const},
    tired:{Icon:Battery,text:'Sleepy paws · tuck me in',action:undefined},
    dirty:{Icon:Broom,text:'A little cleanup?',action:((props.petState.poopCount??0)+life.peeCount>0?'clean':'groom') as 'clean'|'groom'},
    content:{Icon:Heart,text:'',action:undefined},
  }[mood];
  // ONE SOURCE OF ADVICE. nextStep() decides what comes first, for the care
  // panel and for the stage alike; the stage only says it in the dog's words.
  const step=nextStep(props.petState,dog.name,Date.now(),true,props.starts==='bowl');
  const callNeeds={
    hungry:{Icon:Utensils,text:'Hungry — feed me',action:'feed' as Interaction},
    dirty:{Icon:Broom,text:'Messy — clean me',action:((props.petState.poopCount??0)+life.peeCount>0?'clean':'groom') as Interaction},
    lonely:{Icon:Heart,text:'Where are you?',action:'pet' as Interaction},
    sick:needs,
    tantrum:{Icon:Wind,text:'Too wound up!',action:'walk' as Interaction},
    toilet:{Icon:Footprints,text:'I need to go out',action:'walk' as Interaction},
    bored:{Icon:Bone,text:'Bored — play with me',action:'play' as Interaction},
  };
  const call=props.petState.call;
  const calling=call&&(step.why==='call'||call.reason===mood)?callNeeds[call.reason]:null;
  const status=(calling?.text?calling:null)??(mood==='content'?null:needs);
  const StatusIcon=status?.Icon as React.ElementType;
  const ambientText:Record<string,string>={looking:'What was that?',yawning:'A little yawn…','ear-twitch':'Did I hear you?','head-tilt':'Hmm?','tail-wag':'Happy you’re here',shake:'Shake it off!',scratch:'An itchy spot…','paw-screen':'Are you there?','nose-nudge':'Hello, you.','play-bow':'Come play!',watching:'Keeping you company',sniffing:'So many interesting smells…',wandering:'A little wander',sitting:'Watching the world',trotting:'A quick dash!',stretching:'Biiig stretch',resting:'Just resting my paws',sighing:'Sigh…',bored:'Got anything fun?',toilet:'Sniff… need to go!',toileting:'Oops…',tired:'Time for a nap',sick:'Taking it easy',sleeping:'Dreaming…'};
  /** ONE THING, ONE PLACE. While the dog sleeps the daily status already
      says "Dreaming…" at the top of the stage; the ambient caption at the
      bottom said the same words again, in the same moment, at the other
      corner of the picture. The caption keeps its job — narrating a moment
      — and stays out of the way when the status is already telling it. */
  const starts=props.starts??null;
  const broughtText=starts==='toys'?`${dog.name} brought you some toys`:starts==='bowl'?`${dog.name} pushed the bowl over`:'';
  const ambientCaption=touchMessage||(!toileting&&['watching','looking','head-tilt','nose-nudge','sitting','paw-screen'].includes(ambient)&&broughtText)||(toileting?'Oops…':(mood==='sleeping'&&!calling?'':ambientText[ambient]));
  return <div className="relative w-full h-full overflow-hidden select-none illustrated-stage" data-mood={mood} data-daylight={daylight(Date.now())}>
    {(()=>{const s=homeScene(isHome(props.petState.home)?props.petState.home:'house');return <div className="home-scene" style={{'--now':clockMinutes(Date.now())} as React.CSSProperties} data-home={isHome(props.petState.home)?props.petState.home:'house'} data-asleep={!!props.petState.sleep?.asleep} aria-hidden="true"><div className="home-wall" dangerouslySetInnerHTML={{__html:s.wall}}/><div className="home-floor" dangerouslySetInnerHTML={{__html:s.floor}}/>{s.lamp&&<div className="home-wall home-light" dangerouslySetInnerHTML={{__html:s.lamp}}/>}<div className="home-wall home-keepsakes" dangerouslySetInnerHTML={{__html:keepsakeWall(isHome(props.petState.home)?props.petState.home:'house',props.petState)}}/>{!game&&!finding&&<div className="home-floor home-props">{homeProps(props.petState).map(p=><svg key={p.name} className={`home-prop home-prop--${p.name}`} data-prop={p.name} data-level={p.level} data-brought={starts===p.name} viewBox={p.box} dangerouslySetInnerHTML={{__html:p.art}}/>)}</div>}</div>;})()}
    <div ref={mount} hidden={!!props.petState.away} className="dog-art-layer w-full h-full cursor-pointer" role="img" aria-label={`${dog.name}, illustrated dog. Enter or space to pet.`} tabIndex={props.petState.away?-1:0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pet();}}}/>
    {!ready&&<p data-workspace-loading="true" role="status" className="absolute inset-x-0 top-10 flex justify-center pointer-events-none"><span className="label">{dog.name} is waking up…</span></p>}
    {game&&dock(<div className="catch-hud flex items-center justify-between text-[11px]">
      <div><span className="label text-accent">Catch · ball {game.target==='left'?'◀ left':'right ▶'}</span><span className="data ml-2" title={`Round ${game.round} of 5 · Score ${game.score}`}><span className="sr-only">Round </span>{game.round}/5 · <span className="sr-only">Score </span>{game.score}</span>{game.result&&<span className="ml-2 text-accent">{game.result}</span>}</div>
      <div className="flex gap-1"><button className="btn btn-quiet px-2" disabled={game.busy} aria-label="◀ Left" title="Left" onClick={()=>choose('left')}>◀</button><button className="btn btn-quiet px-2" disabled={game.busy} aria-label="Right ▶" title="Right" onClick={()=>choose('right')}>▶</button><button className="btn btn-quiet px-2" title="Close mini-game" onClick={closeGame}>✕</button></div>
    </div>)}
    {fetchConfused&&dock(<div className="fetch-first"><span>{dog.name} played, but can’t fetch yet.</span><button type="button" className="btn-quiet" onClick={()=>{setFetchConfused(false);latest.current.onTeachFetch?.(teachNext);}}>{teachNext==='fetch'?'Teach fetch ↗':isLearned(props.petState,teachNext)?`Practise ${teachLabel} ↗ (next word tomorrow)`:`Teach ${teachLabel} first ↗`}</button><button type="button" className="btn-quiet" aria-label="Close fetch introduction" onClick={()=>setFetchConfused(false)}>×</button></div>)}
    {(game?.busy||fetchConfused)&&<span key={game?.round??0} className={`illustration-ball illustration-ball--${game?.target??'left'} ${fetchConfused?'illustration-ball--untrained':''}`} role="img" aria-label={`Tennis ball toward ${game?.target??'left'}`}/> }
    {finding&&<TreatGame key={dog.id} name={dog.name} nose={props.petState.noseSkill??0} host={props.controlsHost}
      onTurn={away=>runTrick(away?'away':'back',true)}
      onLook={x=>{reaction.current.aimX=x;reaction.current.aimY=.5;}}
      onReact={hit=>runTrick(hit?'wiggle':'tilt',true)}
      onClose={()=>{closeFinding();stopFun();}}
      onComplete={won=>{closeFinding();stopFun();showCheer(won?'Clever nose!':'Good sniffing practice!');latest.current.onMiniGameComplete?.(won,'find-treat');}}/>}
    {!game&&!finding&&!toysOpen&&roomPick}
    {ready&&!game&&!finding&&!props.petState.away&&<div className="dog-toys" role="group" aria-label="Dog tricks and toys" data-open={toysOpen}><button type="button" className="btn-quiet toy-disclosure" aria-label="Tricks and toys" title="Tricks and toys" aria-expanded={toysOpen} onClick={()=>setToysOpen(o=>!o)}>{toysOpen?<X size={19}/>:<Shapes size={19}/>}</button>{toysOpen&&<>{([{kind:'highfive',label:'High five',Icon:Hand},{kind:'bow',label:'Play bow',Icon:ChevronsDown},{kind:'wiggle',label:'Happy wiggle',Icon:Music2},{kind:'zoomies',label:'Zoomies',Icon:Wind},{kind:'come',label:'Come closer',Icon:Footprints},{kind:'turn',label:'Turn around',Icon:RotateCw}] as const).map(({kind,label,Icon})=><button key={kind} type="button" className="btn-quiet" aria-label={label} title={trick?.kind===kind?undefined:label} disabled={!canPlay()||((kind==='come'||kind==='turn')&&!motionReady)} aria-pressed={trick?.kind===kind} onClick={()=>runTrick(kind)}><Icon size={19} aria-hidden="true"/></button>)}<button type="button" className="btn-quiet" aria-label="Find the treat" title="Find the treat" disabled={!canPlay()} onClick={startFinding}><Bone size={20} aria-hidden="true"/></button></>}</div>}
    {!game&&!finding&&cheer&&<div key={cheer.id} className="dog-cheer" aria-hidden="true">{[0,1,2].map(i=><Heart key={i} className="dog-love" style={{animationDelay:`${i*.12}s`,left:`${42+i*7}%`}} size={17} fill="currentColor"/>)}</div>}
    {!game&&!finding&&trick?.kind==='highfive'&&highFiveReady&&<button ref={pawTarget} className="paw-target" type="button" aria-label={`Give ${dog.name} a high five`} onClick={highFive}><Hand size={25} aria-hidden="true"/></button>}
    {ready&&!game&&!finding&&!cheer&&status&&<div className={`dog-daily-status dog-daily-status--${calling?'call':mood}`} role="status">{status.action?<button type="button" data-tap-through="canvas" disabled={!!props.interactionTrigger} aria-label={`${status.action} ${dog.name}: ${status.text}`} onClick={()=>latest.current.onCare?.(status.action!)}><StatusIcon size={16} aria-hidden="true"/>{status.text}</button>:mood==='tired'?<button type="button" onClick={()=>latest.current.onBed?.()}><StatusIcon size={16} aria-hidden="true"/>{status.text}</button>:<span><StatusIcon size={16} aria-hidden="true"/>{status.text}</span>}</div>}
    {toileting&&!asleep&&!props.petState.sick&&<span className="dog-pee-drops" aria-label="Having a wee"><Droplets size={20}/></span>}
    {asleep&&<span className="dog-snore absolute top-[43%] left-[50%] data" aria-label="Sleeping">z z</span>}

    {Array.from({length:Math.min(3,props.petState.poopCount||0)},(_,i)=><button key={i} className="illustration-mess" style={{left:`${65+i*9}%`}} onClick={()=>latest.current.onClean?.()} aria-label="Clean mess"><svg viewBox="0 0 40 36" width="30" height="28"><path d="M6 32Q-2 23 12 21Q3 12 19 11Q13 5 23 2Q22 11 27 14Q36 16 29 22Q44 26 34 32Z" fill="#786049" stroke="#33291f" strokeWidth="2"/></svg></button>)}
    {Array.from({length:life.peeCount},(_,i)=><button key={`pee-${i}`} type="button" className="illustration-puddle" style={{left:`${58-i*14}%`}} onClick={()=>latest.current.onClean?.()} aria-label="Clean puddle" title="Clean puddle"><svg viewBox="0 0 64 32" width="48" height="28" aria-hidden="true"><path d="M5 20C1 13 12 11 19 12C14 2 37 2 41 11C62 6 67 20 55 25C38 31 12 30 5 20Z" fill="#dfc577" stroke="#9b7a36" strokeWidth="1.5"/><path d="M12 20Q25 24 42 19M35 13l5-1" fill="none" stroke="#fff4c3" strokeWidth="2"/></svg></button>)}
    {!game&&!finding&&<div className="dog-stage-captions" data-cheering={!!cheer}>
      {cheer?<span className="dog-cheer-caption" role="status" aria-live="polite">{cheer.text}</span>:<>
        {!trick&&ambientCaption&&<span className="dog-ambient-caption" aria-live="off">{ambientCaption}</span>}
        <p className="dog-pet-hint">Stroke to pet</p>
      </>}
    </div>}
  </div>;
}
