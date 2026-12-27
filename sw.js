const cache='boardcam-v7'
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(['./','index.html','app.js','crop.js','warp.js','app.webmanifest','icon.png','BoardCam-A4.svg','vendor/aruco.js','vendor/cv.js','vendor/dictionaries/aruco_4x4_1000.js'])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{if(e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(cache).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))}
