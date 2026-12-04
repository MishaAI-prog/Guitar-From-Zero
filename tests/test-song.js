const S=require('../engine/song.js'),C=require('../engine/core.js'),K=require('../js/course.js'),assert=require('assert');
(async()=>{
const u32=n=>[n>>>24,n>>16&255,n>>8&255,n&255];
const ev=[0,255,81,3,0x0f,0x42,0x40, 0,0x90,64,90, 96,64,0, 0,65,90, 96,65,0, 0,255,47,0];
const mid=Uint8Array.from([77,84,104,100,...u32(6),0,0,0,1,0,96,77,84,114,107,...u32(ev.length),...ev]);
const tr=S.parseMidi(mid);assert.deepStrictEqual(tr[0].notes.map(n=>[n.m,n.t,n.d]),[[64,0,1],[65,1,1]]);
assert.throws(()=>S.parseMidi(Uint8Array.from([1,2,3,4,5])));assert.throws(()=>S.parseMidi(mid.slice(0,30)));
for(const mf of[5,9,15]){const src=[20,30,40,55,64,70,90,110].map((m,i)=>({m,t:i,d:1}));S.arrange(src,mf).notes.forEach(([s,f,p],i)=>{assert(f>=0&&f<=mf&&p<=4);assert.strictEqual(Math.abs((C.midiAt(s,f)-src[i].m)%12),0)})}
assert.deepStrictEqual(S.parseTab('e|-0---12-|\nB|---1----|\nG|--------|\nD|--------|\nA|--------|\nE|-3------|').map(n=>n.slice(0,2)),[[6,3],[1,0],[2,1],[1,12]]);
assert.strictEqual(S.parseTab(['e|-0-1-3-0-|', 'B|---------|', 'G|---------|', 'D|---------|', 'A|---------|', 'E|---------|'].join(String.fromCharCode(10))).length,4);
assert.throws(()=>S.parseTab('привіт'));
const R=11025,mk=sets=>{const x=new Float32Array(R*3*sets.length);sets.forEach((ms,k)=>{for(let i=0;i<R*3;i++)ms.forEach(m=>[1,.5,.25].forEach((a,h)=>x[k*R*3+i]+=.08*a*Math.sin(2*Math.PI*C.freqOf(m)*(h+1)*i/R)))});return x};
const q=n=>K.CH[n].map((f,i)=>f<0?null:C.OPEN[6-i]+f).filter(x=>x!==null);
const names=['Em','G','D','Am','E','A','Dm'],got=(await S.chords(mk(names.map(q)),R)).map(c=>c.name);assert.deepStrictEqual(got,names);
const mel=await S.audioMelody(mk([[52],[55],[59]]),R);assert.deepStrictEqual(mel.map(n=>n.m),[52,55,59]);
const T={E:'4 8 11',A:'9 1 4',D:'2 6 9',G:'7 11 2',Em:'4 7 11',Am:'9 0 4',Dm:'2 5 9'};
for(const n in T)assert.deepStrictEqual([...new Set(q(n).map(m=>m%12))].sort(),T[n].split(' ').map(Number).sort(),n);
for(let r=0;r<12;r++){const p=S.power(r).map(([s,f])=>C.midiAt(s,f));assert.strictEqual(p[0]%12,r);assert.strictEqual(p[1]-p[0],7)}
K.LESSONS.forEach(l=>{l.src.forEach(s=>assert(K.SRC[s],s));l.steps.forEach(s=>(s.notes||[]).forEach(([a,f])=>assert(a>=1&&a<=6&&f>=0&&f<=22)))});
const mk2=(name,mute=[])=>{const x=new Float32Array(16384),R2=48000;q(name).forEach((m,j)=>{if(mute.includes(j))return;for(let i=0;i<x.length;i++){const t=i/R2;[1,.6,.4,.25,.15].forEach((a,h)=>x[i]+=.05*a*Math.exp(-t*(1+h))*Math.sin(2*Math.PI*C.freqOf(m)*(h+1)*t+j+h));}});for(let i=0;i<x.length;i++)x[i]+=.003*Math.sin(2*Math.PI*100*i/R2)+.002*(Math.random()-.5);return x};
for(const a of Object.keys(K.CH))for(const b of Object.keys(K.CH)){const r=S.judgeChord(S.chroma(mk2(a),48000),b);assert.strictEqual(r.ok,a===b,a+' as '+b+': '+r.text)}
assert(!S.judgeChord(S.chroma(mk2('Em',[3]),48000),'Em').ok,'muted third');
const pat=[0,2,3,5,6,7],ph=pat.map(i=>5+i*.5+.12);assert(C.patternReport(ph,5,.5,pat).ok);assert(!C.patternReport(ph.slice(1),5,.5,pat).ok);assert(!C.patternReport([...ph,5.62],5,.5,pat).ok);
for(let s=1;s<=6;s++){const f=C.freqOf(C.OPEN[s]),b=new Float32Array(4096);for(let i=0;i<4096;i++){const t=i/48000;[.4,1,.6,.3].forEach((a,h)=>b[i]+=.05*a*Math.sin(2*Math.PI*f*(h+1)*t*Math.sqrt(1+.0001*(h+1)**2)));b[i]+=.004*Math.sin(2*Math.PI*100*t)+.003*(Math.random()-.5)}const g=C.detect(b,48000);assert(g&&Math.abs(C.midiOf(g)-C.OPEN[s])<.15,'hum '+s+' '+g)}
const B=require('../engine/band.js');K.LESSONS.filter(l=>l.song).forEach(l=>{l.song.forEach(c=>assert(K.CH[c]&&B.ROOT[c]!==undefined,c));const at=K.LESSONS.indexOf(l);l.need.forEach(id=>assert(K.LESSONS.findIndex(x=>x.id===id)>=0&&K.LESSONS.findIndex(x=>x.id===id)<at,id));const learned=new Set(l.need.flatMap(id=>K.LESSONS.find(x=>x.id===id).steps.flatMap(s=>s.strum||[])));l.song.forEach(c=>assert(learned.has(c),l.id+' '+c))});
for(const n in K.CH){const x=new Float32Array(16384);K.CH[n].forEach((f,i)=>{if(f<0)return;const w=C.tone(C.freqOf(C.midiAt(6-i,f)),48000,1);for(let k=0;k<16384;k++)x[k]+=.1*w[Math.max(0,k+2000-i*900)]});const v=S.chroma(x,48000);for(const m in K.CH)assert.strictEqual(S.judgeChord(v,m).ok,m===n,n+' як '+m)}
console.log('OK: MIDI, tab, акорди, мелодія,',K.LESSONS.length,'уроків',K.LESSONS.reduce((a,l)=>a+l.steps.length,0),'кроків');
})().catch(e=>{console.error(e);process.exit(1)});
