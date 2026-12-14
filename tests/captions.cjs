const assert=require('node:assert/strict');
const C=require('../brush/captions.js');
const long='Between the notes… a quiet morning\n'.repeat(560).trim();
const rows=C.score(long,182);
assert(rows.length>559);
assert.equal(rows.at(-1).end,182);
assert.equal(rows.map(r=>r.text).join('').replace(/\s/g,''),long.replace(/\s/g,''));
for(let i=0;i<rows.length;i++){
 assert.equal(C.at(rows,rows[i].start),i);
 assert(rows[i].end>rows[i].start);
 if(i)assert.equal(rows[i-1].end,rows[i].start);
}
assert.equal(C.parse(C.srt(rows),182).rows.length,rows.length);
const file='WEBVTT\n\n00:01.120 --> 00:06.450 align:start\nHello &amp; <i>you</i>\n\n2\n00:09.000 --> 00:15.000\nThe end';
const cues=C.parse(file,20).rows;
assert.equal(cues[0].text,'Hello & you');
assert.equal(cues[0].start,1.12);
assert.equal(C.active(cues[0],7,20),false);
assert.equal(C.at(cues,9),1);
assert.throws(()=>C.parse(file,10),/past/);
assert.throws(()=>C.parse(file.replace('09.000','04.000'),20),/overlaps/);
assert.throws(()=>C.parse('a'.repeat(30001)),/30,000/);
assert.equal(C.score('ONE\nTWO',12)[1].start,6);
assert.equal(C.score('A'.repeat(30000),600).map(r=>r.text).join('').length,30000);
const song=C.notes('A'.repeat(91),Array.from({length:91},(_,i)=>.5+2*i),182);
assert.equal(song.length,13);
assert.equal(song.at(-1).end,182);
assert.equal(song.at(-1).start+song.at(-1).marks.at(-1),180.5);
console.log('PASS · long lyrics, full-track pagination, SRT/VTT, gaps, overlaps and timed pitch letters');
