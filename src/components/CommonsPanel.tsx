import type { PetReply } from '../domain/pet';
import { gameStorage, portalPlay, publicFile } from '../utils/portal';
import {IllustratedPark} from './IllustratedPark';
import {dogPlayMoment,PLAY_MOMENT_CARDS,SPRITE_GEN_REVIEW,type DogPlayKind,type DogPlayMoment} from '../utils/fluxDogPlay';
import {growthStage} from '../domain/growth';
import {FRIEND_WORD,friendLevel,gameState} from '../domain/companionGame';
import {inPark,outAt} from '../domain/parkHours';
import {daylight} from '../domain/daylight';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { MessageSquare, TriangleAlert, Upload, X, ZoomIn, ZoomOut, LocateFixed, Heart, HandHeart, Users, ChevronDown, Maximize2, Utensils, Link2, Copy, LogOut, Volleyball } from 'lucide-react';
import { useLivePark } from './useLivePark';
import { useWalkTogether } from './useWalkTogether';
import { newRoomName, type LiveDog } from '../domain/parkProtocol';
import { DogProfile, MetaverseNeighborDog } from '../types/dog';
import type {PetState} from '../domain/types';
import { DEFAULT_DOGS } from '../data/defaultDogs';
import { sound } from '../utils/proceduralAudio';

/**
 * THE CANINE COMMONS.
 *
 * One region of the cockpit: a 3D park the selected dog shares with its
 * neighbours, the list of who is in it, and the park's comms.
 *
 * THE LAW OF THIS FILE: NOTHING SCROLLS EXCEPT THE CHAT.
 *
 * The whole app is a fixed frame. This panel is a flex column with
 * `min-height: 0`; every child that can grow is allowed to shrink; text is
 * truncated; the only scroll container is the chat log, which is genuinely a
 * history. The 3D scene holds a fixed aspect ratio so the panel's height is
 * decided before the scene arrives, and it can only ever be clipped by the
 * frame that contains it — never pushed taller by it.
 *
 * The scene is a fixed-cost WebGL context: it is disposed — geometry,
 * materials, renderer, animation frame, listeners — when the panel unmounts.
 */

export interface CommonsPanelProps {
  myDog: DogProfile;
  onPet?: () => Promise<PetReply|undefined>;
  onClean?:()=>void;
  petState?:PetState;
  onSocialize?:(friend:string)=>void;
  onWalk?:(distance:number,seconds:number)=>void;
  guide?:React.ReactNode;
  /** Take the dog home (from the park). */
  onGoHome?:()=>void;
  /** The live park room this browser is in, if any (from an invite link). */
  liveRoom?:string|null;
  onLiveRoom?:(room:string|null)=>void;
}

const OWNER_KEY='tama_dog_chi_live_owner';
const STARTER_ART=['expo-2021','mali-2022','oreo-frenchie','paolo-pug','shiba-chai'];
const HEX=/^#[0-9a-fA-F]{6}$/;
/** Only what the park draws. Never the record. */
function liveDogFor(dog:DogProfile,owner:string,grown:number):LiveDog{
  const starter=DEFAULT_DOGS.find(d=>d.id===dog.id);
  const drawn=!!starter&&STARTER_ART.includes(dog.id)&&(['pattern','baseColor','secondaryColor','maskColor'] as const).every(k=>starter.avatarConfig[k]===dog.avatarConfig[k]);
  const hex=(c:string,fallback:string)=>HEX.test(c)?c:fallback;
  return {grown,name:dog.name.slice(0,24)||'Dog',breed:(dog.breed||'Dog').slice(0,40),art:drawn?dog.id:'',owner:owner.slice(0,32)||`${dog.name}'s person`,
    coat:{base:hex(dog.avatarConfig.baseColor,'#d8c5a3'),light:hex(dog.avatarConfig.secondaryColor,'#f5efdf'),dark:hex(dog.avatarConfig.maskColor,'#302c29')}};
}

/* ------------------------------------------------------------------ types */

interface ParkMessage {
  sender: string;
  text: string;
  /** Only real messages carry a clock time. Seeded lines are older than the session. */
  time?: string;
  /** Stable identity: the log drops its oldest line, so a position is not one. */
  id: number;
}
let messageSeq = 0;
const withId = (m: Omit<ParkMessage, 'id'>): ParkMessage => ({ ...m, id: ++messageSeq });

/** The shape the importer needs out of a friend's exported dog file. */
interface DogRecord {
  id?: string;
  name: string;
  breed: string;
  metaverseTribe?: string;
  metaverseBio?: string;
  avatarConfig: {
    baseColor: string;
    secondaryColor: string;
    maskColor: string;
    earShape: 'pricked' | 'floppy' | 'semi-pricked';
  };
}

type ImportResult = { ok: true; dog: DogRecord } | { ok: false; error: string };

type VisitorKind = 'you' | 'neighbour' | 'visitor';

interface ParkRow {
  id: string;
  name: string;
  breed: string;
  action: string;
  tribe: string;
  kind: VisitorKind;
}

interface NeighborEntry {
  data: MetaverseNeighborDog;
  group: THREE.Group;
  dir: THREE.Vector3;
  beacon: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
}

interface SceneApi {
  spawnNeighbor: (nbr: MetaverseNeighborDog) => void;
  removeNeighbor: (id: string) => void;
  pet: (id: string) => void;
  steer?: import('./IllustratedPark').ParkApi['steer'];
  cheer?: import('./IllustratedPark').ParkApi['cheer'];
  play?: import('./IllustratedPark').ParkApi['play'];
}

/* ------------------------------------------------------------- seed lines */

// The park is local: three lines of scene furniture, and the selected dog
// already in the scene. No clock times — these did not happen just now.
const seedMessages = (dog: DogProfile): ParkMessage[] => ([
  {
    sender: 'Somtum (Thai Ridgeback)',
    text: 'Just finished five laps around the agility ramp.',
  },
  {
    sender: 'Waffles (Pembroke Corgi)',
    text: 'Anyone dropping cheese at the water fountain?',
  },
  {
    sender: `${dog.name} (${dog.breed})`,
    text: 'Claimed the quiet spot by the pavilion. Settling in for a watch.',
  },
] as Omit<ParkMessage, 'id'>[]).map(withId);

const PARK_ACTIONS: MetaverseNeighborDog['action'][] = [
  'sniffing', 'walking', 'sitting', 'barking', 'running',
];

const randomPosition = (): [number, number, number] => [
  (Math.random() - 0.5) * 40,
  0,
  (Math.random() - 0.5) * 40,
];

/**
 * The old park's conversion, kept: a dog profile becomes a neighbour the park
 * can walk around with. `fallbackId` is used when the imported file carries
 * no id of its own, so two friends' dogs cannot collide on `visitor-undefined`.
 */
const dogProfileToNeighbor = (dog: DogRecord, fallbackId: string): MetaverseNeighborDog => ({
  id: `visitor-${dog.id || fallbackId}`,
  name: dog.name,
  breed: dog.breed,
  tribe: dog.metaverseTribe || 'Visiting Pack',
  ownerName: 'A friend',
  personality: dog.metaverseBio || 'A visiting dog in the park.',
  avatarColors: {
    base: dog.avatarConfig.baseColor,
    secondary: dog.avatarConfig.secondaryColor,
    mask: dog.avatarConfig.maskColor,
  },
  earShape: dog.avatarConfig.earShape === 'semi-pricked' ? 'pricked' : dog.avatarConfig.earShape,
  position: randomPosition(),
  action: PARK_ACTIONS[Math.floor(Math.random() * PARK_ACTIONS.length)],
  speed: 0.01 + Math.random() * 0.03,
});

