const {chromium}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const url=pathToFileURL(path.resolve('index.html')).href
const flags=new Set(process.argv.slice(2))
const fallback=flags.has('--fallback')
const fast=flags.has('--fast')||fallback
const smoke=flags.has('--smoke')
const effective=[1,2,2,3,4,5,6,7,8,8,9,10,11,11,12,12,13,14,15,16,17,18,19,20]
const pad=i=>String(i).padStart(2,'0')
async function run(){
 assert.ok(fs.readFileSync('index.html').equals(fs.readFileSync('dist/index.html')))
 const channel=process.env.BROWSER_CHANNEL || (fs.existsSync(chromium.executablePath())?undefined:'chrome')
 const browser=await chromium.launch({channel,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:fast?'reduce':'no-preference',offline:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,150))})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,140));console.error(errors.at(-1))}})
 const key=k=>page.keyboard.press(k)
 async function ready(i,phase=0){
   await page.waitForSelector(`#stage[data-slide="${i}"][data-step="${phase}"][data-ready="true"]`,{timeout:15000})
   await page.evaluate(()=>document.fonts.ready)
 }
 async function capture(name){
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('nav')).opacity==='0')
   await page.screenshot({path:'previews/'+name+'.png'})
 }
 await page.goto(url)
 for(let j=0;j<effective.length;j++){
   const i=effective[j], phase=+(effective[j-1]===i)
   if(j===2)await page.mouse.click(340,450)
   else if(j)await key(j%2?'ArrowRight':'Space')
   await ready(i,phase)
   console.log('Slide',i,phase)
   if([3,6].includes(i)){
     assert.equal(await page.locator('main').getAttribute('data-render'),'webgl')
     if(fallback){
       const image=await page.locator('section:visible canvas').evaluate(c=>c.toDataURL('image/webp',.97))
       fs.writeFileSync('src/assets/'+(i===3?'population':'split')+'.webp',Buffer.from(image.split(',')[1],'base64'))
       if(i===6)return
     }
   }
   if(fallback)continue
   if(i===3){
     const marks=page.locator('#dataset .source-logos img')
     assert.equal(await marks.count(),3)
     assert.ok(await marks.evaluateAll(async imgs=>{
       await Promise.all(imgs.map(img=>img.decode()))
       return imgs.every(img=>img.src.startsWith('data:image/')&&img.naturalWidth>0)
     }))
   }
   if(i===2){
     assert.equal(await page.locator('.health-question').evaluate(el=>Number(getComputedStyle(el).opacity)),1-phase)
     assert.equal(await page.locator('.health-answer').evaluate(el=>Number(getComputedStyle(el).opacity)),phase)
     assert.deepEqual(await page.locator('.pin-label').allTextContents(),['85.6%','98.2%'])
     if(phase)assert.deepEqual(await page.locator('.pin').evaluateAll(a=>a.map(c=>Math.round(c.cy.baseVal.value))),[77,14])
   }
   if(i===8){
     assert.equal(await page.locator('.extra').first().evaluate(el=>Number(getComputedStyle(el).opacity)),phase)
     assert.deepEqual(await page.locator('.metric').allTextContents(),['1.131','1.168','1.366','2.068'])
   }
   if(i===12){
     assert.equal(await page.locator('.error-mark').first().evaluate(el=>Number(getComputedStyle(el).opacity)),phase)
     assert.deepEqual(await page.locator('.curve').evaluateAll(lines=>lines.map(el=>el.getAttribute('d').split('L').length)),[170,170])
   }
   if(i===11){
     assert.equal(await page.locator('.rank-bar').count(),13)
     assert.equal(await page.locator('.ranking').evaluate(el=>Number(getComputedStyle(el).opacity)),phase)
   }
   if(i===13)assert.equal(await page.locator('#late .audit-point').count(),5)
   if(i>=14&&i<=17){
     const values=await page.locator('section:visible .audit-value').allTextContents()
     assert.deepEqual(values,[
       ['1.126','1.400','1.131','1.197'],
       ['3.474','2.812','1.642','1.324','1.197'],
       ['1.120','1.194','1.131','1.197'],
       ['0.870','1.132','0.858','1.165','1.136','1.380','2.021','2.080']
     ][i-14])
   }
   if(i===19){
     await page.locator('#team img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
     assert.deepEqual(await page.locator('#team .member span').allTextContents(),['2445931','2445963','2445944','2445965'])
     assert.deepEqual(await page.locator('#team .member strong').allTextContents(),['Khalid AlAmoudi','Ali Karzon','Muhannad AlGhazali','Osama AlSaadi'])
     assert.ok(await page.locator('#team .colour').evaluateAll(imgs=>imgs.every(img=>getComputedStyle(img).opacity==='1')))
   }
   if(i===20){
     const shots=page.locator('#thanks img')
     assert.equal(await shots.count(),4)
     await shots.evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
     assert.equal(await page.locator('#thanks .repo-link').getAttribute('href'),'https://github.com/iKhalidf/battery-intelligence')
     const digest=await page.locator('#thanks .paper-link').evaluate(async a=>{
       const bytes=await (await fetch(a.href)).arrayBuffer()
       return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))]
     })
     assert.ok(Buffer.from(digest).equals(require('node:crypto').createHash('sha256').update(fs.readFileSync('dist/paper.pdf')).digest()))
   }
   const outside=await page.locator('section:visible').evaluate(s=>[...s.querySelectorAll('text,header,p,.foot,h2,.product,figcaption,.sheet,.macbook,.resource-name')].filter(el=>{
       const r=el.getBoundingClientRect()
       return r.x<0||r.y<0||r.right>1920||r.bottom>1080
   }).map(e=>e.textContent.slice(0,60)))
   if(outside.length)errors.push(['overflow',i,outside])
   if(!smoke)await capture(pad(i)+(effective[j+1]===i?'-start':''))
 }
 await page.emulateMedia({reducedMotion:'reduce'})
 await key('n')
 assert.ok(await page.locator('aside').isVisible())
 await key('Escape')
 await key('o')
 assert.equal(await page.locator('#overview button').count(),20)
 if(!smoke){
   await page.mouse.move(0,0)
   await capture('overview')
 }
 await page.locator('#overview button').last().click()
 await ready(20)
 await key('r')
 await ready(20)
 await key('o')
 await page.locator('#overview button').nth(7).click()
 await ready(8)
 await key('ArrowRight')
 await ready(8,1)
 await key('r')
 await ready(8)
 await key('ArrowLeft')
 await ready(7)
 await key('Home')
 await ready(1)
 await key('f')
 await page.waitForFunction(()=>!!document.fullscreenElement)
 await key('f')
 await page.waitForFunction(()=>!document.fullscreenElement)
 for (const [width,height] of [[1024,768],[1366,768],[390,844]]){
   await page.setViewportSize({width,height})
   await page.waitForFunction(()=>{
     const b=document.querySelector('main').getBoundingClientRect()
     return Math.abs(b.width-Math.min(innerWidth,innerHeight*16/9))<.15
   })
   const r=await page.locator('main').boundingBox()
   assert(r.x>=-.1&&r.y>=-.1&&r.x+r.width<=width+.1&&r.y+r.height<=height+.1)
 }
 await page.addInitScript(()=>HTMLCanvasElement.prototype.getContext=()=>null)
 await page.reload()
 await ready(1)
 for(let j=1;j<effective.length;j++){
   await key('ArrowRight')
   const i=effective[j]
   await ready(i,+(i===effective[j-1]))
   if(i===3||i===6){
     await page.locator('section:visible .population img').evaluate(e=>e.decode())
     assert.equal(await page.locator('main').getAttribute('data-render'),'static')
   }
 }
 for(let j=effective.length-2;j>=0;j--){
   await key('ArrowLeft')
   await ready(effective[j],+(effective[j]===effective[j-1]))
 }
 assert.deepEqual(errors,[])
 console.log('Offline launch, steps, replay, navigation, rendering, notes, overview, fit, fullscreen, reduced motion and static fallback passed.')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
