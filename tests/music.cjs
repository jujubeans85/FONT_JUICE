// Run from a checkout with Node 18+. No network, microphone or audio file required.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const shell=read('index.html');
for(const [_,name] of read('brush/music.js').matchAll(/\$\('([-a-z]+)'\)/g))
 assert(shell.includes('id="mu-'+name+'"'),name);
for(const name of ['music','music-art','music-demo','music-analysis'])
 assert(shell.includes('brush/'+name+'.js'));
assert.match(shell,/data-tab="music"/);
const layer=read('brush/music-art.js');
assert.equal(layer.match(/function frame\(/g).length,1);
const indexAt=vm.runInNewContext(layer+'\nMusicArt.indexAt');
require('../brush/music-demo.js');
require('../brush/music-analysis.js');
(async()=>{
 const s=musicDemo(),data=await MusicAnalysis.analyse(s.pcm,s.rate);
 assert.equal(data.duration,34);
 assert.equal(data.channels.length,850);
 assert.equal(data.spectrum[0].length,32);
 assert.equal(data.ticks.length,17);
 assert.equal(indexAt(data,0),-1);
 assert.equal(indexAt(data,2.51),1);
 assert.equal(indexAt(data,34),16);
 const rate=16000,pulse=new Float32Array(rate*182);
 for(let i=0;i<pulse.length;i++){
  const t=(i/rate)%2-.5;
  if(t>=0&&t<.13)pulse[i]=.075*Math.sin(Math.PI*t/.13)**2*Math.sin(2*Math.PI*880*t);
 }
 const d=await MusicAnalysis.analyse(pulse,rate);
 assert.equal(d.ticks.length,91);
 d.ticks.forEach((b,i)=>assert(Math.abs(b.time-.5-2*i)<.01));
 const c=Float32Array.from({length:rate*6},(_,i)=>.4*Math.sin(2*Math.PI*261.63*i/rate));
 const song=await MusicAnalysis.analyse(c,rate);
 assert(song.ticks.every(m=>m.note==='C'));
 await assert.rejects(MusicAnalysis.analyse(new Float32Array(rate*2),rate));
 await assert.rejects(MusicAnalysis.analyse(c,rate,()=>{},()=>true),{name:'AbortError'});
 console.log('PASS · demo, pulse clock, pitch, timing, silence and cancellation');
})().catch(e=>{console.error(e);process.exitCode=1});