/* -------------------------------------------------------------- validation */

const HEX_COLOUR = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const EAR_SHAPES = ['pricked', 'floppy', 'semi-pricked'];

/**
 * A FRIEND'S FILE, READ HONESTLY.
 *
 * The old importer swallowed every failure: a wrong file left the reader
 * looking at a park that did not change, with no way to tell a broken app
 * from a broken file. So every reason a file is refused is named, in a
 * sentence the reader can act on — and nothing is added to the park unless
 * the file is actually a dog.
 */
const validateDogFile = (raw: string): ImportResult => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'That file is not JSON — it could not be parsed.' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'That file is not a dog record — it is not a JSON object.' };
  }

  const rec = parsed as Record<string, unknown>;

  if (typeof rec.name !== 'string' || !rec.name.trim()) {
    return { ok: false, error: 'That file is not a dog record — it has no `name`.' };
  }
  if (typeof rec.breed !== 'string' || !rec.breed.trim()) {
    return { ok: false, error: 'That file is not a dog record — it has no `breed`.' };
  }

  const avatar = rec.avatarConfig;
  if (typeof avatar !== 'object' || avatar === null || Array.isArray(avatar)) {
    return { ok: false, error: 'That file is not a dog record — it has no `avatarConfig`.' };
  }
  const av = avatar as Record<string, unknown>;

  for (const key of ['baseColor', 'secondaryColor', 'maskColor'] as const) {
    const value = av[key];
    if (typeof value !== 'string' || !value.trim()) {
      return { ok: false, error: `That file is not a dog record — \`avatarConfig.${key}\` is missing.` };
    }
    if (!HEX_COLOUR.test(value.trim())) {
      return {
        ok: false,
        error: `That file is not a dog record — \`avatarConfig.${key}\` is not a hex colour (#rrggbb).`,
      };
    }
  }

  const earShape = av.earShape;
  if (typeof earShape !== 'string' || !earShape.trim()) {
    return { ok: false, error: 'That file is not a dog record — `avatarConfig.earShape` is missing.' };
  }
  if (!EAR_SHAPES.includes(earShape)) {
    return {
      ok: false,
      error: `That file is not a dog record — \`avatarConfig.earShape\` must be pricked, floppy or semi-pricked (this file says "${earShape}").`,
    };
  }

  return {
    ok: true,
    dog: {
      id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : undefined,
      name: rec.name.trim(),
      breed: rec.breed.trim(),
      metaverseTribe: typeof rec.metaverseTribe === 'string' ? rec.metaverseTribe : undefined,
      metaverseBio: typeof rec.metaverseBio === 'string' ? rec.metaverseBio : undefined,
      avatarConfig: {
        baseColor: (av.baseColor as string).trim(),
        secondaryColor: (av.secondaryColor as string).trim(),
        maskColor: (av.maskColor as string).trim(),
        earShape: earShape as DogRecord['avatarConfig']['earShape'],
      },
    },
  };
};

const clockNow = (): string =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/* --------------------------------------------------------------- the panel */

