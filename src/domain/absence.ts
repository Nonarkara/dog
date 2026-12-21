import type {PetState} from './types';
import {dailyLife} from './dailyLife';
import type {RhythmGreeting} from './rhythm';
/** A return recap is a comparison, never an extra decay or a new care penalty. */
export function describeAbsence(before:PetState,after:PetState):string|null{
 const elapsed=after.updatedAt-before.updatedAt;
 if(!Number.isFinite(elapsed)||elapsed<30*60_000)return null;
 const hours=elapsed/3_600_000,span=hours>=36?`${Math.round(hours/24)} days`:hours>=1?`${Math.round(hours)} h`:`${Math.round(elapsed/60_000)} min`;
 const bits:string[]=[];
 for(const[key,label]of [['hunger','food'],['energy','energy'],['hygiene','clean']]as const){const d=Math.round(after.needs[key]-before.needs[key]);if(d)bits.push(`${label} ${d>0?'+':'−'}${Math.abs(d)}`);}
 const mess=(s:PetState)=>(s.poopCount??0)+dailyLife(s).peeCount,added=Math.max(0,mess(after)-mess(before));if(added)bits.push(`${added} new mess${added>1?'es':''}`);
 return `While you were away (${span}): ${bits.join(', ')||'nothing urgent changed'}.`;
}
/** The moment he sees you again. Words only: it never changes a meter, and a dog who ran away is not here to greet you. */
export const MISSED_AFTER_MS=6*3_600_000;
/** A need this low is an unmet one: it, sleep, a runaway dog or an absence over 36 hours keep their own message, and a rhythm greeting steps aside. It replaces "missed you" only inside that window. */
export const UNMET_NEED=25,FORGOTTEN_AFTER_MS=36*3_600_000;
export function welcomeBack(before:PetState,after:PetState,name:string,rhythm?:RhythmGreeting|null):string|null{
 const elapsed=after.updatedAt-before.updatedAt;
 if(!Number.isFinite(elapsed)||elapsed<30*60_000||after.away)return null;
 if(after.sleep?.asleep)return `${name} is asleep. Welcome back.`;
 if(rhythm&&elapsed<FORGOTTEN_AFTER_MS&&!Object.values(after.needs).some(v=>v<UNMET_NEED))return rhythm.text;
 if(elapsed>=MISSED_AFTER_MS)return `${name} missed you.`;
 return `${name} is glad you are back.`;
}
