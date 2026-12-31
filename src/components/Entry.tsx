import { portalPlay, publicFile } from '../utils/portal';
import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';
import {ArrowRight,Heart,Play,ArrowLeft,Upload,LogIn} from 'lucide-react';
import {fetchMe,pullIfNewer,signOut,deleteAccount,downloadMyData,resolveCloudDog,type Me} from '../utils/cloud';
import {DEFAULT_DOGS} from '../data/defaultDogs';
import {dogTheme} from '../data/dogThemes';
import {daylight} from '../domain/daylight';
import {downloadOwnedBackup} from '../utils/downloadOwnedBackup';
import {ADOPTION_KEY,readAdoption,cleanDogName} from '../utils/playMode';
import {ReadingButton,ReadingMenu} from './ReadingMenu';
import {chooseVisitRecord,fetchVisitChoice,type VisitPermission} from '../utils/careLog';
// A panel whose code cannot download says so in its own place; the rest of the page stays (F33).
const panel=<P extends {onClose?:()=>void}>(label:string,load:()=>Promise<React.ComponentType<P>>)=>lazy<React.ComponentType<P>>(()=>load().then(c=>({default:c}),()=>({default:({onClose}:P)=><div role="alert" className="flex flex-col items-center gap-2 max-w-[36ch] border-hairline p-3 text-center bg-zinc-950"><p className="text-[12px] leading-snug text-zinc-200">{label} could not load. You may be offline: reconnect, then try again.</p><span className="flex gap-2"><button type="button" className="btn btn-accent text-[13px] px-3 min-h-11" onClick={()=>location.reload()}>Try again</button>{onClose&&<button type="button" className="btn text-[13px] px-3 min-h-11" onClick={onClose}>Close</button>}</span></div>})));
const EmailSignIn=panel('Email sign-in',()=>import('./EmailSignIn').then(m=>m.EmailSignIn));
const ParkConsent=panel('Park visit settings',()=>import('./ParkConsent').then(m=>m.ParkConsent));
const App=lazy(()=>import('../App').then(m=>({default:m.App})));
const art:Record<string,string>={'expo-2021':'expo','mali-2022':'mali','oreo-frenchie':'oreo','paolo-pug':'paolo','shiba-chai':'hachiku'};
export function Entry(){
 const mode=portalPlay?'play':new URLSearchParams(location.search).get('mode'),adoption=readAdoption();
 // A live park invite rides along whichever way in the visitor chooses.
 const park=new URLSearchParams(location.search).get('park'),invite=park&&/^[a-z0-9-]{8,40}$/.test(park)?`&park=${park}`:'';
 // Signed in? A newer copy of your dog in the cloud is brought in before the game opens.
 const [me,setMe]=useState<Me|null|undefined>(undefined),[synced,setSynced]=useState(mode!=='own'),[owned,setOwned]=useState(adoption);
 const [cloudConflict,setCloudConflict]=useState<Me|null>(null),[syncError,setSyncError]=useState('');
 const [dogName,setDogName]=useState(''),[confirmDelete,setConfirmDelete]=useState(false);
 useEffect(()=>{if(portalPlay)return;let live=true;fetchMe().then(async m=>{if(!live)return;setMe(m);if(m?.user&&mode!=='play'){try{const result=await pullIfNewer(m);if(result==='restored')setOwned(readAdoption());if(result==='conflict')setCloudConflict(m);}catch{setSyncError('Account sync could not finish. Your browser’s dog is safe here.');}}if(live)setSynced(true);});return()=>{live=false;};},[]);
 const failed=new URLSearchParams(location.search).get('signin')==='failed';
 const [emailOpen,setEmailOpen]=useState(false);
 const [visitSettings,setVisitSettings]=useState<VisitPermission>();
 const openVisitSettings=async()=>{
  const permission=await fetchVisitChoice();
  if(permission&&permission.accountId===me?.user?.id){setVisitSettings(permission);setError('');}
  else setError('Could not open park visit settings. Try again.');
 };
 const signIn=(provider:string)=>provider==='email'?setEmailOpen(true):location.assign(`/api/auth/${provider}/start?back=${encodeURIComponent(`/?mode=own${invite}`)}`);
 const [choosing,setChoosing]=useState(mode==='own'&&!adoption),[selected,setSelected]=useState(adoption?.dogId??'oreo-frenchie'),[artReady,setArtReady]=useState(false),[error,setError]=useState(''),[restore,setRestore]=useState<{raw:string;name:string}|null>(null);
 // The reading takes the choices' place under the dog. Nothing covers him.
 const [reading,setReading]=useState(false);
 const readingButton=useRef<HTMLButtonElement>(null);
 // The door opens on his room. Its drawing comes after the dog, so it never delays him; without it he stands on plain ground.
 const [room,setRoom]=useState<{wall:string;floor:string;lamp:string}>();
 useEffect(()=>{if(mode==='play')return;let live=true;import('./homeScenes').then(m=>{if(live)setRoom(m.homeScene('house'));},()=>{});return()=>{live=false;};},[mode]);
 const closeReading=()=>{setReading(false);readingButton.current?.focus();};
 if(mode==='own'&&!synced)return <main className="entry-loading" data-workspace-loading="true">Fetching your dog…</main>;
 if(mode!=='play'&&cloudConflict)return <main className="entry-sync-choice cockpit" style={dogTheme(owned?.dogId||'expo-2021')}><h1>Two homes, two dogs</h1><p>This browser has {owned?.name||'a companion'}. {cloudConflict.dog?`This account has ${cloudConflict.dog.name}. Bringing that dog here replaces the browser copy.`:'This is a different account. Save this browser’s dog here only if it belongs to you.'}</p><button type="button" onClick={()=>{try{downloadOwnedBackup(owned?.name||'local-dog');}catch{setSyncError('Could not download the browser dog. No save was changed.');}}}>Download browser dog</button><button type="button" onClick={async()=>{try{await resolveCloudDog(cloudConflict);setOwned(readAdoption());setCloudConflict(null);setSyncError('');}catch{setSyncError('Could not load the account dog. No upload was made.');}}}>{cloudConflict.dog?'Bring account dog here':'Save this dog to this account'}</button><button type="button" onClick={async()=>{try{await signOut();setMe({...cloudConflict,user:null,dog:null});setCloudConflict(null);}catch{setSyncError('Sign-out did not finish. Please try again.');}}}>Sign out · keep browser dog</button>{syncError&&<p role="alert">{syncError}</p>}</main>;
 if(mode==='play'||mode==='own'&&owned)return <Suspense fallback={<main className="entry-loading" data-study-ready="false" data-workspace-loading="true">Opening Tama-Dog-Chi…</main>}><App signedIn={!!me?.user}/></Suspense>;
 const dog=DEFAULT_DOGS.find(d=>d.id===selected)!;
 const adopt=()=>{try{localStorage.setItem(ADOPTION_KEY,JSON.stringify({dogId:dog.id,at:Date.now(),seed:crypto.randomUUID(),name:cleanDogName(dogName)||dog.name}));location.assign(`/?mode=own${invite}`);}catch{setError('This browser could not save your puppy. Allow browser storage and try again.');}};
 return <main className="entry cockpit" style={dogTheme(selected)} data-study-ready="true">
  <header className="entry-head"><h1>Tama-Dog-Chi</h1><span className="entry-head-tools">{choosing&&<button type="button" className="btn-quiet" onClick={()=>setChoosing(false)}><ArrowLeft size={18}/>Back</button>}<ReadingButton expanded={reading} buttonRef={readingButton} onClick={()=>reading?closeReading():setReading(true)}/></span></header>
  <div className="entry-dog illustrated-stage" data-daylight={daylight(Date.now())}>{room&&<div className="home-scene" data-home="house" aria-hidden="true"><div className="home-wall" dangerouslySetInnerHTML={{__html:room.wall}}/><div className="home-floor" dangerouslySetInnerHTML={{__html:room.floor}}/><div className="home-wall home-light" dangerouslySetInnerHTML={{__html:room.lamp}}/></div>}<svg className="entry-dog-shadow" viewBox="0 0 100 12" aria-hidden="true"><ellipse cx="50" cy="6" rx="50" ry="6"/></svg>{!artReady&&<svg className="entry-dog-skeleton" viewBox="0 0 400 320" aria-hidden="true"><path d="M105 113L83 57L137 81L175 48L185 121Q245 100 300 148Q332 100 348 126Q356 167 314 177L312 271H275L268 212H189L171 276H135L142 195Q84 203 70 159L42 145L67 125Z" fill="var(--stage-ground)" stroke="var(--border-dim)" strokeWidth="3"/></svg>}<img onLoad={()=>setArtReady(true)} onError={()=>setError('The preview could not load. You can still choose a mode or another dog.')} src={publicFile(`dogs/${art[selected]}.webp`)} alt={`${dog.name}, your illustrated dog companion`} width="768" height="768" fetchPriority="high"/></div>
  <div className="entry-choices">
   <p className="entry-line">{invite&&!choosing?'A friend invited you to their park. Choose a dog to bring.':choosing?'A little dog. Your own story.':'A little company, whenever you need it.'}</p>
   {reading?<ReadingMenu onClose={closeReading}/>:choosing?<>
    <div role="group" aria-label="Choose your puppy" className="adoption-dogs">{DEFAULT_DOGS.map(d=><button key={d.id} type="button" aria-pressed={selected===d.id} onClick={()=>{if(selected!==d.id){setArtReady(false);setSelected(d.id);setError('');}}}>{d.name}</button>)}</div>
    <p className="entry-note">{dog.breed} · Puppy → adult over 7 care days</p>
    <label className="adoption-name"><span>Name</span><input value={dogName} maxLength={24} placeholder={dog.name} onChange={e=>setDogName(e.target.value)} aria-label="Your dog's name"/></label>
    <button type="button" className="entry-choice" onClick={adopt}><Heart size={22}/><span>Bring {cleanDogName(dogName)||dog.name} home<small>One minute of attention earns a care day.</small></span><ArrowRight size={22}/></button>
    <p className="entry-note">{me?.user?`Account sync is on. Your puppy saves here first, then to your account while you play.`:'Saved in this browser. Sign in to keep your dog on any phone or laptop.'}</p>
   </>:<>
    <a href={`/?mode=play${invite}`} className="entry-choice"><Play size={24}/><span>Play<small>Meet the pack. Pet, play, explore.</small></span><ArrowRight size={22}/></a>
    {adoption?<a href={`/?mode=own${invite}`} className="entry-choice"><Heart size={24}/><span>Continue {cleanDogName(owned?.name)||dog.name}<small>{me?.user?'Browser save + account sync.':'Your companion lives in this browser.'}</small></span><ArrowRight size={22}/></a>:<button type="button" onClick={()=>setChoosing(true)} className="entry-choice"><Heart size={24}/><span>Own a dog<small>Raise your puppy. Shape a personality.</small></span><ArrowRight size={22}/></button>}
    <div className="entry-footer">{me?.user?<p className="entry-note entry-account">Signed in as {me.user.name} · <button type="button" className="btn-quiet" onClick={async()=>{try{await signOut();setMe({...me,user:null,dog:null});}catch{setError('Sign-out did not finish. Please try again.');}}}>Sign out</button> · <button type="button" className="btn-quiet" onClick={async()=>{try{await downloadMyData();}catch{setError('Your data could not be downloaded. Please try again.');}}}>My data</button> · <button type="button" className="btn-quiet" onClick={()=>void openVisitSettings()}>Park visits</button> · {confirmDelete?<><button type="button" className="btn-quiet" onClick={async()=>{try{const removed=await deleteAccount();if(removed){setConfirmDelete(false);setMe({...me,user:null,dog:null});if(removed==='pending')setError('Your account data was deleted. Final sign-in cleanup is queued and will retry automatically.');}else setError('Account deletion did not finish. Please try again.');}catch{setError('Account deletion did not finish. Please try again.');}}}>Delete account and cloud copy</button> <button type="button" className="btn-quiet" onClick={()=>setConfirmDelete(false)}>Keep</button></>:<button type="button" className="btn-quiet" onClick={()=>setConfirmDelete(true)}>Delete account</button>}</p>
     :me?.providers?.length?<div className="entry-signin"><p className="entry-note">Sign in to keep your dog on any phone or laptop. We keep your name, verified email when shared, and your dog.</p><div>{me.providers.map(p=><button key={p} type="button" onClick={()=>signIn(p)}><LogIn size={16}/>{p==='apple'?'Apple':p==='line'?'LINE':p==='google'?'Google':p==='email'?'Email':'Test sign-in'}</button>)}</div></div>
     :<p className="entry-note">Your browser, your little world. No account needed.</p>}
     {failed&&<p role="alert">Sign-in did not finish. Please try again.</p>}<label className="entry-restore"><Upload size={16}/><span>Restore</span><input type="file" accept=".json,application/json" className="sr-only" aria-label="Choose an owned-dog backup" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>5_000_000)throw new Error('That backup is too large.');const raw=await file.text(),{validateOwnedBackup}=await import('../utils/progressStore');const data=validateOwnedBackup(raw);setRestore({raw,name:cleanDogName(data.adoption.name)||(DEFAULT_DOGS.find(d=>d.id===data.adoption.dogId)?.name??'your dog')});setError('');}catch(error){setError(error instanceof Error?error.message:'Could not read this backup.');}}}/></label></div>
    {restore&&<div className="restore-confirm"><p>Restore {restore.name}? This replaces the owned-dog save in this browser. Play stays separate.</p><button type="button" onClick={async()=>{try{const {restoreOwnedBackup}=await import('../utils/progressStore');await restoreOwnedBackup(restore.raw,undefined,true);location.assign('/?mode=own');}catch{setError('Could not restore this backup. The previous save is unchanged.');}}}>Restore {restore.name}</button><button type="button" onClick={()=>setRestore(null)}>Cancel</button></div>}
   </>}
   {emailOpen&&<Suspense fallback={<p role="status">Opening email sign-in…</p>}><EmailSignIn back={`/?mode=own${invite}`} onClose={()=>setEmailOpen(false)}/></Suspense>}
   {visitSettings&&visitSettings.accountId===me?.user?.id&&<Suspense fallback={null}><ParkConsent onClose={()=>setVisitSettings(undefined)} onChoose={async agree=>{
    const saved=await chooseVisitRecord(visitSettings.accountId,agree);
    if(saved)setVisitSettings(undefined);
    return !!saved;
   }}/></Suspense>}
   {(error||syncError)&&<p role="alert">{error||syncError}</p>}
  </div>
 </main>;
}
