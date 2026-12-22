import {useEffect,useMemo,useRef,useState} from 'react';
import {addMoved,logReal,setMotion} from '../domain/rhythm';
import {memoryState,readRhythm,updateRhythm} from '../utils/rhythmStore';
import {createDetector,createOutingTally,listenMotion,motionSupported,needsPermission,requestPermission} from '../utils/motion';

/** Whole-second batches: one small write per ten moving seconds, not one per sensor reading. */
const FLUSH_SEC=10,SENSOR_WAIT_MS=3000;
/** Permission, once given from a tap, lasts until the page is loaded again. */
let permitted=false;
export const NOTE_ON='Walking together. Read only while the park is open. Not a step count.';
export const NOTE_REFUSED='Movement stays off.',NOTE_NO_SENSOR='No movement sensor here.',NOTE_COUNTED='Counted as a real walk.';

/**
 * The Walk together switch for one outing: it lives as long as the park does, so the tally and the walk counted once are per visit.
 * Shown only on a touch phone with the sensor API, and only where the memory can be kept.
 */
export function useWalkTogether(say:(text:string)=>void){
 const show=useMemo(()=>motionSupported()&&(memoryState()==='ok'||memoryState()==='empty'),[]);
 const asksFirst=useMemo(()=>needsPermission(),[]);
 // ponytail: where permission must be asked from a tap (iOS) the switch starts off on every visit (every page load); elsewhere the stored choice is restored.
 const [on,setOn]=useState(()=>show&&(!asksFirst||permitted)&&readRhythm().motion===true);
 const [hidden,setHidden]=useState(()=>document.hidden);
 const sayRef=useRef(say);sayRef.current=say;
 const got=useRef(false),announce=useRef(false),tally=useRef(createOutingTally());
 useEffect(()=>{if(show&&asksFirst&&!permitted&&readRhythm().motion)updateRhythm(r=>setMotion(r,false));},[show,asksFirst]);
 useEffect(()=>{const h=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',h);return()=>document.removeEventListener('visibilitychange',h);},[]);
 const off=(note?:string)=>{setOn(false);got.current=false;updateRhythm(r=>setMotion(r,false));if(note)sayRef.current(note);};
 useEffect(()=>{
  if(!on||hidden)return;
  const det=createDetector();let pending=0;
  const flush=()=>{const s=Math.floor(pending);if(s>=1){pending-=s;const t=Date.now();updateRhythm(r=>addMoved(r,s,t));}};
  const check=got.current?0:window.setTimeout(()=>{if(!got.current)off(NOTE_NO_SENSOR);},SENSOR_WAIT_MS);
  const stop=listenMotion((v,t)=>{
   if(!got.current){got.current=true;clearTimeout(check);if(announce.current){announce.current=false;sayRef.current(NOTE_ON);}}
   const sec=det.push(t,v);if(!sec)return;
   pending+=sec;if(pending>=FLUSH_SEC)flush();
   if(tally.current.add(sec,t)){
    // A seventh walk in a day is refused by logReal; the note says only what was stored.
    // Stamped where the walk began, not where the five minutes ended, so the usual walk time is not skewed late.
    const began=tally.current.began??t;let counted=false;updateRhythm(r=>{const n=logReal(r,'walk',began);counted=n!==r;return n;});
    if(counted)sayRef.current(NOTE_COUNTED);
   }
  });
  return()=>{stop();clearTimeout(check);flush();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[on,hidden]);
 const toggle=async()=>{
  if(on){off();return;}
  // Permission is asked inside the tap, before anything else.
  if(asksFirst&&!permitted){if(!await requestPermission()){sayRef.current(NOTE_REFUSED);return;}permitted=true;}
  updateRhythm(r=>setMotion(r,true));got.current=false;announce.current=true;setOn(true);
 };
 return {show,on,toggle};
}
