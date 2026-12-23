import type {PetState} from '../domain/types';
import {dailyMood} from '../domain/dailyLife';
import {growthStage} from '../domain/growth';
/** Twenty everyday expressions, authored from body-language references in the design note.
 * These are context-dependent game animations, not a diagnostic body-language classifier. */
export const DOG_BEHAVIOURS=['watching','looking','sniffing','wandering','sitting','stretching','yawning','ear-twitch','head-tilt','tail-wag','shake','scratch','paw-screen','nose-nudge','play-bow','trotting','resting','sighing','sleeping','toileting'] as const;
export type DogBehaviour=typeof DOG_BEHAVIOURS[number];
export function behaviourPool(state:PetState):DogBehaviour[]{
 const mood=dailyMood(state);
 if(mood==='sleeping')return ['sleeping'];if(mood==='sick')return ['resting','sighing'];
 if(mood==='tired')return ['resting','yawning','sighing'];
 if(mood==='toilet')return ['sniffing','wandering'];
 // A call is the loudest thing in the room. He acts it out: he paws at the
 // screen, he noses your hand, he looks at you and waits. He still walks —
 // a dog that has called you does not then stand there like furniture.
 if(state.call)return ['paw-screen','nose-nudge','looking','head-tilt','wandering','sniffing'];
 if(mood==='hungry')return ['paw-screen','nose-nudge','looking','wandering'];
 if(mood==='bored')return ['paw-screen','head-tilt','sighing','nose-nudge','wandering'];
 const pool:DogBehaviour[]=['watching','looking','sniffing','wandering','sitting','ear-twitch','head-tilt','tail-wag','yawning','nose-nudge'];
 if(state.needs.hygiene<70)pool.push('scratch','shake');else pool.push('shake');
 if(state.needs.energy>45&&state.trust>50)pool.push('stretching','play-bow','trotting');
 if(state.needs.energy<65)pool.push('resting','sighing');
 // A puppy invites play even before he trusts you; an old dog naps and stretches, and leaves the trotting to the young.
 const stage=growthStage(state).name;
 if(stage==='Puppy'&&state.needs.energy>45)return [...new Set<DogBehaviour>([...pool,'play-bow','trotting'])];
 if(stage==='Senior')return [...new Set<DogBehaviour>([...pool.filter(k=>k!=='trotting'),'resting','stretching'])];
 return pool;
}
/** What he starts by himself. Bored, he brings his toys; peckish, or around the hour you usually arrive, he pushes his bowl over. Never during sleep, sickness, quiet time or another call. */
export type Starts='toys'|'bowl'|null;
export const ARRIVAL_WINDOW_MIN=60;
export function startsSomething(state:PetState,now:number,arrival:number|null):Starts{
 if(state.calmSince!==undefined||state.away||(state.call&&state.call.reason!=='bored'))return null;
 const mood=dailyMood(state);
 if(mood==='bored')return 'toys';
 if(mood!=='content')return null;
 const d=new Date(now),off=Math.abs(d.getHours()*60+d.getMinutes()-(arrival??0))%1440,near=arrival!==null&&Math.min(off,1440-off)<=ARRIVAL_WINDOW_MIN; // an owner-day runs past midnight
 return state.needs.hunger<(near?70:55)?'bowl':null;
}
/** Give walking enough weight to appear between quiet acts. */
function behaviourWeight(kind:DogBehaviour, familiarity:number):number {
 if(kind==='nose-nudge'||kind==='tail-wag')return 2+familiarity;
 if(kind==='watching'||kind==='sitting')return 1-familiarity*.5;
 if(kind==='wandering'||kind==='trotting')return 4;
 return kind==='looking'?1:2;
}
export function chooseBehaviour(state:PetState,previous:DogBehaviour,random=Math.random):{kind:DogBehaviour;duration:number}{
 const candidates=behaviourPool(state),pool=candidates.length>1?candidates.filter(k=>k!==previous):candidates;
 // Mature habits appear during ordinary company. Calls, fatigue, sickness,
 // and sleep choose directly from their own pool.
 const familiarity=state.growth&&dailyMood(state)==='content'&&!state.call
   ? Math.min(1,Math.max(-1,state.personality.sociability)) : 0;
 const total=pool.reduce((n,k)=>n+behaviourWeight(k,familiarity),0);
 let roll=random()*total,kind=pool[pool.length-1];
 for(const k of pool){roll-=behaviourWeight(k,familiarity);if(roll<0){kind=k;break;}}
 return {kind,duration:kind==='wandering'||kind==='resting'?5.5:kind==='watching'?4:3};
}
