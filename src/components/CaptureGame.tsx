import {Eye,MessageCircle,Cookie,Square} from 'lucide-react';
import {TrainingSteps} from './TrainingSteps';
/**
 * THE FIRST WORD.
 *
 * Watch the dog offer an action. Name it at that moment, then give one tiny
 * treat. Three pictures and a single next action make the first catch legible.
 * Direct petting remains an alternate reward; the advanced deck teaches
 * giving an established cue before the action, once the word is familiar.
 *
 * Nothing here trains itself. Look away and you miss the sit.
 */
import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import type {BehaviourName, PetState} from '../domain/types';
import {BEHAVIOURS} from '../domain/types';
import {captureOf, offerChance, pair, withCapture, LEARNED, LEARN_ORDER, OFFER_HOLD_MS, PET_WINDOW_MS} from '../domain/capture';
import {POSE_FOR,bodyPoseFor,type AvatarPose,type PerformPose} from './trainingMotion';
import type {CommitPet} from '../utils/progressStore';
import {sound} from '../utils/proceduralAudio';
import {logCare,grantWish} from '../domain/life';

type Phase='ready'|'offering'|'marked';
/** The player's choice, kept while the page is open. */
let hints=true;
const DISTRACT:AvatarPose[]=['down','sit','come','paw'];
const OFFER_TEXT:Partial<Record<AvatarPose,string>>={
  sit:'sits',down:'lies down',come:'comes closer',paw:'lifts a paw',
  fetch:'fetches',stay:'holds the stay',wait:'waits',leaveIt:'turns away',
};
const pause=(ms:number)=>new Promise(r=>window.setTimeout(r,ms));

interface Props {
  dogName:string; name:BehaviourName; petState:PetState; onPetStateChange:CommitPet;
  onPose:PerformPose; petPulse:number;busy?:boolean; unavailable:string|null;
  /** True while the dog is being watched or a mark is waiting for its treat. */
  onRepActive?:(on:boolean)=>void;
}

