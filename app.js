(function(){
var $=function(i){return document.getElementById(i)};
var S={q:"",off:{},service:"",tab:"alle",view:"topp",htab:"alle",order:"rang",prof:"felles"};
try{var v=JSON.parse(localStorage.getItem("valg"))||{};if(v.view)S.view=v.view;if(v.prof)S.prof=v.prof;if(v.off)S.off=v.off}catch(e){}
function keep(){try{localStorage.setItem("valg",JSON.stringify({view:S.view,prof:S.prof,off:S.off}))}catch(e){}}
var LISTS=null,marks={},members=[],me=null,uid=null,landed=null,db=null,note="";
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function norm(t){return t.toLowerCase().replace(/[^a-z0-9æøå]+/g,"")}
function member(){return members.filter(function(m){return m.profile===S.prof})[0]}
function canEdit(){return !!me}
function released(r){
  var m=String(r.premiere||"").toLowerCase().match(/^(\d{1,2})\. ([a-z]+) (\d{4})$/);
  var mn=["januar","februar","mars","april","mai","juni","juli","august","september","oktober","november","desember"];
  return !!m&&mn.indexOf(m[2])>=0&&new Date(+m[3],mn.indexOf(m[2]),+m[1])<=new Date();
}
// Alle år samlet: beste plassering teller, og opplysningene hentes fra nyeste sesong.
function everything(){
  var best={},seeded="",updated="";
  ["y2015","y2024","y2025","topp","y2027"].forEach(function(y,n){
    var d=yearList(y);if(!d)return;
    if(y!=="y2027"){seeded=d.seeded;updated=d.updated}
    d.items.forEach(function(r){
      if(y==="y2027"&&!released(r))return;
      var k=norm(r.title),old=best[k];
      best[k]={r:r,n:n,rank:old?Math.min(old.rank,r.rank):r.rank};
    });
  });
  var items=Object.keys(best).map(function(k){return best[k]}).sort(function(a,b){return a.rank-b.rank||b.n-a.n}).slice(0,600)
    .map(function(o,i){return Object.assign({},o.r,{id:norm(o.r.title),rank:i+1})});
  return {updated:updated,seeded:seeded,items:items};
}
function current(){return !LISTS?null:S.view==="alle"?everything():yearList(S.view)}
function yearList(view){
  var d=LISTS[view],m=member(),x=LISTS["s_"+view];
  if(!d||!m||!m.horror||!x)return d;
  var seen={},all=[];
  [d,x].forEach(function(l){
    l.items.forEach(function(r){all.push({r:r,p:(r.rank-.5)/l.items.length})});
  });
  all.sort(function(a,b){return a.p-b.p});
  var items=[];
  all.forEach(function(o){
    var k=norm(o.r.title);if(seen[k])return;seen[k]=1;
    items.push(Object.assign({},o.r,{id:k,rank:items.length+1}));
  });
  return {updated:d.updated,seeded:d.seeded,items:items};
}
function off(){return S.off[S.prof]||(S.off[S.prof]={})}
function label(g){return g==="Skrekk"?"Grøsser":g}
// Grøsser er en egen sjanger bare for den som har skrekk. For de andre teller f.eks. Widow's Bay som spenning.
function genre(r){return r.genre==="Skrekk"&&!(member()&&member().horror)?"Spenning":r.genre}
function rows(){var d=current();return d?d.items.filter(function(r){return !off()[genre(r)]}).sort(function(a,b){return a.rank-b.rank}).slice(0,S.view==="alle"?600:S.view==="y2015"?150:120):[]}
function own(){return marks[S.prof]||(marks[S.prof]={})}
/* Felles gjelder også for begge profilene. Fra profilene går det bare til Felles når begge har merket
   den «Sett», eller begge «Vil se». Ingenting kopieres i databasen; det regnes ut ved visning. */
// «Nei takk» lagres som «kansellert» (databasen godtar den verdien fra før). Den er personlig og arves ikke.
var RANK={ferdig:3,serpaa:2,vil:1,kansellert:0};
function epnum(at){var m=/S(\d+)E(\d+)/i.exec(at||"");return m?+m[1]*1000+ +m[2]:0}
function inherited(k){
  if(S.prof!=="felles"){var f=(marks.felles||{})[k];return f&&f.status!=="kansellert"?f:null}
  if(members.length<2)return null;
  var rows_=members.map(function(m){return (marks[m.profile]||{})[k]});
  var st=rows_[0]&&rows_[0].status;
  if((st!=="ferdig"&&st!=="vil")||!rows_.every(function(x){return x&&x.status===st}))return null;
  var low=rows_.slice().sort(function(a,b){return epnum(a.at)-epnum(b.at)})[0];   // det begge har sett
  return {title:low.title,status:st,at:low.at||"",service:"",note:""};
}
function merge(mineRow,other){
  if(!other)return mineRow||null;
  if(!mineRow)return other;
  var a=RANK[mineRow.status],b=RANK[other.status];
  var win=b>a&&!(mineRow.status==="kansellert"&&other.status==="vil")?other:mineRow;
  var at=epnum(other.at)>epnum(mineRow.at)?other.at:mineRow.at;
  return Object.assign({},mineRow,{status:win.status,at:at||""});
}
function entry(title){var k=norm(title);return merge(own()[k],inherited(k))}
function mine(){
  var keys={},out={};
  [own()].concat(S.prof==="felles"?members.map(function(m){return marks[m.profile]||{}}):[marks.felles||{}])
    .forEach(function(box){Object.keys(box).forEach(function(k){keys[k]=1})});
  Object.keys(keys).forEach(function(k){var r=merge(own()[k],inherited(k));if(r)out[k]=r});
  return out;
}
function from(){return S.prof==="felles"?"begge profilene":"Felles"}

/* ---------- visning ---------- */
function buttons(id,items,key){
  var box=$(id);box.textContent="";
  items.forEach(function(t){
    var b=el("button",null,t[1]);b.type="button";b.setAttribute("aria-pressed",S[key]===t[0]);
    b.onclick=function(){
      if(document.activeElement&&document.activeElement.tagName==="INPUT")document.activeElement.blur();
      S[key]=t[0];keep();tabs();draw();
    };box.appendChild(b);
  });
}
function tabs(){
  var profs=[["felles","Felles"]].concat(members.map(function(x){return [x.profile,x.name]}));
  if(!profs.some(function(p){return p[0]===S.prof}))S.prof="felles";
  if(S.view==="mine")S.view="topp";              // «Mine serier» er fjernet
  if(S.htab==="kansellert"||S.htab==="underveis")S.htab="alle";
  var m=S.view==="mine";
  document.body.classList.toggle("locked",!!db&&!me);
  buttons("profiles",profs,"prof");
  $("profiles").hidden=!me;
  var views=[["alle","Alle år"],["y2015","2015–23"],["y2024","2024"],["y2025","2025"],["topp","2026"],["y2027","2027"]];
  buttons("views",views,"view");
  buttons("tabs",m?[["alle","Alle"],["serpaa","Ser på"],["vil","Vil se"],["ferdig","Sett"]]:[["alle","Alle"],["usett","Ikke sett"],["serpaa","Ser på"],["vil","Vil se"],["ferdig","Sett"],["ny","Nye"]],m?"htab":"tab");
  $("genres").hidden=$("service").hidden=$("sort").hidden=m;
  $("add").hidden=!(m&&canEdit());
  $("import").hidden=!(m&&me&&S.prof===me.profile);
  if(!m){genres();fill("service","Alle tjenester")}
  var o=$("sort").options[1];o.hidden=o.disabled=S.view!=="y2027";
  $("sort").value=S.order==="dato"&&S.view!=="y2027"?"rang":S.order;
}
function values(r,id){return id==="service"&&r.services&&r.services.length?r.services:[r[id]]}
function genres(){
  var box=$("genrelist"),vals=[],d=current();
  ((d&&d.items)||[]).forEach(function(r){var g=genre(r);if(g&&vals.indexOf(g)<0)vals.push(g)});
  vals.sort(function(x,y){return label(x).localeCompare(label(y),"nb")});
  var on=vals.filter(function(g){return !off()[g]}).length;
  $("genresum").textContent=on===vals.length?"Alle sjangre":on+" av "+vals.length+" sjangre";
  box.textContent="";
  vals.forEach(function(g){
    var l=el("label"),c=el("input");c.type="checkbox";c.checked=!off()[g];
    c.onchange=function(){if(c.checked)delete off()[g];else off()[g]=1;keep();tabs();draw()};
    l.appendChild(c);l.appendChild(document.createTextNode(" "+label(g)));box.appendChild(l);
  });
  [["Huk av alle",false],["Fjern alle",true]].forEach(function(x){
    var b=el("button",null,x[0]);b.type="button";
    b.onclick=function(){vals.forEach(function(g){if(x[1])off()[g]=1;else delete off()[g]});keep();tabs();draw()};
    box.appendChild(b);
  });
}
function fill(id,label){
  var s=$(id),vals=[];
  rows().forEach(function(r){values(r,id).forEach(function(v){if(v&&vals.indexOf(v)<0)vals.push(v)})});
  vals.sort();s.textContent="";s.appendChild(new Option(label,""));
  vals.forEach(function(v){s.appendChild(new Option(v,v))});
  if(LISTS&&vals.indexOf(S[id])<0)S[id]="";
  s.value=S[id];
}
function when(p){
  p=(p||"").toLowerCase();
  if(p.indexOf("ikke satt")>=0)return 9999;
  var mn=["januar","februar","mars","april","mai","juni","juli","august","september","oktober","november","desember"];
  for(var m=0;m<12;m++){
    var x=p.match(new RegExp("(?:(\\d{1,2})\\.\\s*)?\\b"+mn[m]+"\\b"));
    if(x)return (m+1)*100+(x[1]?+x[1]:32);
  }
  if(p.indexOf("tidlig")>=0)return 232;
  if(p.indexOf("våren")>=0)return 450;
  if(p.indexOf("sommer")>=0)return 750;
  if(p.indexOf("høst")>=0)return 1050;
  return 9999;
}

/* ---------- bilder og neste episode fra TVmaze ---------- */
var queue=[],busy=false,cache={};
try{localStorage.removeItem("tv");cache=JSON.parse(localStorage.getItem("tv2"))||{}}catch(e){}
// Episodedata regnes som gammel etter kl. 12 hver dag.
function noon(){var d=new Date();d.setHours(12,0,0,0);if(d>Date.now())d.setDate(d.getDate()-1);return d.getTime()}
function fresh(k){var c=cache[k];return c&&c.t>=noon()?c:null}
function info(title,done,first){
  var k=norm(title),c=fresh(k);
  if(c){done(c);return}
  var job={title:title,k:k,done:done,keep:first};
  if(first)queue.unshift(job);else queue.push(job);
  pump();
}
function get(url){return fetch(url).then(function(r){if(!r.ok)throw 0;return r.json()})}
function pad(n){return (n<10?"0":"")+n}
function code(e){return "S"+pad(e[0])+"E"+pad(e[1])}
function pump(){
  if(busy||!queue.length)return;
  var j=queue.shift();
  if(fresh(j.k)){j.done(cache[j.k]);pump();return}
  busy=true;
  var q=j.title.replace(/\s*\(.*\)$/,"");
  get("https://api.tvmaze.com/search/shows?q="+encodeURIComponent(q)).then(function(res){
    var same=res.filter(function(x){return norm(x.show.name)===norm(q)});
    same.sort(function(a,b){return String(b.show.premiered||"").localeCompare(String(a.show.premiered||""))});
    var hit=(same[0]||res[0]||{}).show;
    if(!hit)return {t:Date.now(),img:"",eps:[],next:""};
    return get("https://api.tvmaze.com/shows/"+hit.id+"?embed[]=episodes&embed[]=cast&embed[]=nextepisode").then(function(sh){
      var em=sh._embedded||{},net=sh.network||sh.webChannel,who=em.cast&&em.cast[0],n=em.nextepisode;
      var c={t:Date.now(),img:sh.image?sh.image.medium:"",actor:who?who.person.name:"",channel:net?net.name:"",next:""};
      c.eps=(em.episodes||[]).filter(function(e){return e.number}).map(function(e){return [e.season,e.number,e.airdate||""]});
      if(n)c.next="Neste: "+code([n.season,n.number||0])+(n.airdate?" · "+new Date(n.airdate+"T12:00:00").toLocaleDateString("nb-NO",{weekday:"long",day:"numeric",month:"long"}):"");
      return c;
    });
  }).then(function(c){
    cache[j.k]=c;try{localStorage.setItem("tv2",JSON.stringify(cache))}catch(e){}
    j.done(c);
  }).catch(function(){}).then(function(){setTimeout(function(){busy=false;pump()},1100)});
}
function aired(c){
  var d=new Date(),today=d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  return (c.eps||[]).filter(function(e){return e[2]&&e[2]<=today});
}
var seen=window.IntersectionObserver?new IntersectionObserver(function(es){
  es.forEach(function(e){if(e.isIntersecting){seen.unobserve(e.target);e.target.load()}});
},{rootMargin:"300px"}):null;
var wanted="";
function ask(title,season){
  wanted=title+(season>1?" season "+season:"")+" official trailer";
  $("tq").textContent="Vil du se trailer for "+title+"?";
  if($("trailer").showModal)$("trailer").showModal();
  else if(window.confirm($("tq").textContent))location.href=youtube();
}
function youtube(){return "https://www.youtube.com/results?search_query="+encodeURIComponent(wanted)}
function poster(title,season){
  var img=el("img","poster"),shot=el("button","shot");img.alt="";
  shot.type="button";shot.setAttribute("aria-label","Se trailer for "+title);
  shot.appendChild(img);shot.onclick=function(){ask(title,season)};
  return shot;
}
function typed(box,title,h){
  box.textContent="";
  var lab=el("label","ep","Sett til og med "),i=el("input");
  i.value=h.at||"";i.placeholder="S01E01";i.disabled=!!me&&!canEdit();
  i.onchange=function(){var v=i.value.trim();i.blur();write(title,Object.assign({},h,{at:v}))};
  lab.appendChild(i);box.appendChild(lab);
}
function progress(box,title,h,eps){
  box.textContent="";
  var m=/S(\d+)E(\d+)/i.exec(h.at||""),done=0;
  if(m)done=eps.filter(function(e){return e[0]<+m[1]||(e[0]===+m[1]&&e[1]<=+m[2])}).length;
  var left=eps.length-done;
  function set(n){
    var at=n>0?code(eps[n-1]):"",base=inherited(norm(title));
    if(base&&epnum(at)<epnum(base.at)){toast("Felles har kommet til "+base.at+". Endre det på Felles.");progress(box,title,h,eps);return}
    write(title,Object.assign({},h,{at:at}));
  }
  box.appendChild(el("div","count","Sett "+done+" av "+eps.length+" episoder · "+(left?left+" igjen":"alt sett")));
  var bar=el("progress");bar.max=eps.length;bar.value=done;box.appendChild(bar);
  var row=el("div","eprow"),sel=el("select"),minus=el("button",null,"−1"),plus=el("button",null,left?"✓ Sett "+code(eps[done]):"✓ Ajour");
  sel.setAttribute("aria-label","Sett til og med episode, "+title);
  sel.appendChild(new Option("Ingen episoder sett","0"));
  eps.forEach(function(e,i){sel.appendChild(new Option("Sett til og med "+code(e),String(i+1)))});
  sel.value=String(done);sel.onchange=function(){var n=+sel.value;sel.blur();set(n)};
  minus.type=plus.type="button";minus.setAttribute("aria-label","Angre siste episode");
  minus.disabled=!done;plus.disabled=!left;
  minus.onclick=function(){set(done-1)};plus.onclick=function(){set(done+1)};
  row.appendChild(plus);row.appendChild(minus);box.appendChild(row);box.appendChild(sel);
}
function listed(title){
  var k=norm(title),hit=null;
  ["y2015","y2024","y2025","topp","y2027","s_y2015","s_y2024","s_y2025","s_topp","s_y2027"].forEach(function(n){
    ((LISTS&&LISTS[n]||{}).items||[]).forEach(function(r){if(norm(r.title)===k&&(!hit||r.season>hit.season))hit=r});
  });
  return hit;
}
function about(body,r){
  body.appendChild(el("p","hook",r.hook));
  var tg=el("div","tags");tg.appendChild(el("b",null,r.service));
  tg.appendChild(document.createTextNode(" · "+label(genre(r))+(r.premiere?" · "+r.premiere:"")));
  body.appendChild(tg);
}
/* ---------- liste ---------- */
function controls(body,title,h){
  var acts=el("div","acts");
  [["ferdig","Sett"],["serpaa","Ser på"],["vil","Vil se"],["kansellert","Nei takk"]].forEach(function(k){
    var b=el("button",null,k[1]);b.type="button";b.setAttribute("aria-pressed",!!h&&h.status===k[0]);
    b.disabled=!!me&&!canEdit();b.onclick=function(){setStatus(title,k[0])};acts.appendChild(b);
  });
  body.appendChild(acts);
}
function isNew(r,d){return r.added&&r.added>d.seeded&&(Date.now()-Date.parse(r.added))<30*864e5}
function seenBy(m,k){
  var h=merge((marks[m.profile]||{})[k],(marks.felles||{})[k]);
  return !!h&&h.status==="ferdig";
}
// En liten boks per person: grønn når den personen har sett serien, stjerne over når hen vil se den (selv, eller merket på Felles).
function who(title){
  var k=norm(title),box=el("span","who");
  members.forEach(function(m){
    var h=merge((marks[m.profile]||{})[k],(marks.felles||{})[k]),seen=seenBy(m,k),wants=!!h&&h.status==="vil";
    var i=el("span",seen?"on":wants?"want":null,(m.name||"?").charAt(0).toUpperCase());
    i.title=m.name+(seen?" har sett den":wants?" vil se den":" har ikke sett den");i.setAttribute("aria-label",i.title);
    box.appendChild(i);
  });
  return box;
}
function card(cls,rank,title,h,head,season,extra){
  var li=el("li",cls),body=el("div"),shot=poster(title,season);
  var side=el("div","side");
  if(rank!=null)side.appendChild(el("div","rank",rank));
  side.appendChild(shot);li.appendChild(side);
  head(body);
  var facts=el("div","tags"),next=h&&h.status==="serpaa"?el("div","next","Henter neste episode …"):null;
  var tracking=!!h&&h.status==="serpaa",prog=el("div");
  body.appendChild(facts);
  if(next)body.appendChild(next);
  controls(body,title,h);
  if(tracking){typed(prog,title,h);body.appendChild(prog)}
  li.appendChild(body);
  li.load=function(){info(title,function(c){
    if(c.img&&c.img.indexOf("https://")===0)shot.firstChild.src=c.img;
    var eps=aired(c),n=0,parts=[];
    eps.forEach(function(e){if(e[0]>n)n=e[0]});
    if(n)parts.push(n+(n===1?" sesong":" sesonger")+" · "+eps.length+" episoder");
    if(extra){if(c.actor)parts.unshift(c.actor);if(c.channel)parts.push(c.channel)}
    facts.textContent=parts.join(" · ");
    if(next)next.textContent=c.next||"Ingen ny episodedato kjent";
    if(tracking&&eps.length)progress(prog,title,h,eps);
    var m=h&&h.status==="ferdig"&&/S(\d+)E(\d+)/i.exec(h.at||"");
    if(m){
      var more=eps.filter(function(e){return e[0]>+m[1]||(e[0]===+m[1]&&e[1]>+m[2])});
      if(more.length){
        li.classList.remove("seen");
        facts.after(el("div","next","Nytt siden sist: "+more.length+(more.length===1?" episode":" episoder")+" fra "+code(more[0])+". Trykk «Ser på»."));
      }
    }
  })};
  if(fresh(norm(title))||!seen)li.load();else seen.observe(li);
  return li;
}
function draw(){
  var list=$("list");
  if(list.contains(document.activeElement)&&document.activeElement.tagName==="INPUT")return;
  if(seen)seen.disconnect();queue=queue.filter(function(j){return j.keep});
  var q=S.q.trim().toLowerCase(),n=0,total=0;list.textContent="";
  if(S.view==="mine"){
    var all=Object.keys(mine()).map(function(k){return mine()[k]}).sort(function(a,b){return a.title.localeCompare(b.title,"nb")});
    total=all.length;
    all.forEach(function(h){
      if(q&&h.title.toLowerCase().indexOf(q)<0)return;
      if(S.htab!=="alle"&&h.status!==S.htab)return;
      n++;
      var r=listed(h.title);
      list.appendChild(card("h",null,h.title,h,function(body){
        body.appendChild(el("h2",null,h.title));
        var t=[h.status==="kansellert"?"Kansellert":"",h.service,h.note].filter(Boolean).join(" · ");
        if(r)about(body,r);
        if(t)body.appendChild(el("div","tags",t));
      },r?r.season:1,!r));
    });
  }else{
    var d=current(),shown=rows(),place={};total=shown.length;
    shown.forEach(function(r,i){place[r.id]=i+1});
    if(S.view==="y2027"&&S.order==="dato")shown.sort(function(a,b){return when(a.premiere)-when(b.premiere)||a.rank-b.rank});
    if(S.order==="tittel")shown.sort(function(a,b){return a.title.localeCompare(b.title,"nb")});
    shown.forEach(function(r){
      var h=entry(r.title),st=h&&h.status;
      if(q&&(r.title+" "+r.hook).toLowerCase().indexOf(q)<0)return;
      if(S.service&&values(r,"service").indexOf(S.service)<0)return;
      if(S.tab==="usett"&&st&&st!=="vil")return;
      // Felles «Ikke sett»: bare det ingen av dere har sett eller sagt nei takk til
      if(S.tab==="usett"&&S.prof==="felles"&&members.some(function(m){
        var own_=(marks[m.profile]||{})[norm(r.title)];
        return seenBy(m,norm(r.title))||!!own_&&own_.status==="kansellert";
      }))return;
      if((S.tab==="serpaa"||S.tab==="vil"||S.tab==="ferdig")&&st!==S.tab)return;
      if(S.tab==="ny"&&!isNew(r,d))return;
      n++;
      list.appendChild(card(st==="ferdig"?"seen":"",place[r.id],r.title,h,function(body){
        var h2=el("h2"),a=el("a",null,r.title+(r.season>1?" – sesong "+r.season:""));
        a.href="https://www.imdb.com/find/?s=tt&ttype=tv&q="+encodeURIComponent(r.query||r.title);
        a.target="_blank";a.rel="noopener";h2.appendChild(a);
        if(isNew(r,d))h2.appendChild(el("span","new","NY"));
        h2.appendChild(who(r.title));
        body.appendChild(h2);about(body,r);
      },r.season));
    });
  }
  $("msg").textContent=note||(S.view!=="mine"&&!LISTS?"Henter listen …":S.view==="mine"&&!me?"Logg inn for å se seriene dine.":!total?"Ingen serier her ennå.":!n?"Ingen serier passer filteret.":"");
}
function redraw(){tabs();draw()}

/* ---------- lagring ---------- */
var timer;
function toast(t){var b=$("toast");b.textContent=t;b.hidden=false;clearTimeout(timer);timer=setTimeout(function(){b.hidden=true},5000)}
function failed(e){toast("Klarte ikke å lagre eller hente"+(e&&e.message?": "+e.message:"."));draw()}
function write(title,next){
  if(!canEdit())return;
  var prof=S.prof,k=norm(title),box=own(),old=box[k];
  if(next)box[k]=next;else delete box[k];
  note="";draw();
  var q=next?db.from("marks").upsert({profile:prof,key:k,title:next.title,status:next.status,at:next.at||"",service:next.service||"",note:next.note||"",prev:next.prev||null})
            :db.from("marks").delete().match({profile:prof,key:k});
  q.then(function(r){
    if(!r.error)return;
    if(old)box[k]=old;else delete box[k];
    failed(r.error);
  });
}
function lastAired(title){
  var c=cache[norm(title)],e=c?aired(c):[];
  return e.length?code(e[e.length-1]):"";
}
function setStatus(title,status){
  if(!me){toast("Logg inn øverst for å lagre.");window.scrollTo(0,0);return}
  var k=norm(title),h=entry(title),raw=own()[k],base=inherited(k);
  var d=Object.assign({title:title,at:"",service:"",note:""},raw||h||{});
  if(h&&h.status===status){                                   // samme knapp igjen: angre
    if(base&&base.status===status){toast("Den er merket fra "+from()+". Fjern den der.");return}
    if(d.prev&&d.prev!==status)d.status=d.prev;
    else if((!d.at||(status==="ferdig"&&d.at===lastAired(title)))&&!d.note){write(title,null);return}
    else if(status==="serpaa"){toast("Velg «Ingen episoder sett» først hvis dere vil fjerne den.");return}
    else d.status="serpaa";
    d.prev=null;
  }else{
    if(base&&RANK[status]<RANK[base.status]&&!(status==="kansellert"&&base.status==="vil")){toast("Den er merket fra "+from()+". Endre den der.");return}
    if(h)d.prev=h.status;d.status=status;d.at=h?h.at:d.at;
    var last=status==="ferdig"&&lastAired(title);
    if(last)d.at=last;
  }
  write(title,d);
  if(d.status==="ferdig"&&!lastAired(title)){        // episodene er ikke hentet ennå: husk dem når de kommer
    var prof=S.prof;
    info(title,function(){
      var now=entry(title),l=lastAired(title);
      if(S.prof===prof&&now&&now.status==="ferdig"&&l&&!now.at)write(title,Object.assign({},now,{at:l}));
    },true);
  }
}
function load(){
  return Promise.all([db.from("members").select("*").order("profile"),db.from("marks").select("*").limit(5000)]).then(function(r){
    if(r[0].error||r[1].error){failed(r[0].error||r[1].error);return}
    members=r[0].data;
    me=members.filter(function(m){return m.user_id===uid})[0]||null;
    // Når appen åpnes (eller etter ny innlogging) starter man på sin egen side.
    if(me&&landed!==uid){landed=uid;S.prof=me.profile;keep()}
    marks={};r[1].data.forEach(function(x){
      if(x.status==="underveis")x.status="serpaa";          // «På pause» er fjernet
      if(x.prev==="underveis")x.prev="serpaa";(marks[x.profile]||(marks[x.profile]={}))[x.key]=x});
    note=me?"":"Kontoen er ikke lagt til som medlem ennå.";
    account();redraw();
  });
}

/* ---------- innlogging ---------- */
function account(){
  var f=$("account"),w=$("who");f.textContent="";w.textContent="";f.hidden=false;
  if(!db){f.textContent="Innlogging er ikke satt opp ennå. Listene kan leses.";return}
  if(me){
    f.hidden=true;w.appendChild(el("span",null,"Logget inn som "+(me.name||"")+" "));
    var out=el("button",null,"Logg ut");out.type="button";
    out.onclick=function(){db.auth.signOut().then(function(){location.reload()})};
    w.appendChild(out);return;
  }
  var m=el("input"),p=el("input");
  m.type="email";m.placeholder="E-post";m.autocomplete="username";m.required=true;
  p.type="password";p.placeholder="Passord";p.autocomplete="current-password";p.required=true;
  f.appendChild(m);f.appendChild(p);f.appendChild(el("button",null,"Logg inn"));
  f.onsubmit=function(e){
    e.preventDefault();
    db.auth.signInWithPassword({email:m.value.trim(),password:p.value}).then(function(r){
      if(r.error){note="Feil e-post eller passord.";draw();return}
      uid=r.data.user.id;load();
    });
  };
}

$("ja").onclick=function(){$("trailer").close();window.open(youtube(),"_blank","noopener")};
$("nei").onclick=function(){$("trailer").close()};
$("q").value=S.q;
$("q").oninput=function(){S.q=this.value;keep();draw()};
$("q").addEventListener("input",function(){$("qx").hidden=!this.value});
$("qx").onclick=function(){$("q").value=S.q="";this.hidden=true;draw()};
["service"].forEach(function(id){$(id).onchange=function(){S[id]=this.value;keep();draw()}});
$("sort").onchange=function(){S.order=this.value;keep();draw()};
$("add").onsubmit=function(e){
  e.preventDefault();
  var t=$("nt").value.trim();
  if(!norm(t))return;
  if(entry(t)){note="Den ligger allerede i listen.";draw();return}
  write(t,{title:t,status:"serpaa",at:$("na").value.trim(),service:"",note:""});
  $("nt").value="";$("na").value="";
};
$("file").onchange=function(){
  var file=this.files[0],input=this;if(!file)return;
  file.text().then(function(txt){
    var data=JSON.parse(txt),all=[];
    [["own",me.profile],["felles","felles"]].forEach(function(p){
      Object.keys(data[p[0]]||{}).forEach(function(k){
        var h=data[p[0]][k];
        all.push({profile:p[1],key:norm(h.title),title:h.title,status:h.status==="underveis"?"serpaa":h.status,at:h.at||"",service:h.service||"",note:h.note||""});
      });
    });
    return db.from("marks").upsert(all,{ignoreDuplicates:true}).then(function(r){
      if(r.error)throw r.error;
      return load().then(function(){note="Importen er ferdig.";draw()});
    });
  }).catch(function(){note="Klarte ikke å importere filen.";draw()}).then(function(){input.value=""});
};

if(window.CONFIG&&CONFIG.url&&window.supabase)db=window.supabase.createClient(CONFIG.url,CONFIG.key);
account();redraw();
fetch("data/lists.json",{cache:"no-cache"}).then(function(r){return r.json()}).then(function(j){LISTS=j;redraw()})
  .catch(function(){note="Fikk ikke hentet listene.";draw()});
var drawn=Date.now();
document.addEventListener("visibilitychange",function(){
  if(!document.hidden&&drawn<noon()){drawn=Date.now();draw()}      // appen har ligget åpen forbi kl. 12
});
if(db)db.auth.getSession().then(function(r){if(r.data.session){uid=r.data.session.user.id;load()}});
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(function(){});
})();
