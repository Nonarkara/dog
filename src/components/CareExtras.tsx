import {Help} from './Help';
import React, {useId, useMemo, useRef, useState} from 'react';
import {Coins,Utensils,ShoppingBag,Moon,BookOpen,Volume2,VolumeX,X} from 'lucide-react';
import type {PetState} from '../domain/types';
import type {DogProfile} from '../types/dog';
import {followCount,followHours,followOn,setFollow} from '../domain/rhythm';
import {memoryState,readRhythm,updateRhythm} from '../utils/rhythmStore';
import {type CompanionGame,atDefaultHours,gameState,BEDTIME_EARLIEST,BEDTIME_LATEST,ownsHome,HOME_PRICES} from '../domain/companionGame';
import {HOMES} from './homeScenes';
import {playMode} from '../utils/playMode';
const clock=(m:number)=>`${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
const BEDTIMES=Array.from({length:(BEDTIME_LATEST-BEDTIME_EARLIEST)/30+1},(_,i)=>BEDTIME_EARLIEST+i*30);
export type SleepPreference = Partial<Pick<CompanionGame,'wakeMinute'|'bedMinute'|'wakeBark'>>;

export function CareExtras({kind,dog,state,busy,onClose,onBuy,onFeed,onBed,onPreference,onNote}:{kind:'food'|'bed';dog:DogProfile;state:PetState;busy:boolean;onClose:()=>void;onBuy:()=>void;onFeed:()=>void;onBed:()=>void;onPreference:(change:SleepPreference)=>void|Promise<boolean>;onNote?:(text:string)=>void}){
 const g=gameState(state,dog.id),time=`${String(Math.floor(g.wakeMinute/60)).padStart(2,'0')}:${String(g.wakeMinute%60).padStart(2,'0')}`;
 const [tick,setTick]=useState(0),hours=useMemo(()=>({m:memoryState(),r:readRhythm()}),[tick,g.wakeMinute,g.bedMinute]);
 const now=Date.now(),fh=followHours(hours.r,now),seen=followCount(hours.r,now),following=followOn(hours.r,dog.id,atDefaultHours(g,dog.id))&&!!fh;
 const manual=(c:SleepPreference)=>{updateRhythm(r=>setFollow(r,dog.id,false));setTick(n=>n+1);onPreference(c);};
 const follow=async(on:boolean)=>{updateRhythm(r=>setFollow(r,dog.id,on));setTick(n=>n+1);if(on&&fh){const saved=await onPreference({wakeMinute:fh.wake,bedMinute:fh.bed});if(saved)onNote?.(`Your hours: up ${clock(fh.wake)}, bed ${clock(fh.bed)}.`);}};
 const foodGuide=useRef<HTMLDialogElement>(null),guideTitle=useId();
 const nextRoom=kind==='food'?HOMES.filter(h=>!ownsHome(state,h.id,playMode()==='play')).sort((a,b)=>HOME_PRICES[a.id]-HOME_PRICES[b.id])[0]:undefined;
 return <section className={`panel region-care care-extras care-extras--${kind}`} aria-label={kind==='food'?'Food pantry':'Bedtime'}>
  <header className="panel-head">
   {kind==='food'?<>
    <h2 className="label">Pantry</h2>
    <p className="pantry-balance">
     <span><Coins size={15} aria-hidden="true"/>{Math.floor(g.coins)}<span className="sr-only"> paw coins</span></span>
     <span><ShoppingBag size={15} aria-hidden="true"/>{g.portions}<span className="sr-only"> meals</span></span>
    </p>
    <button type="button" className="btn-quiet pantry-guide-toggle" aria-label="Food & rewards" title="Food & rewards" aria-haspopup="dialog" onClick={()=>foodGuide.current?.showModal()}><BookOpen size={16} aria-hidden="true"/></button>
   </>:<div className="flex min-w-0 items-center gap-1.5"><h2 className="label">Bedtime</h2><Help label="How bedtime works" text="Tuck your dog in when energy is low. Night starts at the bedtime you set, from 20:00 to 01:00; your dog can wake after the wake time, once rested."/></div>}
   <button type="button" className="btn-quiet" aria-label="Close care extras" onClick={onClose}><X size={18} aria-hidden="true"/></button>
  </header>
  <div className="panel-body care-extras-body">
  {kind==='food'?<>
   <div className="care-extra-actions"><button className="btn-quiet" disabled={busy||g.coins<6} onClick={onBuy}><ShoppingBag size={18}/>3 meals · 6 coins</button><button className="btn-accent" disabled={busy||state.needs.hunger>=85||g.portions<1&&state.needs.hunger>=35} onClick={onFeed}><Utensils size={18}/>Serve a meal</button></div>
   <dialog className="care-details-dialog pantry-guide" ref={foodGuide} aria-labelledby={guideTitle}>
    <header className="panel-head"><h2 id={guideTitle}>Food &amp; rewards</h2><form method="dialog"><button className="btn-quiet" aria-label="Close food guide" autoFocus><X size={18} aria-hidden="true"/></button></form></header>
    <p>A minute together earns 3 coins. Six coins buy three meals. The emergency bowl is free when your dog is very hungry.</p>
    <p>Keep regular meals and use tiny training rewards from the daily allowance.</p>
    {nextRoom&&<p className="pantry-room" data-next-room>Saving for a room: {nextRoom.label} · {HOME_PRICES[nextRoom.id]} coins. Visit it from the room picker, then buy to keep it.</p>}
   </dialog>
  </>:<>
   <div className="care-extra-actions"><button className="btn-accent" disabled={busy||state.sleep.asleep} onClick={onBed}><Moon size={18}/>Tuck {dog.name} in</button><label>Usual wake time <input type="time" min="04:00" max="10:00" value={time} onChange={e=>{const [h,m]=e.target.value.split(':').map(Number);if(Number.isFinite(h)&&Number.isFinite(m))manual({wakeMinute:h*60+m});}}/></label>
    <label>Bedtime <select aria-label="Bedtime" value={g.bedMinute} disabled={busy} onChange={e=>manual({bedMinute:Number(e.target.value)})}>{BEDTIMES.map(m=><option key={m} value={m}>{clock(m)}</option>)}</select></label></div>
   {(hours.m==='ok'||hours.m==='empty')&&<label className="follow-hours"><input type="checkbox" checked={following} disabled={busy||!fh} onClick={()=>follow(!following)} onChange={()=>{}}/><span className="follow-box" aria-hidden="true"/><span>{fh?'Follow my hours':`Follow my hours · needs 7\u00a0days (now\u00a0${seen})`}</span>{following&&fh&&<span className="follow-hours-line">Awake {clock(fh.wake)}, asleep {clock(fh.bed)} · {fh.n}&nbsp;of&nbsp;14&nbsp;days</span>}</label>}
   <button type="button" className="btn-quiet border-hairline wake-bark self-start px-1.5" role="switch" aria-checked={g.wakeBark} disabled={busy} onClick={()=>onPreference({wakeBark:!g.wakeBark})}>{g.wakeBark?<Volume2 size={18} aria-hidden="true"/>:<VolumeX size={18} aria-hidden="true"/>}Bark when {dog.name} wakes <span className="label" aria-hidden="true">{g.wakeBark?'On':'Off'}</span></button>
   <p>{dog.name} has a personal rhythm. A restful night brings a stretch before the day starts.</p>
   <p className="text-faint">Barking works while this app is open and sound is allowed. It is not a reliable lock-screen alarm.</p>
  </>}
  </div>
 </section>;
}
