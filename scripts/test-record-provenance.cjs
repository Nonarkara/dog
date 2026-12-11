const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const url=process.env.DOG_URL||'http://127.0.0.1:4178/?mode=play',out=process.env.DOG_EVIDENCE||'/tmp/dog-record-provenance';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({channel:process.env.DOG_BUNDLED_CHROMIUM?undefined:'chrome',headless:true}),report=[];try{
for(const[w,h]of[[390,844],[1024,768],[1440,900],[1280,720]]){
 const p=await b.newPage({viewport:{width:w,height:h}});await p.addInitScript(()=>{try{localStorage.setItem('tdc_record_open','0');}catch{}});/* the record starts open on a tall wide screen; these steps open it themselves */p.setDefaultTimeout(15000);await p.clock.setFixedTime(new Date(2026,9,30,12));await p.goto(url,{waitUntil:'domcontentloaded'});await p.bringToFront();// Ensure a saved dog exists so the park canvas renders; the live site starts with none.
// The app writes its own household — five dogs with their starter clinical
// examples — as soon as it loads. This fixture used to hand-roll a copy of
// Expo's record, and the copy was stale: it carried ONE vaccination where
// the product carries four, so the record panel and the saved save
// disagreed. Waiting for the app's own save and only filling a missing PET
// keeps the test measuring the product's record, not a fixture's.
await p.waitForFunction(()=>{const raw=localStorage.getItem('canine_os_save_v3');if(!raw)return false;const s=JSON.parse(raw);return Array.isArray(s.dogs)&&s.dogs.length>0;});
await p.evaluate(()=>{
 const k='canine_os_save_v3',save=JSON.parse(localStorage.getItem(k));
 if(!save.pets||!save.pets['expo-2021']){
  save.pets=save.pets||{};
  save.pets['expo-2021']={sleep:{asleep:false},sick:false,needs:{hunger:80,energy:80,hygiene:80},trust:60,discipline:60,arousal:30,poopCount:0,life:{bladder:0,boredom:0,digestionMinutes:0,lowFullnessMinutes:0,peeCount:0},updatedAt:Date.now()};
  localStorage.setItem(k,JSON.stringify(save));
 }
});await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>+document.querySelector('.region-stage canvas')?.dataset.frames>8);// The frame is wide when it has the room for it, which is what the app
 // decides: 1024 across AND 600 down. The 820 this used to say was the
 // old threshold, and the test switched regions the app had already
 // put on screen.
 const tall=w<1024||h<600;
 // The badge that said 'Age unverified' is gone: the app no longer prints a
 // starter age as if it were known. The same claim is made once, in the
 // record, where the example fields carry a dagger and the note says so.
 assert.doesNotMatch(await p.locator('header').first().innerText(),/Age unverified/);assert.match(await p.locator('.care-health').innerText(),/Weight example.*Game: well/);
 assert(await p.locator('.region-care .panel-body').evaluate(e=>e.scrollHeight-e.clientHeight<=1));
 const dog=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('canine_os_save_v3')).dogs.find(d=>d.id==='expo-2021'));
 const clinical=d=>Object.fromEntries(['birthDate','weightKg','isNeutered','microchipId','primaryVetClinic','emergencyPhone','vaccinations','parasiteControl','medicalHistory'].map(k=>[k,d[k]]));const original=await dog();
 if(tall)await p.getByRole('tab',{name:'Record',exact:true}).click();else await p.getByRole('button',{name:'Record',exact:true}).click();const r=p.locator('.region-record');assert.match(await r.locator('.record-source-note').innerText(),/Health facts unverified/);assert(await r.getByText('Microchip †',{exact:true}).isVisible());
 await r.getByRole('tab',{name:/^Vaccines/}).click();assert.equal(await r.locator('#record-panel-vaccines article').filter({hasText:'Starter example'}).count(),original.vaccinations.length);assert.equal(await r.getByText(/Expired|d left/).count(),0);assert(await r.locator('#record-panel-vaccines').getByText(/Example note \(unverified\):/).count()>0);await r.getByRole('button',{name:'Record a dose',exact:true}).click();assert.equal(await r.getByLabel('Clinic',{exact:true}).inputValue(),'');await r.getByRole('button',{name:'Cancel',exact:true}).click();
 const download=p.waitForEvent('download');await r.getByRole('button',{name:'Export the record as JSON',exact:true}).click();const d=await download,exported=JSON.parse(fs.readFileSync(await d.path(),'utf8'));assert.deepEqual(clinical(exported),clinical(original));assert(exported.recordSources.starterExamples.fields.includes('microchipId'));assert.equal(exported.recordSources.starterExamples.vaccinations.length,original.vaccinations.length);
 await p.getByRole('button',{name:'Dismiss the note',exact:true}).last().click();
 await p.emulateMedia({media:'print'});
 try {
  assert(await r.locator('.record-source-note').isVisible());
  assert(await r.locator('#record-panel-history').isVisible());
  assert.match(await r.locator('#record-panel-history').innerText(),/Starter example/);
  const pdfPath=`${out}/${w}-record.pdf`;
  await p.pdf({path:pdfPath,format:'A4',printBackground:true});
  const printed=execFileSync('pdftotext',[pdfPath,'-'],{encoding:'utf8'}).replace(/\s+/g,' ');
  for(const entry of original.vaccinations)assert(printed.includes(entry.name),`Printed vaccination missing: ${entry.name}`);
  for(const entry of original.parasiteControl)assert(printed.includes(entry.brand),`Printed parasite entry missing: ${entry.brand}`);
  for(const entry of original.medicalHistory)assert(printed.includes(entry.summary),`Printed medical entry missing: ${entry.summary}`);
  for(const photo of original.photos)if(photo.notes)assert(printed.includes(photo.notes),`Printed photo caption missing: ${photo.notes}`);
  assert(printed.includes('Health facts unverified'));
  assert(printed.includes('Example note (unverified)'));
  assert(!printed.includes('Keeping you company'));
  assert(!printed.includes('Capture date is stamped today'));
  assert.equal(await p.locator('.region-stage').isVisible(),false);
 } finally {
  await p.emulateMedia({media:'screen'});
 }
 await p.waitForFunction(()=>matchMedia('screen').matches&&document.querySelector('.region-stage')?.getBoundingClientRect().height>0);
 const geom=await p.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight}));assert.deepEqual(geom,{w,h});
 const c=await p.context().newCDPSession(p),{data}=await c.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(`${out}/${w}-starter.png`,Buffer.from(data,'base64'));assert.deepEqual(clinical(await dog()),clinical(original));
 if(w===390){
  // An existing owner's changes are a fixture; the feature itself never rewrites them.
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('canine_os_save_v3')),d=s.dogs.find(d=>d.id==='expo-2021');d.weightKg=19.5;d.birthDate='2022-03-02';d.microchipId='OWNER-123';d.primaryVetClinic='Owner clinic';d.vaccinations[0].clinic='Owner vaccine clinic';localStorage.setItem('canine_os_save_v3',JSON.stringify(s));});await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>+document.querySelector('.region-stage canvas')?.dataset.frames>5);assert.doesNotMatch(await p.locator('header').first().innerText(),/Age unverified/);assert.match(await p.locator('.care-health').innerText(),/19.5 kg owner\/imported/);
  // The region tabs only exist on a narrow frame; on a wide one the record is
  // already in the column, so there is nothing to switch to.
  if(tall)await p.getByRole('tab',{name:'Record',exact:true}).click();await r.getByRole('tab',{name:/^Vaccines/}).click();assert.equal(await r.locator('#record-panel-vaccines article').filter({hasText:'Starter example'}).count(),original.vaccinations.length-1);await r.getByRole('button',{name:'Record a dose',exact:true}).click();assert.equal(await r.getByLabel('Clinic',{exact:true}).inputValue(),'Owner clinic');await r.getByLabel('Vaccine name',{exact:true}).fill('Owner dose');await r.getByLabel('Next due',{exact:true}).fill('2027-10-30');await r.getByRole('button',{name:'Save to passport',exact:true}).click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('canine_os_save_v3')).dogs.find(d=>d.id==='expo-2021').vaccinations.some(v=>v.name==='Owner dose'));
  const after=await dog();assert.equal(after.weightKg,19.5);assert.equal(after.microchipId,'OWNER-123');assert.equal(after.vaccinations.length,original.vaccinations.length+1);assert.equal(after.vaccinations[1].clinic,'Owner vaccine clinic');assert.equal(await r.locator('#record-panel-vaccines article').filter({hasText:'Owner dose'}).filter({hasText:'Starter example'}).count(),0);await p.reload({waitUntil:'domcontentloaded'});assert.equal((await dog()).primaryVetClinic,'Owner clinic');
 }
 report.push({viewport:{w,h},starterFields:exported.recordSources.starterExamples.fields,starterVaccinations:exported.recordSources.starterExamples.vaccinations.length,geometry:geom});await p.close();
}
fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));console.log('PASS source-qualified records, no starter clinical validity claims, four viewports, source-qualified JSON/print, owner changes and new dose survive reload.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
