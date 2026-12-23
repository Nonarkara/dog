import {gameStorage} from './portal';
import {modeKey} from './playMode';
import {noteDay,readDays,recentDays,type DiaryDays} from '../domain/diary';
import type {PetState} from '../domain/types';

// Beside the save, not in it: what happened on which day stays in this browser and never goes to the cloud.
export const DIARY_FORGOTTEN='tdc-diary-forgotten';
const key=()=>modeKey('tdc_diary_v1');
/** A newly adopted puppy starts a new book, even under the same id. */
const book=(id:string,s:PetState)=>`${id}@${s.growth?.adoptedAt??0}`;
const readAll=():Record<string,unknown>=>{try{const x:unknown=JSON.parse(gameStorage.getItem(key())??'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};}catch{return {};}};
export const readDiary=(id:string,s:PetState):DiaryDays=>readDays(readAll()[book(id,s)]);
export function writeDiary(id:string,s:PetState,care:number,now:number):void{
 try{const all=readAll(),old=readDays(all[book(id,s)]),next=noteDay(old,s,care,now);
  if(next===old)return;
  // Every book is tidied, also those of dogs nobody visits: four weeks means four weeks.
  const books=Object.entries({...all,[book(id,s)]:next}).map(([k,v])=>[k,recentDays(readDays(v),now)] as const).filter(([,v])=>Object.keys(v).length);
  gameStorage.setItem(key(),JSON.stringify(Object.fromEntries(books)));
 }catch{/* storage full or off: the page stays blank */}
}
export function forgetDiary():void{try{gameStorage.removeItem(key());}catch{/* nothing to forget */}
 window.dispatchEvent(new Event(DIARY_FORGOTTEN));}
