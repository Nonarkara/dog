/**
 * WHO IS IN THE PARK, BY THE CLOCK.
 *
 * Each dog comes after its own waking hour and goes home in the evening. From
 * half past seven to eight the whole pack is out. Hachiku waits all night, as
 * his namesake did, so the park is never empty; when he is your dog, Expo
 * keeps the watch instead.
 */
import {WAKE_MINUTES} from './companionGame';

/** Minutes after midnight when each dog heads home. No entry: he stays. */
const HOME_MINUTE:Record<string,number>={'expo-2021':22*60,'mali-2022':21*60,'oreo-frenchie':21*60,'paolo-pug':20*60};
const minuteOf=(now:number)=>{const d=new Date(now);return d.getHours()*60+d.getMinutes();};
const staysLate=(id:string,yours:string)=>!(id in HOME_MINUTE)||(id==='expo-2021'&&yours==='shiba-chai');

export function inPark(id:string,yours:string,now:number):boolean{
 if(staysLate(id,yours))return true;
 const m=minuteOf(now);
 return m>=(WAKE_MINUTES[id]??390)&&m<HOME_MINUTE[id];
}
/** When he is next out, as the roster says it. */
export const outAt=(id:string)=>{const m=WAKE_MINUTES[id]??390;return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;};