export const CommonsPanel: React.FC<CommonsPanelProps> = ({ myDog, onPet,onClean,petState,onSocialize,onWalk,guide,onGoHome,liveRoom=null,onLiveRoom }) => {
  /**
   * WATCH MODE — the park as a second screen.
   *
   * Full screen where the browser allows it (a fixed full-viewport layer
   * where it does not, as on iPhone). The camera pulls back to the whole
   * pack, your dog plays on its own, the screen is kept awake, and the
   * controls fade when the pointer is still. Esc, or the X, leaves.
   */
  const [watching,setWatching]=useState(false);
  const [watchIdle,setWatchIdle]=useState(false);
  const worldRef=useRef<HTMLDivElement>(null);
  const hungry=(petState?.needs.hunger??100)<35&&!petState?.sleep.asleep;
  const startWatching=()=>{setWatching(true);const el=worldRef.current;if(el?.requestFullscreen)el.requestFullscreen().catch(()=>{/* fixed layer is the fallback */});};
  const stopWatching=()=>{setWatching(false);if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});};
  useEffect(()=>{
   if(!watching)return;
   // The page behind watch mode is inert: keyboard and readers stay in the park until it closes.
   const opener=document.activeElement as HTMLElement|null,inerted:HTMLElement[]=[];
   for(let n:HTMLElement|null=worldRef.current;n&&n!==document.body;n=n.parentElement)for(const sib of Array.from(n.parentElement?.children??[]))if(sib!==n&&sib instanceof HTMLElement&&!sib.inert){sib.inert=true;inerted.push(sib);}
   worldRef.current?.querySelector<HTMLElement>('.park-watch-exit')?.focus();
   let lock:{release:()=>Promise<void>}|null=null;
   const wake=()=>{const nav=navigator as Navigator&{wakeLock?:{request:(t:'screen')=>Promise<{release:()=>Promise<void>}>}};nav.wakeLock?.request('screen').then(l=>{lock=l;}).catch(()=>{});};
   wake();
   const visible=()=>{if(document.visibilityState==='visible')wake();};
   let idle=0;const touch=()=>{setWatchIdle(false);clearTimeout(idle);idle=window.setTimeout(()=>setWatchIdle(true),3000);};touch();
   const fs=()=>{if(!document.fullscreenElement)setWatching(false);};
   const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')stopWatching();};
   document.addEventListener('visibilitychange',visible);document.addEventListener('fullscreenchange',fs);window.addEventListener('pointermove',touch);window.addEventListener('pointerdown',touch);window.addEventListener('keydown',esc);
   return()=>{clearTimeout(idle);void lock?.release().catch(()=>{});document.removeEventListener('visibilitychange',visible);document.removeEventListener('fullscreenchange',fs);window.removeEventListener('pointermove',touch);window.removeEventListener('pointerdown',touch);window.removeEventListener('keydown',esc);
   inerted.forEach(el=>{el.inert=false;});
   // Focus outside the fullscreen element is ignored until fullscreen ends.
   const back=()=>{if(opener?.isConnected)opener.focus();};
   if(document.fullscreenElement)document.addEventListener('fullscreenchange',back,{once:true});else back();
};
  },[watching]);
  const [clearPending,setClearPending]=useState(false);
  const [legacyScene,setLegacyScene]=useState(false);
  const pack=useMemo<MetaverseNeighborDog[]>(()=>[
    ...DEFAULT_DOGS.filter(d=>d.id!==myDog.id).map((d,i)=>({id:`pack-${d.id}`,name:d.name,breed:d.breed,tribe:'The home pack',ownerName:'Local companion',personality:d.metaverseBio,avatarColors:{base:d.avatarConfig.baseColor,secondary:d.avatarConfig.secondaryColor,mask:d.avatarConfig.maskColor},earShape:d.avatarConfig.earShape==='floppy'?'floppy' as const:'pricked' as const,position:[(i-1.5)*4,0,-5] as [number,number,number],action:'walking' as const,speed:.01})),
    // Only the hand-drawn household dogs. The placeholder visitors
    // (Somtum, Baozi, Waffles, the collie and Chai) are out of the park.
  ],[myDog.id]);
  // Who is out follows the clock; a dog leaves or arrives while you watch.
  const [minute,setMinute]=useState(()=>Date.now());
  useEffect(()=>{const t=setInterval(()=>setMinute(Date.now()),30_000);return()=>clearInterval(t);},[]);
  const out=pack.filter(n=>inPark(n.id.slice(5),myDog.id,minute)).map(n=>n.id).join();
  const parkNeighbors=useMemo(()=>pack.filter(n=>out.split(',').includes(n.id)),[pack,out]);
  const atHome=pack.filter(n=>!parkNeighbors.includes(n));
  const friends=petState?gameState(petState).friends:{};
  const heartRef=useRef<HTMLDivElement>(null);
  const stateRef=useRef(petState);stateRef.current=petState;
  const walkRef=useRef(onWalk);walkRef.current=onWalk;
  const socialRef=useRef(onSocialize);socialRef.current=onSocialize;
  const [drawer,setDrawer]=useState<'dogs'|'chat'|'live'|null>(null);
  const [zoom,setZoom]=useState(1);
  const zoomRef=useRef(1);
  const petCallback=useRef(onPet);petCallback.current=onPet;
  const focusRef=useRef<string|null>(null);
  const petTimes=useRef(new Map<string,number>());
  const lastPet=useRef(-Infinity);
  const changeZoom=(distance:number)=>{const next=Math.max(.85,Math.min(1.5,distance));zoomRef.current=next;setZoom(next);};
  const mountRef = useRef<HTMLDivElement>(null);
  const animFrameId = useRef<number | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [chatLog, setChatLog] = useState<ParkMessage[]>(() => seedMessages(myDog));
  const [chatInput, setChatInput] = useState('');
  const [visitors, setVisitors] = useState<MetaverseNeighborDog[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [parkAttempt, setParkAttempt] = useState(0);
  const [moment,setMoment]=useState<DogPlayMoment|null>(null);
  const momentTimer=useRef(0);
  const showMoment=(kind:DogPlayKind,a:string,b:string)=>{
    if(!PLAY_MOMENT_CARDS)return;
    setMoment(dogPlayMoment(kind,a,b));
    clearTimeout(momentTimer.current);
    momentTimer.current=window.setTimeout(()=>setMoment(null),16000);
  };
  useEffect(()=>()=>clearTimeout(momentTimer.current),[]);

  // Mirrors of state the animation loop and the scene builder read directly.
  const selectedIdRef = useRef<string | null>(null);
  const visitorsRef = useRef<MetaverseNeighborDog[]>([]);

  // The scene's handles, so a visitor can be spawned (or removed) from a
  // handler that lives outside the effect that built the scene.
  const sceneApiRef = useRef<SceneApi | null>(null);

  /* ---- LIVE PARK: friends' real dogs, by invite link ------------------- */
  const [owner,setOwner]=useState(()=>{try{return gameStorage.getItem(OWNER_KEY)||'';}catch{return '';}});
  const ownerName=owner.trim()||`${myDog.name}'s person`;
  const [liveNote,setLiveNote]=useState<string|null>(null);
  const liveNoteTimer=useRef(0);
  const sayLive=(text:string)=>{setLiveNote(text);clearTimeout(liveNoteTimer.current);liveNoteTimer.current=window.setTimeout(()=>setLiveNote(null),6000);};
  const walk=useWalkTogether(sayLive);
  const grown=petState?growthStage(petState).progress:1;
  const me=useMemo(()=>liveDogFor(myDog,ownerName,grown),[myDog,ownerName,grown]);
  const live=useLivePark({room:liveRoom,me,scene:()=>sceneApiRef.current,
    packDog:art=>pack.find(n=>n.id===`pack-${art}`),
    packOut:art=>parkNeighbors.find(n=>n.id===`pack-${art}`),
    hungry:()=>(stateRef.current?.needs.hunger??100)<35,
    onPetted:async by=>{
      const reply=await petCallback.current?.();
      if(reply?.reaction==='welcomed'){
        sceneApiRef.current?.cheer?.(myDogRowId);
        sayLive(`${by} petted ${myDog.name}.`);
      }else if(reply)sayLive(reply.note);
    },
    onNote:sayLive});
  const friendCount=Object.keys(live.friends).length;
  const inviteLink=liveRoom?`${location.origin}/?park=${liveRoom}`:'';
  const shareLink=async(link:string)=>{
    const text=`Come to the park with ${myDog.name}`;
    try{if(navigator.share&&matchMedia('(pointer: coarse)').matches){await navigator.share({title:'Tama-Dog-Chi park',text,url:link});return;}}catch{/* cancelled or unsupported: fall through to copying */}
    try{await navigator.clipboard.writeText(link);sayLive(`Link copied. Friends see ${myDog.name}'s name, look and play — nothing from the record.`);}catch{sayLive(`Send this link: ${link}`);}
  };
  const invite=()=>{if(liveRoom){setDrawer(drawer==='live'?null:'live');return;}const room=newRoomName();onLiveRoom?.(room);setDrawer('live');void shareLink(`${location.origin}/?park=${room}`);};
  const spawnedRef = useRef<Set<string>>(new Set());
  const neighborMeshesRef = useRef<NeighborEntry[]>([]);

  const myDogRowId = `you-${myDog.id}`;

  // Where your dog is, and where it is being sent. Read by the animation
  // loop, written by a click on the ground.
  const myDogPos = useRef<{ x: number; z: number; targetX: number; targetZ: number; angle: number }>(
    { x: 0, z: 0, targetX: 0, targetZ: 0, angle: 0 }
  );

  useEffect(() => {
    visitorsRef.current = visitors;
  }, [visitors]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  // Re-seed the feed when the dog changes: the park is about that dog.
  useEffect(() => {
    setChatLog(seedMessages(myDog));
    setSelectedId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myDog.id, myDog.name, myDog.breed]);

  /* ------------------------------------------------------------- the scene */

  useEffect(() => {
    const container = mountRef.current;
    if (!container||!legacyScene) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      // No WebGL: a blocklisted GPU, software rendering refused, or a
      // headless browser. The park cannot be drawn, and the panel says so
      // instead of showing a black rectangle — the rest of the region still
      // works.
      setWebglError(
        'This browser cannot draw the 3D park — WebGL is unavailable. The park needs a ' +
          'GPU-backed browser; the visitor list and park comms below still work.'
      );
      return;
    }

    const gl = renderer;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 400;

    setWebglError(null);

    const scene = new THREE.Scene();
    const stageColor=getComputedStyle(container.closest('.cockpit')||container).getPropertyValue('--stage-ground').trim()||'#e1e9d5';
    scene.background = new THREE.Color(stageColor);
    scene.fog = new THREE.FogExp2(stageColor, 0.022);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(0, 18, 22);
    camera.lookAt(0, 0, 0);

    gl.setSize(width, height);
    gl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(gl.domElement);

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.9));

    const sun = new THREE.DirectionalLight(0xffedd5, 1.8);
    sun.position.set(20, 30, 15);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.left = -25;
    sun.shadow.camera.right = 25;
    sun.shadow.camera.top = 25;
    sun.shadow.camera.bottom = -25;
    scene.add(sun);

    // Terrain: the park ground
    const groundGeo = new THREE.PlaneGeometry(60, 60, 32, 32);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xc5d4b2, roughness: 0.9 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Grid floor lines (Vignelli / architectural grid). Dim neutral on both
    // axes — a full-bleed amber grid decorates the floor and steals the accent.
    const grid = new THREE.GridHelper(60, 30, 0xa5b78e, 0xa5b78e);
    grid.position.y = 0.01;
    scene.add(grid);

    // Park furniture: agility ramp
    const rampGroup = new THREE.Group();
    rampGroup.position.set(-8, 0, -4);
    const rampMat = new THREE.MeshStandardMaterial({ color: 0x27272a });
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 1.8), rampMat);
    ramp.rotation.z = 0.25;
    ramp.position.y = 0.5;
    rampGroup.add(ramp);
    scene.add(rampGroup);

    // Pavilion
    const houseGroup = new THREE.Group();
    houseGroup.position.set(12, 0, -10);
    const houseWallMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 });
    const house = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.2, 3.5), houseWallMat);
    house.position.y = 1.1;
    house.castShadow = true;
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3, 1.2, 4), roofMat);
    roof.position.y = 2.8;
    roof.rotation.y = Math.PI / 4;
    houseGroup.add(house, roof);
    scene.add(houseGroup);

    // Water bowl station
    const bowlMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.2 });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.6, 0.3, 16), bowlMat);
    bowl.position.set(0, 0.15, -6);
    scene.add(bowl);

    // The selected dog, in its own coat.
    const myDogGroup = new THREE.Group();
    scene.add(myDogGroup);

    const coatMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(myDog.avatarConfig.baseColor || '#2b2623'),
    });
    const ruffMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(myDog.avatarConfig.secondaryColor || '#f4ede6'),
    });

    const dogBody = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 1.2), coatMat);
    dogBody.position.y = 0.65;
    dogBody.castShadow = true;
    myDogGroup.add(dogBody);

    const dogRuff = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.4), ruffMat);
    dogRuff.position.set(0, 0.75, 0.5);
    myDogGroup.add(dogRuff);

    const dogHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.5), coatMat);
    dogHead.position.set(0, 1.15, 0.65);
    myDogGroup.add(dogHead);

    const earGeo = new THREE.ConeGeometry(0.12, 0.28, 4);
    const earL = new THREE.Mesh(earGeo, coatMat);
    earL.position.set(-0.2, 1.5, 0.65);
    const earR = new THREE.Mesh(earGeo, coatMat);
    earR.position.set(0.2, 1.5, 0.65);
    myDogGroup.add(earL, earR);

    // Amber halo above your own dog — the accent marks the dog, nothing else.
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 16), haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, .025, 0);
    myDogGroup.add(halo);

    const artFiles:Record<string,string>={'expo-2021':'expo','mali-2022':'mali','oreo-frenchie':'oreo','paolo-pug':'paolo','shiba-chai':'hachiku'};
    const textures:THREE.Texture[]=[];let disposed=false;
    let ownArt:THREE.Sprite|null=null;
    const artFile=artFiles[myDog.id];
    const starter=DEFAULT_DOGS.find(d=>d.id===myDog.id);
    const originalCoat=starter&&(['pattern','baseColor','secondaryColor','maskColor'] as const).every(k=>starter.avatarConfig[k]===myDog.avatarConfig[k]);
    if(artFile&&originalCoat&&!myDog.avatarConfig.customModelUrl){
      const spriteUrl=publicFile(SPRITE_GEN_REVIEW?`dogs/sprites/${artFile}-stand.webp`:`dogs/${artFile}.webp`);
      new THREE.TextureLoader().load(spriteUrl,texture=>{
        if(disposed){texture.dispose();return;}
        texture.colorSpace=THREE.SRGBColorSpace;textures.push(texture);
        ownArt=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,alphaTest:.15}));
        ownArt.scale.set(3.3,3.3,1);ownArt.position.set(0,1.45,0);
        myDogGroup.children.forEach(child=>{if(child!==halo)child.visible=false;});
        myDogGroup.add(ownArt);
      });
    }
    /* ---------------------------------------------------- neighbour spawning */

    const disposeObject = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else if (material) material.dispose();
      });
    };

    const spawnNeighbor = (nbr: MetaverseNeighborDog) => {
      if (neighborMeshesRef.current.some((n) => n.data.id === nbr.id)) return;
      const group = new THREE.Group();
      group.position.set(nbr.position[0], 0, nbr.position[2]);

      const bodyMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(nbr.avatarColors.base),
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 1.0), bodyMat);
      body.position.y = 0.55;
      body.castShadow = true;
      group.add(body);

      const headMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(nbr.avatarColors.secondary ?? nbr.avatarColors.base),
      });
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.45, 0.45), headMat);
      head.position.set(0, 0.95, 0.5);
      group.add(head);

      const nEarGeo = new THREE.ConeGeometry(0.1, 0.24, 8);
      const nEarL = new THREE.Mesh(nEarGeo, bodyMat);
      nEarL.position.set(-0.16, 1.25, 0.5);
      const nEarR = new THREE.Mesh(nEarGeo, bodyMat);
      nEarR.position.set(0.16, 1.25, 0.5);
      group.add(nEarL, nEarR);

      // Name beacon — neutral until the dog is selected, amber when it is.
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0x71717a });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), beaconMat);
      beacon.position.set(0, 1.6, 0);
      group.add(beacon);

      scene.add(group);
      neighborMeshesRef.current.push({
        data: nbr,
        group,
        dir: new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2).normalize(),
        beacon,
        beaconMat,
      });
    };

    // Removing a neighbour DISPOSES it: the mesh leaves the scene and its
    // geometry and materials are released. The old panel left the visitor's
    // body standing in the park after "clear" — a dog the list no longer
    // mentions.
    const removeNeighbor = (id: string) => {
      const index = neighborMeshesRef.current.findIndex((n) => n.data.id === id);
      if (index === -1) return;
      const entry = neighborMeshesRef.current[index];
      scene.remove(entry.group);
      disposeObject(entry.group);
      neighborMeshesRef.current.splice(index, 1);
    };

    parkNeighbors.forEach((nbr) => spawnNeighbor(nbr));

    // Visitors that were already imported survive a rebuild of the scene
    // (a dog change), because they belong to the park, not to the render.
    visitorsRef.current.forEach((v) => {
      spawnNeighbor(v);
      spawnedRef.current.add(v.id);
    });

    const petDog=async (id:string)=>{
      setSelectedId(id);focusRef.current=id;
      const now=performance.now();if(now-lastPet.current<900)return;
      lastPet.current=now;
      if(id===`you-${myDog.id}`){
        const reply=await petCallback.current?.();
        if(disposed||!reply)return;
        if(reply.reaction!=='welcomed'||stateRef.current?.away)setNote(reply.note);
        if(reply.reaction!=='welcomed')return;
      }
      petTimes.current.set(id,performance.now());sound.happyYip();
    };
    const legacyApi={ spawnNeighbor, removeNeighbor, pet:petDog };
    sceneApiRef.current = legacyApi;

    /* ---------------------------------------------------------- the pointer */

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handleCanvasClick = (e: MouseEvent, stroke=false) => {
      const rect = gl.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);

      const targets=[{id:`you-${myDog.id}`,group:myDogGroup},...neighborMeshesRef.current.map(n=>({id:n.data.id,group:n.group}))];
      const closest=targets.flatMap(target=>raycaster.intersectObject(target.group,true).filter(hit=>hit.object.visible).map(hit=>({id:target.id,distance:hit.distance}))).sort((a,b)=>a.distance-b.distance)[0];
      if(closest){petDog(closest.id);return;}

      if(stroke)return;
      if(stateRef.current?.sleep.asleep||stateRef.current?.sick){setNote(`${myDog.name} is resting. Walk after a nap or recovery.`);return;}
      focusRef.current=null;
      // The ground: run there.
      const groundHits = raycaster.intersectObject(ground);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        myDogPos.current.targetX = pt.x;
        myDogPos.current.targetZ = pt.z;
        sound.happyYip();
      }
    };

    // Pinch and wheel change camera distance; a stroke pets the dog under the pointer.
    const pointers=new Map<number,{x:number;y:number}>();let pinchDistance=0,suppressClick=false,pinching=false;
    const down=(e:PointerEvent)=>{if(!pointers.size){suppressClick=false;pinching=false;}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});gl.domElement.setPointerCapture(e.pointerId);if(pointers.size>1){suppressClick=true;pinching=true;}};
    const move=(e:PointerEvent)=>{
      if(!pointers.has(e.pointerId))return;
      const old=pointers.get(e.pointerId)!;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size===2){const [a,b]=[...pointers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinchDistance)changeZoom(zoomRef.current*pinchDistance/d);pinchDistance=d;}
      else if(!pinching&&Math.hypot(old.x-e.clientX,old.y-e.clientY)>2){suppressClick=true;handleCanvasClick(e,true);}
    };
    const up=(e:PointerEvent)=>{pointers.delete(e.pointerId);pinchDistance=0;};
    const click=(e:MouseEvent)=>{if(!suppressClick)handleCanvasClick(e);suppressClick=false;};
    const wheel=(e:WheelEvent)=>{e.preventDefault();changeZoom(zoomRef.current*Math.exp(e.deltaY*.001));};
    gl.domElement.style.touchAction='none';
    gl.domElement.addEventListener('click',click);
    gl.domElement.addEventListener('pointerdown',down);gl.domElement.addEventListener('pointermove',move);
    gl.domElement.addEventListener('pointerup',up);gl.domElement.addEventListener('pointercancel',up);
    gl.domElement.addEventListener('wheel',wheel,{passive:false});

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(
        'The GPU dropped the 3D park — the WebGL context was lost. The visitor list and ' +
          'park comms below still work; reloading the app brings the park back.'
      );
    };
    gl.domElement.addEventListener('webglcontextlost', handleContextLost);

    /* ------------------------------------------------------------- keyboard */

    const keysPressed: Record<string, boolean> = {};
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLElement && target.isContentEditable);

    const handleKeyDown = (e: KeyboardEvent) => {
      // Never steal a key from a field the reader is typing in.
      if (isTyping(e.target)) return;
      keysPressed[e.key.toLowerCase()] = true;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    const stopKeys=()=>{for(const key in keysPressed)delete keysPressed[key];};
    const pause=()=>{if(document.hidden)stopKeys();};
    window.addEventListener('blur',stopKeys);
    document.addEventListener('visibilitychange',pause);

    /* ------------------------------------------------------------- the loop */

    const clock = new THREE.Clock();let lastSocial=-Infinity;

    const animate = () => {
      animFrameId.current = requestAnimationFrame(animate);
      const delta = Math.min(.08,clock.getDelta());
      if(document.hidden)return;
      const elapsed = clock.elapsedTime;
      const beforeX=myDogPos.current.x,beforeZ=myDogPos.current.z;

      let manualMove = false;
      const resting=!!stateRef.current?.sleep.asleep||!!stateRef.current?.sick;
      const speed = resting?0:7.0 * delta;
      if (keysPressed['w'] || keysPressed['arrowup']) {
        myDogPos.current.z -= speed;
        myDogPos.current.targetZ = myDogPos.current.z;
        manualMove = true;
      }
      if (keysPressed['s'] || keysPressed['arrowdown']) {
        myDogPos.current.z += speed;
        myDogPos.current.targetZ = myDogPos.current.z;
        manualMove = true;
      }
      if (keysPressed['a'] || keysPressed['arrowleft']) {
        myDogPos.current.x -= speed;
        myDogPos.current.targetX = myDogPos.current.x;
        manualMove = true;
      }
      if (keysPressed['d'] || keysPressed['arrowright']) {
        myDogPos.current.x += speed;
        myDogPos.current.targetX = myDogPos.current.x;
        manualMove = true;
      }

      if (!manualMove) {
        const dx = myDogPos.current.targetX - myDogPos.current.x;
        const dz = myDogPos.current.targetZ - myDogPos.current.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist > 0.1) {
          myDogPos.current.x += (dx / dist) * Math.min(speed, dist);
          myDogPos.current.z += (dz / dist) * Math.min(speed, dist);
          myDogPos.current.angle = Math.atan2(dx, dz);
        }
      }

      myDogPos.current.x = Math.max(-28, Math.min(28, myDogPos.current.x));
      myDogPos.current.z = Math.max(-28, Math.min(28, myDogPos.current.z));

      // A 7-unit/s fallback walk is comparable to a ~70-unit/s garden walk.
      const distanceWalked=Math.hypot(myDogPos.current.x-beforeX,myDogPos.current.z-beforeZ);
      if(!resting&&distanceWalked>.0001)walkRef.current?.(distanceWalked*10,delta);

      myDogGroup.position.set(myDogPos.current.x, 0, myDogPos.current.z);
      myDogGroup.rotation.y = myDogPos.current.angle;

      const isMoving =
        !resting&&(Math.hypot(myDogPos.current.targetX-myDogPos.current.x,myDogPos.current.targetZ-myDogPos.current.z)>.1||manualMove);
      dogBody.position.y = isMoving ? 0.65 + Math.abs(Math.sin(elapsed * 12)) * 0.1 : 0.65;

      const focus=neighborMeshesRef.current.find(n=>n.data.id===focusRef.current)?.group.position??myDogGroup.position;
      const distance=9/zoomRef.current;
      camera.position.x += (focus.x - camera.position.x) * .07;
      camera.position.y += (distance*.68 - camera.position.y) * .07;
      camera.position.z += (focus.z + distance - camera.position.z) * .07;
      camera.lookAt(focus.x, .8, focus.z);
      const ownPet=Math.max(0,1-(performance.now()-(petTimes.current.get(`you-${myDog.id}`)??-Infinity))/1800);
      myDogGroup.scale.setScalar((stateRef.current?growthStage(stateRef.current).scale:1)*(1+Math.sin(ownPet*Math.PI*4)*ownPet*.035));
      halo.visible=ownPet>0||selectedIdRef.current===`you-${myDog.id}`;
      gl.domElement.dataset.zoom=distance.toFixed(2);gl.domElement.dataset.lastPet=String(lastPet.current);
      gl.domElement.dataset.petDog=focusRef.current??'';
      const screen=myDogGroup.position.clone().add(new THREE.Vector3(0,1,0)).project(camera);
      gl.domElement.dataset.dogX=String((screen.x+1)*container.clientWidth/2);gl.domElement.dataset.dogY=String((1-screen.y)*container.clientHeight/2);

      if(ownArt)ownArt.position.y=1.45+(isMoving?Math.abs(Math.sin(elapsed*9))*.08:Math.sin(elapsed*2)*.015);
      halo.rotation.z = elapsed * 1.5;

      const selected = selectedIdRef.current;
      neighborMeshesRef.current.forEach((nbr, i) => {
        if (nbr.data.action !== 'sitting') {
          nbr.group.position.addScaledVector(nbr.dir, nbr.data.speed*delta*60);
          if (Math.abs(nbr.group.position.x) > 26) nbr.dir.x = -nbr.dir.x;
          if (Math.abs(nbr.group.position.z) > 26) nbr.dir.z = -nbr.dir.z;
          nbr.group.rotation.y = Math.atan2(nbr.dir.x, nbr.dir.z);
          nbr.group.position.y = Math.abs(Math.sin(elapsed * 8 + i)) * 0.05;
        }

        // The beacon is the selection: amber for the dog in hand, neutral for
        // the rest. One accent, one meaning.
        const affection=Math.max(0,1-(performance.now()-(petTimes.current.get(nbr.data.id)??-Infinity))/1800);
        nbr.group.scale.setScalar(1+Math.sin(affection*Math.PI*4)*affection*.06);
        const isSelected = nbr.data.id === selected;
        const wanted = isSelected ? 0xf59e0b : 0x71717a;
        if (nbr.beaconMat.color.getHex() !== wanted) nbr.beaconMat.color.setHex(wanted);
        const scale = isSelected ? 1.8 : 1;
        if (nbr.beacon.scale.x !== scale) nbr.beacon.scale.setScalar(scale);
      });

      const closestNeighbor=neighborMeshesRef.current.find(n=>n.group.position.distanceTo(myDogGroup.position)<2.4);
      if(!resting&&closestNeighbor&&elapsed-lastSocial>30){lastSocial=elapsed;socialRef.current?.(closestNeighbor.data.id.slice(5));gl.domElement.dataset.socialWith=closestNeighbor.data.id;}
      const affection=Math.max(0,1-(performance.now()-(petTimes.current.get(focusRef.current??'')??-Infinity))/1800);
      if(heartRef.current){const pos=focus.clone().add(new THREE.Vector3(0,2.8+(.8-affection)*.8,0)).project(camera);heartRef.current.style.left=`${(pos.x+1)*50}%`;heartRef.current.style.top=`${(1-pos.y)*50}%`;heartRef.current.style.opacity=String(affection);}
      gl.render(scene, camera);
    };

    animate();

    /* --------------------------------------------------------------- resize */

    // The panel is sized by the frame around it, and the frame changes shape
    // (a narrow screen shows one region, a wide screen shows five). A
    // ResizeObserver is the honest instrument: the scene follows its box.
    const applySize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      gl.setSize(w, h);
    };
    applySize();

    const resizeObserver = new ResizeObserver(applySize);
    resizeObserver.observe(container);

    /* ------------------------------------------------------------- teardown */

    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
      animFrameId.current = null;
      resizeObserver.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur',stopKeys);
      document.removeEventListener('visibilitychange',pause);
      gl.domElement.removeEventListener('click',click);
      gl.domElement.removeEventListener('pointerdown',down);gl.domElement.removeEventListener('pointermove',move);gl.domElement.removeEventListener('pointerup',up);gl.domElement.removeEventListener('pointercancel',up);gl.domElement.removeEventListener('wheel',wheel);
      gl.domElement.removeEventListener('webglcontextlost', handleContextLost);

      if(sceneApiRef.current===legacyApi){sceneApiRef.current=null;spawnedRef.current.clear();}
      neighborMeshesRef.current = [];

      scene.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else if (material) material.dispose();
      });
      scene.clear();

      disposed=true;textures.forEach(texture=>texture.dispose());
      gl.dispose();
      if (gl.domElement.parentElement === container) {
        container.removeChild(gl.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myDog.id, myDog.avatarConfig.baseColor, myDog.avatarConfig.secondaryColor,legacyScene]);

  /* ----------------------------------------------- visitors vs. the scene */

  // The list and the scene are kept in step: a visitor that arrives is
  // spawned, a visitor that is cleared is removed AND disposed.
  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;

    const wanted = new Set(visitors.map((v) => v.id));
    for (const id of Array.from(spawnedRef.current)) {
      if (!wanted.has(id)) {
        api.removeNeighbor(id);
        spawnedRef.current.delete(id);
      }
    }
    for (const visitor of visitors) {
      if (!spawnedRef.current.has(visitor.id)) {
        api.spawnNeighbor(visitor);
        spawnedRef.current.add(visitor.id);
      }
    }
  }, [visitors]);

  /* ------------------------------------------------------------- behaviour */

  const broadcast = (text?: string) => {
    const message =
      text || (chatInput.trim() ? chatInput.trim() : `Woof! (greetings from ${myDog.name})`);
    sound.bark();
    setChatLog((prev) => [
      ...prev.slice(-8),
      withId({
        sender: `${myDog.name} (${myDog.breed})`,
        text: message,
        time: clockNow(),
      }),
    ]);
    setChatInput('');
  };

  const handleImportVisitor = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    // Let the same file be chosen again after a failure.
    input.value = '';
    if (!file) return;

    let raw: string;
    try {
      raw = await file.text();
    } catch {
      setNote(`"${file.name}" could not be read.`);
      return;
    }

    const result = validateDogFile(raw);
    if (!result.ok) {
      // Nothing is added to the park, and the reader is told why.
      setNote(result.error);
      return;
    }

    const visitor = dogProfileToNeighbor(result.dog, `v-${Date.now()}`);
    setVisitors((prev) => [...prev, visitor]);
    setNote(null);
    sound.bark();

    setChatLog((prev) => [
      ...prev.slice(-8),
      withId({
        sender: 'Park',
        text: sceneApiRef.current
          ? `${visitor.name} the ${visitor.breed} has entered the park.`
          : `${visitor.name} the ${visitor.breed} joined the visitor list — the park renderer is unavailable on this browser.`,
        time: clockNow(),
      }),
    ]);
  };

  const clearVisitors = () => {
    if (!visitors.length) return;
    const count = visitors.length;
    visitors.forEach(v=>{sceneApiRef.current?.removeNeighbor(v.id);spawnedRef.current.delete(v.id);});
    setVisitors([]);
    setSelectedId((current) => {
      if (current && current.startsWith('visitor-')) return null;
      return current;
    });
    sound.happyYip();
    setChatLog((prev) => [
      ...prev.slice(-8),
      withId({
        sender: 'Park',
        text:
          count === 1
            ? 'The visitor has left the park.'
            : `The ${count} visitors have left the park.`,
        time: clockNow(),
      }),
    ]);
  };

  /* ---------------------------------------------------------------- rows */

  const rows = useMemo<ParkRow[]>(
    () => [
      {
        id: myDogRowId,
        name: myDog.name,
        breed: myDog.breed,
        action: 'with you',
        tribe: myDog.metaverseTribe || 'Your pack',
        kind: 'you',
      },
      ...parkNeighbors.map((n) => ({
        id: n.id,
        name: n.name,
        breed: n.breed,
        action: n.action,
        tribe: n.tribe,
        kind: 'neighbour' as VisitorKind,
      })),
      ...visitors.map((v) => ({
        id: v.id,
        name: v.name,
        breed: v.breed,
        action: v.action,
        tribe: v.tribe,
        kind: 'visitor' as VisitorKind,
      })),
    ],
    [myDog, myDogRowId, visitors,parkNeighbors]
  );

  const selectedRow = rows.find((r) => r.id === selectedId) ?? null;
  const shownNeighbors=useRef(parkNeighbors);
  useEffect(()=>{
    const before=shownNeighbors.current;shownNeighbors.current=parkNeighbors;const api=sceneApiRef.current;if(!api)return;
    before.filter(n=>!parkNeighbors.includes(n)).forEach(n=>{
      // His Pet button is already gone, so keyboard focus would fall to the page.
      if(n.id===selectedIdRef.current&&document.activeElement===document.body)document.querySelector<HTMLElement>('[aria-controls=park-roster]')?.focus();
      api.removeNeighbor(n.id);setSelectedId(id=>id===n.id?null:id);});
    // A friend's dog that wears the same drawing stands in for ours until it leaves.
    const visiting=Object.values(live.friends).map(f=>`pack-${f.dog.art}`);
    parkNeighbors.filter(n=>!before.includes(n)&&!visiting.includes(n.id)).forEach(n=>api.spawnNeighbor(n));
  },[parkNeighbors]);
  const sceneCount = 1 + parkNeighbors.length + visitors.length;

  return (
    <section className="panel region-commons h-full" aria-label="Commons">
      {/* ---- the head: what this region is, and its two controls -------- */}
      <header className="panel-head">
        <h2 className="label text-zinc-300 truncate" title={selectedRow?.name}>Park{selectedRow&&<span className="park-focus-name"> · {selectedRow.name}</span>}</h2>
        <div className="flex items-center gap-1.5 min-w-0">
          <label className="btn btn-quiet min-h-0 px-1.5 py-1 text-[10px] cursor-pointer shrink-0">
            <Upload size={11} aria-hidden="true" />
            Import
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImportVisitor}
              className="hidden"
              aria-label="Import a friend's exported dog JSON"
            />
          </label>
          <button
            onClick={()=>setClearPending(true)}
            disabled={visitors.length === 0}
            className="btn btn-quiet min-h-0 px-1.5 py-1 text-[10px] shrink-0"
            aria-label="Clear the visitors from the park"
          >
            Clear
          </button>
        </div>
      </header>

      <div className="panel-body park-body">
        {/* ---- 1. THE PARK ------------------------------------------------
            The scene holds a fixed aspect ratio, so the panel's height is
            decided before the WebGL context exists. It can shrink; it can
            never grow the region. */}
        <div ref={worldRef} data-daylight={daylight(minute)} className={`park-world relative w-full overflow-hidden border-hairline-b${watching?' park-world--watching':''}${watching&&watchIdle?' park-world--idle':''}`}>
          <div ref={mountRef} className="park-simple absolute inset-0 cursor-crosshair" hidden={!legacyScene}/>
          {!legacyScene&&<IllustratedPark key={parkAttempt} appearance={myDog} dogId={myDog.id} name={myDog.name} petState={petState} neighbors={[...parkNeighbors,...visitors]} zoom={zoom} focusId={selectedId} onZoom={changeZoom} onSelect={setSelectedId} onPet={async()=>{const reply=await petCallback.current?.();if(reply&&(reply.reaction!=='welcomed'||stateRef.current?.away))setNote(reply.note);return reply;}} onClean={onClean} onSocialize={friend=>socialRef.current?.(friend)} ambient={watching} onIntent={liveRoom?live.sendIntent:undefined} onPetRemote={live.petFriend} onDogPlay={m=>showMoment(m.kind,m.a,m.b)} onWalk={onWalk} onReady={api=>{sceneApiRef.current=api;live.resync();spawnedRef.current=new Set(visitorsRef.current.map(v=>v.id));setWebglError(null);}} onError={setWebglError}/>}

          {webglError && (
            <div className="park-error absolute inset-0 flex items-center justify-center p-4">
              <div role="alert" className="text-center max-w-[36ch] border-hairline bg-[var(--bg-surface)] p-3">
                <p className="label mb-1">Park scene unavailable</p>
                <p className="text-[11px] leading-relaxed text-zinc-400">{webglError}</p>
                <div className="flex flex-wrap justify-center gap-2 mt-2">
                  <button type="button" className="btn btn-accent text-[13px] px-3" onClick={()=>{setWebglError(null);setParkAttempt(a=>a+1);}}>Try again</button>
                  <button type="button" className="btn-quiet" onClick={()=>{setWebglError(null);setLegacyScene(!legacyScene);}}>Try {legacyScene?'illustrated':'simple 3D'} view</button>
                </div>
              </div>
            </div>
          )}

          <div ref={heartRef} className="park-affection" aria-hidden="true"><Heart size={25} fill="currentColor"/></div>
          {watching&&<div className="park-watch-overlay">
            <p className="park-watch-title">{myDog.name} at the park{friendCount?` · live with ${friendCount} friend${friendCount===1?'':'s'}`:''}</p>
            {liveNote&&<p className="park-watch-note" role="status">{liveNote}</p>}
            <button type="button" className="park-watch-exit" aria-label="Stop watching" onClick={stopWatching}><X size={20}/></button>
            {hungry&&<div className="park-watch-hungry" role="status"><span>{myDog.name} is hungry.</span>{onGoHome&&<button type="button" onClick={()=>{stopWatching();onGoHome();}}><Utensils size={16}/>Take {myDog.name} home to eat</button>}</div>}
          </div>}

        </div>
        {guide&&<div className="park-guide">{guide}</div>}
        {PLAY_MOMENT_CARDS&&moment&&<figure className="park-moment">
          <img src={moment.src} alt={moment.alt} width={72} height={48}/>
          <figcaption aria-live="polite"><span className="label">Illustrated moment</span><span>{moment.caption}</span></figcaption>
          <button type="button" aria-label="Dismiss the illustrated moment" onClick={()=>{clearTimeout(momentTimer.current);setMoment(null);}}><X size={12}/></button>
        </figure>}
        {clearPending&&<div className="park-clear-confirm" role="group" aria-label="Confirm clearing visitors"><span>Let {visitors.length} visitor{visitors.length===1?'':'s'} leave?</span><button type="button" className="btn-quiet" onClick={()=>{clearVisitors();setClearPending(false);}}>Clear visitors</button><button type="button" className="btn-quiet" onClick={()=>setClearPending(false)}>Keep them</button></div>}
        <div className="park-drawers" role="group" aria-label="Park details">

          <button type="button" aria-label={`${sceneCount} dogs`} aria-expanded={drawer==='dogs'} aria-controls="park-roster" onClick={()=>setDrawer(drawer==='dogs'?null:'dogs')}><Users size={18}/><span>{sceneCount}<span className="park-dogs-word"> dogs</span></span><ChevronDown className="park-roster-chevron" size={14}/></button>
          <div className="park-selected-inline">{selectedRow&&<><span>{selectedRow.name}</span><button type="button" aria-label={`Pet ${selectedRow.name}`} title={`Pet ${selectedRow.name}`} onClick={()=>sceneApiRef.current?.pet(selectedRow.id)}><HandHeart size={20}/></button>{!legacyScene&&!petState?.sleep.asleep&&!petState?.sick&&<button type="button" aria-label={selectedRow.id===myDogRowId?`Play chase with ${myDog.name}`:`Play with ${selectedRow.name}`} title={selectedRow.id===myDogRowId?`Play chase with ${myDog.name}`:`Play with ${selectedRow.name}`} onClick={()=>sceneApiRef.current?.play?.(selectedRow.id===myDogRowId?undefined:selectedRow.id)}><Volleyball size={20}/></button>}</>}</div>
          {!portalPlay&&<button type="button" className={liveRoom?'park-invite park-live-on':'park-invite'} aria-expanded={drawer==='live'} aria-controls="park-live" aria-label={liveRoom?'Live park':'Invite a friend to this park'} onClick={invite} title={liveRoom?'Live park':'Invite a friend to this park'}><Link2 size={18}/><span>{liveRoom?(live.status==='live'?`Live · ${friendCount+1}`:'Connecting…'):'Invite'}</span></button>}
          <div className="park-camera" role="group" aria-label="Park camera">
            <button type="button" aria-label="Zoom in" disabled={zoom>=1.5} onClick={()=>changeZoom(zoomRef.current*1.2)}><ZoomIn size={20}/></button>
            <button type="button" aria-label="Zoom out" disabled={zoom<=.85} onClick={()=>changeZoom(zoomRef.current/1.2)}><ZoomOut size={20}/></button>
            <button type="button" aria-label="Find my dog" onClick={()=>{focusRef.current=null;changeZoom(1);setSelectedId(myDogRowId);}}><LocateFixed size={20}/></button>
            <button type="button" aria-label="Watch the park full screen" title="Watch full screen" onClick={startWatching} disabled={legacyScene}><Maximize2 size={20}/></button>
          </div>
          <button type="button" aria-expanded={drawer==='chat'} aria-controls="park-chat" onClick={()=>setDrawer(drawer==='chat'?null:'chat')}><MessageSquare size={18}/><span className="sr-only">Chat</span></button>
        </div>
        {/* ---- 2. WHO IS HERE --------------------------------------------
            One compact line per dog. It is not a scroll container: the law
            allows exactly one of those, and the chat log is the one that
            earns it. */}
        <div id="park-live" className="park-live" hidden={drawer!=='live'||!liveRoom}>
          <p>Friends who open this link bring their dog to your park. They see {myDog.name}'s name, look and play — nothing from the record.</p>
          <div className="park-live-row"><input readOnly value={inviteLink} aria-label="Invite link" onFocus={e=>e.currentTarget.select()}/><button type="button" onClick={()=>void shareLink(inviteLink)}><Copy size={16}/><span>Copy</span></button></div>
          <label className="park-live-row"><span>Shown as</span><input value={owner} maxLength={32} placeholder={`${myDog.name}'s person`} onChange={e=>{setOwner(e.target.value);try{gameStorage.setItem(OWNER_KEY,e.target.value);}catch{/* not remembered */}}}/></label>
          <div className="park-live-row"><span className="park-live-status">{live.status==='live'?(friendCount?`${friendCount} friend${friendCount===1?'':'s'} here`:'Waiting for friends'):live.status==='lost'?'Connection lost':live.status==='full'?'Park full':'Connecting…'}</span><button type="button" onClick={()=>{onLiveRoom?.(null);setDrawer(null);}}><LogOut size={16}/><span>Leave live park</span></button></div>
        </div>
        <div id="park-roster" className="park-roster" hidden={drawer!=='dogs'}>
          <div className="park-roster-tools">
          <button type="button" className="park-view-toggle btn-quiet" onClick={()=>setLegacyScene(!legacyScene)}>{legacyScene?'Illustrated garden':'Simple 3D view'}</button>
          {walk.show&&<label className="follow-hours park-walk-together shrink-0"><input type="checkbox" checked={walk.on} onClick={()=>void walk.toggle()} onChange={()=>{}}/><span className="follow-box" aria-hidden="true"/><span>Walk together</span></label>}
          </div>
          <ul className="min-h-0 overflow-hidden">
            {rows.map((row) => {
              const isSelected = row.id === selectedId;
              return (
                <li
                  key={row.id}
                  className={`border-hairline-b border-l-2 last:border-hairline-b-0 ${
                    isSelected ? 'border-l-accent' : 'border-l-transparent'
                  }`}
                >
                  <button
                    onClick={() => {
                      setSelectedId(isSelected ? null : row.id);
                      focusRef.current=row.id;
                      sound.bark();
                    }}
                    aria-pressed={isSelected}
                    className="w-full min-h-0 px-2 py-[3px] border-0 bg-transparent hover:bg-elevated flex items-center gap-2 justify-start text-left"
                  >
                    {/* A dog's name and its breed are ONE identity, so they
                        sit together. They used to each take half the row,
                        which pushed the breed into the middle of the screen
                        and left it looking like a third column that had
                        nothing to do with the name. The state goes to the
                        edge; the middle is allowed to be empty. */}
                    <span
                      className={`font-display text-[11px] truncate shrink-0 ${
                        isSelected ? 'text-accent' : 'text-zinc-100'
                      }`}
                    >
                      {row.name}
                    </span>
                    <span title={row.breed} className="text-[10px] text-faint truncate min-w-0">
                      {row.breed}
                    </span>
                    <span className="label shrink-0 ml-auto">{FRIEND_WORD[friendLevel(friends[row.id.slice(5)])]||row.action}</span>
                  </button>
                </li>
              );
            })}
            {atHome.map(n=><li key={n.id} data-at-home className="border-hairline-b border-l-2 border-l-transparent last:border-hairline-b-0 px-2 py-[3px] flex items-center gap-2">
              <span className="font-display text-[11px] shrink-0">{n.name}</span><span className="label shrink-0 ml-auto">at home until {outAt(n.id.slice(5))}</span>
            </li>)}
          </ul>
        </div>

        {/* ---- 3. THE NOTE ------------------------------------------------
            What the import did, said once, in the panel, in a line. Nothing
            pops over the reader. */}
        {petState?.away&&<p className="park-live-note" role="status">{myDog.name} is wary. Try a gentle pet.</p>}
        {liveNote&&!watching&&<p className="park-live-note" role="status">{liveNote}</p>}
        {note && (
          <div
            className="park-import-note shrink-0 flex items-start gap-2 border-hairline bg-elevated px-2 py-1.5"
            role="status"
            aria-live="polite"
          >
            <TriangleAlert size={12} className="text-accent shrink-0 mt-[1px]" aria-hidden="true" />
            <p className="text-[11px] leading-snug text-zinc-200 min-w-0 flex-1">{note}</p>
            <button
              onClick={() => setNote(null)}
              aria-label="Dismiss the note"
              className="btn btn-quiet w-5 h-5 min-h-0 p-0 shrink-0"
            >
              <X size={11} />
            </button>
          </div>
        )}

        {/* ---- 4. THE PARK COMMS ------------------------------------------
            The one place in this panel where a list is honestly longer than
            the space it was given. */}
        <div id="park-chat" hidden={drawer!=='chat'} className="park-chat panel-scroll px-2 py-1.5">
          {chatLog.map((message) => (
            <div
              key={message.id}
              className="border-hairline-b pb-1 mb-1 last:border-hairline-b-0 last:mb-0 last:pb-0"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={`text-[11px] font-semibold truncate min-w-0 ${
                    message.sender.startsWith(myDog.name) ? 'text-accent' : 'text-zinc-200'
                  }`}
                >
                  {message.sender}
                </span>
                {message.time && (
                  <span className="data text-[10px] text-faint shrink-0">{message.time}</span>
                )}
              </div>
              <p className="text-[11px] leading-snug text-zinc-400 line-clamp-2">{message.text}</p>
            </div>
          ))}
        </div>

        {/* ---- 5. SAY SOMETHING ------------------------------------------- */}
        <form hidden={drawer!=='chat'}
          onSubmit={(e) => {
            e.preventDefault();
            broadcast();
          }}
          className="shrink-0 flex items-center gap-1 border-hairline-t bg-black p-1"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            aria-label="Message to park comms"
            placeholder="Write to the park"
            className="flex-1 min-w-0 min-h-0 px-2 py-1 text-[12px]"
          />
          <button
            type="button"
            onClick={() => broadcast()}
            aria-label="Bark at the park"
            className="btn btn-quiet min-h-0 w-7 h-7 p-0 shrink-0"
          >
            <MessageSquare size={12} />
          </button>
          <button type="submit" className="btn btn-accent min-h-0 px-2 py-1 text-[11px] shrink-0">
            SEND
          </button>
        </form>
      </div>
    </section>
  );
};
