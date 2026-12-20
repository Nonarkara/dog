import {gameStorage} from './portal';
import {modeKey} from './playMode';
import {emptyRhythm,validRhythm,type Rhythm} from '../domain/rhythm';

// Computed at each call: homeLaunch rewrites ?mode=own after import, so a key fixed at import would depend on import order.
const BASE='tdc_rhythm_v1';
const key=()=>modeKey(BASE);
/** The owned dog's key, for a restore from the mode screen, which has no ?mode=own. */
export const OWNED_RHYTHM_KEY=`${BASE}_owned_v1`;

/** The saved memory, or a fresh empty one when nothing is saved or what is saved fails validation. */
export function readRhythm(now=Date.now()):Rhythm{
 try{const raw=gameStorage.getItem(key());if(raw){const x:unknown=JSON.parse(raw);if(validRhythm(x))return x;}}catch{/* unreadable or no storage: start fresh */}
 return emptyRhythm(now);
}
/** The saved memory only if there is a valid one: for the backup file. */
export function savedRhythm():Rhythm|null{
 // The backup is always the owned dog's, whatever ?mode the page was opened with.
 try{const raw=gameStorage.getItem(OWNED_RHYTHM_KEY);if(!raw)return null;const x:unknown=JSON.parse(raw);return validRhythm(x)?x:null;}catch{return null;}
}
/** Replace the owned dog's memory with an already validated one (a restored backup). The restore screen has no ?mode=own, so the owned key is named outright. */
export function writeRhythm(r:Rhythm):void{try{gameStorage.setItem(OWNED_RHYTHM_KEY,JSON.stringify(r));}catch{/* storage full or off: the dog just forgets */}}
// ponytail: last writer wins across tabs, at most one 15 s slice lost; use the progress mutex if that ever matters
// ponytail: two visible windows on the same mode both count their time; one person at one screen is the case that matters
// ponytail: restoring a file with no memory keeps the memory already in this browser
export function updateRhythm(fn:(r:Rhythm)=>Rhythm):void{
 try{
  // Something is stored but cannot be read (corruption, or a newer format from a newer tab): leave it alone rather than save an empty memory over it.
  const raw=gameStorage.getItem(key());
  if(raw){let ok=false;try{ok=validRhythm(JSON.parse(raw));}catch{/* unparseable */}if(!ok)return;}
  gameStorage.setItem(key(),JSON.stringify(fn(readRhythm())));
 }catch{/* never let the memory break a care action */}
}
export function forgetRhythm():void{try{gameStorage.removeItem(key());}catch{/* nothing to forget */}}
/** What the notebook can say about the memory: nothing stored yet, a readable memory, one that is stored but cannot be read (it is never written over), or no storage at all. */
export type MemoryState='empty'|'ok'|'unreadable'|'unavailable';
export function memoryState():MemoryState{
 let raw:string|null;
 try{raw=gameStorage.getItem(key());}catch{return'unavailable';}
 if(!raw){
  // Nothing stored is only "empty" if this browser would keep something; a probe key says so and is removed at once.
  try{gameStorage.setItem('tdc_rhythm_probe','1');gameStorage.removeItem('tdc_rhythm_probe');}catch{return'unavailable';}
  return'empty';
 }
 try{return validRhythm(JSON.parse(raw))?'ok':'unreadable';}catch{return'unreadable';}
}
