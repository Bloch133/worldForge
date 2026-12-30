'use strict';
(()=>{
const $=id=>document.getElementById(id),game=window.WorldForge;if(!game)return;
let token='',user='',room='',busy=false,remoteWorld='',server='',onlineEntries=[];
try{$('serverUrl').value=localStorage.getItem('wf-server-v180')||''}catch{}
const status=s=>$('onlineStatus').textContent=s;
function base(){let v=$('serverUrl').value.trim().replace(/\/$/,'');if(!v&&/^https?:$/.test(location.protocol))v=location.origin;if(!v)throw Error('Indtast serverens adresse.');let u=new URL(v);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw Error('Ugyldig serveradresse.');if(u.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw Error('Brug HTTPS til eksterne servere.');if(location.protocol==='https:'&&u.protocol!=='https:')throw Error('Brug HTTPS-server fra GitHub Pages.');return u.href.replace(/\/$/,'');}
async function api(path,method='GET',data){let url=base();if(server&&server!==url){token='';user='';room='';remoteWorld='';game.setPeers([]);onlineEntries=[];renderOnline();update();}server=url;
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
 try{const r=await fetch(url+'/api/'+path,{method,headers:{...(data?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{}),signal:controller.signal});
 if(server!==url||base()!==url)throw Error('Serveradressen er ændret. Prøv igen.');
 let j;try{j=await r.json();}catch{throw Error('Serveren returnerede ikke et gyldigt WorldForge-svar.');}if(!r.ok)throw Error(j?.error||'Serverfejl');return j;
 }finally{clearTimeout(timeout);}
}
function update(){for(let id of ['logout','publish'])$(id).hidden=!token;$('room').hidden=!token||!remoteWorld;$('roomInfo').hidden=!room;}
async function auth(path){try{let r=await api(path,'POST',{name:$('accountName').value.trim(),password:$('accountPass').value});token=r.token;user=r.name;$('accountPass').value='';try{localStorage.setItem('wf-server-v180',server)}catch{}update();status('Logget ind som '+user);await refresh()}catch(e){status(e.message)}}
$('register').onclick=()=>auth('register');$('login').onclick=()=>auth('login');$('logout').onclick=async()=>{try{await api('logout','POST',{})}catch{}token='';user='';room='';remoteWorld='';game.setPeers([]);update();status('Logget ud.');};
$('publish').onclick=async()=>{try{let w=game.getWorld();if(w.schema===2)throw Error('Publicering af nye terrænverdener kræver en opdateret community-server. Gem eller eksportér lokalt.');let j=await api('worlds','POST',{world:w});status('Verden publiceret. ID: '+j.id);await refresh()}catch(e){status(e.message)}};
function renderOnline(){
 const list=$('onlineWorlds');list.replaceChildren();const q=window.WFMenu.worldSearch($('onlineSearch').value),sort=$('onlineSort').value;
 const worlds=onlineEntries.filter(w=>!q||window.WFMenu.worldSearch(w.name+' '+w.author).includes(q));
 if(sort==='name')worlds.sort((a,b)=>String(a.name).localeCompare(String(b.name),'da-DK'));else if(sort==='likes')worlds.sort((a,b)=>(Number(b.likes)||0)-(Number(a.likes)||0));
 $('onlineCount').textContent=worlds.length+' / '+onlineEntries.length+' online verdener vist';
 if(!worlds.length)list.textContent=onlineEntries.length?'Ingen onlineverdener matcher søgningen.':'Ingen publicerede verdener indlæst.';
 for(const w of worlds)game.card(list,w.name,`Af ${w.author} · ${w.likes} likes`,'🌐',[['Spil',async()=>{try{let d=await api('worlds/'+w.id);if(!game.loadWorld(d.world,w.id))return;room='';game.setPeers([]);remoteWorld=w.id;update()}catch(e){status(e.message)}}],['Like',async()=>{try{await api('worlds/'+w.id+'/like','POST',{});await refresh()}catch(e){status(e.message)}}]]);
}
async function refresh(){try{const j=await api('worlds');onlineEntries=Array.isArray(j.worlds)?j.worlds.filter(w=>w&&typeof w.id==='string'&&typeof w.name==='string'):[];renderOnline();status(token?'Logget ind som '+user+' · '+onlineEntries.length+' online verdener':onlineEntries.length+' online verdener · log ind for at dele og like.');}catch(e){onlineEntries=[];renderOnline();status('Server ikke tilgængelig: '+e.message);}}
$('onlineSearch').oninput=renderOnline;$('onlineSort').onchange=renderOnline;
$('refreshOnline').onclick=refresh;
$('room').onclick=()=>{if(room){room='';game.setPeers([]);$('room').textContent='Spil med andre';update();return;}if(!remoteWorld||!token)return;room=remoteWorld;$('room').textContent='Forlad fællesrum';$('roomInfo').textContent='Forbinder til fællesrum…';update();};
for(const id of ['build','hub','restart','resume','play'])$(id).addEventListener('click',()=>{if(id!=='restart'){room='';remoteWorld='';game.setPeers([]);$('room').textContent='Spil med andre';update();}});
setInterval(async()=>{if(!room||busy)return;let p=game.getPosition();if(!p){game.setPeers([]);return}busy=true;let active=room;try{let r=await api('rooms/'+active,'POST',p);if(room===active){game.setPeers(r.peers);$('roomInfo').textContent=`Fællesrum · ${r.peers.length+1} spillere`;}}catch(e){$('roomInfo').textContent='Forbindelse afbrudt';game.setPeers([])}finally{busy=false}},400);
update();
})();
