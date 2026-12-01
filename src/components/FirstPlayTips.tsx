import { gameStorage } from '../utils/portal';
import React,{useState,useEffect,useRef} from 'react';
import {Lightbulb,X} from 'lucide-react';
import {modeKey} from '../utils/playMode';
const TIPS={
 pet:{title:'Gentle company',text:'Stroke slowly. Each dog has a favorite spot—watch for a happy lean.'},
 clean:{title:'Clean little home',text:'The broom clears mess and cleans the coat. Regular cleanup protects game health.'},
 feed:{title:'Meals and rewards',text:'Keep regular meals. Use tiny training rewards from the daily allowance; never skip meals to force learning.'},
 coins:{title:'Your pantry',text:'Time together earns paw coins. Six buy three meals; the rest save up for new rooms. Hungry dogs have an emergency bowl.'},
 walk:{title:'A sniff walk',text:'Tap the ground to explore. Gentle greetings build your dog’s social confidence.'},
 bed:{title:'Goodnight together',text:'Tuck your dog in when you settle down. Each dog has a wake habit; rest restores energy.'},
 wake:{title:'A little morning woof',text:'Opt in to wake-up barking. Keep the app open with sound allowed; this is not a lock-screen alarm.'},
 talk:{title:'Words become familiar',text:'Pair a short word with care. Repeating it patiently gives it meaning to this dog.'},
 calm:{title:'Reward relaxation',text:'Meet needs first, offer quiet time, then watch the body soften before giving a reward.'},
 coach:{title:'Short and kind',text:'Three to five minutes, end on a win. No response? Make it easier instead of repeating the cue.'},
 record:{title:'Your dog’s notebook',text:'Identity, health notes and photos live here. Starter health examples are marked, not verified facts.'},
 care:{title:'Read the dog',text:'Six symbols show needs and mood. Follow the next-action sentence; History opens the full details.'},
 park:{title:'Your little universe',text:'Pet a dog or tap a place to walk. Pinch to come closer.'},
 dogs:{title:'Meet the pack',text:'Each dog keeps separate care, training and personality. Switching dogs never transfers progress.'},
 tricks:{title:'A little invitation',text:'Try a gesture and watch the response. Let a tired or unwell dog rest instead.'},
 marker:{title:'That exact moment',text:'Your marker promises a reward. Follow it with a treat, even if your timing wasn’t perfect.'},
 treat:{title:'Keep your promise',text:'Deliver a small reward promptly after the marker. Start new skills with consistent rewards.'},
 zoom:{title:'Come closer',text:'Zoom changes the camera, not the dog. Find my dog brings your companion back into view.'},
} as const;
type TipKey=keyof typeof TIPS;
function seenTips():Partial<Record<TipKey,boolean>>{try{const raw=JSON.parse(gameStorage.getItem(modeKey('tama_dog_chi_tips_v1'))||'{}');return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};}catch{return {};}}
export function useFirstPlayTips(){
 const [tip,setTip]=useState<TipKey|null>(null);
 const asked=useRef(false);
 const show=(key:TipKey)=>{const seen=seenTips();if(seen[key])return;asked.current=true;setTip(key);try{gameStorage.setItem(modeKey('tama_dog_chi_tips_v1'),JSON.stringify({...seen,[key]:true}));}catch{/* A guide preference must never block care or the canonical save. */}};
 // A guide lasts until the next control you press: the dog's answer to that press must not sit under it.
 const capture=(event:React.MouseEvent)=>{
  asked.current=false;route(event);
  const element=event.target instanceof Element?event.target.closest('button,[role="tab"],input[type="checkbox"],summary'):null;
  if(element&&!asked.current&&!element.closest('.first-play-tip'))setTip(null);
 };
 const route=(event:React.MouseEvent)=>{
  const element=event.target instanceof Element?event.target.closest('button,[role="tab"],input[type="checkbox"],summary'):null;if(!element)return;
  const label=(element.getAttribute('aria-label')||element.getAttribute('title')||element.textContent||'').trim();
  if(element.getAttribute('aria-controls')==='dog-switcher'){show('dogs');return;}
  if(element.closest('.dog-toys')){if(label!=='Find the treat')show('tricks');return;}
  if(element.closest('.wake-bark')){show('wake');return;}
  // Coach teaches its first action in pictures beside the button.
  if(element.getAttribute('role')==='tab'&&label==='Coach'){setTip(null);return;}
  if(element.getAttribute('role')==='tab'&&['Care','Coach','Record','Commons'].includes(label)){show(({Care:'care',Coach:'coach',Record:'record',Commons:'park'} as const)[label as 'Care'|'Coach'|'Record'|'Commons']);return;}
  if(/Open Commons park/.test(label)){show('park');return;}
  if(/Zoom in|Zoom out|Find my dog/.test(label)){show('zoom');return;}
  if(/Yes!.*mark/.test(label)){show('marker');return;}
  if(label==='Treat'){show('treat');return;}
  if(/^Teach .+ ↗|^Lure$/.test(label)){show('coach');return;}
  if(/3 meals/.test(label)){show('coins');return;}
  if(/Serve a meal|^Feed /.test(label)){show('feed');return;}
  if(/Tuck .+ in|^Put .+ to bed|^Bedtime and wake options/.test(label)){show('bed');return;}
  if(/^Pet /.test(label)){show('pet');return;}
  if(/^Clean|^Groom/.test(label)){show('clean');return;}
  if(/^Walk /.test(label)){show('walk');return;}
  if(/Talk to your dog|^Say a word|^Words .+ knows$/.test(label)){show('talk');return;}
  if(/Quiet time|Watch calm|Reward calm/.test(label))show('calm');
 };
 return {tip,show,capture,close:()=>setTip(null)};
}
export function FirstPlayTip({tip,onClose}:{tip:TipKey;onClose:()=>void}){const close=useRef(onClose);close.current=onClose;useEffect(()=>{const timer=setTimeout(()=>close.current(),9000);return()=>clearTimeout(timer);},[tip]);const t=TIPS[tip];return <aside className="first-play-tip" data-first-tip={tip} role="status" aria-label={`First-time tip: ${t.title}`}><Lightbulb size={17} aria-hidden="true"/><p><span className="label">{t.title}</span><span>{t.text}</span></p><button type="button" className="btn-quiet" aria-label="Got it, close this tip" onClick={onClose}><X size={17}/></button></aside>;}
