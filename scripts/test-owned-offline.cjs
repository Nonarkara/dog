const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const https = require('node:https');
const { once } = require('node:events');

const base = process.env.DOG_URL || 'http://127.0.0.1:4190';
const saveKey = 'canine_os_save_v3_owned_v1';

// Cut the actual connection. WebKit's offline emulation bypasses service
// worker responses even when the response is entirely local (Playwright #42775).
async function interruptibleOrigin() {
  const upstream = new URL(base);
  const transport = upstream.protocol === 'https:' ? https : http;
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET') {
      res.writeHead(405, { allow: 'GET' }).end();
      return;
    }
    const target = { hostname: upstream.hostname, port: upstream.port, path: req.url };
    const forward = transport.get(target, response => {
      res.writeHead(response.statusCode, { ...response.headers, 'cache-control': 'no-store' });
      response.pipe(res);
    });
    forward.on('error', () => res.destroy());
    res.on('close', () => forward.destroy());
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    async cut() {
      if (!server.listening) return;
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    },
  };
}

(async () => {
  const origin = await interruptibleOrigin();
  let browser;
  try {
    browser = await (process.env.DOG_WEBKIT ? webkit.launch() : chromium.launch({
      channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome',
    }));
    const context = await browser.newContext({viewport:{width:390,height:844}, reducedMotion:'reduce'});
    const errors = [];
    context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
    const setup = await context.newPage();
    await setup.clock.setFixedTime(new Date(2026,11,5,13));
    await setup.goto(new URL('/?mode=own',origin.url).href);
    await setup.getByRole('textbox',{name:"Your dog's name"}).fill('Mochi');
    await setup.getByRole('button',{name:'Bring Mochi home'}).click();
    await setup.getByRole('button',{name:'Pet Mochi',exact:true}).waitFor();
    const cached=await setup.evaluate(async()=>{
      const deadline=performance.now()+30_000;
      while(performance.now()<deadline){
        const name=(await caches.keys()).find(key=>key.startsWith('dog-owned-app-'));
        if(name){
          const cache=await caches.open(name);
          if(await cache.match('/'))return (await cache.keys()).map(request=>new URL(request.url).pathname);
        }
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      throw new Error('The owned game shell did not finish warming');
    });
    assert(cached.includes('/dogs/oreo.webp'));
    assert(cached.includes('/dogs/motion/oreo-motion-lite.webp'));
    assert(!cached.includes('/dogs/expo.webp'),'Only the adopted dog’s pose art is warmed');
    assert(!cached.some(path=>path.startsWith('/api/')),'Account data stays out of the shell cache');
    await setup.close();

    await origin.cut();
    await assert.rejects(fetch(origin.url));
    const page=await context.newPage();
    await page.clock.setFixedTime(new Date(2026,11,5,13));
    const response = await page.goto(new URL('/?source=home',origin.url).href);
    assert.equal(response.status(), 200);
    assert(await page.evaluate(() => !!navigator.serviceWorker.controller));
    const pet=page.getByRole('button',{name:'Pet Mochi',exact:true});
    await pet.waitFor();
    await page.waitForFunction(()=>document.querySelector('.stage-canvas canvas')?.dataset.motionReady==='true');
    await pet.click();
    await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.pets['oreo-frenchie']?.trust>60,saveKey);
    assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).adoption.name,saveKey),'Mochi');
    assert.deepEqual(errors,[]);
    console.log('PASS owned app reopens offline after closing the original tab and saves care for the same named puppy');
  } finally {
    await origin.cut();
    await browser?.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1});
