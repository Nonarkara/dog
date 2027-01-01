const {chromium}=require('playwright'),assert=require('node:assert/strict');
/* On a sideways or very small phone an owned dog keeps his room: one header row, one row of care buttons (sick adds Meds),
 * the room picker in reach, his whole name in the header, and both choices of a room visit on the picture. */
const base=(process.env.DOG_URL||'http://127.0.0.1:4178/').split('?')[0];
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:process.env.DOG_NATIVE_GL?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    await Promise.all([[640,360,65],[667,375,80],[844,390,90],[320,568,284],[375,667,333],[360,640,320]].map(async([w,h,least])=>{
      const p=await b.newPage({viewport:{width:w,height:h}});p.setDefaultTimeout(60000);await p.clock.setFixedTime(new Date(2027,0,2,13));
      await p.goto(base+'?mode=own',{waitUntil:'domcontentloaded'});
      await p.getByRole('button',{name:/Bring .* home/}).click();await p.waitForSelector('.command-bar');await p.waitForSelector('.home-scene');
      const look=()=>p.evaluate(()=>{const q=s=>document.querySelector(s),box=s=>q(s).getBoundingClientRect(),name=q('[aria-controls="dog-switcher"] span');
        return{room:box('.stage-canvas').height,header:box('header').height,rows:new Set([...document.querySelectorAll('.command-bar .btn')].map(e=>Math.round(e.getBoundingClientRect().top))).size,whole:name.scrollWidth<=name.clientWidth+1,wide:document.documentElement.scrollWidth-innerWidth};});
      const check=async what=>{const m=await look();assert(m.room>=least,`${w}x${h} ${what}: his room is ${m.room}px, at least ${least}`);assert(m.header<=46,`${w}x${h} ${what}: the header takes ${m.header}px, one row`);assert.equal(m.rows,1,`${w}x${h} ${what}: care buttons share one row`);assert(m.whole,`${w}x${h}: his name is whole`);assert(m.wide<=0,`${w}x${h}: nothing runs off the side`);};
      await check('well');
      await p.getByRole('combobox',{name:'Room',exact:true}).selectOption('heaven');await p.waitForSelector('.room-preview');
      const hidden=await p.evaluate(()=>{const s=document.querySelector('.stage-canvas').getBoundingClientRect();return[...document.querySelectorAll('.room-preview button')].filter(e=>{const r=e.getBoundingClientRect();return r.top<s.top||r.bottom>s.bottom;}).map(e=>e.textContent);});
      assert.deepEqual(hidden,[],`${w}x${h}: both choices sit on the picture`);
      await p.getByRole('button',{name:'Back home'}).click();
      await p.evaluate(()=>{for(const k of Object.keys(localStorage)){let s;try{s=JSON.parse(localStorage.getItem(k));}catch{continue;}if(!s?.pets)continue;for(const x of Object.values(s.pets))Object.assign(x,{sick:true,sickSince:Date.now(),updatedAt:Date.now()});localStorage.setItem(k,JSON.stringify(s));}});
      // A long name yields; Reset stays on the screen.
      await p.reload({waitUntil:'domcontentloaded'});await p.locator('.command-label',{hasText:'Meds'}).waitFor();await check('sick');
      const off=await p.evaluate(()=>{document.querySelector('[aria-controls="dog-switcher"] span').textContent='Paolo Mandes de Rocha Junior';return[...document.querySelectorAll('header button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth;}).map(e=>e.title||e.getAttribute('aria-label'));});
      assert.deepEqual(off,[],`${w}x${h}: a long name keeps every header button on screen`);
      await p.close();
    }));
    console.log('PASS an owned dog keeps his room on very small and sideways phones, well and sick');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
