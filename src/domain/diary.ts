import {ownerDay} from './rhythm';
import {happiness} from './pet';
import type {PetState} from './types';

/** One day with one dog: the lowest each need fell while you were here, and how many times you cared for him. */
export interface DiaryDay {low:number[];care:number}
export type DiaryDays=Record<string,DiaryDay>;
export const DIARY_NEEDS=['Fullness','Energy','Hygiene','Happiness'] as const;
export const DIARY_SHOWN=14;
const KEPT=28;
const reading=(s:PetState)=>[s.needs.hunger,s.needs.energy,s.needs.hygiene,happiness(s)].map(n=>Math.round(Math.min(100,Math.max(0,n))));

/** Only the last four weeks by the calendar, however rarely you visit; a page from a clock set ahead goes too. */
export function recentDays(days:DiaryDays,now:number):DiaryDays{
 const [y,m,d]=ownerDay(now).split('-').map(Number),from=ownerDay(new Date(y,m-1,d-KEPT+1,12).getTime()),today=ownerDay(now);
 return Object.fromEntries(Object.entries(days).filter(([k])=>k>=from&&k<=today));
}
/** Note this moment in today's page. Returns the same object when nothing changed, so nothing is written. */
export function noteDay(days:DiaryDays,state:PetState,care:number,now:number):DiaryDays{
 const key=ownerDay(now),old=days[key],seen=reading(state),low=old?old.low.map((n,i)=>Math.min(n,seen[i])):seen;
 if(old&&!care&&low.every((n,i)=>n===old.low[i]))return days;
 const next={...days,[key]:{low,care:(old?.care??0)+care}};
 return recentDays(next,now);
}
/** Stored pages are believed only when every number is one. */
export function readDays(x:unknown):DiaryDays{
 if(!x||typeof x!=='object'||Array.isArray(x))return {};
 return Object.fromEntries(Object.entries(x as Record<string,Partial<DiaryDay>|null>).filter((e):e is [string,DiaryDay]=>/^\d{4}-\d\d-\d\d$/.test(e[0])&&Array.isArray(e[1]?.low)&&e[1].low.length===DIARY_NEEDS.length&&e[1].low.every(n=>Number.isFinite(n)&&n>=0&&n<=100)&&Number.isInteger(e[1].care)&&e[1].care!>=0));
}
/** The last fourteen days, oldest first. A day without a visit has no page, and is never filled in. */
export function lastDays(days:DiaryDays,now:number):{at:Date;page:DiaryDay|null}[]{
 const [y,m,d]=ownerDay(now).split('-').map(Number);
 return Array.from({length:DIARY_SHOWN},(_,i)=>{const at=new Date(y,m-1,d-DIARY_SHOWN+1+i,12);return {at,page:days[ownerDay(at.getTime())]??null};});
}
