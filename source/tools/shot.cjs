const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const spec of process.argv.slice(2)){const [lvl,size,moves='']=spec.split(':');const [w,h]=size.split('x').map(Number);const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>console.log('ERR',''+e));p.on('console',m=>['error','warning'].includes(m.type())&&console.log(m.text().slice(0,300)));
await p.addInitScript(l=>localStorage.setItem('lantern-tide-v1',JSON.stringify({at:l})),+lvl);await p.goto('http://localhost:8095/?film');await p.waitForTimeout(600);
await p.evaluate(async(m)=>{film.take();const g=film.game;const wait=()=>new Promise(r=>setTimeout(r,0));for(const x of m.split(',').filter(Boolean)){g.push(x);for(let i=0;i<60&&g.busy;i++){film.step(.06);await wait();}}for(let i=0;i<25;i++)film.step(.05);},moves);
await p.waitForTimeout(moves.endsWith('!')?900:50);await p.screenshot({path:`/tmp/l${lvl}-${w}.jpg`,type:'jpeg',quality:82});await p.close();}
await b.close()})()
