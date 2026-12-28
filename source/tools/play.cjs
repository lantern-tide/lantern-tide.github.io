// Plays every level through the real page, with real key presses, using the solver's path.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const {LEVELS}=await import('../src/levels.js');const {compile,solve}=await import('../src/rules.js');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:400,height:300}});let errs=0;p.on('pageerror',e=>{errs++;console.log('ERR',''+e)});
await p.goto('http://localhost:8095/?film');await p.evaluate(()=>film.take());const K={N:'ArrowUp',E:'ArrowRight',S:'ArrowDown',W:'ArrowLeft',up:'e',down:'q'};let ok=0;
for(let i=0;i<LEVELS.length;i++){await p.evaluate(i=>film.game.open(i),i);const path=solve(compile(LEVELS[i])).path;
for(const m of path){await p.keyboard.press(K[m]);await p.evaluate(async()=>{for(let j=0;j<80&&film.game.busy;j++){film.game.scene.anim&&(film.game.scene.anim.t=9);film.game.scene.anim&&film.game.scene.finish();await new Promise(r=>setTimeout(r,0));}});}
const r=await p.evaluate(()=>[film.game.done,film.game.moves]);if(r[0]&&r[1]===LEVELS[i].par)ok++;else console.log('level',i+1,r,LEVELS[i].par);}
console.log(ok,'of',LEVELS.length,'levels finish at par; page errors',errs);await b.close()})()
