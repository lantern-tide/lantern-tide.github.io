const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true});p.on('pageerror',e=>console.log('ERR',''+e));await p.goto('http://localhost:8095/');await p.waitForTimeout(800);
await p.click('#hint');console.log(await p.textContent('#say'));await p.waitForTimeout(300);
for(const m of ['E','S']){await p.click(`[data-move=${m}]`);await p.waitForTimeout(1500);}await p.waitForTimeout(1500);console.log('won shown',await p.isVisible('#won'),await p.textContent('#won-text'));await p.screenshot({path:'/tmp/won.jpg',type:'jpeg'});
await p.click('#next');await p.waitForTimeout(500);console.log(await p.textContent('#title'));await p.mouse.move(150,350);await p.mouse.down();await p.mouse.move(150,250);await p.mouse.up();await p.waitForTimeout(1500);console.log('swipe moves',await p.textContent('#moves'));await p.click('#undo');console.log('undo',await p.textContent('#moves'));
await p.click('#open-map');await p.waitForTimeout(300);await p.screenshot({path:'/tmp/map.jpg',type:'jpeg'});await b.close()})()
