const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.DOG_URL||'http://127.0.0.1:4190';
(async()=>{const browser=await chromium.launch({channel:process.env.DOG_BUNDLED_CHROMIUM?'chromium':'chrome',headless:true});try{
 const p=await browser.newPage({viewport:{width:390,height:844}});await p.clock.setFixedTime(new Date(2026,10,3,12));
 await p.route('**/api/me',r=>r.fulfill({json:{user:null,dog:null,providers:['google','line']}}));
 await p.goto(base+'/?mode=play');await p.waitForSelector('.region-stage canvas');
 await p.evaluate(()=>localStorage.setItem('tama_dog_chi_adoption_v1',JSON.stringify({dogId:'expo-2021',at:Date.now(),seed:'fixture-local-dog',name:'Local Expo'})));
 await p.goto(base+'/?mode=own');await p.waitForFunction(()=>!!localStorage.getItem('canine_os_save_v3_owned_v1'));
 const results=await p.evaluate(async()=>{
  const cloud=await import('/src/utils/cloud.ts'),store=await import('/src/utils/progressStore.ts');
  const backup=store.ownedBackup(),key='canine_os_save_v3_owned_v1',before=localStorage.getItem(key);
  const other=structuredClone(backup);other.adoption.seed='fixture-other-dog';other.save.adoption=other.adoption;other.save.pets[other.adoption.dogId].growth.seed=other.adoption.seed;other.save.revision=1;
  const account={user:{id:'account-B',name:'Owner',provider:'google'},dog:{name:'Account Expo',dog_id:'expo-2021',revision:1,backup:JSON.stringify(other),updated_at:Date.now()},providers:[]};
  const differentDog=await cloud.pullIfNewer(account),untouched=before===localStorage.getItem(key),blocked=!cloud.cloudOn();
  await cloud.resolveCloudDog(account);const resolved=store.ownedBackup().adoption.seed==='fixture-other-dog'&&cloud.cloudOn();
  localStorage.setItem('tama_dog_chi_cloud_owner','account-A');
  const otherAccount=await cloud.pullIfNewer({...account,dog:null}),accountBlocked=!cloud.cloudOn();
  // An identical companion in the same account resumes normally.
  localStorage.setItem('tama_dog_chi_cloud_owner','account-B');
  const sameDog=await cloud.pullIfNewer(account);
  // Capture fetch at the browser boundary. Simulate Chrome's real body ceiling.
  const native=window.fetch,calls=[];window.fetch=async(path,options)=>{if(path==='/api/dog'){const bytes=new TextEncoder().encode(options.body).length;calls.push({bytes,keepalive:options.keepalive,expectedAccountId:JSON.parse(options.body).expectedAccountId,baseRevision:JSON.parse(options.body).baseRevision,revision:JSON.parse(options.body).revision});if(options.keepalive&&bytes>65536)throw new TypeError('keepalive quota');return new Response('{}',{status:200});}return native(path,options);};
  localStorage.setItem('tama_dog_chi_cloud_owner','changed-in-another-tab');
  const unchanged=await cloud.pushOwnedDog(true),unchangedRequests=calls.length;
  const changed=JSON.parse(localStorage.getItem(key));
  changed.revision+=1;
  changed.pets['expo-2021'].trust+=1;
  localStorage.setItem(key,JSON.stringify(changed));
  const small=await cloud.pushOwnedDog(true);
  const large=JSON.parse(localStorage.getItem(key));large.revision+=1;large.dogs[0].photos=[{url:'data:image/jpeg;base64,'+'A'.repeat(100000)}];localStorage.setItem(key,JSON.stringify(large));
  const big=await cloud.pushOwnedDog(true);
  localStorage.setItem('tama_dog_chi_cloud_owner','account-B');
  // Pulling a newer remote gives the local representation an extra revision.
  // Reopening without edits must not mistake that representation for new care.
  const newer=store.ownedBackup();newer.save.revision=10;
  const newerAccount={...account,dog:{...account.dog,revision:10,backup:JSON.stringify(newer)}};
  const pulled=await cloud.pullIfNewer(newerAccount),afterPull=localStorage.getItem(key);
  const noEditReopen=await cloud.pullIfNewer(newerAccount);
  const keptPulled=afterPull===localStorage.getItem(key);
  // Now both devices genuinely change from the same acknowledged base10.
  const offline=JSON.parse(localStorage.getItem(key));offline.revision+=1;offline.pets['expo-2021'].trust+=1;localStorage.setItem(key,JSON.stringify(offline));
  const localBeforeConflict=localStorage.getItem(key),remoteEdit=structuredClone(newer);remoteEdit.save.revision=11;remoteEdit.save.pets['expo-2021'].trust+=2;
  const editedAccount={...account,dog:{...account.dog,revision:11,backup:JSON.stringify(remoteEdit)}};
  const reopenedConflict=await cloud.pullIfNewer(editedAccount),conflictPreserved=localBeforeConflict===localStorage.getItem(key)&&!cloud.cloudOn();
  await cloud.resolveCloudDog(editedAccount);
  // Losing the acknowledged base cannot turn local revision numbers into
  // an ordering of two independently edited saves.
  localStorage.removeItem('tama_dog_chi_cloud_base_v1');
  const beforeLegacy=localStorage.getItem(key);
  const ambiguous=store.ownedBackup();
  const identical=structuredClone(ambiguous);
  identical.save.revision-=1;
  const sameHistory=await cloud.pullIfNewer({...account,dog:{...account.dog,revision:identical.save.revision,backup:JSON.stringify(identical)}});
  localStorage.removeItem('tama_dog_chi_cloud_base_v1');
  ambiguous.save.pets['expo-2021'].trust+=1;
  const migrationConflicts=[];
  for(const offset of [-1,0,1]){
   const candidate=structuredClone(ambiguous);
   candidate.save.revision+=offset;
   migrationConflicts.push(await cloud.pullIfNewer({...account,dog:{...account.dog,revision:candidate.save.revision,backup:JSON.stringify(candidate)}}));
   // Keep each comparison independent, even on the broken baseline.
   localStorage.removeItem('tama_dog_chi_cloud_base_v1');
   localStorage.setItem(key,beforeLegacy);
  }
  const legacyPreserved=localStorage.getItem(key)===beforeLegacy&&!cloud.cloudOn();
  await cloud.resolveCloudDog(editedAccount);
  // Queue another writer ahead of restore. It persists care after cloud
  // reconciliation has read the browser, but before restore gets the lock.
  const db=await new Promise((resolve,reject)=>{
   const request=indexedDB.open('canine_os_progress_mutex',1);
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error);
  });
  const writer=db.transaction('writer','readwrite').objectStore('writer').get('fixture');
  let newerLocal;
  writer.onsuccess=()=>{
   const next=JSON.parse(localStorage.getItem(key));
   next.revision+=1;
   next.pets['expo-2021'].trust+=3;
   newerLocal=JSON.stringify(next);
   localStorage.setItem(key,newerLocal);
  };
  const raceCloud=structuredClone(remoteEdit);
  raceCloud.save.revision=12;
  const racedRestore=await cloud.pullIfNewer({...editedAccount,dog:{...editedAccount.dog,revision:12,backup:JSON.stringify(raceCloud)}});
  const queuedCarePreserved=!!newerLocal&&localStorage.getItem(key)===newerLocal&&!cloud.cloudOn();
  db.close();
  await cloud.resolveCloudDog(editedAccount);
  const unsent=JSON.parse(localStorage.getItem(key));
  unsent.revision+=1;
  localStorage.setItem(key,JSON.stringify(unsent));
  let release;window.fetch=async(path,options)=>path==='/api/dog'?await new Promise(resolve=>release=resolve):native(path,options);
  const waiting=cloud.pushOwnedDog(),overlap=await cloud.pushOwnedDog();
  while(!release)await new Promise(resolve=>setTimeout(resolve,0));release(new Response('{}',{status:401}));await waiting;
  const expired=cloud.readSyncStatus()==='auth-required'&&!cloud.cloudOn();window.fetch=native;
  return{differentDog,untouched,blocked,resolved,otherAccount,accountBlocked,sameDog,unchanged,unchangedRequests,small,big,calls,overlap,expired,pulled,noEditReopen,keptPulled,reopenedConflict,conflictPreserved,sameHistory,migrationConflicts,legacyPreserved,racedRestore,queuedCarePreserved};
 });
 assert.equal(results.unchanged,'skipped');assert.equal(results.unchangedRequests,0,'Unchanged dog must not make a save request');
 assert.equal(results.racedRestore,'conflict');assert(results.queuedCarePreserved,'Queued local care survives cloud restore');
 assert.equal(results.differentDog,'conflict');assert(results.untouched&&results.blocked&&results.resolved);assert.equal(results.otherAccount,'conflict');assert(results.accountBlocked);assert.equal(results.sameDog,'kept');assert.equal(results.small,'saved');assert.equal(results.big,'saved');assert.equal(results.calls[0].expectedAccountId,'account-B');assert(results.calls[0].keepalive);assert.equal(results.calls[0].baseRevision,1);assert.equal(results.calls[1].baseRevision,results.calls[0].revision);assert(results.calls[1].revision>results.calls[1].baseRevision);assert.equal(results.overlap,'skipped');assert(results.expired);assert.equal(results.pulled,'restored');assert.equal(results.noEditReopen,'kept');assert(results.keptPulled);assert.equal(results.reopenedConflict,'conflict');assert(results.conflictPreserved);assert.deepEqual(results.migrationConflicts,['conflict','conflict','conflict']);assert.equal(results.sameHistory,'kept');assert(results.legacyPreserved);assert(results.calls[1].bytes>65536&&!results.calls[1].keepalive);
 // Exercise the real entry gate with a second account, not only the utility.
 await p.route('**/api/me',r=>r.fulfill({json:{user:{id:'account-C',name:'Owner C',provider:'google'},dog:null,providers:['google']}}));
 await p.reload();await p.getByRole('heading',{name:'Two homes, two dogs'}).waitFor();assert.equal(await p.locator('.region-stage canvas').count(),0);assert(await p.getByRole('button',{name:'Download browser dog'}).isVisible());await p.getByRole('button',{name:'Save this dog to this account'}).click();await p.waitForSelector('.region-stage canvas');
 await p.getByRole('button',{name:/Dog save status/}).click();await p.getByRole('dialog',{name:'Your dog’s saves'}).waitFor();assert(await p.getByText(/Closing the page cannot guarantee/).isVisible());
 await p.getByRole('button',{name:'Close save status'}).click();
 await p.route('**/api/me',r=>r.abort('internetdisconnected'));await p.reload();await p.waitForSelector('.region-stage canvas');
 const beforeReconnect=await p.evaluate(()=>localStorage.getItem('canine_os_save_v3_owned_v1'));
 await p.evaluate(()=>window.dispatchEvent(new Event('online')));
 await p.getByRole('button',{name:'Dog save status: reconnect'}).waitFor();
 assert.equal(await p.evaluate(()=>localStorage.getItem('canine_os_save_v3_owned_v1')),beforeReconnect,'Reconnecting must never replace the active dog in the background');
 await p.getByRole('button',{name:'Dog save status: reconnect'}).click();await p.getByRole('button',{name:'Reopen dog and check saves'}).waitFor();
 const session=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 let signedIn=true,saved=null;
 const owner={id:'owner-two-tabs',name:'Owner',provider:'google'};
 await session.route('**/api/me',route=>route.fulfill({json:{user:signedIn?owner:null,dog:signedIn?saved:null,providers:['google']}}));
 await session.route('**/api/dog',route=>{
  const body=route.request().postDataJSON();
  assert.equal(body.expectedAccountId,owner.id);
  assert.equal(body.baseRevision,saved?.revision??null);
  saved={name:body.backup.adoption.name,dog_id:body.backup.adoption.dogId,revision:body.revision,backup:JSON.stringify(body.backup)};
  return route.fulfill({json:{ok:true}});
 });
 await session.route('**/api/auth/logout',route=>{signedIn=false;return route.fulfill({json:{ok:true}});});
 const own=await session.newPage();
 await own.clock.setFixedTime(new Date(2026,10,3,12));
 await own.goto(base+'/?mode=own');
 await own.getByRole('textbox',{name:"Your dog's name"}).fill('Pip');
 await own.getByRole('button',{name:'Bring Pip home'}).click();
 const revision=()=>own.evaluate(()=>JSON.parse(localStorage.getItem('canine_os_save_v3_owned_v1'))?.revision??0);
 const care=async()=>{
  const before=await revision();
  await own.getByLabel('Care controls').getByRole('button',{name:'Pet Pip',exact:true}).click();
  await own.waitForFunction(previous=>JSON.parse(localStorage.getItem('canine_os_save_v3_owned_v1'))?.revision>previous,before);
  return revision();
 };
 const hide=()=>own.evaluate(()=>{
  Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
  document.dispatchEvent(new Event('visibilitychange'));
  delete document.visibilityState;
 });
 const flush=async expected=>{
  const response=own.waitForResponse(r=>r.url().endsWith('/api/dog')&&r.request().postDataJSON().revision>=expected,{timeout:5000});
  await hide();
  await response;
  assert.equal(saved.name,'Pip');
 };
 await own.getByLabel('Care controls').waitFor();
 await flush(await care());
 const play=await session.newPage();
 await play.route('**/api/me',route=>route.fulfill({status:503,json:{error:'Unavailable'}}));
 const discovery=play.waitForResponse(r=>r.url().endsWith('/api/me')&&r.status()===503);
 await play.goto(base+'/?mode=play');
 await discovery;
 await own.bringToFront();
 await own.waitForTimeout(2100); // The preceding pet animation owns the controls for two seconds.
 await flush(await care());
 await play.unroute('**/api/me');
 await play.goto(base);
 await play.getByRole('button',{name:'Sign out',exact:true}).click();
 await own.getByRole('button',{name:'Dog save status: auth-required'}).waitFor();
 const logoutRevision=saved.revision;
 await own.bringToFront();
 await own.waitForTimeout(2100);
 await care();
 await hide();
 assert.equal(saved.revision,logoutRevision,'Sign-out pauses upload in the existing Own tab');
 await session.close();
 console.log('PASS account identity gate, companion seed conflict, explicit resolution, no overwrite, small/large final uploads, visible save explanation',results);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
