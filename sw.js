// Henter alltid fra nettet først, og bruker lagret kopi når du er uten dekning.
var C="serielisten-1";
self.addEventListener("fetch",function(e){
  var r=e.request;
  if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
  e.respondWith(fetch(r,{cache:"no-cache"}).then(function(res){
    if(res.ok){var copy=res.clone();caches.open(C).then(function(c){c.put(r,copy)})}
    return res;
  }).catch(function(){return caches.match(r)}));
});
