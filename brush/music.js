// Full songs stay separate from the voice recorder. Playback time is the only animation clock.
const Music=(()=>{
 'use strict';
 const $=id=>document.getElementById('mu-'+id);
 const audio=$('audio'),canvas=$('art'),style=$('font'),title=$('title');
 const modes=Array.from(document.querySelectorAll('[data-music]'));
 let api,current,engine,url='',mode='notes',active=false,first=true,loading=false,saving=false;
 let loadID=0,faceID=0,tiles,raf=0,last=-1,changing=false,typing=0;
 const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 const tick=()=>Math.max(0,MusicArt.indexAt(current.data,audio.currentTime));
 const pause=()=>{audio.pause();cancelAnimationFrame(raf)};
 const canSave=()=>!!current&&!loading&&!saving&&!changing;
 const clean=text=>text.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9 '.,!?-]/g,' ').replace(/\s+/g,' ').trim().slice(0,72);
 function msg(value){
  $('status').textContent=value;
  if(!current)$('wait').textContent=value;
 }
 function state(){
  const invalid=!current||loading;
  for(const key of ['prev','next','play','studio','expand'])$(key).disabled=invalid;
  $('studio').disabled=invalid||changing;
  for(let b of modes){b.disabled=invalid;b.setAttribute('aria-pressed',String(mode===b.dataset.music))}
  style.disabled=title.disabled=invalid;
  $('demo').disabled=loading;
  title.hidden=mode!=='song';
  $('hint').textContent=(mode==='song'?'Edit the title above. ':mode==='weave'?'The last seven notes overlap as you play. ':'Each mark follows the strongest pitch in a passage. ')+(style.value==='mine'?'Missing sketches use Orange chisel.':mode==='notes'?'Tap the picture to play or pause.':'');
  api.musicReady();
 }
 function paint(force=true){
  if(!engine||!active)return;
  const t=audio.currentTime,d=current.data,f=Math.floor(t*24);
  if(!force&&last===f)return;
  last=f;
  const index=MusicArt.indexAt(d,t),pos=first?Math.floor(.76*(d.ticks.length-1)):Math.max(0,index);
  const b=d.ticks[pos],next=d.ticks[pos+1]?.time??d.duration;
  const at=first?b.time+.45*(next-b.time):t;
  engine.frame(at,mode,first);
  $('count').textContent=first?d.ticks.length+' marks · '+time(Math.round(d.duration)):(index+1)+' / '+d.ticks.length+' · '+time(t);
  $('note').textContent=first?'Full circle':(index<0?'…':b.note.replace('#','♯'));
  $('prev').disabled=loading||first||index<1;
  $('next').disabled=loading||(!first&&index>=d.ticks.length-1);
 }
 function animate(){
  if(!active||audio.paused)return;
  paint(false);raf=requestAnimationFrame(animate);
 }
 function step(delta){
  if(!current||loading)return;
  pause();
  const list=current.data.ticks;
  const i=Math.min(list.length-1,Math.max(0,(first?-1:MusicArt.indexAt(current.data,audio.currentTime))+delta));
  const mark=list[i].time,end=list[i+1]?.time??current.data.duration;
  first=false;
  audio.currentTime=mark+Math.min(.65,(end-mark)*.37);
  paint();
 }
 function play(){
  if(!current||loading)return;
  if(!audio.paused){pause();return}
  if(audio.ended||audio.currentTime>=current.data.duration-.025)audio.currentTime=0;
  audio.play().catch(()=>msg('Tap play on the audio bar. If it stays silent, open the Music link in Safari.'));
 }
 function playback(){
  $('play').lastElementChild.textContent=audio.paused?'Play music':'Pause';
  if(audio.paused){cancelAnimationFrame(raf);paint();return}
  if(loading||!active){pause();return}
  first=false;cancelAnimationFrame(raf);paint();animate();
 }
 function heading(){
  return clean(title.value)||'MUSIC';
 }
 async function lettering(){
  if(!current||loading)return;
  const key=++faceID;
  changing=true;state();
  try{
   const atlas=await MusicArt.face(style.value,mode==='song'?heading():'');
   if(key!==faceID)return;
   tiles=atlas;engine.setFace(tiles);paint();
  }catch(e){
   if(key===faceID){
    style.value='loop';mode='notes';tiles={};engine.setFace(tiles);
    paint();msg('This lettering could not load. Using Slipstream.');
   }
  }finally{if(key===faceID){changing=false;state()}}
 }
 async function decode(file){
  if(!file.size||file.size>80*1024*1024)throw Error('Choose an audio file up to 80 MB.');
  const bytes=await file.arrayBuffer();
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const Live=window.AudioContext||window.webkitAudioContext;
  let ctx;
  try{
   ctx=Offline?new Offline(1,1,24000):new Live();
   const buffer=await new Promise((ok,bad)=>ctx.decodeAudioData(bytes,ok,bad));
   if(buffer.duration>600.1||buffer.duration<.95)throw new RangeError('Choose a track between 1 second and 10 minutes.');
   const pcm=new Float32Array(buffer.length);
   for(let i=0;i<buffer.numberOfChannels;i++){
    const channel=buffer.getChannelData(i);
    for(let j=0;j<pcm.length;j++)pcm[j]+=channel[j]/buffer.numberOfChannels;
   }
   return {pcm,rate:buffer.sampleRate,blob:file};
  }catch(e){throw e instanceof RangeError?e:Error('Could not open that recording. Try an MP3, WAV or M4A saved on your device.')}
  finally{if(ctx?.close)ctx.close().catch(()=>{})}
 }
 async function load(file){
  const id=++loadID;
  pause();loading=true;changing=false;faceID++;clearTimeout(typing);state();
  msg(file?'Reading audio on this device…':'Preparing a short instrumental demo…');
  try{
   await new Promise(ok=>setTimeout(ok,24));
   const raw=file?await decode(file):musicDemo();
   if(id!==loadID)return;
   const data=await MusicAnalysis.analyse(raw.pcm,raw.rate,
    n=>{if(id===loadID)msg('Drawing notes · '+Math.floor(n*100)+'%')},()=>id!==loadID);
   if(id!==loadID)return;
   const name=file?file.name.replace(/\.[^.]+$/,'').replaceAll('_',' '):'Afterglow';
   const word=clean(name)||'MUSIC';
   await MusicArt.init();
   const face=await MusicArt.face(style.value,mode==='song'?word:'');
   if(id!==loadID)return;
   const instance=MusicArt.create(data,canvas);
   instance.setFace(face);
   if(engine)engine.release();
   engine=instance;tiles=face;
   current={data,name,pcm:raw.pcm,rate:raw.rate};
   first=true;last=-1;
   $('name').textContent=name+(file?'':' · Demo');
   title.value=word;
   const old=url;url=URL.createObjectURL(raw.blob);
   audio.src=url;audio.load();
   if(old)URL.revokeObjectURL(old);
   $('wait').hidden=true;canvas.hidden=false;
   msg(data.ticks.length+' marks ready. Press play to start.');
  }catch(e){
   if(id===loadID)msg((e.message||'Could not draw this track.')+(current?' The previous track is still loaded.':' Choose another track or load the demo.'));
  }finally{
   if(id===loadID){loading=false;state();paint()}
  }
 }
 function expand(on){
  document.body.classList.toggle('mu-zoom',on);
  $('expand').setAttribute('aria-pressed',String(on));
  $('expand').setAttribute('aria-label',on?'Exit full view':'Expand music artwork');
 }
 function passage(){
  if(!canSave())return;
  pause();
  const {data,rate,pcm}=current;
  const start=Math.min(Math.max(0,audio.currentTime),Math.max(0,data.duration-12));
  const end=Math.min(data.duration,start+12);
  const marks=data.ticks.filter((b,i)=>b.time<end&&(data.ticks[i+1]?.time??data.duration)>start);
  const text=mode==='song'?heading():marks.map(b=>b.note[0]).join('')||data.ticks[tick()].note[0];
  try{api.musicTake(text,style.value,{rate,pcm:pcm.slice(Math.floor(start*rate),Math.floor(end*rate))})}
  catch(e){msg('Try a louder passage. '+e.message)}
 }
 async function save(){
  if(!canSave())return;
  pause();saving=true;state();
  let image,output;
  try{
   const pos=first?Math.floor(.76*(current.data.ticks.length-1)):tick();
   const list=current.data.ticks;
   const mark=list[pos].time;
   const t=first?mark+.45*((list[pos+1]?.time??current.data.duration)-mark):audio.currentTime;
   const filename=(heading().slice(0,36).replace(/[^A-Z0-9]+/g,'-')||'Music')+'-'+(first?'cover':Math.round(100*t)) +'.png';
   output=document.createElement('canvas');
   output.width=output.height=3000;
   image=MusicArt.create(current.data,output);
   image.setFace(tiles);image.frame(t,mode,first);
   const blob=await new Promise((ok,no)=>output.toBlob(file=>file?ok(file):no(Error('PNG unavailable.')),'image/png'));
   api.download(blob,filename);api.notify('PNG ready · 3000 × 3000');
  }catch{
   const file=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
   if(file){api.download(file,'Music-frame.png');api.notify('Saved at screen resolution.')}
   else api.notify('No image available. Try saving in Safari.');
  }finally{
   image?.release();if(output)output.width=output.height=1;
   saving=false;state();
  }
 }
 function init(){
  style.innerHTML=document.getElementById('font-choice').innerHTML;
  style.value='loop';
  style.onchange=lettering;
  $('import').onclick=()=>$('file').click();
  $('file').onchange=e=>{let f=e.target.files[0];e.target.value='';if(f)load(f)};
  $('demo').onclick=()=>load(null);
  $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
  $('play').onclick=canvas.onclick=play;
  $('studio').onclick=passage;
  $('expand').onclick=()=>expand(!document.body.classList.contains('mu-zoom'));
  title.oninput=()=>{changing=true;state();clearTimeout(typing);typing=setTimeout(lettering,140)};
  for(let button of modes)button.onclick=()=>{mode=button.dataset.music;lettering()};
  audio.onplay=playback;audio.onpause=playback;audio.onended=playback;
  audio.onseeking=audio.onseeked=()=>{if(!loading&&current&&(audio.currentTime>.001||!first)){first=false;paint()}};
  audio.ontimeupdate=()=>{if(active&&!first)paint(false)};
  audio.onerror=()=>{if(current&&!loading)msg('Playback failed. Try a locally saved MP3, M4A or WAV.')};
  document.addEventListener('keydown',e=>{
   if(!active)return;
   if(e.key==='Escape')expand(false);
   if(e.key===' '&&e.target===document.body){e.preventDefault();play()}
  });
  window.addEventListener('pagehide',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  const panel=document.getElementById('music-panel');
  panel.ondragover=e=>e.preventDefault();
  panel.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files[0])load(e.dataTransfer.files[0])};
 }
 function enter(bridge){
  active=true;
  if(!api){api=bridge;init()}
  if(!current&&!loading)load(null);
  else if(!loading)lettering();
 }
 function leave(){active=false;pause();expand(false)}
 return {enter,leave,canSave,save};
})();
