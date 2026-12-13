const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')

async function render(){
  const root=path.resolve(__dirname,'../..')
  const series=new Map()
  const data=fs.readFileSync(path.join(root,'data/battery_soh_cycles.csv'),'utf8')
  for(const line of data.trim().split('\n').slice(1)){
    const fields=line.split(',')
    const id=fields[0],x=Number(fields[3]),y=Number(fields.at(-1))
    if(!series.has(id))series.set(id,[])
    series.get(id).push([x,y])
  }
  const channel=process.env.BROWSER_CHANNEL||(fs.existsSync(chromium.executablePath())?undefined:'chrome')
  const browser=await chromium.launch({channel})
  try{
    const page=await browser.newPage({viewport:{width:1600,height:430},offline:true,reducedMotion:'reduce'})
    await page.goto(pathToFileURL(path.join(root,'presentation/index.html')).href)
    await page.waitForSelector('[data-ready=true]')
    await page.evaluate(lines=>{
      const hero=document.querySelector('.hero').cloneNode(true)
      hero.querySelector('.object').removeAttribute('style')
      const chart=document.createElementNS('http://www.w3.org/2000/svg','svg')
      for(const pts of lines){
        const trace=document.createElementNS(chart.namespaceURI,'path')
        const d=pts.map(([x,y],i)=>(i?'L':'M')+(616+x*.72).toFixed(1)+' '+(118+(100-y)*15.8).toFixed(1)).join(' ')
        trace.setAttribute('d',d)
        chart.append(trace)
      }
      document.body.replaceChildren(chart,hero)
      const heading=document.createElement('h1')
      heading.textContent='Battery Intelligence'
      const subtitle=document.createElement('p')
      subtitle.textContent='Lithium-ion state of health estimation'
      document.body.append(heading,subtitle)
    },[...series.values()])
    await page.addStyleTag({content:
      'body{background:radial-gradient(ellipse 23% 20% at 79% 93%,#a8cbea88,transparent),linear-gradient(111deg,#f8fbff 12%,#f5faff 43%,#d6e9fa);height:430px}'+
      'svg{position:absolute;inset:0;width:100%;height:100%;stroke:#236aab;stroke-width:1.65;fill:none;mask-image:linear-gradient(to right,transparent 49%,#000 76%)}'+
      'path{opacity:.115}.hero{width:149px;height:381.44px;left:1190px;top:21px}'+
      'h1,p{position:absolute;left:93px}h1{top:135px;font-size:89px;font-weight:665;letter-spacing:-.051em}p{left:97px;top:251px;font-size:39px;letter-spacing:-.025em;color:#376987}'
    })
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:path.join(root,'.github/cover.png')})
  }finally{await browser.close()}
}
render().catch(err=>{console.error(err);process.exitCode=1})
