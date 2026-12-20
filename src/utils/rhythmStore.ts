import {gameStorage} from './portal';
import {modeKey} from './playMode';
import {emptyRhythm,validRhythm,type Rhythm} from '../domain/rhythm';

const KEY=modeKey('tdc_rhythm_v1');

/** The saved memory, or a fresh empty one when nothing is saved or what is saved fails validation. */
export function readRhythm(now=Date.now()):Rhythm{
 try{const raw=gameStorage.getItem(KEY);if(raw){const x:unknown=JSON.parse(raw);if(validRhythm(x))return x;}}catch{/* unreadable or no storage: start fresh */}
 return emptyRhythm(now);
}
/** The saved memory only if there is a valid one: for the backup file. */
export function savedRhythm():Rhythm|null{
 try{const raw=gameStorage.getItem(KEY);if(!raw)return null;const x:unknown=JSON.parse(raw);return validRhythm(x)?x:null;}catch{return null;}
}
/** Replace the owned dog's memory with an already validated one (a restored backup). The restore screen has no ?mode=own, so the owned key is named outright. */
export function writeRhythm(r:Rhythm):void{try{gameStorage.setItem('tdc_rhythm_v1_owned_v1',JSON.stringify(r));}catch{/* storage full or off: the dog just forgets */}}
// ponytail: last writer wins across tabs, at most one 15 s slice lost; use the progress mutex if that ever matters
export function updateRhythm(fn:(r:Rhythm)=>Rhythm):void{
 try{gameStorage.setItem(KEY,JSON.stringify(fn(readRhythm())));}catch{/* never let the memory break a care action */}
}
export function forgetRhythm():void{try{gameStorage.removeItem(KEY);}catch{/* nothing to forget */}}
