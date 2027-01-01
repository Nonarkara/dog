import { gameStorage, hostedGame, portalPlay, publicFile } from './utils/portal';
import {describeAbsence,welcomeBack,whileAway} from './domain/absence';
import {shouldAnnounceCall} from './domain/callAnnouncement';
import {finishParkOuting} from './domain/parkOuting';
import {downloadOwnedBackup} from './utils/downloadOwnedBackup';
import { validRoom } from './domain/parkProtocol';
import { startCloudSync } from './utils/cloud';
import { arriveAtPark, fetchVisitChoice, chooseVisitRecord, type VisitPermission } from './utils/careLog';
import { ParkConsent } from './components/ParkConsent';
import { coax } from './domain/runaway';
import {FirstPlayTip,useFirstPlayTips} from './components/FirstPlayTips';
import {householdDefaults,playMode,modeKey} from './utils/playMode';
import {growCompanion} from './domain/growth';
import {scheduleCall,clearCall,rememberEndpoint} from './utils/push';
import {logCare,grantWish,wishFor,revealCharacter,birthday,growthLabel,CHARACTER_TEXT,WISH_TEXT,type WishKind} from './domain/life';
import {sound} from './utils/proceduralAudio';
import {CareExtras} from './components/CareExtras';
import {TOUCH_PREFERENCES,atDefaultHours,gameState,buyFood,discoverTouch,socialize,moveHome,ownsHome,HOME_PRICES,type TouchPart} from './domain/companionGame';
import {HOMES,type HomeId} from './components/homeScenes';
import {recordSources} from './utils/recordProvenance';
import React, { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import { DogProfile } from './types/dog';
import type { PetState, BehaviourName } from './domain/types';
import { dailyLife } from './domain/dailyLife';
import type { AvatarInteractionTrigger } from './components/DogAvatar3D';
import {POSE_FOR,type PoseRequest,type AvatarPose,type PerformPose} from './components/trainingMotion';
import {calmNeed} from './domain/calm';
import {nextStep,STEP_LABEL,type StepAct} from './domain/nextStep';
import { addTogether, answerCareCall, tickCall, CALL_FADES_MS } from './domain/attention';
import type { CoatPattern } from './domain/coat';
import { dogTheme } from './data/dogThemes';
import { DEFAULT_DOGS } from './data/defaultDogs';
import { ILLUSTRATIONS, illustrationFor } from './data/dogIllustrations';
import {
  loadStoredDogs,
  loadActiveDogId,
  saveActiveDogId,
  calculateDogAge,
  loadPetState,
  loadStoredPetStates,
} from './utils/dogCalculators';
import {mutatePet,mutateDogs,resetProgress,type PetMutation,type DogMutation} from './utils/progressStore';
import {SAVE_KEY} from './utils/saveFormat';
import { removeLocalModel } from './utils/localModelStore';
import { CommandBar,ControlLegend } from './components/CommandBar';
import type { CareAction } from './components/CommandBar';
import { CarePanel } from './components/CarePanel';
import {DogChooser} from './components/DogChooser';
import { Help } from './components/Help';
import {startsSomething} from './components/dogBehaviour';
import {addActive,addOpen,answerAsk,askFor,askReply,followHours,followOn,learnedHours,markSaid,ownerDay,rhythmGreeting,setFollow} from './domain/rhythm';
import {memoryState,readRhythm,updateRhythm} from './utils/rhythmStore';
import { Dog, Plus, X, ChevronDown, RotateCcw, Heart, GraduationCap, BookOpen, Trees, ShieldCheck, Download, Eye, CircleHelp } from 'lucide-react';
import {
  interact,
  communicate,
  decay,
  settleSleep,
  willSettle,
  earnTrust,
  type PetReply,
} from './domain/pet';

/**
 * THE COCKPIT.
 *
 * ONE SCREEN. The document does not scroll, because a Tamagotchi did not
 * scroll: the animal, the indicators and the buttons were all there, and
 * anything that came up came up as a bar.
 *
 * So this is a fixed frame with three parts and nothing else:
 *
 *   HEADER      one band — what this is, which dog, which facts.
 *   WORKSPACE   the regions. On a wide screen all five are on screen at once,
 *               which is what a dashboard is. On a narrow screen the animal is
 *               on top and one region is below it, chosen from a strip.
 *   COMMAND BAR the five things you can do to a dog, and the one thing you
 *               can say. They never leave the bottom of the frame.
 *
 * There is no page to scroll to, because there is no second page.
 */

const IllustratedDog = lazy(() => import('./components/IllustratedDog').then(m => ({ default: m.IllustratedDog })));

const DogAvatar3D = lazy(() =>
  import('./components/DogAvatar3D').then((m) => ({ default: m.DogAvatar3D }))
);
// A REAL MODEL, when the record has one attached. The drawn animal is the
// fallback, so a record with no model still gets a dog.
const RiggedAvatar = lazy(() =>
  import('./components/RiggedAvatar').then((m) => ({ default: m.RiggedAvatar }))
);
const loadCommons = () =>
  import('./components/CommonsPanel').then((m) => ({ default: m.CommonsPanel }));
const CommonsPanel = lazy(loadCommons);
const loadCoach = () =>
  import('./components/CoachPanel').then((m) => ({ default: m.CoachPanel }));
const CoachPanel = lazy(loadCoach);
const loadRecord = () =>
  import('./components/RecordPanel').then((m) => ({ default: m.RecordPanel }));
const RecordPanel = lazy(loadRecord);

/** Coat starting points for a new dog; every colour can then be changed. */
const COAT_PRESETS: { label: string; coat: { pattern: CoatPattern; base: string; light: string; dark: string; point: string } }[] = [
  { label: 'Bangkaew', coat: { pattern: 'bangkaew', base: '#ece7de', light: '#f8f6f1', dark: '#211c18', point: '#9a6c43' } },
  { label: 'Solid', coat: { pattern: 'solid', base: '#d9a441', light: '#f5e6c8', dark: '#5a3a1a', point: '#d9a441' } },
  { label: 'Saddle', coat: { pattern: 'saddle', base: '#8a4a22', light: '#f0e2d0', dark: '#2b1a0e', point: '#8a4a22' } },
  { label: 'Mask', coat: { pattern: 'mask', base: '#c98a2e', light: '#f7efe2', dark: '#2a1a10', point: '#c98a2e' } },
  { label: 'Spotted', coat: { pattern: 'spotted', base: '#f2efe8', light: '#ffffff', dark: '#1d1a17', point: '#f2efe8' } },
];

type RegionKey = 'care' | 'coach' | 'record' | 'commons';

const REGIONS: { key: RegionKey; label: string }[] = [
  { key: 'care', label: 'Care' },
  { key: 'coach', label: 'Coach' },
  { key: 'record', label: 'Record' },
  { key: 'commons', label: 'Park' },
];

/** How long a note stays on screen before it lets the content back. */
const NOTE_TTL_MS = 7000;

/**
 * TRUE when the frame is wide enough to be a dashboard.
 *
 * The width is read from `innerWidth` rather than a media query, because a
 * media query is a statement about the LAYOUT, and what this needs to know is
 * how much room the frame has been given. They usually agree; when they do
 * not, the frame is the truth.
 */
/** In a smaller window the open record would show only a few lines under Coach, so it starts folded.
 * Measured: 1280x800 shows 184px of record, 1366x768 151px; 1024x768 only 102px and 1280x720 under 70px. */
const RECORD_OPEN_MIN_HEIGHT=760,RECORD_OPEN_MIN_WIDTH=1200;
function useWide(): boolean {
  // The current compact lesson fits ordinary laptop windows. Keep a lower
  // height bound so a very short landscape view can use the tabbed layout.
  const read = () =>
    typeof window === 'undefined'
      ? true
      : window.innerWidth >= 1024 && window.innerHeight >= 600;
  const [wide, setWide] = useState(read);
  useEffect(() => {
    const onResize = () => setWide(read());
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return wide;
}

export const App: React.FC<{ signedIn?: boolean }> = ({ signedIn = false }) => {
  const workspaceRef=useRef<HTMLElement|null>(null);
  const [workspaceReady,setWorkspaceReady]=useState(false);
  useEffect(()=>{
    const el=workspaceRef.current;if(!el)return;
    const update=()=>setWorkspaceReady(!el.querySelector('[data-workspace-loading]'));
    const observer=new MutationObserver(update);observer.observe(el,{childList:true,subtree:true});update();
    return()=>observer.disconnect();
  },[]);
  const firstGuide=useFirstPlayTips();
  const [openingPets]=useState(()=>loadStoredPetStates());
  const toldAbsence=useRef(new Set<string>());
  const hiddenDog=useRef<{id:string;pet:PetState}|null>(null);
  // ONE QUESTION A DAY lives in the stage bar: it waits for a free bar, leaves after 60 seconds on screen, and has no other effect.
  const [askTick,setAskTick]=useState(0),[askSpent,setAskSpent]=useState(false),askShown=useRef(0),focusNote=useRef(false);
  const [returnRecap,setReturnRecap]=useState<{id:string;summary:string;greeting:string;story:string|null}|null>(null);
  // Own a dog: a locked room can be visited on the stage without spending coins or changing the kept home.
  const [previewHome,setPreviewHome]=useState<HomeId|null>(null);
  const [newVersion,setNewVersion]=useState(false);
  const [fetchIntro,setFetchIntro]=useState(false);
  const returnDetails=useRef<HTMLDialogElement>(null);
  const [dogs, setDogsView] = useState<DogProfile[]>(() => loadStoredDogs(householdDefaults()));
  const [activeDogId, setActiveDogId] = useState<string>(() => {const id=loadActiveDogId(householdDefaults()[0].id);return dogs.some(dog=>dog.id===id)?id:dogs[0].id;});
  const [careExtra,setCareExtra]=useState<'food'|'bed'|null>(null);
  const [coachRequest,setCoachRequest]=useState<BehaviourName|undefined>();
  const [petPulse,setPetPulse]=useState(0);
  const [cupsRequest,setCupsRequest]=useState(0);
  // A live park invite (?park=<room>) opens straight into the park.
  const [liveRoom,setLiveRoom]=useState<string|null>(()=>{if(portalPlay)return null;const room=new URLSearchParams(location.search).get('park');return room&&validRoom(room)?room:null;});
  const [activeRegion, setActiveRegion] = useState<RegionKey>(()=>liveRoom?'commons':'care');
  const [focusedRegion,setFocusedRegion]=useState<RegionKey|null>(null);
  const [companionView,setCompanionView]=useState(false);
  // On a wide screen the column under Coach has room, so the record starts open there
  // and fills it with the dog's own facts; a reader who folds it away stays folded.
  // The reader's own choice (true/false) wins; until there is one (null) the record
  // follows the window: open when it is tall enough to show real content, folded when not.
  const [recordChoice, setRecordChoice] = useState<boolean|null>(()=>{try{const kept=gameStorage.getItem('tdc_record_open');return kept===null?null:kept==='1';}catch{return null;}});
  const [recordRoom, setRecordRoom] = useState(()=>window.innerWidth>=RECORD_OPEN_MIN_WIDTH&&window.innerHeight>=RECORD_OPEN_MIN_HEIGHT);
  useEffect(()=>{const fit=()=>setRecordRoom(window.innerWidth>=RECORD_OPEN_MIN_WIDTH&&window.innerHeight>=RECORD_OPEN_MIN_HEIGHT);window.addEventListener('resize',fit);return()=>window.removeEventListener('resize',fit);},[]);
  const recordOpen=recordChoice??recordRoom;
  const setRecordOpen=(next:boolean|((open:boolean)=>boolean))=>{const value=typeof next==='function'?next(recordOpen):next;try{gameStorage.setItem('tdc_record_open',value?'1':'0');}catch{/* storage is a convenience */}setRecordChoice(value);};
  // Signed-in owners: every save goes to the cloud a few seconds later.
  useEffect(()=>playMode()==='own'?startCloudSync():undefined,[]);

  // This view mounts after account reconciliation. Cache its public art after
  // first paint so a later launch can open the same local dog during an outage.
  // An open tab keeps the old bundle until reload. Check the stamp on focus, at most every few minutes.
  useEffect(()=>{
    if(portalPlay)return;
    const seen=document.querySelector('meta[name="build"]')?.getAttribute('content')||'';
    if(!seen)return;
    let last=0;
    const check=()=>{
      if(document.visibilityState==='hidden')return;
      const now=Date.now();
      if(now-last<3*60*1000)return;
      last=now;
      fetch('/version.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(body=>{
        if(body&&typeof body.commit==='string'&&body.commit&&body.commit!==seen)setNewVersion(true);
      }).catch(()=>{});
    };
    const onFocus=()=>check();
    document.addEventListener('visibilitychange',check);
    window.addEventListener('focus',onFocus);
    return()=>{document.removeEventListener('visibilitychange',check);window.removeEventListener('focus',onFocus);};
  },[]);

  useEffect(()=>{
    if(!import.meta.env.PROD||playMode()!=='own'||!('serviceWorker' in navigator))return;
    const art=ILLUSTRATIONS[activeDogId];
    if(!art)return;
    const service=navigator.serviceWorker;
    let active=true;
    const warm=()=>{if(active)service.controller?.postMessage({type:'warm-owned-game',art});};
    const timer=window.setTimeout(async()=>{
      try{
        service.addEventListener('controllerchange',warm);
        const registration=await service.register('/sw.js');
        await service.ready;
        if(active)registration.active?.postMessage({type:'warm-owned-game',art});
      }catch{/* This browser may not offer persistent offline storage. */}
    },1500);
    return()=>{active=false;clearTimeout(timer);service.removeEventListener('controllerchange',warm);};
  },[activeDogId]);
  useEffect(()=>{const url=new URL(location.href);if(liveRoom)url.searchParams.set('park',liveRoom);else url.searchParams.delete('park');if(url.href!==location.href)history.replaceState(history.state,'',url);},[liveRoom]);
  const outing=useRef({id:activeDogId,distance:0,seconds:0});
  useEffect(()=>{outing.current={id:activeDogId,distance:0,seconds:0};setPreviewHome(null);},[activeDogId]);
  const recordWalk=(distance:number,seconds:number)=>{
    if(outing.current.id!==activeDogId)outing.current={id:activeDogId,distance:0,seconds:0};
    outing.current.distance+=distance;
    outing.current.seconds+=seconds;
  };

  // The dog's inner life — trust, arousal, personality, associations, the
  // observation log and the ledger of behaviours being taught. One state per
  // dog, so Expo, Mali and Bangal never share a memory.
  const [petState, setPetView] = useState<PetState>(() => loadPetState(activeDogId));
  const activeDogRef=useRef(activeDogId);
  const [saveError,setSaveError]=useState<string|null>(null);
  const [legacyWarning,setLegacyWarning]=useState(false);
  const refresh=useCallback(()=>{
    const latest=loadStoredDogs(householdDefaults());setDogsView(latest);
    if(!latest.some(dog=>dog.id===activeDogRef.current)){
      activeDogRef.current=latest[0].id;setActiveDogId(latest[0].id);
    }
    setPetView(loadPetState(activeDogRef.current));
  },[]);
  const failedSave=useCallback((error:unknown)=>{
    console.error('Progress save failed',error);
    setSaveError(error instanceof Error&&/recovery|could not be read/.test(error.message)?'Saved progress could not be read. It has not been replaced.':'Could not save this action. Previous progress is intact. Please try again.');
  },[]);
  const commitPet=useCallback(async(update:PetMutation,care?:'feed'|'play'|'walk'|'groom'):Promise<PetState|null>=>{
    try{const next=await mutatePet(activeDogId,update,care);refresh();setSaveError(null);return next;}
    catch(error){failedSave(error);return null;}
  },[activeDogId,refresh,failedSave]);
  const commitDogs=useCallback(async(update:(latest:DogProfile[])=>DogProfile[]):Promise<boolean>=>{
    try{await mutateDogs(update);refresh();setSaveError(null);return true;}
    catch(error){failedSave(error);return false;}
  },[refresh,failedSave]);

  const isWide = useWide();

  // Interactive 3D triggers
  /** What the practice field asked the dog's body to do. */
  const [gameControlsHost,setGameControlsHost]=useState<HTMLDivElement|null>(null);
  const [poseRequest,setPoseRequest]=useState<PoseRequest|null>(null);
  const avatarPose:AvatarPose=poseRequest?.pose??'stand';
  const poseCounter=useRef(0);
  const pendingPose=useRef<{id:number;resolve:(at:number|null)=>void;timer:ReturnType<typeof setTimeout>}|null>(null);
  const stageContext=useRef({blocked:false,model:false,inPark:false});
  const poseRelease=useRef<ReturnType<typeof setTimeout>|null>(null);
  const performPose=useCallback((pose:AvatarPose,holdMs=0):ReturnType<PerformPose>=>{
    if(poseRelease.current){clearTimeout(poseRelease.current);poseRelease.current=null;}
    if(pendingPose.current){clearTimeout(pendingPose.current.timer);pendingPose.current.resolve(null);pendingPose.current=null;}
    if(pose==='stand'){setPoseRequest(null);return Promise.resolve(null);}
    if(stageContext.current.blocked||stageContext.current.model||stageContext.current.inPark)return Promise.resolve(null);
    const id=++poseCounter.current;
    return new Promise<number|null>(resolve=>{
      const timer=setTimeout(()=>{if(pendingPose.current?.id===id){pendingPose.current=null;setPoseRequest(null);resolve(null);}},6000);
      pendingPose.current={id,timer,resolve:at=>{
        if(at!==null&&holdMs>0)poseRelease.current=setTimeout(()=>{
          setPoseRequest(current=>current?.id===id?null:current);
          poseRelease.current=null;
        },holdMs);
        resolve(at);
      }};
      setPoseRequest({id,pose});
    });
  },[]);
  const completePose=useCallback((id:number,at:number)=>{
    const pending=pendingPose.current;if(!pending||pending.id!==id)return;
    clearTimeout(pending.timer);pendingPose.current=null;pending.resolve(at);
  },[]);
  useEffect(()=>{
    const pause=()=>{if(document.hidden)void performPose('stand');};
    document.addEventListener('visibilitychange',pause);
    return()=>{
      document.removeEventListener('visibilitychange',pause);
      if(pendingPose.current){clearTimeout(pendingPose.current.timer);pendingPose.current.resolve(null);}
      if(poseRelease.current)clearTimeout(poseRelease.current);
    };
  },[performPose]);
  useEffect(()=>{
    if(avatarPose!=='stand')void commitPet(prev=>({...prev,calmSince:undefined}));
  },[avatarPose,commitPet]);
  useEffect(()=>{if(activeRegion==='commons')void performPose('stand');},[activeRegion,performPose]);
  const [interactionTrigger, setInteractionTrigger] = useState<AvatarInteractionTrigger>(null);
  const [isInteracting, setIsInteracting] = useState(false);
  const interactionBusy=useRef(false);
  const actionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (actionTimer.current) clearTimeout(actionTimer.current); }, []);
  const [pendingAction, setPendingAction] = useState<CareAction | null>(null);

  // The note — what the dog just did, said once, under the animal.
  const [note, setNote] = useState<{ text: string; id: number; petReply?:PetReply } | null>(portalPlay?{text:'Progress lasts for this session.',id:0}:null);
  const noteTimer = useRef<number | null>(null);

  const [isDogMenuOpen, setIsDogMenuOpen] = useState(false);
  const [labelsVisible,setLabelsVisible]=useState(false);
  const regionBeforeLabels=useRef<RegionKey>('care');
  const closeLabels=()=>{setLabelsVisible(false);setActiveRegion(regionBeforeLabels.current);requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[aria-label^="Help: show control labels"]')?.focus());};
  const toggleLabels=()=>{
    if(labelsVisible){closeLabels();return;}
    regionBeforeLabels.current=isDogMenuOpen?regionBeforeChooser.current:activeRegion;
    setIsDogMenuOpen(false);setActiveRegion('care');setLabelsVisible(true);
    requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[aria-label="Close control labels"]')?.focus());
  };
  const regionBeforeChooser=useRef<RegionKey>('care');
  // Detach the trip before the transaction so repeated Home taps cannot credit it twice.
  const closeOuting=()=>{
    const trip=outing.current;
    const id=activeDogId;
    outing.current={id,distance:0,seconds:0};
    if(trip.id!==id||trip.distance===0)return;
    if(trip.seconds<10||trip.distance<120){
      say('Walk a little farther for a toilet break.');
      return;
    }
    let report:string|null=null;
    void commitPet(base=>{
      const result=finishParkOuting(base,Date.now(),trip.seconds,trip.distance);
      report=result.note;
      return result.state;
    },'walk').then(saved=>{if(saved&&report&&activeDogRef.current===id)say(report);});
  };
  const togglePark=()=>{
    setIsDogMenuOpen(false);setLabelsVisible(false);
    if(activeRegion==='commons')closeOuting();
    setActiveRegion(activeRegion==='commons'?'care':'commons');
  };
  const closeDogChooser=()=>{setIsDogMenuOpen(false);setActiveRegion(regionBeforeChooser.current);requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[aria-controls="dog-switcher"]')?.focus());};
  const toggleDogChooser=()=>{
    if(isDogMenuOpen){closeDogChooser();return;}
    regionBeforeChooser.current=labelsVisible?regionBeforeLabels.current:activeRegion;setLabelsVisible(false);setActiveRegion('care');setIsDogMenuOpen(true);
  };
  useEffect(()=>{
    if(!isDogMenuOpen&&!labelsVisible)return;
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();if(labelsVisible){closeLabels();return;}setIsDogMenuOpen(false);setActiveRegion(regionBeforeChooser.current);document.querySelector<HTMLButtonElement>('[aria-controls="dog-switcher"]')?.focus();}};
    window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape);
  },[isDogMenuOpen,labelsVisible]);
  const [isAddDogOpen, setIsAddDogOpen] = useState(false);
  const enrollmentBusy=useRef(false);
  const [isEnrolling,setIsEnrolling]=useState(false);

  const [newDogName, setNewDogName] = useState('');
  const [newDogBreed, setNewDogBreed] = useState('');
  const [newDogBirth, setNewDogBirth] = useState('');
  const [newDogSex, setNewDogSex] = useState<'male' | 'female'|''>('');
  const [newDogCoat, setNewDogCoat] = useState(COAT_PRESETS[1].coat);

  const currentDog = dogs.find((d) => d.id === activeDogId) || dogs[0];
  const [unavailableModel, setUnavailableModel] = useState('');
  const modelKey = currentDog.id + '|' + currentDog.avatarConfig.customModelUrl;
  const dogWithoutModel = useMemo(() => currentDog.avatarConfig.customModelUrl
    ? { ...currentDog, avatarConfig: { ...currentDog.avatarConfig, customModelUrl: undefined } }
    : currentDog, [currentDog]);
  stageContext.current={blocked:!!calmNeed(petState,'training')||isInteracting||isAddDogOpen,model:!!currentDog.avatarConfig.customModelUrl && unavailableModel !== modelKey,inPark:activeRegion==='commons'};
  useEffect(()=>{if(stageContext.current.blocked)void performPose('stand');},[petState.sleep.asleep,petState.sick,petState.needs.energy,petState.needs.hunger,petState.needs.hygiene,petState.life?.bladder,petState.life?.peeCount,petState.poopCount,isInteracting,isAddDogOpen,performPose]);
  // While a new dog is being enrolled, the stage shows the coat being chosen.
  const previewDog: DogProfile = {
    ...currentDog,
    id: 'preview',
    name: newDogName.trim() || 'New dog',
    breed: newDogBreed.trim() || 'Your dog',
    avatarConfig: {
      ...currentDog.avatarConfig,
      pattern: newDogCoat.pattern,
      baseColor: newDogCoat.base,
      secondaryColor: newDogCoat.light,
      maskColor: newDogCoat.dark,
      pointColor: newDogCoat.point,
      furFluff: 0.6,
      customModelUrl: undefined,
    },
  };
  const starterAge=recordSources(currentDog).fields.includes('birthDate');
  const age = calculateDogAge(currentDog.birthDate, currentDog.weightKg);
  const subject = { name: currentDog.name, sex: currentDog.sex } as const;

  // THE CARE LEDGER — a signed-in owner's park visit writes itself: arrive
  // with a care snapshot, leave with another. The game never waits on it.
  const careRef=useRef({dog:currentDog,petState});
  careRef.current={dog:currentDog,petState};
  const visitState=useRef<{dogId:string;state:PetState}|null>(null);
  if(visitState.current?.dogId===currentDog.id)visitState.current.state=petState;
  // undefined until the server answers; it stays undefined when signed out or offline.
  const [visitPermission,setVisitPermission]=useState<VisitPermission>();
  useEffect(()=>{
    // Signed out: there is no consent to ask about, and the server answers 401 (F31).
    if(portalPlay||!signedIn||activeRegion!=='commons')return;
    let cancelled=false;
    void fetchVisitChoice().then(permission=>{if(!cancelled)setVisitPermission(permission);});
    return()=>{cancelled=true;setVisitPermission(undefined);};
  },[activeRegion,signedIn]);
  useEffect(()=>{
    if(activeRegion!=='commons'||visitPermission?.consent!=='yes')return;
    const {dog,petState:initialState}=careRef.current;
    const observed={dogId:dog.id,state:initialState};
    visitState.current=observed;
    let leave: ReturnType<typeof arriveAtPark>|undefined;
    const close=()=>{leave?.(observed.state);leave=undefined;};
    const visibility=()=>{
      if(document.visibilityState==='hidden')close();
      else if(!leave)leave=arriveAtPark(dog,observed.state,liveRoom??'commons',visitPermission);
    };
    visibility();
    document.addEventListener('visibilitychange',visibility);
    return()=>{document.removeEventListener('visibilitychange',visibility);close();visitState.current=null;};
  },[activeRegion,liveRoom,visitPermission,currentDog.id]);

  // Switch identity and state in one React batch, before the save effect runs.
  const selectDog = (id: string) => {
    interactionBusy.current=false;
    if (actionTimer.current) clearTimeout(actionTimer.current);
    setActiveDogId(id);
    activeDogRef.current=id;
    setPetView(loadPetState(id));
    setInteractionTrigger(null);
    setIsInteracting(false);
    setPendingAction(null);
    void performPose('stand');
    setNote(null);
  };

  useEffect(()=>{void commitPet(state=>({...state,game:gameState(state,activeDogId)}));},[commitPet,activeDogId]);
  useEffect(()=>{
    const changed=(event:StorageEvent)=>{
      if(event.key===SAVE_KEY)refresh();
      else if([modeKey('canine_os_pet_states_v1'),modeKey('canine_os_dogs_v1')].includes(event.key??'')&&gameStorage.getItem(SAVE_KEY))setLegacyWarning(true);
    };
    window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);
  },[refresh]);

  useEffect(() => {
    saveActiveDogId(activeDogId);
  }, [activeDogId]);

  /**
   * THE DRIFT.
   *
   * One model governs the needs, and it is the model's own: the dog drifts
   * whether anyone is watching. The old build ran a second, simpler timer
   * that subtracted a point a minute from a different copy of the same
   * numbers, and the two fought. Now there is one decay, applied here and
   * again on load, so the figures on screen are the figures for right now.
   */
  useEffect(() => {
    const interval = window.setInterval(() => {
      if(document.hidden)return;
      void commitPet((prev) => {
        // commitPet has already applied the elapsed time at the right pace (progressStore.mutatePet).
        const drifted = decay(prev);
        // HE GOES TO BED ON HIS OWN.
        //
        // A Tamagotchi does not wait to be put down: at night, or when he is
        // spent, he finds his bed. You can wake him — and pay for it — but
        // you cannot make him stay awake.
        if (willSettle(drifted)) {
          const settled = settleSleep(drifted);
          return { ...settled.state, call: undefined };
        }
        // HE CALLS YOU. A need runs low, or nobody has been near him for a
        // while, and he asks. Ignored, the call fades on its own.
        // The Care sentence and on-stage need own automatic calls. A second
        // bottom overlay would hide the floor precisely when a puddle appears.
        const { call } = tickCall(drifted);
        // Missed only if it faded while the page was open, not after a long absence.
        const age=prev.call?Date.now()-prev.call.since:0;
        const missed=prev.call&&!call&&age>CALL_FADES_MS&&age<CALL_FADES_MS+30_000&&document.visibilityState==='visible';
        // The wish is fixed once rolled, so it stays the same all day.
        const now=Date.now();
        return revealCharacter({ ...(missed?logCare(drifted,'missed'):drifted), call, wish:wishFor(drifted,now) },now).state;
      });
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [commitPet]);

  const visitStart=useRef<(()=>void)|undefined>(undefined);
  // The dog's memory of the owner's days: one visit on arrival, another after half an hour away.
  useEffect(()=>{
    // Only a moment the owner could see counts: a tab restored in the background waits until it is shown.
    let hiddenAt=0,opened=false;
    const open=()=>{opened=true;updateRhythm(r=>addOpen(r,Date.now()));visitStart.current?.();};
    if(document.visibilityState==='visible')open();else hiddenAt=Date.now();
    const seen=()=>{if(document.visibilityState==='hidden'){hiddenAt=Date.now();return;}if(!opened)open();else if(hiddenAt&&Date.now()-hiddenAt>=30*60_000)open();hiddenAt=0;};
    document.addEventListener('visibilitychange',seen);
    return()=>document.removeEventListener('visibilitychange',seen);
  },[]);

  /**
   * TIME TOGETHER — the currency.
   *
   * Counted in 15-second slices, and only while the page is in front of you
   * and you have touched it in the last half minute. Leaving the tab open
   * overnight earns nothing.
   */
  useEffect(() => {
    let lastActive = 0;
    let activeSince = 0;
    const touch = () => {
      if (document.visibilityState !== 'visible') return;
      const now=Date.now();
      if (!lastActive || now-lastActive>30_000) activeSince=now;
      lastActive=now;
    };
    const reset = () => { if (document.visibilityState !== 'visible') lastActive=0; };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    document.addEventListener('visibilitychange',reset);
    const SLICE = 15;
    let lastRhythmAt = 0;
    const id = window.setInterval(() => {
      if (!lastActive || document.visibilityState !== 'visible' || Date.now() - lastActive > 30_000) return;
      // The same capped figure the together counter uses: never more than the time since the touch or the last slice. Outside the reducer.
      {const t=Date.now(),secs=Math.max(0,Math.min(SLICE,(t-Math.max(activeSince,lastRhythmAt))/1000));lastRhythmAt=t;if(secs)updateRhythm(r=>addActive(r,secs,t));}
      void commitPet(prev=>{
        if (!lastActive || document.visibilityState !== 'visible') return prev;
        const now=Date.now(),from=Math.max(activeSince,prev.lastTogetherAt??0);
        const seconds=Math.max(0,Math.min(SLICE,(now-from)/1000));
        return seconds?growCompanion({...prev,together:addTogether(prev.together,seconds,now),lastTogetherAt:now},seconds,now):prev;
      });
    }, SLICE * 1000);
    return () => {
      window.clearInterval(id);
      events.forEach((e) => window.removeEventListener(e, touch));
      document.removeEventListener('visibilitychange',reset);
    };
  }, [commitPet]);

  // A call shows in the tab title too, so it reaches you in another tab.
  useEffect(() => {
    const base = 'Tama-Dog-Chi — dog.nonarkara.org';
    document.title = petState.call ? `● ${currentDog.name} is calling — ${base}` : base;
  }, [petState.call, currentDog.name]);

  // THE BEEP. He calls, and the app says so out loud — the way a Tamagotchi
  // says it, without ever raising its voice. A call that was already waiting
  // when you arrived is not news; a call that starts while you are here is.
  const observedCall=useRef({dogId:activeDogId,call:petState.call});
  useEffect(()=>{
    const current={dogId:activeDogId,call:petState.call};
    if(shouldAnnounceCall(observedCall.current,current,Date.now(),document.visibilityState==='visible'))sound.attention();
    observedCall.current=current;
  },[activeDogId,petState.call]);

  // Who he became, his month-birthdays and today's wish: said once, when they happen.
  const announced=useRef((()=>{try{return gameStorage.getItem('dog-announced')??'';}catch{return '';}})());
  useEffect(()=>{
    if(playMode()!=='own')return;
    const now=Date.now(),c=petState.character;
    const lines=[c&&now-c.at<60_000?`${currentDog.name} has grown up — ${CHARACTER_TEXT[c.name]}`:'',birthday(petState,now)?`${currentDog.name} is ${birthday(petState,now)}!`:''];
    const w=wishFor(petState,now);if(!w.done)lines.push(`Today ${currentDog.name} ${WISH_TEXT[w.kind]}.`);
    const key=`${activeDogId}|${c?.at??''}|${w.day}`;
    if(announced.current===key||!lines.some(Boolean))return;
    announced.current=key;try{gameStorage.setItem('dog-announced',key);}catch{/* private mode */}say(lines.filter(Boolean).join(' '));
  },[activeDogId,petState.character?.at,petState.wish?.day]);// eslint-disable-line react-hooks/exhaustive-deps

  // Leaving: tell the server when he will next need you. Back: nothing pending.
  const leaving=useRef({state:petState,name:currentDog.name});leaving.current={state:petState,name:currentDog.name};
  useEffect(()=>{
    if (portalPlay) return;
    const seen=()=>{if(document.visibilityState==='hidden')void scheduleCall(leaving.current.state,leaving.current.name);else void clearCall();};
    const visibility=()=>{if(document.visibilityState==='hidden')seen();else void rememberEndpoint().then(seen);};
    document.addEventListener('visibilitychange',visibility);void rememberEndpoint().then(seen);
    return()=>document.removeEventListener('visibilitychange',visibility);
  },[]);

  // An open call shows on the home-screen icon, when installed.
  useEffect(()=>{if(portalPlay)return;const n=navigator as Navigator&{setAppBadge?:(n:number)=>Promise<void>;clearAppBadge?:()=>Promise<void>};void (petState.call?n.setAppBadge?.(1):n.clearAppBadge?.())?.catch(()=>{});},[petState.call]);

  // Commons, Coach and Record are where an owner goes next. Fetch them once the
  // stage has settled, so tapping Walk or a panel opens immediately instead of a spinner.
  useEffect(()=>{const t=window.setTimeout(()=>{
    if(document.visibilityState!=='visible'||(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
    void loadCommons().catch(()=>{/* Optional prefetch; opening Commons still owns its loading state. */});
    void loadCoach().catch(()=>{/* Optional prefetch; opening Coach still owns its loading state. */});
    void loadRecord().catch(()=>{/* Optional prefetch; Record remains available on demand. */});
  },1500);return()=>window.clearTimeout(t);},[]);

  const priorSleep=useRef({id:activeDogId,asleep:petState.sleep.asleep});
  useEffect(()=>{const prev=priorSleep.current;if(prev.id===activeDogId&&prev.asleep&&!petState.sleep.asleep&&gameState(petState,activeDogId).wakeBark&&document.visibilityState==='visible')sound.bark();priorSleep.current={id:activeDogId,asleep:petState.sleep.asleep};},[activeDogId,petState.sleep.asleep,petState.game?.wakeBark]);

  /** Say a note once, and then let the content back. */
  const say = (text: string, petReply?:PetReply) => {
    setNote({ text, id: Date.now(),petReply });
    if (noteTimer.current) window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(null), NOTE_TTL_MS);
  };
  // Queue the play note behind the fetch introduction so only one note is on screen.
  useEffect(()=>{
    if(fetchIntro){if(noteTimer.current)window.clearTimeout(noteTimer.current);return;}
    if(!note)return;
    if(noteTimer.current)window.clearTimeout(noteTimer.current);
    noteTimer.current=window.setTimeout(()=>setNote(null),NOTE_TTL_MS);
  },[fetchIntro,note]);

  // FOLLOW MY HOURS: when a visit starts, once an owner-day, the dog takes the hours the owner keeps. Never mid-visit.
  visitStart.current=()=>{
    setAskSpent(false);askShown.current=0;
    const now=Date.now();
    if(memoryState()!=='ok')return;
    const r=readRhythm(),g=gameState(petState,activeDogId);
    // No once-a-day guard: the days it reads are finished days, so the learned hours cannot change inside an owner-day, and a visit that finds the dog already on them says nothing.
    const fh=followHours(r,now);
    if(!fh||!followOn(r,activeDogId,atDefaultHours(g,activeDogId)))return;
    if(r.follow?.[activeDogId]===undefined)updateRhythm(x=>setFollow(x,activeDogId,true));
    if(fh.wake===g.wakeMinute&&fh.bed===g.bedMinute)return;
    const hm=(m:number)=>`${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
    void commitPet(base=>({...base,game:{...gameState(base,currentDog.id),wakeMinute:fh.wake,bedMinute:fh.bed}})).then(saved=>{if(saved)say(`Your hours: up ${hm(fh.wake)}, bed ${hm(fh.bed)}.`);});
  };

  const showReturn=useCallback((before:PetState,current:PetState,id:string,name:string)=>{
    const summary=describeAbsence(before,current);
    if(!summary)return;
    const now=Date.now(),rg=memoryState()==='ok'?rhythmGreeting(readRhythm(),now,name):null,greeting=welcomeBack(before,current,name,rg);
    if(rg&&greeting===rg.text)updateRhythm(r=>markSaid(r,rg.id,ownerDay(now)));
    setReturnRecap({id,summary,greeting:greeting??'Welcome back.',story:whileAway(before,current,name)});
  },[]);
  useEffect(()=>{
    if(toldAbsence.current.has(activeDogId))return;
    toldAbsence.current.add(activeDogId);
    const before=openingPets[activeDogId];
    if(before)showReturn(before,loadPetState(activeDogId),activeDogId,currentDog.name);
  },[activeDogId,currentDog.name,openingPets,showReturn]);
  useEffect(()=>{
    const visibility=()=>{
      if(document.hidden){
        hiddenDog.current??={id:activeDogId,pet:loadPetState(activeDogId)};
        return;
      }
      const departure=hiddenDog.current;
      hiddenDog.current=null;
      if(!departure||departure.id!==activeDogId)return;
      const current=loadPetState(activeDogId);
      setPetView(current);
      showReturn(departure.pet,current,activeDogId,currentDog.name);
    };
    if(document.hidden)visibility();
    document.addEventListener('visibilitychange',visibility);
    return()=>document.removeEventListener('visibilitychange',visibility);
  },[activeDogId,currentDog.name,showReturn]);

  useEffect(() => () => {
    if (noteTimer.current) window.clearTimeout(noteTimer.current);
  }, []);

  /**
   * THE VISIBLE MIRROR OF THE STATE.
   *
   * The dog's record carries the meters too, and the record is what gets
   * exported. So the record follows the model — it is a copy of the truth,
   * written when the truth changes, never a second opinion about it.
   */
  const handleInteract = async (action: CareAction,part?:TouchPart):Promise<PetReply|undefined> => {
    if(isAddDogOpen)return;
    if (interactionBusy.current) return;
    if(action==='walk'&&activeRegion!=='commons'){if(petState.sick||petState.sleep.asleep){say(`${currentDog.name} needs rest before a walk.`);return;}setCareExtra(null);setActiveRegion('commons');say('Park walk: tap the ground to walk together. Come home after a little exploring.');return;}
    if(action==='pet'&&activeRegion!=='commons')firstGuide.show('pet');
    interactionBusy.current=true;
    const id=activeDogId;
    setIsInteracting(true);setPendingAction(action);
    let message='',trigger:AvatarInteractionTrigger=action;
    let petReply:PetReply|undefined;
    const care=['feed','play','walk','groom'].includes(action)?action as 'feed'|'play'|'walk'|'groom':undefined;
    const next=await commitPet(latest=>{
      // He ran away: only gentle pets in the park reach him (domain/runaway.ts).
      if(latest.away){
        if(action==='pet'&&activeRegion==='commons'){const r=coax(latest,Date.now());message=r.home?`${currentDog.name} came home with you. Hungry, and a little wary. Feed your dog.`:`${currentDog.name} let you come closer. Stay gentle.`;petReply={reaction:'welcomed',note:message};return r.state;}
        message=`${currentDog.name} isn't home: find your dog in the park.`;trigger=null;return latest;
      }
      if((action==='play'||action==='walk')&&latest.sick){message=`${currentDog.name} needs rest. We can play again after recovery.`;trigger=null;return latest;}
      if(action==='pet'&&activeRegion==='commons'&&latest.sleep.asleep){
        message=`${currentDog.name} is resting. Stay close quietly.`;
        petReply={reaction:'space',note:message};trigger=null;return latest;
      }
      const now=Date.now();
      const result=interact(latest,action,now,subject);
      if(result.petReaction&&result.petReaction!=='welcomed'){
        message=result.note;petReply={reaction:result.petReaction,note:message};trigger=null;
        return result.state;
      }
      // A dose refused in the mess has not answered his call.
      if(action==='medicine'&&result.state.sick)trigger=null;
      const answer=answerCareCall(latest,result.state,action,now);
      message=answer.answered?`${result.note} You came when ${subject.sex==='female'?'she':'he'} called.`:result.note;
      if(action==='rewardCalm'&&result.state.lastCalmRewardAt===latest.lastCalmRewardAt)trigger=null;
      if(action==='feed'&&result.state.needs.hunger<=latest.needs.hunger)trigger=null;
      if(part&&result.petReaction==='welcomed'){
        result.state=discoverTouch(result.state,id,part);
        if(part===(TOUCH_PREFERENCES[id]??'chest'))result.state=earnTrust(result.state,'touch',1,now);
      }
      if(action==='play'&&(latest.sick||result.state.sleep.asleep))trigger=null;
      let out=answer.answered?logCare({...result.state,call:undefined,trust:Math.min(100,result.state.trust+answer.trustBonus)},'answered'):result.state;
      if(trigger&&(action==='feed'||action==='play'||action==='pet'||action==='walk')){
        out=logCare(out,action);
        const wish=action==='feed'?{state:out,granted:false}:grantWish(out,action,Date.now());out=wish.state;
        if(wish.granted)message+=` That was ${currentDog.name}'s wish today.`;
      }
      if(result.petReaction)petReply={reaction:result.petReaction,note:message};
      return out;
    },care);
    if(activeDogRef.current!==id)return;
    if(!next){interactionBusy.current=false;setIsInteracting(false);setPendingAction(null);return;}
    if(petReply?.reaction==='welcomed')setPetPulse(n=>n+1);
    setInteractionTrigger(trigger);say(message,petReply);
    if(action==='feed'&&/pantry is empty/i.test(message)){setCareExtra('food');setActiveRegion('care');}
    else if(action==='feed'&&trigger)setCareExtra(null);
    actionTimer.current=setTimeout(()=>{interactionBusy.current=false;setIsInteracting(false);setPendingAction(null);setInteractionTrigger(null);},2000);
    return petReply;
  };

  const handleMiniGameComplete = async (won: boolean, kind:'catch'|'find-treat'='catch') => {
    if(isAddDogOpen)return;
    const id=activeDogId;let accepted=false,wished=false;
    const next=await commitPet(base=>{
      if(base.sick||base.sleep.asleep)return base;
      accepted=true;
      const kindOf:WishKind=kind==='find-treat'?'cups':'play';
      // The Play press already logged this game and answered a play wish; only the cups game is its own care.
      const wish=kind==='find-treat'?grantWish(logCare(base,kindOf),kindOf,Date.now()):{state:base,granted:false};wished=wish.granted;base=wish.state;
      if(kind==='find-treat')return {...earnTrust(base,'cups',won?3:1,Date.now()),noseSkill:Math.min(1,(base.noseSkill??0)+.1),needs:{...base.needs,energy:Math.max(0,base.needs.energy-4)},arousal:Math.min(80,base.arousal+6),life:{...dailyLife(base),boredom:Math.max(0,dailyLife(base).boredom-50)},lastCareAt:Date.now(),calmSince:undefined,call:['lonely','bored'].includes(base.call?.reason||'')?undefined:base.call};
      return won?{...earnTrust(base,'catch',5,Date.now()),arousal:Math.max(20,Math.min(80,base.arousal+15)),weightKg:Math.max(15,(base.weightKg??24.8)-.1),calmSince:undefined}:base;
    },'play');
    if(!next||activeDogRef.current!==id)return;
    if(!accepted){say(`${currentDog.name} needs rest. We can play again later.`);return;}
    if(wished){say(`That was ${currentDog.name}'s wish today.`);return;}
    say(kind==='find-treat'?(won?`${currentDog.name} found the treats. Clever nose!`:'A little sniffing practice together.'):(won?`Nice catches, ${currentDog.name}!`:`${currentDog.name} had a good run.`));
  };

  const handleCommunicate = async (cue: string) => {
    if(isAddDogOpen||interactionBusy.current)return;
    interactionBusy.current=true;
    const id=activeDogId;
    let result:ReturnType<typeof communicate>|undefined;
    const next=await commitPet(latest=>{
      result=communicate(latest,cue,Date.now(),subject);
      return result.state;
    });
    if(activeDogRef.current!==id)return;
    interactionBusy.current=false;
    if(!next||!result||document.hidden||stageContext.current.inPark)return;
    firstGuide.close();
    if(result.response==='perform'){
      if(stageContext.current.model){
        say(`${currentDog.name} heard you. This custom model cannot show trained poses.`);
        return;
      }
      say(result.note);
      void performPose(POSE_FOR[result.behaviour],1400);
    }else if(result.response==='look'){
      void performPose('stand');
      interactionBusy.current=true;
      setInteractionTrigger('communicate');
      setIsInteracting(true);
      actionTimer.current=setTimeout(()=>{interactionBusy.current=false;setIsInteracting(false);setInteractionTrigger(null);},2000);
      say(result.note);
    }else say(result.note);
  };

  const moveRoom=(home:HomeId)=>{let note='';void commitPet(s=>{const r=moveHome(s,home,playMode()==='play');note=r.note;return r.state;}).then(saved=>{if(saved){setPreviewHome(null);if(note)say(note);}});};
  const pickRoom=(home:HomeId)=>{
    if(playMode()==='play'||ownsHome(petState,home)){setPreviewHome(null);moveRoom(home);return;}
    setPreviewHome(home);
  };
  const handleBed = async () => {
    if(isAddDogOpen)return;
    if(interactionBusy.current)return;
    interactionBusy.current=true;setIsInteracting(true);
    const id=activeDogId;let message='';
    const next=await commitPet(latest=>{const result=settleSleep({...latest,game:gameState(latest,id)},Date.now(),subject);message=result.note;return result.state;});
    if(activeDogRef.current!==id)return;
    interactionBusy.current=false;setIsInteracting(false);
    if(next)say(message);
  };

  const handleUpdateCurrentDog = (update:DogMutation) => {
    const id=currentDog.id;
    return commitDogs(latest=>{
      if(!latest.some(dog=>dog.id===id))throw new Error('This dog is no longer in the saved record.');
      return latest.map(dog=>dog.id===id?update(dog):dog);
    });
  };

  const handleAddPhotoToDog = async (url:string,angle:'front'|'side'|'closeup'|'body') => {
    const photo={id:`photo-${crypto.randomUUID()}`,url,angle,dateTaken:new Date().toISOString().split('T')[0],notes:`User uploaded ${angle} view`};
    return handleUpdateCurrentDog(latest=>({...latest,photos:[...latest.photos,photo]}));
  };

  const handleCreateNewDog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDogName.trim()||!newDogSex) return;
    if(enrollmentBusy.current)return;
    enrollmentBusy.current=true;setIsEnrolling(true);

    const newDog: DogProfile = {
      id: `dog-${crypto.randomUUID()}`,
      name: newDogName.trim(),
      callName: newDogName.trim(),
      breed: newDogBreed.trim() || 'Mixed Breed',
      birthDate: newDogBirth,
      sex: newDogSex,
      isNeutered: null,
      microchipId: '',
      weightKg: 0,
      coatColor: `${COAT_PRESETS.find((c) => c.coat.pattern === newDogCoat.pattern)?.label ?? 'Custom'} coat`,
      distinctiveMarks: [],
      personalityTraits: [],
      favoriteFood: '',
      favoriteToy: '',
      quirks: [],
      primaryVetClinic: '',
      emergencyPhone: '',
      primaryPhotoUrl: '',
      photos: [],
      vaccinations: [],
      parasiteControl: [],
      medicalHistory: [],
      tamagotchi: {
        hunger: 80,
        happiness: 85,
        energy: 80,
        hygiene: 80,
        lastFed: 0,
        lastPlayed: 0,
        lastWalked: 0,
        lastGroomed: 0,
      },
      metaverseTribe: 'The Roaming Pack',
      metaverseBio: 'Ready to explore the canine commons.',
      avatarConfig: {
        pattern: newDogCoat.pattern,
        baseColor: newDogCoat.base,
        secondaryColor: newDogCoat.light,
        maskColor: newDogCoat.dark,
        pointColor: newDogCoat.point,
        furFluff: 0.6,
        earShape: 'pricked',
        tailShape: 'curl',
      },
    };

    const enrolled=await commitDogs(latest=>[...latest,newDog]);
    enrollmentBusy.current=false;setIsEnrolling(false);
    if(!enrolled)return;
    selectDog(newDog.id);
    setIsAddDogOpen(false);
    setNewDogName('');
    setNewDogBreed('');
    setNewDogBirth('');setNewDogSex('');
    say(`${newDog.name.trim()} is enrolled.`);
  };

  const resetToFactoryDefaults = async () => {
    if (window.confirm('Reset all dog profiles to the factory defaults?')) {
      try {
        const retired = await resetProgress();
        refresh();
        await Promise.allSettled(retired.map(removeLocalModel));
      } catch (error) { failedSave(error); return; }
      selectDog(householdDefaults()[0].id);
      say('Profiles reset to the factory defaults.');
    }
  };

  /**
   * THE REGIONS.
   *
   * On a wide screen every region is on screen, because that is what a
   * dashboard is. On a narrow screen the animal is on top and one region sits
   * below it — chosen from the strip, not by scrolling to it.
   */
  const followCareSuggestion=(act:StepAct)=>{
    if(act==='bed')handleBed();
    else if(act==='practice'){setCareExtra(null);setActiveRegion('coach');}
    else if(act==='cups')setCupsRequest(request=>request+1);
    else if(act==='findDog')togglePark();
    else void handleInteract(act);
  };

  const [repActive,setRepActive]=useState(false);
  // What he starts by himself, decided once: the picture and the care panel say the same thing. Never during a lesson: a wide screen shows Coach beside Care.
  const arrival=useMemo(()=>memoryState()==='ok'?learnedHours(readRhythm(),Date.now()).wake:null,[activeDogId]);
  const starts=activeRegion==='care'&&!repActive&&!isAddDogOpen&&illustrationFor(currentDog)?startsSomething(petState,Date.now(),arrival):null;

  const renderRegion = (key: RegionKey) => {
    switch (key) {
      case 'care':

        if(labelsVisible)return <ControlLegend onClose={closeLabels}/>;
        return isDogMenuOpen?<DogChooser dogs={dogs} activeId={activeDogId} onClose={closeDogChooser} onSelect={id=>{selectDog(id);closeDogChooser();}} onEnroll={()=>{closeDogChooser();setIsAddDogOpen(true);}}/>:<CarePanel dog={currentDog} petState={petState} bowlOut={starts==='bowl'} onNotice={say} extras={careExtra?<CareExtras kind={careExtra} dog={currentDog} state={petState} busy={isInteracting} onNote={say} onClose={()=>setCareExtra(null)} onBuy={async()=>{let note='';const saved=await commitPet(base=>{const result=buyFood(base);note=result.note;return result.state;});if(saved)say(note);}} onFeed={()=>handleInteract('feed')} onBed={handleBed} onPreference={async change=>{const next=await commitPet(base=>({...base,game:{...gameState(base,currentDog.id),...change}}));if(next&&change.wakeBark===true)sound.bark();return !!next;}}/>:undefined} onPantry={()=>{firstGuide.close();setNote(null);setCareExtra(careExtra==='food'?null:'food');setLabelsVisible(false);setIsDogMenuOpen(false);}} onHome={moveRoom} onPalette={palette=>handleUpdateCurrentDog(dog=>({...dog,avatarConfig:{...dog.avatarConfig,palette}}))} busy={isInteracting} onAct={followCareSuggestion}/>;
      case 'coach':
        return (
          <RegionError label="Coach"><Suspense fallback={<RegionLoading label="Coach" />}>
            <CoachPanel
              dog={currentDog}
              petState={petState}
              key={activeDogId}
              onPetStateChange={commitPet}
              onPose={performPose}
              onSay={handleCommunicate}
              requestedBehaviour={coachRequest}
              petPulse={petPulse}
              busy={isInteracting||isAddDogOpen}
              onRepActive={setRepActive}
            />
          </Suspense></RegionError>
        );
      case 'record':
        return (
          <RegionError label="Record"><Suspense fallback={<RegionLoading label="Record" />}>
            <RecordPanel key={activeDogId}
              dog={currentDog}
              onUpdateDog={handleUpdateCurrentDog}
              onAddPhoto={handleAddPhotoToDog}
            />
          </Suspense></RegionError>
        );
      case 'commons':
        return (
          <RegionError label="Commons"><Suspense fallback={<RegionLoading label="Commons" />}>
            <CommonsPanel guide={firstGuide.tip?<FirstPlayTip tip={firstGuide.tip} onClose={firstGuide.close}/>:null} myDog={unavailableModel === modelKey ? dogWithoutModel : currentDog} petState={petState} onSocialize={friend=>commitPet(base=>socialize(base,Date.now(),friend))} onWalk={recordWalk} onPet={()=>handleInteract('pet')} onClean={()=>handleInteract('clean')} onGoHome={togglePark} liveRoom={liveRoom} onLiveRoom={setLiveRoom} />
            {visitPermission?.consent===null&&<ParkConsent onChoose={async agree=>{const saved=await chooseVisitRecord(visitPermission.accountId,agree);if(saved)setVisitPermission(current=>current===visitPermission?saved:current);return !!saved;}}/>}
          </Suspense></RegionError>
        );
    }
  };

  const recap=returnRecap?.id===activeDogId&&!note&&!firstGuide.tip&&!saveError&&!legacyWarning?returnRecap:null;
  const returnStep=recap?nextStep(petState,currentDog.name,Date.now(),!!illustrationFor(currentDog),starts==='bowl'):null;
  const stageNote=saveError?{text:saveError,id:-1}:legacyWarning?{text:'An older dog tab is open. Reload it before playing there; this tab’s progress is protected.',id:-2}:note;
  const petReply=note?.petReply;
  const petGuideReply=firstGuide.tip==='pet'&&petReply&&petReply.reaction!=='welcomed'
    ? {text:petReply.reaction==='woke'?'Woke up.':'Needs space.',full:petReply.note}
    : undefined;

  const [gameOn,setGameOn]=useState(false);
  // A game (Cups, a walk) draws its controls into the stage dock: any child there means a mode is under way.
  useEffect(()=>{if(!gameControlsHost){setGameOn(false);return;}const f=()=>setGameOn(gameControlsHost.childElementCount>0);f();const o=new MutationObserver(f);o.observe(gameControlsHost,{childList:true});return()=>o.disconnect();},[gameControlsHost]);
  const askWaits=!!stageNote||!!firstGuide.tip||!!recap||activeRegion!=='care'||!!petState.sleep?.asleep||!!petState.away||askSpent||gameOn||repActive||isInteracting||isAddDogOpen||isDogMenuOpen;
  const askMinute=Math.floor(Date.now()/60000);
  const askDrawn=useMemo(()=>{if(askWaits||memoryState()!=='ok')return null;const t=Date.now(),a=askFor(readRhythm(),t);return a?{ask:a,day:ownerDay(t)}:null;},[askWaits,askTick,askMinute,activeDogId]);
  const askOn=!!askDrawn;
  useEffect(()=>{if(!askOn)return;const id=window.setInterval(()=>{if(document.visibilityState!=='visible')return;askShown.current+=1;if(askShown.current>=60)setAskSpent(true);},1000);return()=>window.clearInterval(id);},[askOn]);
  useEffect(()=>{if(focusNote.current&&note){focusNote.current=false;document.querySelector<HTMLButtonElement>('.stage-note-slot .bar--note[role=status] button')?.focus();}},[note]);
  const giveAnswer=(value:number,byKey:boolean)=>{
    const d=askDrawn;if(!d)return;
    const t=Date.now();
    // Drawn for one owner-day: if the day has turned since, nothing is stored and the question is drawn again.
    if(ownerDay(t)!==d.day){setAskTick(n=>n+1);return;}
        updateRhythm(r=>answerAsk(r,d.ask.id,value,t));
    const kept=readRhythm().days[d.day]?.ask?.[d.ask.id]===value;
    setAskTick(n=>n+1);
    if(kept){if(byKey)focusNote.current=true;say(askReply(d.ask.id,value,currentDog.name));}
  };
  const dismissAsk=()=>{if(!askDrawn)return;const day=askDrawn.day;
    // Focus would fall to the page when the bar goes: hand it to the next control after the bar in tab order.
    const bar=document.querySelector('.ask-bar');
    if(bar){const next=[...document.querySelectorAll<HTMLElement>('button:not([disabled]),[role=tab],a[href],input:not([disabled]),select:not([disabled])')].find(e=>!bar.contains(e)&&!!(bar.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING)&&e.offsetParent!==null);next?.focus();}
updateRhythm(r=>markSaid(r,'ask',day));setAskTick(n=>n+1);};
  return (
    <div className={`cockpit ${companionView?'cockpit--companion':''}`} onClickCapture={firstGuide.capture} style={dogTheme(currentDog.id, currentDog.avatarConfig.palette)} data-dog-theme={currentDog.avatarConfig.palette||currentDog.id} data-vw={typeof window === 'undefined' ? 0 : window.innerWidth} data-wide={isWide?'true':'false'}>
      {/* ---- one band of chrome -------------------------------------------- */}
      <header className="border-hairline-b bg-surface shrink-0 no-print">
        <div className="h-11 px-2 sm:px-3 flex items-center gap-2 sm:gap-3">
          <span className="app-brand font-display text-[15px] text-white shrink-0">
            {portalPlay
              ? <a href={hostedGame} target="_blank" rel="noopener noreferrer" aria-label="Open the full Tama-Dog-Chi game in a new tab" title="Open the full game to keep a dog">Tama-Dog-Chi ↗</a>
              : <a href="/" aria-label="Tama-Dog-Chi modes">Tama-Dog-Chi</a>}
          </span>

          {playMode()==='own'&&<span className="owned-growth" title="One minute of active attention on each of seven days grows your puppy up; twenty-eight days makes a senior. Who your dog becomes depends on how you raise them.">{growthLabel(petState)}</span>}
          {/* The chooser uses the existing Care region instead of covering the dog. */}
          <div className="relative shrink-0">
            <button
              onClick={toggleDogChooser}
              onKeyDown={event=>{if(event.key==='ArrowDown'){event.preventDefault();if(!isDogMenuOpen)toggleDogChooser();requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('#dog-switcher [aria-selected="true"]')?.focus());}}}
              aria-haspopup="listbox"
              aria-expanded={isDogMenuOpen}
              aria-controls="dog-switcher"
              className="btn-quiet min-h-10 px-2 text-[13px] whitespace-nowrap"
              title={currentDog.name}
            >
              <Dog size={13} aria-hidden="true" className="dog-switcher-mark shrink-0" />
              <span className="min-w-0 truncate">{currentDog.name}</span>
              <ChevronDown size={13} aria-hidden="true" className="dog-switcher-mark shrink-0" />
            </button>


          </div>

          <div className="header-instruments">
          <button type="button" className={`btn-quiet header-help ${labelsVisible?'btn-accent':''}`} aria-label={`Help: show control labels for ${currentDog.name}`} aria-pressed={labelsVisible} title="Control labels" onClick={()=>{firstGuide.close();toggleLabels();}}><CircleHelp size={19} aria-hidden="true"/></button>
          <button type="button" className={`btn-quiet park-navigation ${activeRegion==='commons'?'park-navigation--home':''}`} aria-label={activeRegion==='commons'?'Back to dog':'Open Commons park'} onClick={()=>togglePark()}><Trees size={20}/><span>{activeRegion==='commons'?'Home':'Park'}</span></button>
          <button type="button" className="btn-quiet companion-toggle" aria-label="Quiet companion view" title="Quiet companion view" aria-pressed={companionView} onClick={()=>{firstGuide.close();setCompanionView(v=>!v);if(activeRegion==='commons')togglePark();else setActiveRegion('care');setLabelsVisible(false);setIsDogMenuOpen(false);}}><Eye size={19}/></button>
          {/* The facts about the dog you are with. */}
          <p className="header-dog-facts min-w-0 flex-1 truncate text-[12px] text-zinc-400">
            <span className="text-zinc-300">{currentDog.breed}</span>
            {!starterAge&&currentDog.birthDate&&<><span className="text-zinc-600"> / </span><span className="data">{age.formattedCalendarAge} / {age.dogYears} dog years</span></>}
          </p>

          <button
            onClick={resetToFactoryDefaults}
            className="btn-quiet min-h-10 px-2 shrink-0"
            aria-label="Reset all dog profiles to the factory defaults"
            title="Reset profiles to defaults"
          >
            <RotateCcw size={13} aria-hidden="true" />
          </button>
          </div>
        </div>
      </header>

      {/* ---- the regions ----------------------------------------------------- */}
      <main
        ref={workspaceRef}
        aria-busy={!workspaceReady}
        data-study-ready={workspaceReady}
        className={`cockpit-workspace ${
          activeRegion==='commons' ? 'cockpit-workspace--park' : isWide ? 'cockpit-workspace--wide' : 'cockpit-workspace--tall'
        }`}
      >
        {activeRegion==='commons' ? renderRegion('commons') : <>
        {/* The animal. The biggest region on the screen, and the one the
            reader came for. */}
        <section className="panel region-stage" aria-label={`${currentDog.name}, live avatar`}>
          {/* The page's heading. The dog's name is VISIBLE in the header band —
              but there it is a control, a disclosure you open to change dogs.
              A control is not a heading, so the document still needs one: this
              is the same name, said once, as the subject of the page. It is
              hidden because it is already on the screen; it is not hidden
              because it is unimportant. */}
          <h1 className="sr-only">
            {currentDog.name}, {currentDog.breed}
          </h1>
          {isWide&&!companionView&&<a className="care-skip" href="#care-command-tools" onClick={event=>{
            const target=document.querySelector<HTMLButtonElement>('#care-command-tools:not([hidden]) button:not([disabled])')
              ??document.querySelector<HTMLButtonElement>('.care-tools-preview button');
            if(target){event.preventDefault();target.focus();}
          }}>Go to care controls</a>}
          <div className="panel-body">
            <div className="stage-frame" data-feedback={!!stageNote||!!firstGuide.tip||!!recap||askOn||newVersion}>

              {petState.away&&<div className="stage-away" role="status"><p><strong>{currentDog.name} slipped out.</strong> After three quiet days your dog went looking for company. Go to the park and win back trust.</p><button type="button" className="btn-accent" onClick={()=>togglePark()}>Go to the park</button></div>}
              {previewHome&&playMode()==='own'&&!petState.away&&<div className="room-preview" role="status">
                <p>Visiting {HOMES.find(h=>h.id===previewHome)?.label??previewHome}. Yours for {HOME_PRICES[previewHome]} coins.</p>
                <button type="button" className="btn-accent" data-buy-room disabled={isInteracting||Math.floor(gameState(petState).coins)<HOME_PRICES[previewHome]} onClick={()=>moveRoom(previewHome)}>{Math.floor(gameState(petState).coins)<HOME_PRICES[previewHome]?`Need ${HOME_PRICES[previewHome]-Math.floor(gameState(petState).coins)} more coins`:`Buy · ${HOME_PRICES[previewHome]} coins`}</button>
                <button type="button" className="btn-quiet" onClick={()=>setPreviewHome(null)}>Back home</button>
              </div>}
              <div className="stage-canvas">
              <RegionError label={`${currentDog.name}'s picture`}><Suspense fallback={<StageLoading name={currentDog.name} />}>
                {(() => {
                  const usualDog = (
                    <IllustratedDog
                    key={currentDog.id}
                    dog={isAddDogOpen ? previewDog : dogWithoutModel}
                    petState={previewHome&&playMode()==='own'?{...petState,home:previewHome}:petState}
                    pose={avatarPose}
                    poseRequest={poseRequest}
                    onPoseComplete={completePose}
                    onPet={(part) => handleInteract('pet',part)}
                    onTeachFetch={behaviour=>{setCareExtra(null);setCoachRequest(behaviour);setActiveRegion('coach');}}
                    onClean={() => handleInteract('clean')}
                    controlsHost={gameControlsHost}
                    cupsRequest={cupsRequest}
                    starts={starts}
                    onCare={handleInteract}
                    onBed={handleBed}
                    onRoom={pickRoom}
                    onFetchIntro={setFetchIntro}
                    roomChoices={playMode()==='own'?HOMES.map(h=>({id:h.id,label:ownsHome(petState,h.id)?h.label:`${h.label} · ${HOME_PRICES[h.id]} coins`})):undefined}
                    onMiniGameComplete={handleMiniGameComplete}
                    carePending={pendingAction!==null}
                    interactionTrigger={interactionTrigger}
                    fallback={
                      <DogAvatar3D
                        key={currentDog.id}
                        dog={isAddDogOpen ? previewDog : dogWithoutModel}
                        petState={petState}
                        pose={avatarPose}
                        poseRequest={poseRequest}
                        onPoseComplete={completePose}
                        onPet={() => handleInteract('pet')}
                        onClean={() => handleInteract('clean')}
                        controlsHost={gameControlsHost}
                        onMiniGameComplete={handleMiniGameComplete}
                        interactionTrigger={interactionTrigger}
                        onInteractionEnd={() => setInteractionTrigger(null)}
                      />
                    }
                    onInteractionEnd={() => setInteractionTrigger(null)}
                  />
                  );
                  if (isAddDogOpen || !currentDog.avatarConfig.customModelUrl) return usualDog;
                  return (
                    <RiggedAvatar
                      key={modelKey}
                      dog={currentDog}
                      petState={petState}
                      url={currentDog.avatarConfig.customModelUrl}
                      fallback={usualDog}
                      onUnavailable={() => setUnavailableModel(modelKey)}
                      interactionTrigger={interactionTrigger}
                      onInteractionEnd={() => setInteractionTrigger(null)}
                      onPet={() => handleInteract('pet')}
                    />
                  );
                })()}
              </Suspense></RegionError>
            </div>

            {/* Feedback uses the floor caption area without resizing the canvas. */}
            <div className={`stage-note-slot ${firstGuide.tip&&!saveError&&!legacyWarning?'stage-note-slot--guide':''}${recap||askOn?' stage-note-slot--return':''}`} data-open={!!stageNote||!!firstGuide.tip||!!recap||askOn||newVersion}>
            {firstGuide.tip&&!saveError&&!legacyWarning&&<FirstPlayTip key={firstGuide.tip} tip={firstGuide.tip} onClose={firstGuide.close} response={petGuideReply} stage/>}
            {askDrawn&&<div className="bar bar--note ask-bar" role="group" aria-label="One question">
              <p>{askDrawn.ask.text}</p>
              {askDrawn.ask.answers.map(([label,value])=><button key={label} type="button" className="btn-quiet ask-btn" onClick={e=>giveAnswer(value,e.detail===0)}>{label}</button>)}
              <button type="button" className="btn-quiet" aria-label="Not today" onClick={dismissAsk}><X size={13} aria-hidden="true"/></button>
            </div>}
            {recap&&returnStep&&<div className="bar bar--note return-recap">
              <button type="button" className="btn-quiet return-greeting" aria-haspopup="dialog" onClick={()=>returnDetails.current?.showModal()}><span>{recap.greeting}</span><span className="return-changed"> What changed ›</span></button>
              {returnStep.act&&<button type="button" className="btn-quiet return-action" onClick={()=>{setReturnRecap(null);followCareSuggestion(returnStep.act!);}}>{STEP_LABEL[returnStep.act]}</button>}
              <button type="button" className="btn-quiet" aria-label="Dismiss return greeting" onClick={()=>setReturnRecap(null)}><X size={13} aria-hidden="true"/></button>
              <dialog ref={returnDetails} className="care-details-dialog return-details" aria-label="While you were away">
                <button type="button" className="btn-quiet care-details-close" aria-label="Close return details" onClick={()=>returnDetails.current?.close()}><X size={18} aria-hidden="true"/></button>
                <h2>{recap.greeting}</h2>{recap.story&&<p>{recap.story}</p>}<p>{recap.summary}</p><p>{returnStep.text}</p>
              </dialog>
            </div>}
            {newVersion&&!recap&&!stageNote&&(!firstGuide.tip||!!saveError||!!legacyWarning)&&<div className="bar bar--note" role="status">
              <p className="text-[12px] leading-snug text-zinc-100 flex-1 min-w-0">New version · <button type="button" className="btn-quiet version-reload" onClick={()=>location.reload()}>Reload</button></p>
              <button type="button" className="btn-quiet px-1.5 shrink-0" aria-label="Dismiss" onClick={()=>setNewVersion(false)}><X size={13} aria-hidden="true"/></button>
            </div>}
            {stageNote&&(!fetchIntro||!!saveError||!!legacyWarning)&&(!firstGuide.tip||!!saveError||!!legacyWarning)&&(
              <div className="bar bar--note" role="status" key={stageNote.id}>
                <p className="text-[12px] leading-snug text-zinc-100 flex-1 min-w-0 truncate" title={stageNote.text}>
                  {stageNote.text}
                </p>
                <button
                  onClick={() => {setNote(null);setSaveError(null);setLegacyWarning(false);}}
                  className="btn-quiet px-1.5 shrink-0"
                  aria-label="Dismiss"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            )}
            </div>
            </div>
            {petState.growth&&<div className="growth-caption"><span className="growth-days" role="progressbar" aria-label="Care days toward adulthood" aria-valuemin={0} aria-valuemax={7} aria-valuenow={Math.min(7,petState.growth.careDays.length)}>{Array.from({length:7},(_,i)=><i key={i} data-earned={i<petState.growth!.careDays.length}/>)}</span><span>1 min × 7 care days → adult</span><button type="button" className="growth-backup" aria-label={`Back up ${currentDog.name}`} title="Stored in this browser. Download a backup to keep your dog if you clear site data or change devices." onClick={()=>{try{downloadOwnedBackup(currentDog.name);say('Backup ready. Restore it from the mode screen.');}catch{setSaveError('Could not create a complete backup yet. Please try again.');}}}><Download size={16}/><span>Backup</span></button></div>}
            <div className="stage-game-dock" hidden={isDogMenuOpen} ref={setGameControlsHost} aria-label="Dog game controls"/>
          </div>
        </section>

        {!companionView&&(isWide ? (
          <>
            {renderRegion('care')}
            {/* MSH: the column under Coach was empty, so Record lives there; no tabs needed. */}
            <div className="desktop-detail">{renderRegion('coach')}
              {/* The papers fold to one row; most play never needs them. */}
              <div className="record-fold" data-open={recordOpen}>
                <div className="record-fold-head"><button type="button" className="btn-quiet" aria-expanded={recordOpen} onClick={()=>setRecordOpen(o=>!o)}><BookOpen size={16} aria-hidden="true"/><span className="label">Record</span><span className="record-fold-caret" aria-hidden="true">›</span></button></div>
                {recordOpen&&renderRegion('record')}
                {/* After the record in the document, so Tab runs Record, tools, help: the order the row reads. */}
                <Help label="What is the record" text={`${currentDog.name}'s papers: ID, vaccines, parasite care, history and photos. Starter entries are examples until you change them.`}/>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Which region, on a screen that can only show one. */}
            <div role="tablist" aria-label="Regions" className="flex border-hairline bg-surface"
              onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocusedRegion(null);}}
              onKeyDown={event=>{
                const tabs=[...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
                const current=tabs.indexOf(event.target as HTMLButtonElement);
                if(current<0)return;
                let next:number;
                if(event.key==='Home')next=0;
                else if(event.key==='End')next=tabs.length-1;
                else if(event.key==='ArrowLeft')next=(current+tabs.length-1)%tabs.length;
                else if(event.key==='ArrowRight')next=(current+1)%tabs.length;
                else return;
                event.preventDefault();
                tabs[next]?.focus();
              }}>
              {REGIONS.map((r) => {
                const active = r.key === activeRegion;
                return (
                  <button
                    key={r.key}
                    role="tab"
                    type="button"
                    aria-label={r.label}
                    title={r.label}
                    aria-selected={active}
                    id={`region-tab-${r.key}`}
                    aria-controls="region-panel"
                    tabIndex={(focusedRegion??activeRegion)===r.key?0:-1}
                    onFocus={()=>setFocusedRegion(r.key)}
                    onClick={() => {
                      setIsDogMenuOpen(false);setLabelsVisible(false);setCareExtra(null);setActiveRegion(r.key);
                      if(r.key==='commons'){
                        setFocusedRegion(null);
                        requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.park-navigation--home')?.focus());
                      }
                    }}
                    className={`flex-1 flex items-center justify-center gap-1 px-2 py-[2px] text-[11px] border-hairline-r last:border-hairline-r-0 ${
                      active ? 'bg-zinc-900 text-accent font-semibold' : 'text-zinc-400'
                    }`}
                  >
                    {React.createElement(({care:Heart,coach:GraduationCap,record:BookOpen,commons:Trees})[r.key],{size:20,'aria-hidden':true})}
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="region-frame" role="tabpanel" id="region-panel" aria-labelledby={`region-tab-${activeRegion}`}>{renderRegion(activeRegion)}</div>
          </>
        ))}

        </>}
        {/* ---- enroll a dog, as a bar ---------------------------------------
            It lives INSIDE the workspace, so it sits on top of the content
            and directly above the command bar — never over the controls, and
            never over the whole screen. */}
        {isAddDogOpen && (
          <form
            onSubmit={handleCreateNewDog}
            className="bar bar--stack max-w-2xl"
            role="dialog"
            aria-label="Enroll a new dog"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="label shrink-0">Enroll a dog</span>
              <input
                type="text"
                value={newDogName}
                onChange={(e) => setNewDogName(e.target.value)}
                placeholder="Name"
                aria-label="Dog name"
                className="flex-1 min-w-0 px-2 py-1 text-xs"
                required
                autoFocus
              />
              <input
                type="text"
                value={newDogBreed}
                onChange={(e) => setNewDogBreed(e.target.value)}
                placeholder="Breed"
                aria-label="Breed"
                className="flex-1 min-w-0 px-2 py-1 text-xs"
                required
              />
              <input
                type="date"
                value={newDogBirth}
                onChange={(e) => setNewDogBirth(e.target.value)}
                aria-label="Birth date (optional)"
                title="Birth date, if known"
                className="px-2 py-1 text-xs shrink-0"
              />
              <select
                value={newDogSex}
                onChange={(e) => setNewDogSex(e.target.value as 'male' | 'female')}
                aria-label="Sex"
                required
                className="px-2 py-1 text-xs shrink-0"
              >
                <option value="" disabled>Sex</option>
                <option value="male">He</option>
                <option value="female">She</option>
              </select>
            </div>
            {/* The coat, previewed on the stage as you choose it. */}
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="label shrink-0">Coat</span>
              {COAT_PRESETS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setNewDogCoat(c.coat)}
                  aria-pressed={newDogCoat.pattern === c.coat.pattern}
                  className={`btn min-h-0 h-[24px] px-2 py-0 text-[10px] ${
                    newDogCoat.pattern === c.coat.pattern ? 'btn-accent' : 'btn-quiet border-hairline'
                  }`}
                >
                  {c.label}
                </button>
              ))}
              {(['base', 'light', 'dark', 'point'] as const).map((k) => (
                <label key={k} className="flex items-center gap-1 text-[10px] text-zinc-400">
                  {k === 'base' ? 'Main' : k === 'light' ? 'Light' : k === 'dark' ? 'Dark' : 'Tan'}
                  <input
                    type="color"
                    value={newDogCoat[k]}
                    onChange={(e) => setNewDogCoat({ ...newDogCoat, [k]: e.target.value })}
                    className="h-[24px] w-[28px] p-0 border-hairline bg-transparent"
                  />
                </label>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isEnrolling}
                onClick={() => setIsAddDogOpen(false)}
                className="btn btn-quiet text-[11px]"
              >
                Cancel
              </button>
              <button type="submit" disabled={isEnrolling} className="btn btn-accent text-[11px]">
                Create profile
              </button>
            </div>
          </form>
        )}
      </main>

      {/* ---- the controls ---------------------------------------------------- */}
      {activeRegion!=='commons'&&<CommandBar
        compactPreview={new URLSearchParams(location.search).get('care')==='compact'}
        onToggleLabels={toggleLabels}
        dog={currentDog}
        petState={petState}
        isInteracting={isInteracting||isAddDogOpen}
        pendingAction={pendingAction}
        onInteract={action=>{if(action==='feed'){setLabelsVisible(false);setIsDogMenuOpen(false);}void handleInteract(action);}}
        onCommunicate={handleCommunicate}
        onBed={()=>{setCareExtra('bed');setActiveRegion('care');setLabelsVisible(false);setIsDogMenuOpen(false);}}
      />}
    </div>
  );
};

