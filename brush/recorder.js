const Capture=(()=>{
 const AC=window.AudioContext||window.webkitAudioContext;
 const Recogniser=window.SpeechRecognition||window.webkitSpeechRecognition;
 async function decode(file){
  if(!file.size||file.size>32*1024*1024)throw Error('Choose an audio clip under 32 MB.');
  const bytes=await file.arrayBuffer();
  const raw=BrushSound.readPCM(bytes);
  if(raw)return raw;
  if(!AC)throw Error('Try a 16-bit PCM WAV file in this browser.');
  const context=new AC();
  try{
   const clip=await new Promise((ok,fail)=>context.decodeAudioData(bytes,ok,fail));
   const rate=clip.sampleRate,len=Math.min(20*rate,clip.length);
   const pcm=new Float32Array(len);
   for(let i=0;i<clip.numberOfChannels;i++){
    const channel=clip.getChannelData(i);
    for(let j=0;j<len;j++)pcm[j]+=channel[j]/clip.numberOfChannels;
   }
   return {pcm,rate,clipped:clip.length>len};
  }catch{throw Error('Could not read that audio. Try WAV, M4A or MP3.')}
  finally{context.close().catch(()=>{})}
 }
 const worklet=`class VoiceTake extends AudioWorkletProcessor {
 constructor(){super();this.samples=new Float32Array(1024);this.pos=0}
 process(inputs){
  const input=inputs[0][0];
  if(input)for(let i=0;i<input.length;i++){
   this.samples[this.pos++]=input[i];
   if(this.pos===this.samples.length){this.port.postMessage(this.samples);this.pos=0}
  }
  return true;
 }
}
registerProcessor('voice-take',VoiceTake);`;
 function begin({dictate,ready,chunk,partial,done,fail}){
  let stream,ctx,input,processor,output,rec,timer,watchdog,finalWait;
  let stopped=false,finished=false,transcript='',spokenError=false,recEnded=true;
  let buffer,rate,size=0;
  function disconnect(){
   clearTimeout(timer);clearTimeout(watchdog);
   if(processor){if(processor.port)processor.port.onmessage=null;else processor.onaudioprocess=null}
   for(const obj of [processor,input,output]){try{obj?.disconnect()}catch{}}
   stream?.getTracks().forEach(t=>t.stop());
   if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
  }
  function abort(){
   if(finished)return;
   stopped=finished=true;clearTimeout(finalWait);disconnect();
   try{rec?.abort()}catch{}
  }
  function finish(){
   if(finished)return;
   finished=true;clearTimeout(finalWait);
   if(!recEnded)try{rec?.abort()}catch{}
   if(!size){fail('No audio reached the brush. Import a voice memo or try again.');return}
   done({pcm:buffer.slice(0,size),rate,transcript:spokenError?'':transcript,clipped:size===buffer.length});
  }
  function stop(){
   if(stopped)return;
   stopped=true;disconnect();
   if(!recEnded){
    finalWait=setTimeout(finish,1600);
    try{rec.stop()}catch{finish()}
   }else finish();
  }
  function got(samples){
   if(stopped||!samples?.length)return;
   const n=Math.min(samples.length,buffer.length-size);
   buffer.set(samples.subarray(0,n),size);size+=n;
   let p=0;for(let i=0;i<n;i++)p+=samples[i]**2;
   chunk(Math.sqrt(p/n),size/rate);
   if(size===buffer.length)stop();
  }
  function recognise(){
   if(!dictate||!Recogniser)return;
   try{
    rec=new Recogniser();rec.lang='en-AU';rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=1;
    rec.onresult=e=>{
     if(finished)return;
     const words=[];
     for(let i=0;i<e.results.length;i++)words.push(e.results[i][0].transcript);
     transcript=words.join(' ').trim();
     if(transcript)partial(transcript);
    };
    rec.onerror=e=>{if(!stopped&&!transcript)spokenError=true};
    rec.onend=()=>{recEnded=true;if(stopped&&!finished)finish()};
    recEnded=false;rec.start();
   }catch{recEnded=true;spokenError=true}
  }
  async function init(){
   if(!AC||!navigator.mediaDevices?.getUserMedia)throw Error('Mic access is unavailable here. Use Import to open a voice memo.');
   ctx=new AC();
   const resumed=ctx.resume().catch(()=>{});
   watchdog=setTimeout(()=>{if(!stopped){abort();fail('Mic access timed out. Check permission or import audio.')}},25000);
   stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,autoGainControl:false,echoCancellation:false,noiseSuppression:false}});
   if(stopped){stream.getTracks().forEach(t=>t.stop());return}
   await resumed;
   if(stopped)return;
   rate=ctx.sampleRate;buffer=new Float32Array(rate*20);
   input=ctx.createMediaStreamSource(stream);
   output=ctx.createGain();output.gain.value=0;
   if(ctx.audioWorklet&&window.AudioWorkletNode){
    const url=URL.createObjectURL(new Blob([worklet],{type:'text/javascript'}));
    try{
     await ctx.audioWorklet.addModule(url);
     if(stopped)return;
     processor=new AudioWorkletNode(ctx,'voice-take',{channelCount:1,channelCountMode:'explicit'});
     processor.port.onmessage=e=>got(e.data);
    }catch{processor=null}finally{URL.revokeObjectURL(url)}
   }
   if(stopped)return;
   if(!processor){
    if(!ctx.createScriptProcessor)throw Error('Audio capture is unavailable. Import a voice memo instead.');
    processor=ctx.createScriptProcessor(1024,1,1);
    processor.onaudioprocess=e=>got(e.inputBuffer.getChannelData(0));
   }
   input.connect(processor);processor.connect(output);output.connect(ctx.destination);
   clearTimeout(watchdog);timer=setTimeout(stop,20200);
   stream.getAudioTracks()[0].onended=stop;
   ready();recognise();
  }
  init().catch(e=>{
   if(stopped)return;
   abort();
   fail(e.name==='NotAllowedError'||e.name==='SecurityError'?'Mic access was blocked. Import a memo or allow microphone access in a browser.':e.name==='Error'?e.message:'No usable microphone. Check access or import a short audio clip.');
  });
  return {abort,stop};
 }
 return {begin,decode,hasSpeech:!!Recogniser};
})();
