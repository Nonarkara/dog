// Calls are visible invitations, not an alarm. Scheduling stays on the device;
// payloadless push addresses on the server never contain a dog's name or needs.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const safeTarget = (raw) => {
  try {
    const u=new URL(raw,self.location.origin),mode=u.searchParams.get('mode');
    if(u.origin===self.location.origin&&u.pathname==='/'&&(mode==='own'||mode==='play'))return `/?mode=${mode}&source=call`;
  } catch {}
  return '/?source=call';
};
// Same small local store as utils/pushState.ts. A clear/disable leaves only a
// revision and mode; it removes the personal note and fences older requests.
async function savedState(){
  return new Promise((resolve,reject)=>{
    let done=false;
    const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);error?reject(error):resolve(value);};
    const timer=setTimeout(()=>finish(new Error('Storage busy')),1000),request=indexedDB.open('tdc-reminder-state',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('state');
    request.onerror=request.onblocked=()=>finish(new Error('Storage unavailable'));
    request.onsuccess=()=>{
      const db=request.result;if(done){db.close();return;}
      const tx=db.transaction('state','readonly'),get=tx.objectStore('state').get('current');
      get.onsuccess=()=>finish(null,get.result??null);get.onerror=()=>finish(new Error('Storage unreadable'));
      tx.oncomplete=()=>db.close();tx.onabort=()=>{db.close();finish(new Error('Storage unavailable'));};
    };
  });
}
async function notificationNote(){
  let stored;
  try{stored=await savedState();}catch{/* A visible generic call still works without storage. */}
  let note=stored?.note,url=stored?.url;
  if(!stored)try{const cached=await(await caches.open('dog-push')).match('/push-note');if(cached)note=await cached.json();}catch{/* Legacy/corrupt cache never prevents the visible fallback. */}
  return {title:typeof note?.title==='string'&&note.title.trim()?note.title.slice(0,80):'Tama-Dog-Chi',body:typeof note?.body==='string'&&note.body.trim()?note.body.slice(0,180):'Your dog would like some company. Open your dog to check in.',url:safeTarget(url??note?.url)};
}
self.addEventListener('message',e=>{
  if(e.data?.type==='warm-owned-game'){queueOwnedGame(e);return;}
  if(e.data?.type!=='dog-push-visible'||!e.ports?.[0])return;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(windows=>e.ports[0].postMessage({visible:windows.some(c=>c.visibilityState==='visible')})).catch(()=>e.ports[0].postMessage({error:'Visibility unavailable'})));
});
self.addEventListener('push',e=>e.waitUntil((async()=>{
  const note=await notificationNote();
  let visible=false;try{visible=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).some(c=>c.visibilityState==='visible');}catch{}
  const hour=new Date().getHours(),silent=visible||hour<7||hour>=22;
  // Every received push remains visible (required by Web Push on Safari).
  // Late/foreground cards are silent; the browser may still delay delivery.
  if(!visible&&self.navigator.setAppBadge)self.navigator.setAppBadge(1).catch(()=>{});
  await self.registration.showNotification(note.title,{body:note.body,icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',tag:'dog-call',renotify:false,silent,data:{url:note.url}});
})()));
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil((async()=>{
    const target=safeTarget(e.notification.data?.url),mode=new URL(target,self.location.origin).searchParams.get('mode');
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const open=windows.find(c=>{try{const u=new URL(c.url);return mode&&u.pathname==='/'&&u.searchParams.get('mode')===mode;}catch{return false;}});
    return open?open.focus():self.clients.openWindow(target);
  })());
});


const SHELL_PREFIX='dog-owned-app-';
const filePath=/^\/(?:(?:assets|dogs|fonts)\/[a-zA-Z0-9][a-zA-Z0-9_.-]*|dogs\/motion\/[a-z]+-(?:motion-lite|flow)\.webp)$/;
let warming;
const publicRequest=path=>new Request(new URL(path,self.location.origin),{credentials:'omit',cache:'reload'});

async function warmOwnedGame(art){
  const manifest=await fetch(publicRequest('/offline-app.json'));
  if(!manifest.ok)return;
  const {version,entry,assets}=await manifest.json();
  if(typeof version!=='string'||!/^[a-f0-9]{20}$/.test(version)||
    !Array.isArray(assets)||assets.length>150||!assets.includes(entry)||!assets.includes(art)||
    assets.some(path=>typeof path!=='string'||!filePath.test(path)))return;
  const stem=art.slice(0,-5);
  const breed=stem.split('/').pop(),shell=publicRequest('/');
  const name=SHELL_PREFIX+version+'-'+breed;
  const liteAtlas=`/dogs/motion/${breed}-motion-lite.webp`;
  const motionMap=`/dogs/motion/${breed}-flow.webp`;
  const ownedAssets=assets.filter(path=>!path.startsWith('/dogs/')||path===art||path.startsWith(stem+'-')||path===liteAtlas||path===motionMap);
  const cache=await caches.open(name);
  if(!await cache.match(shell)){
    const html=await fetch(shell);
    if(!html.ok||!(await html.clone().text()).includes(`src="${entry}"`))return;
    await cache.addAll(ownedAssets.map(publicRequest));
    // Publish the shell only once its exact bundle is present.
    await cache.put(shell,html);
  }
  await Promise.all((await caches.keys()).filter(key=>key.startsWith(SHELL_PREFIX)&&key!==name).map(key=>caches.delete(key)));
}

function queueOwnedGame(event){
  if(!event.source?.url||typeof event.data.art!=='string'||!/^\/dogs\/[a-z]+\.webp$/.test(event.data.art))return;
  const page=new URL(event.source.url);
  if(page.origin!==self.location.origin||page.pathname!=='/'||page.searchParams.get('mode')!=='own')return;
  warming??=warmOwnedGame(event.data.art).catch(()=>{}).finally(()=>{warming=null;});
  event.waitUntil(warming);
}

self.addEventListener('fetch',event=>{
  const {request}=event;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin)return;
  // Version checks always go to the network: a cached stamp would hide a deploy.
  if(url.pathname==='/version.json')return;
  const mode=url.searchParams.get('mode'),source=url.searchParams.get('source');
  const ownedLaunch=request.mode==='navigate'&&url.pathname==='/'&&!url.searchParams.has('park')&&
    [...url.searchParams.keys()].every(key=>key==='mode'||key==='source')&&
    (mode==='own'||(!mode&&source==='home'));
  if(!ownedLaunch&&(request.mode==='navigate'||url.search||!filePath.test(url.pathname)))return;
  const path=ownedLaunch?'/':url.pathname;
  event.respondWith(fetch(request).catch(async error=>{
    for(const name of (await caches.keys()).filter(key=>key.startsWith(SHELL_PREFIX))){
      const cache=await caches.open(name);
      const cached=await cache.match(publicRequest(path));
      if(cached)return cached;
    }
    throw error;
  }));
});
