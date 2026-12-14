// Run with Node 18+ from a checkout. No dependencies, microphone or external calls.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html');
const modules=[...html.matchAll(/<script defer src="([^"?]+)/g)].map(m=>m[1]);
for(const file of modules)new vm.Script(read(file),{filename:file});
for(const file of ['classic.html','brush/example.svg','brush/studio.css','brush/wall.css','brush/send.css','brush/sketch.css'])assert(read(file).length>100);
assert.equal(modules.at(-1),'brush/app.js');
assert.match(read('classic.html'),/src="working.js/);
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'duplicate control IDs');
for(const [file,prefix] of Object.entries({app:'',sketch:'sk-',wall:'wb-',send:'ds-'})){
 const src=read('brush/'+file+'.js');
 const re=file==='wall'?/\bel\('([a-z-]+)'\)/g:/\$\('([a-z-]+)'\)/g;
 for(const [,name] of src.matchAll(re)){
  if(file==='send'&&['play','go','player','seek','alert','tick','poster','voice','art'].includes(name))continue;
  assert(ids.includes(prefix+name),prefix+name+' missing in studio');
 }
}
const realm=vm.createContext({});
const evaluate=expr=>vm.runInContext(expr,realm);
for(const file of ['hand','ink','sample','sound'])evaluate(read('brush/'+file+'.js'));
const sample=Buffer.from(evaluate('SYNTHETIC'),'base64');
const sound=evaluate('BrushSound'),ink=evaluate('Ink'),hand=evaluate('Hand');
const raw=sound.readPCM(sample.buffer.slice(sample.byteOffset,sample.byteOffset+sample.byteLength));
assert.equal(raw.rate,16000);
const data=sound.analyse(raw.pcm,raw.rate);
assert(data.duration>1&&data.duration<2);
assert.throws(()=>sound.analyse(new Float32Array(8000),8000),/quiet/);
const mark={src:'crop'};
const entries={LO:mark,LOV:mark,JJ:mark};
assert.deepEqual([...hand.missing('LOV JJ LO',entries)],[]);
assert.deepEqual([...hand.missing('LO V J J',entries)],['V','J']);
const profile=sound.project(data,'JUICE J',.7);
assert.equal(profile.length,6);
assert.equal(sound.project(data,'JUICE J',0).length,0);
assert.equal(sound.project(data,'JUICE J',1,[0,0,0,0,0]).length,0);
const custom=sound.project(data,'JUICE J',1,undefined,[.14,.61]);
assert(custom[4].at<=.61&&custom[5].at>=.61);
assert.equal(ink.piece('blast','JUICE J',.82,0,'art',false,profile).trim(),read('brush/example.svg').trim(),'static preview drifted');
for(const {id} of ink.styles){
 for(const text of ["I'M GOING DOWN","AZ 019!?.,-","JUICE J"]){
  const voice=sound.project(data,text,.7);
  let box;
  for(const layer of ['art','joins','light']){
   const svg=ink.piece(id,text,.82,0,layer,true,voice);
   assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
   const viewport=svg.match(/viewBox="([^"]+)"/)[1];
   if(!box)box=viewport;
   assert.equal(viewport,box,'unregistered '+id+' '+layer);
   if(layer==='art'){
    const pos=new Set([...svg.matchAll(/data-part="glyph" data-i="(\d+)"/g)].map(m=>+m[1]));
    assert.equal(pos.size,voice.length);
   }
  }
 }
}
console.log('PASS · shell, capture timing, joined sketches, demo artwork, animation slots and wall registration');
