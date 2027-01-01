const {chromium}=require('playwright'),assert=require('node:assert/strict');
/* The front page shows the dog standing in his room, and still shows him when the room's drawing cannot load.
 * Inside, every meter says its name without touching its number, and every care button's word clears its picture. */
const base=(process.env.DOG_URL||'http://127.0.0.1:4178/').split('?')[0];
const ink=`(el)=>{const r=document.createRange();r.selectNodeContents(el);return r.getBoundingClientRect();}`;
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:process.env.DOG_NATIVE_GL?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    await Promise.all([[320,568],[390,844],[1024,768],[1440,900]].map(async([w,h])=>{
      const p=await b.newPage({viewport:{width:w,height:h}});p.setDefaultTimeout(60000);await p.clock.setFixedTime(new Date(2027,0,2,13));
      for(const path of ['','?mode=own']){
        await p.goto(base+path,{waitUntil:'domcontentloaded'});
        await p.waitForSelector('.entry-dog .home-floor svg');
        await p.waitForFunction(()=>document.querySelector('.entry-dog img')?.naturalWidth>0);
        const m=await p.evaluate(()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),room=q('.entry-dog'),dog=q('.entry-dog img'),floor=q('.entry-dog .home-floor'),end=q('.entry-choices');return{paws:dog.top+dog.height*.91,floorTop:floor.top,floorEnd:room.bottom,headTop:dog.top+dog.height*.1-room.top,share:room.height/innerHeight,end:end.bottom,scroll:document.documentElement.scrollHeight-innerHeight};});
        assert(m.paws>m.floorTop&&m.paws<m.floorEnd,`${w}${path}: his paws stand on the floor`);
        assert(m.headTop>=0,`${w}${path}: his ears stay inside the room`);
        assert(m.share>=.3,`${w}${path}: the room keeps ${Math.round(m.share*100)}% of the screen`);
        assert(m.end<=h+1&&m.scroll===0,`${w}${path}: every choice fits without scrolling`);
      }
      await p.goto(base+'?mode=play',{waitUntil:'domcontentloaded'});
      await p.waitForSelector('.region-care .care-meter');await p.evaluate(()=>document.fonts.ready);
      const bad=()=>p.evaluate(src=>{const ink=eval(src),hit=(a,b)=>a.left<b.right&&b.left<a.right&&a.top+3<b.bottom&&b.top+3<a.bottom,out=[];
        for(const m of document.querySelectorAll('.region-care .care-meter')){const word=m.querySelector('.care-meter-word'),a=ink(word),n=ink(m.querySelector('.care-meter-value'));if(!a.width||a.right>m.getBoundingClientRect().right+1||a.left<n.right&&n.left<a.right&&a.bottom>n.top+4&&n.bottom>a.top+4)out.push(word.textContent);}
        for(const c of document.querySelectorAll('.command-bar button')){const l=c.querySelector('.command-label'),a=ink(l);if(!a.width||a.right>c.getBoundingClientRect().right+1||hit(a,c.querySelector('svg').getBoundingClientRect()))out.push(l.textContent);}
        return out;},ink);
      assert.deepEqual(await bad(),[],`${w}: names and pictures keep apart`);
      const full=()=>p.evaluate(()=>{const k='canine_os_save_v3',s=JSON.parse(localStorage.getItem(k));for(const pet of Object.values(s.pets))Object.assign(pet,{updatedAt:Date.now(),trust:100,arousal:100,needs:{hunger:100,energy:100,hygiene:100}});localStorage.setItem(k,JSON.stringify(s));});
      await p.waitForFunction(()=>JSON.parse(localStorage.getItem('canine_os_save_v3')||'null')?.pets?.['expo-2021']);
      await full();await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('.region-care .care-meter');await p.evaluate(()=>document.fonts.ready);
      assert.deepEqual(await bad(),[],`${w}: a full 100 keeps clear of its name`);
      await p.getByRole('button',{name:'History and care details'}).click();await p.waitForSelector('dialog[open] .care-meter');
      assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('dialog[open] .care-meter')].filter(m=>{const r=s=>{const g=document.createRange();g.selectNodeContents(m.querySelector(s));return g.getBoundingClientRect();};return r('.care-meter-word').right>r('.care-meter-value').left;}).map(m=>m.textContent)),[],`${w}: history keeps names and numbers apart`);
      assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('dialog[open] .care-history-times dt')].filter(d=>d.scrollWidth>d.clientWidth+1).map(d=>d.textContent)),[],`${w}: last care words are whole`);
      await p.getByRole('button',{name:/^Close/}).first().click();
      // The same check must see a name forced onto its number.
      await p.addStyleTag({content:'.region-care .care-meter-value{grid-area:1/1!important;justify-self:start}'});
      assert.notDeepEqual(await bad(),[],`${w}: a collision must be caught`);
      await p.close();
    }));
    // Sign-in offered, and a phone on its side: every control can be reached.
    await Promise.all([[320,568],[568,320],[667,375],[844,390]].map(async([w,h])=>{
      const p=await b.newPage({viewport:{width:w,height:h}});p.setDefaultTimeout(60000);
      await p.route('**/api/me',r=>r.fulfill({json:{user:null,dog:null,providers:['google','apple','line','email']}}));
      for(const path of ['?signin=failed','?mode=own']){
        await p.goto(base+path,{waitUntil:'domcontentloaded'});await p.waitForSelector('.entry-choice');
        if(path==='?signin=failed')await p.getByRole('button',{name:'Email'}).waitFor();
        const lost=await p.evaluate(()=>{const page=document.querySelector('.entry'),out=[];if(page.scrollWidth>innerWidth)out.push('sideways');for(const c of page.querySelectorAll('button,a,[role=alert]')){c.scrollIntoView({block:'nearest'});const r=c.getBoundingClientRect(),top=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,12));if(r.bottom>innerHeight+1||r.top<-1||!(c===top||c.contains(top)))out.push(c.textContent||c.getAttribute('aria-label'));}page.scrollTop=0;const rows=[...document.querySelector('.entry-choices').children].map(c=>{const g=document.createRange();g.selectNodeContents(c);const r=g.getBoundingClientRect();return{t:c.textContent,top:r.top,end:r.bottom,left:r.left,right:r.right};}).filter(r=>r.end>r.top);for(const a of rows)for(const b of rows)if(a!==b&&a.top<b.top&&a.end>b.top+3&&a.left<b.right&&b.left<a.right)out.push(`${a.t} over ${b.t}`);return out;});
        if(path==='?signin=failed'){await p.getByLabel('Choose an owned-dog backup').focus();assert.equal(await p.evaluate(()=>document.documentElement.scrollTop),0,`${w}x${h}: Restore does not push the page away`);}
        assert.deepEqual(lost,[],`${w}x${h}${path}: every control can be reached`);
      }
      await p.close();
    }));
    const off=await b.newPage({viewport:{width:390,height:844}});
    await off.route(/homeScenes/,r=>r.abort());
    const errors=[];off.on('pageerror',e=>errors.push(e.message));
    await off.goto(base,{waitUntil:'domcontentloaded'});
    await off.waitForFunction(()=>document.querySelector('.entry-dog img')?.naturalWidth>0);
    assert(await off.getByRole('link',{name:/^Play/}).isVisible());assert.deepEqual(errors,[]);
    console.log('PASS the dog stands in his room on the front page, and every meter and care button is named');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