/** A region that has not arrived yet. A quiet plate, not a hole. */
// A region that fails to load (offline, a missing chunk) says so in place; the rest of the game stays.
class RegionError extends React.Component<{ label: string; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-3 bg-zinc-950">
        <div role="alert" className="flex flex-col items-center gap-2 max-w-[36ch] border-hairline p-3 text-center">
          <p className="text-[13px] leading-snug text-zinc-200">{this.props.label} could not load. You may be offline: reconnect, then try again.</p>
          <button type="button" className="btn btn-accent text-[13px] px-3 min-h-11" onClick={() => location.reload()}>Try again</button>
        </div>
      </div>
    );
  }
}

const RegionLoading: React.FC<{ label: string }> = ({ label }) => (
  <div data-workspace-loading="true" role="status" className="flex-1 min-h-0 flex items-center justify-center bg-zinc-950">
    <div className="region-loading-lines" aria-hidden="true"><i/><i/><i/></div><span className="sr-only">{label} — loading</span>
  </div>
);

/** The scene has not arrived yet. */
const StageLoading: React.FC<{ name: string }> = ({ name }) => {
  const file=({Expo:'expo',Mali:'mali',Oreo:'oreo',Paolo:'paolo',Hachiku:'hachiku'} as Record<string,string>)[name];
  return <div data-workspace-loading="true" role="status" className="absolute inset-0 flex items-center justify-center bg-black">
    {file?<img src={publicFile(`dogs/${file}.webp`)} className="stage-loading-art" alt=""/>:<div className="region-loading-lines" aria-hidden="true"><i/><i/><i/></div>}<span className="sr-only">{name} — loading</span>
  </div>;
};
