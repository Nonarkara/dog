import type {PetState} from './types';
import {isLearned,LEARN_ORDER} from './capture';
import {friendLevel,gameState} from './companionGame';
import {growthStage} from './growth';

export type KeepsakeId='rosette'|'paw'|'friends'|'diploma'|'collar';
export interface Keepsake {id:KeepsakeId;name:string}
/** The room has space for three at a size you can read; the notebook lists them all. */
export const KEEPSAKES_SHOWN=3;
/** What hangs in his room, read from what you two have actually done. Nothing extra is stored, so nothing can be claimed that did not happen. */
export function keepsakes(s:PetState):Keepsake[]{
 const words=LEARN_ORDER.filter(n=>isLearned(s,n)).length,days=s.growth?.careDays?.length??0;
 const have:[boolean,KeepsakeId,string][]=[
  [words>0,'rosette','Rosette for the first word'],
  [!!s.growth&&days>=7,'paw','Paw print from growing up'],
  [Object.values(gameState(s).friends).some(f=>friendLevel(f)===3),'friends','Photo with a close friend'],
  [words===LEARN_ORDER.length,'diploma','Diploma for all eight words'],
  [!!s.growth&&growthStage(s).name==='Senior','collar','Puppy collar, long outgrown'],
 ];
 return have.filter(h=>h[0]).map(([,id,name])=>({id,name}));
}
