const {chromium}=require('playwright'),assert=require('node:assert/strict');
/* A DOG IS ONE SIZE, WHATEVER HE IS DOING.
 *
 * The gaits are drawn at different scales, and the park used to show them all
 * at one: a dog shrank by a third when he ran and grew back when he turned, 87
 * times in 75 seconds (5 December 2026). Layout gates cannot see it; every
 * still frame is valid. This reads the size each dog is really drawn at from
 * the GL calls, every frame, and compares his HEAD with the frame before.
 * Falsified against that live build: 87 jumps. See src/components/poseBridge.ts.
 */
const base=(process.env.DOG_URL||'http://127.0.0.1:4178').replace(/\/?\?.*$/,'').replace(/\/$/,'');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:process.env.DOG_NATIVE_GL?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:1280,height:800}});p.setDefaultTimeout(60000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.clock.setFixedTime(new Date(2026,10,4,12));
  await p.addInitScript(()=>{
   const P=WebGL2RenderingContext.prototype,names=new WeakMap(),get=P.getUniformLocation,m4=P.uniformMatrix4fv,f4=P.uniform4f,f1=P.uniform1f,v4=P.uniform4fv,draw=P.drawElements,now={};
   window.drawn=[];
   P.getUniformLocation=function(q,n){const l=get.call(this,q,n);if(l)names.set(l,n);return l;};
   P.uniformMatrix4fv=function(l,t,v,...r){if(names.get(l)==='modelViewMatrix')now.m=[v[0],v[5],v[12],v[13]];return m4.call(this,l,t,v,...r);};
   // Every park dog breathes on a clock offset by his own phase: that names him, even where two cross.
   P.uniform1f=function(l,v){if(names.get(l)==='time')now.id=Math.round((v-performance.now()/1000)*10);return f1.call(this,l,v);};
   P.uniform4f=function(l,...a){if(names.get(l)==='artTile')now.t=a;return f4.call(this,l,...a);};
   P.uniform4fv=function(l,a,...r){if(names.get(l)==='artTile')now.t=[...a];return v4.call(this,l,a,...r);};
   P.drawElements=function(...a){if(now.m&&Math.abs(now.m[1])>5)window.drawn.push({id:now.id,m:now.m,t:now.t});return draw.apply(this,a);};
  });
  await p.goto(base+'/?mode=play');
  await p.getByRole('button',{name:'Open Commons park'}).click();
  await p.waitForFunction(()=>document.querySelector('.park-world canvas')?.dataset.motionReady==='true');
  await p.waitForTimeout(3000);
  const r=await p.evaluate(async seconds=>{
   // Drawn head size of each gait against the standing drawing, averaged over the five dogs.
   const HEAD={run:.69,walk:.92,turn:1,still:1};
   const family=t=>{if(!t||t[0]>.5)return 'still';const i=Math.round(t[2]*12)+12*(10-Math.round(t[3]*11));return i<32?'run':i<48||i>=112?'walk':'turn';};
   const jumps=[];let before=[],pairs=0,switches=0;window.drawn=[];
   for(const start=performance.now();performance.now()-start<seconds*1000;){
    await new Promise(requestAnimationFrame);const d=window.drawn;window.drawn=[];if(!d.length)continue;
    const dogs=d.map(o=>({id:o.id,f:family(o.t),head:Math.abs(o.m[1])*HEAD[family(o.t)]}));
    for(const n of dogs){
     const best=before.find(q=>Math.abs(q.id-n.id)<=1);
     if(!best)continue;pairs++;if(best.f!==n.f)switches++;
     const change=n.head/best.head;if(change>1.15||change<.87)jumps.push(`${best.f}>${n.f} x${change.toFixed(2)}`);
    }
    before=dogs;
   }
   return {pairs,switches,jumps};
  },45);
  assert(r.pairs>1500,`many dogs over many frames must be compared, got ${r.pairs}`);
  assert(r.switches>=8,`the dogs must change gait, or this proved nothing (got ${r.switches})`);
  assert(r.jumps.length<=1,`a dog changed size in one frame ${r.jumps.length} times: ${r.jumps.slice(0,8).join(', ')}`);
  assert.deepEqual(errors,[]);
  console.log('PASS one size:',r.pairs,'dog-frames,',r.switches,'changes of gait,',r.jumps.length,'sudden changes of size.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
