/* Voice Brush • local, self-contained message cards and canvas recordings. */
const Dispatch=(()=>{
  const $=key=>document.getElementById('ds-'+key);
  const attr=(e,k,v)=>e.setAttribute(k,String(v));
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const readURI=blob=>new Promise((ok,no)=>{
    const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(Error('Cannot read this take.'));r.readAsDataURL(blob);
  });
  const sleep=n=>new Promise(ok=>setTimeout(ok,n));
  const AC=window.AudioContext||window.webkitAudioContext;
  let api,job=null,result=null,videoURL='',ready=false,include=true;
  function status(s,warn=false){$('status').textContent=s;attr($('status'),'data-alert',warn)}
  function mimeTypes(sound){
    if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream||sound&&!AC)return [];
    // Let the encoder select an AVC profile suitable for the chosen frame size.
    const choices=['video/mp4',sound?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8','video/webm'];
    return choices.filter(m=>{try{return !MediaRecorder.isTypeSupported||MediaRecorder.isTypeSupported(m)}catch{return false}});
  }
  // Stringified for the recipient. Only controlled artwork and the optional take travel.
  function playCard(timings,duration){
    const $=s=>document.getElementById(s);
    const host=$('art'),play=$('go'),scrub=$('seek'),audio=$('voice');
    let t=0,playing=false,frame=0,clock=0,stamp=0,id=0,silent=!audio,sync=false;
    const draw=Animate.mount(host,host.querySelector('svg').outerHTML,timings);
    const show=v=>{
      t=Math.max(0,Math.min(duration,v));draw(t);scrub.value=t;
      $('tick').textContent=t.toFixed(1)+' / '+duration.toFixed(1)+' s';
    };
    const stop=()=>{
      id++;playing=false;cancelAnimationFrame(frame);if(audio)audio.pause();
      play.textContent=t>=duration?'Replay':t?'Resume':'Play';
    };
    function loop(){
      if(!playing)return;
      const now=performance.now();
      if(sync&&!audio.ended){clock=audio.currentTime;stamp=now}
      show(clock+(now-stamp)/1000);
      if(t>=duration)stop();else frame=requestAnimationFrame(loop);
    }
    async function start(){
      if(playing){stop();return}
      if(t>=duration-.01)show(0);
      const op=++id;
      playing=true;play.textContent='Pause';sync=false;
      if(!silent&&(!Number.isFinite(audio.duration)||t<audio.duration)){
        try{audio.currentTime=t;await audio.play();if(op===id)sync=true}
        catch{
          if(op!==id)return;
          silent=true;$('alert').textContent='Sound unavailable in this viewer. Open the file in a browser for audio.';
        }
      }
      if(op!==id)return;
      clock=t;stamp=performance.now();loop();
    }
    let resume=false;
    scrub.oninput=()=>{if(playing){resume=true;stop()}show(+scrub.value);play.textContent=t>=duration?'Replay':t?'Resume':'Play'};
    scrub.onchange=()=>{if(resume){resume=false;if(t<duration)start()}};
    play.onclick=start;
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    if(audio)audio.onended=()=>{sync=false;clock=audio.duration||t;stamp=performance.now()};
    $('player').hidden=false;draw(duration);
  }
  async function card(s){
    const uri=s.voice?await readURI(new Blob([s.audio],{type:'audio/wav'})):'';
    const runtime=Animate.serialize()+'\n('+playCard.toString()+')('+JSON.stringify(s.timings)+','+s.duration+');';
    const to=esc(s.to),from=esc(s.from),caption=esc(s.caption);
    const page=`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${from?'A message from '+from:to?'A message for '+to:'Voice Brush'}</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#f5f6fa;background:#07080d;font:16px/1.4 -apple-system,BlinkMacSystemFont,Arial,sans-serif;min-height:100vh;min-height:100svh;display:grid;place-items:center;color-scheme:dark}
main{min-width:0;width:min(100%,1080px);padding:clamp(14px,3vw,38px);text-align:center;overflow-wrap:anywhere}p{margin:0}header{font-size:clamp(16px,3vw,26px);font-weight:580;color:#d5ff70;letter-spacing:-.025em}
#art{margin:10px auto;display:grid;place-items:center}#art>svg{display:block;width:100%;height:auto;max-height:54vh;max-height:max(120px,54svh)}
.note{font-size:clamp(16px,3.5vw,25px);max-width:42ch;margin:12px auto 0;text-wrap:balance;letter-spacing:-.02em}
.sig{color:#c0c1ce;margin:8px 0;font-size:clamp(15px,2.6vw,20px)}
#player{display:flex;gap:14px;align-items:center;margin:22px auto 0;max-width:570px}#player[hidden]{display:none}
button{background:#d5ff70;color:#121704;border:none;border-radius:25px;min-height:46px;padding:0 19px;font-family:inherit;font-size:15px;font-weight:640;cursor:pointer}
input{flex:1;min-width:20px;width:100%;accent-color:#d5ff70;margin:0;cursor:pointer;height:42px}#tick,#alert{font-variant-numeric:tabular-nums;color:#bec0cb;font-size:13px;white-space:nowrap}
#alert{white-space:normal}#alert:not(:empty){margin-top:10px}
@media(max-height:560px){#art>svg{max-height:max(100px,100svh - 203px)}main{padding:12px}#player{margin-top:12px}.note{font-size:16px}}
@media(max-width:360px){#player{gap:8px}#tick{font-size:12px}button{padding:0 12px}}
</style></head><body><main>
${to?'<header>For '+to+'</header>':''}
<div id="art" role="img" aria-label="${esc(s.text)}">${s.svg}</div>
${caption?'<p class="note">'+caption+'</p>':''}${from?'<p class="sig">— '+from+'</p>':''}
${uri?'<audio id="voice" preload="auto" src="'+uri+'"></audio>':''}
<div hidden id="player"><button id="go">Play</button><input aria-label="Message position" id="seek" type="range" min="0" max="${s.duration}" value="0" step=".001"><span id="tick">0.0 / ${s.duration.toFixed(1)} s</span></div>
<p role="status" id="alert"></p>
<noscript>${uri?'Open this file in a browser to play the animation and voice.':'Open this file in a browser to play the animation.'}</noscript>
</main><script>${runtime}<\/script></body></html>`;
    return {blob:new Blob([page],{type:'text/html;charset=utf-8'}),ext:'html',page};
  }
  // Preserve the drawing's aspect ratio, fitting the note and names outside the artwork.
  function painter(canvas,aspect,s){
    const decorated=!!(s.to||s.from||s.caption);
    const [w,h]=aspect<.83?[900,1280]:aspect>1.7?[1280,decorated?900:720]:[1080,1080];
    canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d',{alpha:false});
    const font=(size,weight=500)=>{c.font=weight+' '+size+'px -apple-system,BlinkMacSystemFont,Arial,sans-serif'};
    const lines=[];let row='';font(38);
    for(const word of s.caption.split(/\s+/)){
      if(row&&c.measureText(row+' '+word).width>w-112){lines.push(row);row=''}
      for(const char of Array.from((row?' ':'')+word)){
        if(c.measureText(row+char).width>w-100){lines.push(row);row=''}
        row+=char;
      }
    }
    if(row)lines.push(row);
    const y=s.to?116:30,end=h-(s.from?100:30)-(lines.length?lines.length*49+16:0);
    const aw=Math.min(w-52,(end-y)*aspect),ah=aw/aspect;
    function text(str,py,fill,size,weight){
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=fill;font(size,weight);
      c.fillText(str,w/2,py,w-86);
    }
    return img=>{
      c.fillStyle='#07080d';c.fillRect(0,0,w,h);
      c.drawImage(img,(w-aw)/2,y+(end-y-ah)/2,aw,ah);
      if(s.to)text('For '+s.to,70,'#d5ff70',42,600);
      lines.forEach((ln,i)=>text(ln,end+40+49*i,'#f5f6fa',38,500));
      if(s.from)text('— '+s.from,h-59,'#c3c5d0',34,500);
    };
  }
  async function movie(s,task,formats){
    let ctx,stream,rec,source,canvas,host;
    const chunks=[];
    const alive=()=>{
      if(document.hidden||$('preview').closest('[hidden]'))task.cancelled=true;
      if(task.cancelled)throw Error('Video cancelled.');
    };
    try{
      if(s.voice){
        ctx=new AC();await Promise.race([ctx.resume(),sleep(2200)]);
        if(ctx.state!=='running')throw Error('Audio recording is blocked. Try making a card.');
      }
      alive();
      host=document.createElement('div');
      host.style.cssText='position:fixed;left:-20000px;top:0;width:1280px;height:1080px;visibility:hidden;pointer-events:none';
      host.setAttribute('aria-hidden','true');document.body.append(host);
      const draw=Animate.mount(host,s.svg,s.timings),root=host.querySelector('svg'),box=root.viewBox.baseVal;
      if(!box.width||!box.height)throw Error('Could not size the lettering.');
      const aspect=box.width/box.height;
      canvas=document.createElement('canvas');
      const paint=painter(canvas,aspect,s),serial=new XMLSerializer();
      attr(root,'width',Math.round(1280*Math.min(1,aspect)));attr(root,'height',Math.round(1280/Math.max(1,aspect)));
      async function render(t){
        alive();draw(t);
        const img=new Image();
        const xml=serial.serializeToString(root);
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
        await img.decode();alive();paint(img);
      }
      await render(0);
      stream=canvas.captureStream(24);
      if(s.voice){
        const dest=ctx.createMediaStreamDestination();
        const decoded=await ctx.decodeAudioData(await s.audio.arrayBuffer());
        // Pad through the final visual hold so audio encoders flush even a
        // last syllable ending right at the end of the original take.
        const padded=ctx.createBuffer(decoded.numberOfChannels,Math.max(decoded.length,Math.ceil(s.duration*decoded.sampleRate))+Math.ceil(.4*decoded.sampleRate),decoded.sampleRate);
        for(let i=0;i<decoded.numberOfChannels;i++)padded.copyToChannel(decoded.getChannelData(i),i);
        source=ctx.createBufferSource();source.buffer=padded;source.connect(dest);
        const track=dest.stream.getAudioTracks()[0];
        if(!track)throw Error('No recording track. Try making a card.');
        stream.addTrack(track);
      }
      alive();
      for(const mimeType of formats){
        try{rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5300000});task.mime=mimeType;break}catch{}
      }
      if(!rec)throw Error('Video is unavailable in this browser. Make a card instead.');
      let failed=false,started=false,stopped=false;
      rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
      rec.onerror=()=>{failed=true};
      rec.onstart=()=>{started=true};
      rec.onstop=()=>{stopped=true};
      rec.start();
      const request=performance.now();
      while(!started&&!failed&&performance.now()-request<240){
        alive();await sleep(24);
        canvas.getContext('2d').fillRect(0,0,1,1);
      }
      if(failed||rec.state==='inactive')throw Error('Video recording was blocked.');
      const now=()=>ctx?ctx.currentTime:performance.now()/1000,origin=now();
      if(source)source.start(origin);
      const finish=Math.max(s.duration,source?.buffer.duration||0);
      let frames=0,last=-1,shown=-1;
      while(true){
        const t=now()-origin;
        if(failed||stopped||performance.now()-request>1000*finish+9000)throw Error('Video recording was interrupted.');
        alive();if(t>=finish)break;
        if(t-last<1/24){await sleep(9);continue}
        last=t;
        await render(t);frames++;
        const pct=Math.floor(20*t/finish)*5;
        if(pct!==shown){shown=pct;status('Making video · '+pct+'%')}
      }
      if(frames<2)throw Error('This device could not keep up with the animation.');
      await render(finish);await sleep(165);alive();
      rec.stop();
      const end=performance.now();
      while(!stopped&&!failed&&performance.now()-end<5000){alive();await sleep(30)}
      alive();
      if(!stopped||failed||!chunks.length)throw Error('The video did not finish.');
      const mime=(chunks[0].type||rec.mimeType).split(';')[0].toLowerCase();
      if(!['video/mp4','video/webm'].includes(mime))throw Error('Unknown video type.');
      return {blob:new Blob(chunks,{type:mime}),ext:mime==='video/mp4'?'mp4':'webm'};
    }finally{
      try{if(rec&&rec.state!=='inactive')rec.stop()}catch{}
      try{source?.stop()}catch{}
      stream?.getTracks().forEach(t=>t.stop());ctx?.close().catch(()=>{});
      host?.remove();if(canvas)canvas.width=1;
    }
  }
  function release(){
    $('content').replaceChildren();if(videoURL)URL.revokeObjectURL(videoURL);
    videoURL='';result=null;
  }
  function open(data,s){
    release();
    const fileName='Voice-Brush.'+data.ext;
    result={...data,fileName};
    let share=false;
    if(navigator.share&&navigator.canShare&&window.File){
      try{
        result.file=new File([data.blob],fileName,{type:data.blob.type.split(';')[0]});
        share=navigator.canShare({files:[result.file]});
      }catch{}
    }
    $('title').textContent=(data.page?'Card':data.ext.toUpperCase())+' · '+(s.voice?'With sound':'Silent');
    $('save').textContent='Save '+data.ext.toUpperCase();
    $('share').hidden=!share;
    if(data.page){
      const frame=document.createElement('iframe');
      frame.title='Recipient preview';frame.setAttribute('sandbox','allow-scripts');frame.srcdoc=data.page;
      $('content').append(frame);
    }else{
      const video=document.createElement('video');video.controls=true;video.playsInline=true;video.preload='auto';
      videoURL=URL.createObjectURL(data.blob);video.src=videoURL;
      video.onerror=()=>{$('info').textContent='Video preview unavailable. Try a replay card.'};
      $('content').append(video);
    }
    $('info').textContent=(data.page?'Open the HTML in a browser for replay. Some message apps only show the still.':'Play the clip here to check it before sending.')+
      (share?'':' Save the file and attach it in Messages.');
    $('preview').showModal();
  }
  async function prepare(video){
    if(job)return;
    const task={cancelled:false};
    try{
      api.pause?.();
      const s={...api.snapshot(),to:$('to').value.trim(),from:$('from').value.trim(),caption:$('line').value.trim()};
      if(!s.text?.trim()||!s.svg||!s.timings?.length||!(s.duration>0))throw Error('Add some lettering first.');
      s.duration=Number(s.duration);
      s.voice=!!s.audio&&$('sound').checked;
      s.timings=s.timings.map(({start,end})=>({start:Number(start),end:Number(end)}));
      job=task;
      for(const id of ['to','from','line','sound'])$(id).disabled=true;
      $('card').hidden=$('clip').hidden=true;$('cancel').hidden=false;
      status(video?'Keep this tab open while the video renders.':'Building your message…');
      let built;
      if(!video)built=await card(s);
      else {
        const formats=mimeTypes(s.voice),webm=formats.filter(m=>m.startsWith('video/webm'));
        try{built=await movie(s,task,formats)}
        catch(err){
          if(task.cancelled||task.mime!=='video/mp4'||!webm.length)throw err;
          status('MP4 unavailable. Retrying as WebM…');
          built=await movie(s,task,webm);
        }
      }
      if($('preview').closest('[hidden]'))task.cancelled=true;
      if(!task.cancelled)open(built,s);
    }catch(err){
      task.error=video?'Video unavailable here. Make a replay card instead.':err.message||'Could not make a card.';
    }finally{
      job=null;
      for(const id of ['to','from','line'])$(id).disabled=false;
      $('card').hidden=$('clip').hidden=false;$('cancel').hidden=true;
      refresh();
      if(task.error&&!task.cancelled)status(task.error,true);
      if(task.cancelled)status('Export cancelled. Your artwork is unchanged.');
    }
  }
  function refresh(){
    if(!ready||job)return;
    let snap;try{snap=api.snapshot()}catch{}
    const valid=!!(snap?.text?.trim()&&snap?.svg&&snap?.timings?.length);
    $('sound').disabled=!snap?.audio;
    $('sound').checked=!!snap?.audio&&include;
    $('length').textContent=valid?snap.font+' · '+Number(snap.duration).toFixed(1)+' s':'';
    const voice=!!snap?.audio&&$('sound').checked,video=!!mimeTypes(voice).length;
    $('privacy').textContent=!snap?.audio?'Silent animation. Record or import audio in the studio to add sound.':
      voice?'The full take travels with the file. Anyone who receives it can play it.':'Only the animation and words travel with the file.';
    $('card').disabled=!valid;$('clip').disabled=!valid||!video;
    status(!valid?'Add some lettering in the studio.':video?'Preview before sharing. Cards replay in a browser. Videos attach directly to messages.':'This browser can make an HTML card. Video recording is unavailable.');
  }
  function init(parent){
    api=parent;if(ready)return;ready=true;
    $('sound').onchange=()=>{include=$('sound').checked;refresh()};
    $('card').onclick=()=>prepare(false);$('clip').onclick=()=>prepare(true);
    $('cancel').onclick=()=>{if(job)job.cancelled=true};
    $('close').onclick=()=>$('preview').close();
    $('preview').onclose=()=>{if(!$('preview').open)release()};
    $('save').onclick=()=>{if(result)api.download(result.blob,result.fileName)};
    $('share').onclick=async()=>{
      if(!result?.file)return;
      $('content').querySelector('video')?.pause();
      try{await navigator.share({files:[result.file]})}
      catch(e){if(e.name!=='AbortError')$('info').textContent='Sharing unavailable. Save the file and attach it manually.'}
    };
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&job)job.cancelled=true});
    refresh();
  }
  return {init,refresh};
})();
