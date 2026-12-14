// Full-length import, capture and local cue windows. No network, mic or private assets.
const assert=require('node:assert/strict');
const vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
const sound=require('../brush/sound.js');
const code=fs.readFileSync(path.join(__dirname,'../brush/recorder.js'),'utf8');
function capture(window={},navigator={}){
 return vm.runInNewContext(code+'\nCapture',{window,navigator,BrushSound:sound,setTimeout,clearTimeout});
}
function tone(seconds,rate=8000){
 const samples=new Float32Array(seconds*rate);
 for(let i=0;i<samples.length;i++){
  const t=i/rate;
  if(t<8||t>=12)samples[i]=.3*Math.sin(Math.PI*t*440);
 }
 return samples;
}
(async()=>{
 const file=new Blob([sound.wav(tone(31,48000),48000)],{type:'audio/wav'});
 const native=sound.readPCM(await file.arrayBuffer());
 assert.equal(native.rate,48000);
 assert.equal(native.pcm.length,31*48000);
 const decoded=await capture().decode(file);
 assert.strictEqual(decoded.blob,file);
 assert.equal(decoded.clipped,false);
 assert.equal(decoded.rate,24000);
 assert.equal(decoded.pcm.length,31*decoded.rate);
 assert(decoded.pcm.at(-5)<-.01);
 const data=sound.analyse(decoded.pcm,decoded.rate);
 assert.equal(data.duration,31);
 assert(Math.abs(data.mid-220)<3);
 assert(data.active.at(-1).at>30.9);
 assert.strictEqual(sound.section(data,0,31),data);
 const passage=sound.section(data,7,14);
 assert.equal(passage.duration,7);
 assert.equal(passage.pauses.length,1);
 assert(Math.abs(passage.pauses[0].at-3)<.05);
 assert(Math.abs(passage.pauses[0].where-1/3)<.05);
 for(const [a,b] of [[8.2,11.9],[13.8,19],[29,31],[30.95,31],[30.999,31]]){
  const cue=sound.section(data,a,b);
  assert.equal(cue.duration,b-a);
  assert(cue.active.length>0);
  assert(cue.active.every((x,i)=>x.at>=0&&x.at<cue.duration&&(!i||x.at>cue.active[i-1].at)));
  assert(cue.peaks.every(t=>t>=0&&t<cue.duration));
  assert(cue.pauses.every(x=>x.at>=0&&x.at<cue.duration));
  if(a===8.2)assert(cue.active.every(f=>!f.hz&&!f.level));
  const words='FIRST LAST',anchors=sound.heldFinish(cue,words);
  const mapping=sound.project(cue,words,1,undefined,anchors);
  assert.equal(mapping.length,9);
  assert(mapping.every(v=>Object.values(v).every(Number.isFinite)&&v.at>=0&&v.at<cue.duration));
 }
 assert.throws(()=>sound.section(data,5,3),/duration/);
 const long=sound.analyse(tone(600),8000);
 assert.equal(long.duration,600);
 assert(long.active.at(-1).at>599.9);
 assert(Math.abs(sound.section(long,598,600).active.at(-1).at-2)<.1);
 await assert.rejects(capture().decode({size:80*1024*1024+1}),/80 MB/);
 await assert.rejects(capture().decode(new Blob([sound.wav(tone(601),8000)])),/10 minutes/);

 // Simulate a compressed stereo track decoded at the requested analysis rate.
 let length=35;
 class Offline{
  constructor(channels,frames,rate){assert.equal(rate,24000);this.rate=rate}
  decodeAudioData(bytes,ok){
   const frames=this.rate*length;
   ok({sampleRate:this.rate,duration:length,length:frames,numberOfChannels:2,
    getChannelData:i=>new Float32Array(frames).fill(i?-.5:1)});
  }
 }
 const reader=capture({OfflineAudioContext:Offline});
 const track=new Blob(['mock compressed file'],{type:'audio/mpeg'});
 const music=await reader.decode(track);
 assert.strictEqual(music.blob,track);
 assert.equal(music.pcm.length,35*24000);
 assert.equal(music.pcm.at(-1),.25);
 length=601;
 await assert.rejects(reader.decode(track),/10 minutes/);

 // Simulate microphone callbacks spanning the old limit and a partial last page.
 let node,ended=false,result,last;
 const stream={getTracks:()=>[{stop(){ended=true}}],getAudioTracks:()=>[{}]};
 class Mic{
  constructor(){this.sampleRate=44100}
  resume(){return Promise.resolve()}
  createMediaStreamSource(){return {connect(){}}}
  createGain(){return {gain:{},connect(){}}}
  createScriptProcessor(){return node={connect(){}}}
  close(){return Promise.resolve()}
 }
 const mic=capture({AudioContext:Mic},{mediaDevices:{getUserMedia:async()=>stream}});
 let session;
 await new Promise((resolve,reject)=>{
  session=mic.begin({ready:resolve,chunk:(rms,t)=>last=t,fail:reject,done:v=>result=v});
 });
 const slice=new Float32Array(1024).fill(.5);
 for(let i=0;i<930;i++)node.onaudioprocess({inputBuffer:{getChannelData:()=>slice}});
 session.stop();
 assert(ended);
 assert(last>21);
 assert.equal(result.rate,22050);
 assert.equal(result.pcm.length,930*512);
 assert.equal(result.pcm.at(-1),.5);
 assert(!result.clipped);
 console.log('PASS · full-length WAV, stereo decode, 10-minute timing, caption rests and simulated microphone');
})().catch(error=>{console.error(error);process.exitCode=1});
