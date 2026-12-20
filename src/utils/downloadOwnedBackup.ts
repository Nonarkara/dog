import {ownedBackup} from './progressStore';
import {savedRhythm} from './rhythmStore';

/** Export the validated companion save, including personality and adoption identity. */
export function downloadOwnedBackup(name:string){
 const rhythm=savedRhythm(),data=rhythm?{...ownedBackup(),rhythm}:ownedBackup();
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 const anchor=document.createElement('a');
 anchor.href=url;
 anchor.download=`Tama-Dog-Chi-${name}-backup.json`;
 document.body.appendChild(anchor);
 anchor.click();
 anchor.remove();
 window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
