// Only handle this game's own files, scoped to its folder even on shared hosting.
// Build-time substitutions give every version its own immutable offline snapshot.
const home=new URL(self.registration.scope);
const prefix='yau-sum:'+home.pathname+':';
const current=prefix+'5f9739395a4ce8474083';
const data=[["app-180.png?v=ce049dfa7e","ce049dfa7e671f0ef449201f758059f2096017ed48509830cf649f93a3443a11"],["app-192.png?v=46b4fe9e8d","46b4fe9e8d1f9423f1b616120878bdc505ccacedd613ee3b58d9a01b2ca0b632"],["app-512.png?v=c345b3db90","c345b3db901799b8acc058331bc51063d9169ffb33810e0d134a8672e59db3f3"],["app-maskable.png?v=5f2d0eb589","5f2d0eb5891a65927e157c566f2cf694e710c106488fd80c13a5604420c982ca"],["app.webmanifest?v=b922e0bd4c","b922e0bd4c4a351707d2b76ee0ae35a23cf37529e7aac5219d51c0a8223891e7"],["tables.mp3?v=1ecd269a2c","1ecd269a2c2bd206e616461a97021855bfdd9bbba015ce09c9c7b6a58c8dff4b"],["people.webp?v=6001559226","600155922620735030b38e316b8bc6bc91f5940ebecbbd5d74cc63b2adf94a76"],["regulars.webp?v=cfe0f300fe","cfe0f300fe509fc65816b287aea242e3e09cd8ab53e1b948efcffb39b8cf19bd"],["visitors.webp?v=dbf460dea4","dbf460dea44e9154e3a3a2b5b172496daaba61bd086d9f83ef59c5401ec817d1"],["late.webp?v=3b6320f83a","3b6320f83ab441889e7c5d908353165239940f7ec98e21a0737de2123f809cc1"],["BingHei.woff2?v=b57b6a81ad","b57b6a81adf86423046c5d6a0dfb622e51352e6a24226af44b5c5c9e21d77b27"],["BingKai.woff2?v=2c71846e8e","2c71846e8ea2704fd2f2c56f5e791bb8620ae5d69386bacd9cdf9b56a75cd21a"],["BingSung.woff2?v=685926d77d","685926d77df646a14301e542270761627b45fa2b77a28c79222e37cd2f925254"],["cafe.js?v=9b5f2149be","9b5f2149be80931d699f126512d21e593381d3e52201874e68d2820d8deb07b8"],["index.html","ca1305fdbfb52e7bd9c353ecb68ff59284234cd689abafb29122703190b247bd"]];
const index=new URL('index.html',home);
const entries=new Map(data.map(([path,hash])=>[new URL(path,home).href,hash]));
async function put(cache,url,hash){
  const resp=await fetch(url,{credentials:'omit',cache:url===index.href?'no-cache':'default'});
  if(!resp.ok||resp.redirected)throw Error('Asset unavailable');
  const body=await resp.clone().arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',body);
  const actual=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
  if(actual!==hash)throw Error('New files still arriving');
  await cache.put(url,resp);
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(current);
    const jobs=await Promise.allSettled([...entries].map(([path,hash])=>put(cache,path,hash)));
    if(jobs.some(j=>j.status==='rejected')){
      for(const [n,job] of jobs.entries()){
        if(job.status==='rejected')console.warn('Game cache',data[n][0],job.reason?.message);
      }
      await caches.delete(current);
      throw Error('Incomplete offline version');
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    await self.clients.claim();
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==current).map(k=>caches.delete(k)));
  })());
});
async function navigate(request){
  // Prefer a fresh release when online. A bad or slow connection must not
  // leave the shop stuck at a browser error screen during an offline launch.
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),3500);
  try{
    const result=await fetch(request,{cache:'no-cache',signal:controller.signal});
    if(result.ok)return result;
  }catch{}finally{clearTimeout(timeout)}
  const cache=await caches.open(current);
  return await cache.match(index.href)||fetch(request);
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.headers.has('range'))return;
  const url=new URL(req.url);
  if(url.origin!==home.origin)return;
  if(req.mode==='navigate'&&(url.pathname===home.pathname||url.pathname===index.pathname)){
    event.respondWith(navigate(req));
  }else if(entries.has(url.href)){
    event.respondWith((async()=>{
      try{
        const hit=await (await caches.open(current)).match(url.href);
        if(hit)return hit;
      }catch{}
      return fetch(req);
    })());
  }
});
