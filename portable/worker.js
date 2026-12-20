self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version)
  await Promise.all(assets.map(async path=>{
    const url=new URL(path,self.registration.scope)
    url.searchParams.set('build',version)
    const response=await fetch(url,{cache:'reload'})
    if(!response.ok) throw Error('Could not update '+path)
    await cache.put(path,response)
  }))
  await self.skipWaiting()
})()))
self.addEventListener('activate', event => event.waitUntil((async()=>{
  for(const name of await caches.keys())
    if(name.startsWith('sana-shell-') && name!==version) await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req = event.request
  if(req.method!=='GET' || !req.url.startsWith(self.registration.scope)) return
  const name = req.url.slice(self.registration.scope.length).split(/[?#]/)[0] || 'index.html'
  if(!assets.includes(name)) return
  event.respondWith(caches.open(version).then(async cache=>(await cache.match(name)) || fetch(req)))
})
