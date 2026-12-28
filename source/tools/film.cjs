// film.cjs <part>: steps the game's clock and saves one JPEG a frame, plus the sound cues.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');const fs=require('fs');
const FPS=30,SHOTS=require('./shots.json'),part=+process.argv[2],probe=+process.argv[3]||0;
(async()=>{const {LEVELS}=await import('../src/levels.js');const {compile,solve}=await import('../src/rules.js');const shot=SHOTS[part],i=LEVELS.findIndex(l=>l.name===shot.level),path=solve(compile(LEVELS[i])).path;
const dir=`/tmp/film/${part}`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1.5});p.on('pageerror',e=>console.log('ERR',''+e));
await p.goto('http://localhost:8095/?film');await p.evaluate(i=>{film.take();film.game.open(i);film.game.scene.renderer.setPixelRatio(1.5);film.game.scene.resize();},i);await p.evaluate(()=>document.fonts.ready);
let f=0,cues=[],k=0,wait=shot.lead??1,end=null;const moves=path.slice(0,shot.moves??99),t0=Date.now();
for(;;){const st=await p.evaluate(async dt=>{film.step(dt);await 0;await new Promise(r=>setTimeout(r,0));return{busy:film.game.busy,done:film.game.done,home:film.game.c.goals.filter((g,j)=>film.game.s.at[j]===g).length}},1/FPS);
if(!st.busy&&end===null){wait-=1/FPS;if(wait<=0){if(k<moves.length){const m=moves[k++];await p.evaluate(m=>film.game.push(m),m);cues.push([f/FPS,m,st.home]);wait=shot.gap??.28;}else{end=f+Math.round((st.done?shot.tail??2:.6)*FPS);cues.push([f/FPS,st.done?'home':'cut',st.home]);}}}
if(probe&&f>=probe){console.log((Date.now()-t0)/f,'ms/frame');break;}
await p.screenshot({path:`${dir}/${String(f).padStart(5,'0')}.jpg`,type:'jpeg',quality:92});f++;if(end!==null&&f>=end)break;}
fs.writeFileSync(`${dir}/cues.json`,JSON.stringify({frames:f,cues}));console.log('part',part,shot.level,f,'frames');await b.close()})()
