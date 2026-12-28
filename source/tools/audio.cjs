// Renders the soundtrack for the film from the same Sound class the game uses.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');const fs=require('fs');
(async()=>{const parts=fs.readdirSync('/tmp/film').filter(d=>/^\d+$/.test(d)).sort((a,b)=>a-b).map(d=>JSON.parse(fs.readFileSync(`/tmp/film/${d}/cues.json`)));
let at=0;const cues=[];for(const p of parts){for(const [t,m,h] of p.cues)cues.push([at+t,m,h]);at+=p.frames/30;}
require('child_process').execSync('npx esbuild src/sound.js --bundle --format=iife --global-name=S --outfile=/tmp/sound-iife.js --log-level=error');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server']});const p=await b.newPage();await p.goto('http://localhost:8095/icon.svg');await p.evaluate(fs.readFileSync('/tmp/sound-iife.js','utf8')+';window.S=S');
const data=await p.evaluate(async({cues,len})=>{const ctx=new OfflineAudioContext(2,Math.ceil(len*44100),44100),s=new S.Sound();s.build(ctx);
for(let n=0,t=.3;t<len-1;t+=.75,n++){let v=0;for(const c of cues)if(c[0]<=t)v=c[2]||0;s.voices=v;s.phrase(t,n);}
let before=0;for(const [t,m,h] of cues){if('NESW'.includes(m)&&m.length===1){s.gust(.35,{E:1,W:-1}[m]||0,t);s.knock(t+.5);}else if(m==='up'||m==='down')s.tide(m==='up',t);else if(m==='home')s.home(t);if(h>before&&m!=='home')s.moor(h-1,t);before=h;}
s.out.gain.setValueAtTime(.8,len-1.2);s.out.gain.linearRampToValueAtTime(0,len-.05);
const buf=await ctx.startRendering(),L=buf.getChannelData(0),R=buf.getChannelData(1),out=new Int16Array(L.length*2);let peak=0;for(let i=0;i<L.length;i++)peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));const g=.85/peak;for(let i=0;i<L.length;i++){out[i*2]=L[i]*g*32767;out[i*2+1]=R[i]*g*32767;}
let str='';const u=new Uint8Array(out.buffer);for(let i=0;i<u.length;i+=32768)str+=String.fromCharCode(...u.subarray(i,i+32768));return [peak,btoa(str)];},{cues,len:at});
fs.writeFileSync('/tmp/film/audio.pcm',Buffer.from(data[1],'base64'));console.log('seconds',at.toFixed(1),'peak',data[0].toFixed(2));await b.close()})()
