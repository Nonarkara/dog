import React,{useEffect,useReducer,useState} from 'react';
import type {PetState} from '../domain/types';
import {BEHAVIOURS} from '../domain/types';
import {captureOf,LEARNED,LEARN_ORDER} from '../domain/capture';
import {DIARY_NEEDS,DIARY_SHOWN,lastDays} from '../domain/diary';
import {DIARY_FORGOTTEN,readDiary} from '../utils/diaryStore';
import {keepsakes,KEEPSAKES_SHOWN} from '../domain/keepsakes';

const W=140,H=40,STEP=W/DIARY_SHOWN,x=(i:number)=>STEP*(i+.5);
const dayName=(d:Date)=>d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});

/** Three honest charts: how his needs went, how often you cared, and what training achieved. A day without a visit is left empty. */
export const DogDiary:React.FC<{id:string;name:string;petState:PetState}>=({id,name,petState})=>{
 const [day,setDay]=useState(DIARY_SHOWN-1);
 const [,redraw]=useReducer((n:number)=>n+1,0);
 useEffect(()=>{window.addEventListener(DIARY_FORGOTTEN,redraw);return()=>window.removeEventListener(DIARY_FORGOTTEN,redraw);},[]);
 const days=lastDays(readDiary(id,petState),Date.now()),picked=days[day],kept=keepsakes(petState);
 const most=Math.max(4,...days.map(d=>d.page?.care??0)),visits=days.filter(d=>d.page).length;
 const pick=(e:React.MouseEvent)=>{const r=e.currentTarget.getBoundingClientRect();setDay(Math.min(DIARY_SHOWN-1,Math.max(0,Math.floor((e.clientX-r.left)/r.width*DIARY_SHOWN))));};
 const plot=(label:string,marks:React.ReactNode,value:string)=><figure key={label} className="diary-plot"><figcaption><span>{label}</span><span className="data">{value}</span></figcaption>
  <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" onClick={pick} onPointerMove={e=>{if(e.buttons&&e.pointerType==='mouse')pick(e);}}>
   <path className="diary-axis" d={`M0 ${H-.5}H${W}`}/><path className="diary-day" d={`M${x(day)} 0V${H}`}/>{marks}{days.map((d,i)=>!d.page&&<path key={+d.at} className="diary-empty" d={`M${x(i)-1} ${H-4}h2`}/>)}
  </svg></figure>;
 const need=(i:number)=>days.map((d,n)=>{if(!d.page)return null;const y=H-2-d.page.low[i]/100*(H-6),next=days[n+1]?.page;
  return <React.Fragment key={+d.at}>{next&&<path className="diary-line" d={`M${x(n)} ${y}L${x(n+1)} ${H-2-next.low[i]/100*(H-6)}`}/>}<path className="diary-dot" d={`M${x(n)} ${y}h.01`}/></React.Fragment>;});
 return <section className="diary border-hairline-t" aria-label={`${name}’s last ${DIARY_SHOWN} days`}>
  <h3 className="label">Last {DIARY_SHOWN} days</h3>
  <div className="diary-plots">
   {DIARY_NEEDS.map((label,i)=>plot(label,need(i),picked.page?`${picked.page.low[i]}%`:'–'))}
   {plot('Care given',days.map((d,i)=>d.page&&<path key={+d.at} className="diary-bar" d={`M${x(i)-3} ${H-1}V${H-1-Math.max(1,d.page.care/most*(H-5))}h6V${H-1}Z`}/>),picked.page?`${picked.page.care}×`:'–')}
  </div>
  <label className="diary-scrub"><span aria-hidden="true">{dayName(picked.at)}</span><input type="range" min={0} max={DIARY_SHOWN-1} value={day} aria-label="Day" aria-valuetext={`${dayName(picked.at)}: ${picked.page?`${DIARY_NEEDS.map((n,i)=>`${n} ${picked.page!.low[i]} percent`).join(', ')}, cared for ${picked.page.care} times`:'no visit recorded'}`} onChange={e=>setDay(+e.target.value)}/></label>
  <p className="text-[11px] text-faint">Each day’s lowest while you were here{visits<2?', starting today':''}.{visits<DIARY_SHOWN?' Small marks: no visit.':''}</p>
  <h3 className="label">Words</h3>
  <ul className="diary-words">{LEARN_ORDER.map(n=>{const v=Math.round(captureOf(petState,n).association*100),done=v>=LEARNED*100;
   return <li key={n}><span>{BEHAVIOURS.find(b=>b.name===n)?.label??n}</span><span className="diary-track" aria-hidden="true"><i style={{width:`${v}%`}}/><b style={{left:`${LEARNED*100}%`}}/></span><span className="data">{v}%<span aria-hidden="true">{done?' ✓':''}</span><span className="sr-only">{done?', learned':''}</span></span></li>;})}</ul>
  <p className="text-[11px] text-faint">A word is learned at {LEARNED*100}%, the upright mark.</p>
  {kept.length>0&&<><h3 className="label">Keepsakes</h3><ul className="diary-kept">{kept.map(k=><li key={k.id}>{k.name}</li>)}</ul>
   {kept.length>KEEPSAKES_SHOWN&&<p className="text-[11px] text-faint">The last {KEEPSAKES_SHOWN} hang in the room.</p>}</>}
 </section>;
};