export const CaptureGame:React.FC<Props>=({dogName,name,petState,onPetStateChange,onPose,petPulse,unavailable,busy,onRepActive})=>{
  const [phase,setPhase]=useState<Phase>('ready');
  useEffect(()=>{onRepActive?.(phase!=='ready');return()=>onRepActive?.(false);},[phase,onRepActive]);
  const [status,setStatus]=useState('');
  const [bubble,setBubble]=useState<string|null>(null);
  const [doing,setDoing]=useState(false);
  const [offered,setOffered]=useState(false);
  // Hints stay on until the player turns them off: a signal that vanishes after one star reads as a fault.
  const [guided,setGuided]=useState(hints);
  const saving=useRef(false),mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;run.current++;};},[]);
  const run=useRef(0), markBy=useRef(0), rewardBy=useRef(0), pulseAt=useRef(petPulse);
  const c=captureOf(petState,name);
  const word=BEHAVIOURS.find(b=>b.name===name)?.label??name;
  const target=POSE_FOR[name];
  const stars=Math.min(5,Math.floor(c.association/LEARNED*5));

  const stop=()=>{run.current++;markBy.current=0;setDoing(false);setBubble(null);setPhase('ready');void onPose('stand');};
  useEffect(()=>{stop();setStatus('');return()=>{run.current++;void onPose('stand');};},[name]);// eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{if((unavailable&&phase!=='ready')||(busy&&phase==='offering')){stop();setStatus(`${unavailable??'Finish caring first.'} Training paused.`);}},[unavailable,busy]);// eslint-disable-line react-hooks/exhaustive-deps

  /** He tries things. Sometimes the right thing. */
  const offer=async(id:number)=>{
    const learned=captureOf(petState,name).association>=LEARNED;
    for(let i=0;i<(learned?1:3)&&run.current===id;i++){
      await pause(learned&&i===0?250:1100+Math.random()*1300);
      if(run.current!==id)return;
      const hit=learned||i===2||i>0&&Math.random()<offerChance(captureOf(petState,name).association);
      const distract=DISTRACT.filter(pose=>bodyPoseFor(pose)!==bodyPoseFor(target));
      const pose=hit?target:distract[Math.floor(Math.random()*distract.length)];
      setBubble(null);
      setStatus(`Watch ${dogName}.`);
      const completed=await onPose(pose);
      if(run.current!==id)return;
      if(completed===null&&pose!=='stand'){stop();setStatus('That action was interrupted. Watch again when ready.');return;}
      setOffered(true);
      const hold=hit?Math.max(3000,OFFER_HOLD_MS):OFFER_HOLD_MS;
      if(hit){
        markBy.current=performance.now()+hold;
        setDoing(true);
        if(guided)setBubble('!');
        if(learned)sound.happyYip();
      }
      setStatus(hit&&guided?`Now say “${word}” once.`:`${dogName} ${OFFER_TEXT[pose]??'settles'}.`);
      await pause(hold);
      if(run.current!==id)return;
      markBy.current=0;
      setDoing(false);
      setBubble(null);
    }
    if(run.current===id){setPhase('ready');setBubble(null);void onPose('stand');setStatus('No rush. Watch again to catch the next one.');}
  };

  const cue=()=>{
    if(unavailable||saving.current||phase!=='ready')return;
    const id=++run.current;setOffered(false);setPhase('offering');
    const fresh=c.association<.4;
    setBubble(fresh?'?':null);
    setStatus(`Wait for “${word}”. ${dogName} may try other things first.`);
    void offer(id);
  };

  const commit=async(next:(s:PetState)=>PetState,msg:string)=>{
    if(saving.current)return;
    saving.current=true;const current=run.current;
    const before=captureOf(petState,name).association;
    const saved=await onPetStateChange(next);
    saving.current=false;if(!mounted.current||current!==run.current)return;
    if(!saved){setStatus('Not saved. Please try again.');return;}
    const after=captureOf(saved,name).association;
    if(before<LEARNED&&after>=LEARNED){
      const open=LEARN_ORDER[LEARN_ORDER.indexOf(name)+1];
      sound.chimeSuccess();setBubble('★');
      setStatus(`${dogName} learned “${word}”!${open?` ${BEHAVIOURS.find(b=>b.name===open)?.label} opens tomorrow: one new word a day.`:''}`);
      window.setTimeout(()=>setBubble(null),1800);
    }else setStatus(msg);
  };

  /** "Sit!" — the marker. Only worth something if he is sitting right now. */
  const mark=()=>{
    if(unavailable||saving.current||phase!=='offering')return;
    if(performance.now()>=markBy.current){
      if(!guided){stop();setStatus(`Wait until you see “${word}”, then try again.`);}
      return;
    }
    sound.markerClick();
    markBy.current=0;rewardBy.current=performance.now()+PET_WINDOW_MS;
    run.current++;setPhase('marked');pulseAt.current=petPulse;
    setStatus('Now give one tiny treat.');
    const id=run.current;
    window.setTimeout(()=>{
      if(run.current!==id)return;
      stop();
      setStatus('The reward was late. Give a tiny treat right after naming it.');
    },PET_WINDOW_MS);
  };

  const reward=(kind:'treat'|'pet'='treat')=>{
    if(unavailable||saving.current||phase!=='marked'||(busy&&kind==='treat'))return;
    if(performance.now()>=rewardBy.current){stop();setStatus('Give the treat right after naming the action. Try again.');return;}
    const rewardedRun=++run.current;setPhase('ready');setDoing(false);markBy.current=0;setBubble('♥');
    const known=captureOf(petState,name).association>=LEARNED;
    if(kind==='treat')sound.eatCrunch();
    void commit(s=>{
      if(s.sleep.asleep||s.sick)return s;
      const n=logCare(withCapture({...s,needs:{...s.needs,hunger:Math.min(100,s.needs.hunger+(kind==='treat'?1:0))}},name,pair(captureOf(s,name),true)),'train');
      return known?grantWish(n,'trick',Date.now()).state:n;
    },known?`Good dog! ${dogName} remembers.`:'Good catch. A clear word and a little reward.');
    if(kind==='treat'&&!['sit','stay','wait'].includes(name))void onPose('reward');
    else window.setTimeout(()=>{if(mounted.current&&run.current===rewardedRun)void onPose('stand');},450);
    const id=run.current;window.setTimeout(()=>{if(run.current===id&&mounted.current)setBubble(null);},1400);
  };
  // Direct petting remains an alternate reward for existing players.
  useEffect(()=>{if(phase==='marked'&&petPulse!==pulseAt.current)reward('pet');},[petPulse]);// eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{const hidden=()=>{if(document.hidden){stop();setStatus('Paused. Watch again when you return.');}};document.addEventListener('visibilitychange',hidden);return()=>document.removeEventListener('visibilitychange',hidden);},[]);// eslint-disable-line react-hooks/exhaustive-deps

  const stage=typeof document!=='undefined'?document.querySelector('.stage-frame'):null;
  return (
    <div className="capture-game" data-capture-phase={phase} data-capture-doing={doing}>
      {/* ONE FACT, ONE PLACE. The five stars ARE the count; a "3/5 to learn"
          line beside them said the same thing twice in two languages. While
          he is learning the stars carry the number, and the meter carries the
          count for anyone who cannot read the glyphs. Once he has learned it
          the meter is full, so the word replaces it instead of repeating it. */}
      <div className="capture-progress">
        <span className="label">Teach “{word}”</span>
        {c.association>=LEARNED
          ? <span className="data">Learned ✓</span>
          : <span className="capture-meter" role="progressbar" aria-valuemin={0} aria-valuemax={5}
              aria-valuenow={stars} aria-label={`${word}: ${stars} of 5`}>
              <span className="capture-stars" aria-hidden="true">{Array.from({length:5},(_,i)=><i key={i} data-on={i<stars}>★</i>)}</span>
            </span>}
      </div>
      <TrainingSteps name={name} word={word} step={phase==='marked'?2:doing&&guided?1:0}/>
      {/* THE ADVICE AND THE ACTION SHARE A LINE. The button was a full-width
          slab — a 455px box around 63px of ink, seven times the width of the
          word it carried. The care console already says it this way: the
          sentence on the left, the action at the edge. The panel also loses
          a line of height, which the phone wants. */}
      <div className="capture-row">
        <p className="capture-status" aria-live="polite">{unavailable??(status||`Tap Watch. When ${dogName} does it, say “${word}”.`)}</p>
        <div className="capture-actions">
          <button type="button" className="btn btn-accent capture-primary" onClick={phase==='ready'?cue:phase==='marked'?()=>reward():mark} disabled={!!unavailable||!!busy||saving.current||(phase==='offering'&&(guided?!doing:!offered))}>
            {phase==='ready'?<Eye size={19}/>:phase==='marked'?<Cookie size={19}/>:<MessageCircle size={19}/>}
            {phase==='ready'?'Watch':phase==='marked'?'Tiny treat':doing||(!guided&&offered)?`Say “${word}”`:'Watch…'}
          </button>
          {phase==='ready'&&(c.pairings>0||!guided)&&<button type="button" className="btn btn-quiet" aria-pressed={guided} onClick={()=>{hints=!guided;setGuided(hints);setStatus(guided?'Hints off. Spot the moment yourself.':'Hints on. The button lights at the right moment.');}}>Hints</button>}
          {phase!=='ready'&&<button type="button" className="btn btn-quiet border-hairline" aria-label="Stop training" onClick={()=>{stop();setStatus('Paused. Watch again when ready.');}}><Square size={16}/></button>}
        </div>
      </div>
      {stage&&bubble&&createPortal(<div className="think-bubble" aria-hidden="true">{bubble}</div>,stage)}
    </div>
  );
};
