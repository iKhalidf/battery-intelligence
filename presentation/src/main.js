import './style.css'
import {gsap} from 'gsap'
import {population} from './battery.js'
import data from './manifest.json'

import {content,addSlides} from './story.js'
import {animate} from './motion.js'
addSlides()
const $=s=>document.querySelector(s)
const stage=$('#stage'),slides=[...document.querySelectorAll('section')]
const overview=$('#overview'),notes=$('aside'),nav=$('nav')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const {range,dataset}=data
const text=(selector,value)=>$(selector).textContent=value
const percent=v=>v.toFixed(1)+'%'
text('#cycle',range.cycle)
text('#observed',range.cells)
text('#cells',dataset.cells)
text('#cycles',dataset.cycles.toLocaleString('en-US'))
text('#protocols',dataset.protocols)
const endpoints=[range.minPercent,range.maxPercent]
for(const value of endpoints){
  const el=document.createElement('div')
  el.className='product'
  el.innerHTML='<div class="object"></div><svg class="gauge" aria-hidden="true" viewBox="0 0 46 510"><path d="M16 5V505" stroke="#aec7da" stroke-width="7" stroke-linecap="round"/><path class="level" d="M16 505V5" stroke="#0e7490" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="100"/><circle class="pin" cx="16" cy="5" r="11" stroke="#fff" stroke-width="4" fill="#075985"/></svg>'
  const tag=document.createElement('div')
  tag.className='pin-label'
  tag.style.top=(18+74*(5+(100-value)*5)/510)+'%'
  tag.textContent=percent(value)
  el.append(tag)
  $('.twins').append(el)
}
const cells=[...document.querySelectorAll('.twins .product')]
const commentary=[
  'State of health (SOH) expresses measured discharge capacity as a percentage of the nominal 1.1 Ah capacity. The cutaway is illustrative.',
  'Advance once. Both cells can be fully charged, yet the left cell holds only 85.6% of its rated capacity and the right holds 98.2%. These are the extremes among 121 cells at cycle 400. The bars compare two cells at one point in time. Cycle count alone cannot explain that gap.',
  'The Stanford–MIT–Toyota Research Institute dataset yielded 100,456 retained cycle summaries. The study reported 72 policies. The retained data contain 68 distinct combinations of charge rates and switch points. Each cylinder represents one cell. The arrangement does not encode protocol or health. Source: Severson et al. (2019).'
]
commentary.push(...content.map(row=>row[3]))
const fallback=Object.values(import.meta.glob('./assets/population.webp',{eager:true,import:'default'}))[0]
const splitPoster=Object.values(import.meta.glob('./assets/split.webp',{eager:true,import:'default'}))[0]
const maxStep=i=>['health','results','importance','failure'].includes(slides[i]?.id)?1:0
let scene, current=-1, phase=0, timeline, timer
function setupPopulation(){
  const section=slides[current], mount=section.querySelector('.population')
  const isSplit=section.id==='split'
  function still(){
    const img=new Image()
    img.alt=section.getAttribute('aria-label')
    img.src=isSplit?splitPoster:fallback
    mount.replaceChildren(img)
    stage.dataset.render='static'
  }
  if(scene===undefined){
    try{scene=population(mount,dataset.cells)}catch{scene=null}
    scene?.canvas.addEventListener('webglcontextlost',()=>{
      scene=null
      if(slides[current].querySelector('.population'))setupPopulation()
    })
  }
  if(!scene)still()
  else{
    mount.replaceChildren(scene.canvas)
    stage.dataset.render='webgl'
  }
}
function fit(){stage.style.transform='scale('+Math.min(innerWidth/1920,innerHeight/1080)+') translate(-50%,-50%)'}
window.addEventListener('resize',fit)
fit()
function showNav(){
  nav.classList.add('show')
  clearTimeout(timer)
  timer=setTimeout(()=>nav.classList.remove('show'),1850)
}
function play(index,step=0){
  if(index<0||index>=slides.length)return
  const enter=index!==current || !step
  overview.replaceChildren()
  const previous=current
  timeline?.progress(1).kill()
  current=index
  phase=step
  stage.dataset.slide=index+1
  stage.dataset.step=step
  stage.dataset.ready='false'
  slides.forEach((s,i)=>s.hidden=i!==index)
  overview.hidden=true
  notes.textContent=commentary[index]
  text('#number',String(index+1).padStart(2,'0'))
  $('#prev').disabled=index===0
  $('#next').disabled=index===slides.length-1
  const tl=timeline=gsap.timeline({defaults:{ease:'power3.out'},onComplete(){stage.dataset.ready='true'}})
  if(index===0){
    tl.fromTo('#cover .hero .object',{rotation:8,scale:.91,x:36},{rotation:0,scale:1,x:0,duration:2.45,ease:'power2.out'},0)
      .fromTo('.headline .mask span',{yPercent:118},{yPercent:0,stagger:.12,duration:.95},.08)
      .fromTo('.headline p',{opacity:0,y:14},{opacity:1,y:0,duration:.75},.62)
      .fromTo('#cover .light',{scale:1.18},{scale:1,duration:2.45},0)
  }else if(index===1){
    if(!step){
      gsap.set('.health-answer,.legend,.gauge,.pin-label',{opacity:0})
      gsap.set('.level',{attr:{'stroke-dashoffset':0}})
      gsap.set('.pin',{attr:{cy:5}})
      tl.fromTo('.age h2',{opacity:0,y:26},{opacity:1,y:0,duration:.65},0)
        .fromTo(cells[0],{x:324,y:-33,scale:1.175},{x:0,y:0,scale:1,duration:1.1,ease:'power2.inOut'},0)
        .fromTo(cells[1],{x:-146,y:-33,scale:1.175,opacity:0},{x:0,y:0,scale:1,opacity:1,duration:1.1,ease:'power2.inOut'},0)
        .fromTo('.health-question',{opacity:0},{opacity:1,duration:.42},.48)
      if(previous===0){
        const ghost=$('#cover .hero .object').cloneNode()
        ghost.style.cssText='background-image:'+getComputedStyle($('#cover .hero .object')).backgroundImage
        cells[0].append(ghost)
        tl.to(ghost,{opacity:0,duration:.58,onComplete:()=>ghost.remove()},0)
      }
    }else{
      cells.forEach((el,i)=>{
        const deficit=100-endpoints[i]
        tl.to(el.querySelector('.level'),{attr:{'stroke-dashoffset':deficit},duration:1.05,ease:'power2.inOut'},0)
          .to(el.querySelector('.pin'),{attr:{cy:5+deficit*5},duration:1.05,ease:'power2.inOut'},0)
      })
      tl.to('.health-question',{opacity:0,duration:.18},0)
        .fromTo('.gauge,.legend',{opacity:0},{opacity:1,duration:.43},.12)
        .fromTo('.health-answer',{opacity:0,y:12},{opacity:1,y:0,duration:.65},.26)
        .fromTo('.pin-label',{opacity:0},{opacity:1,duration:.34},.76)
    }
  }else if(index===2){
    setupPopulation()
    const state={progress:0}
    if(scene){
      scene.draw(0)
      tl.to(state,{progress:1,duration:2.18,ease:'power2.inOut',onUpdate:()=>scene?.draw(state.progress)},0)
    }else tl.fromTo('#dataset .population',{opacity:0},{opacity:1,duration:.55},0)
    tl.fromTo('.stat',{opacity:0,y:24},{opacity:1,y:0,duration:.72,stagger:.16},scene ? .65 : 0)
      .fromTo('.source',{opacity:0},{opacity:1,duration:.55},1.32)
  }else{
    if(index===5)setupPopulation()
    animate(slides[index],tl,step,enter,(s,fold=-1)=>scene?.draw(1,data.split,s,fold),reduce.matches)
  }
  if(reduce.matches)tl.progress(1)
  nav.classList.remove("show")
}
function advance(delta){
  if(!overview.hidden){overview.hidden=true;overview.replaceChildren();return}
  if(maxStep(current)&&phase===(delta<0?1:0))play(current,1-phase)
  else if(current+delta>=0&&current+delta<slides.length)play(current+delta,delta===-1?maxStep(current-1):0)
}
function toggleOverview(){
  if(!overview.hidden){overview.hidden=true;overview.replaceChildren();return}
  notes.hidden=true
  timeline.progress(1)
  overview.replaceChildren()
  slides.forEach((s,i)=>{
    const button=document.createElement('button'),box=document.createElement('div')
    box.className='thumb'
    button.setAttribute('aria-current',String(i===current))
    const mini=s.cloneNode(true)
    mini.hidden=false
    mini.inert=true
    mini.querySelectorAll('a').forEach(a=>a.removeAttribute('href'))
    mini.querySelectorAll('[style]:not(.product)').forEach(el=>el.removeAttribute('style'))
    if(i===2||i===5){
      const img=new Image()
      img.src=i===5?splitPoster:fallback
      mini.querySelector('.population').replaceChildren(img)
    }
    if(i===1){
      mini.querySelectorAll('.pin').forEach((pin,j)=>pin.setAttribute('cy',5+(100-endpoints[j])*5))
      mini.querySelectorAll('.level').forEach((line,j)=>line.setAttribute('stroke-dashoffset',100-endpoints[j]))
    }
    box.append(mini)
    const caption=document.createElement('span')
    caption.className='caption'
    caption.textContent=String(i+1).padStart(2,'0')+'   '+(i===1?'Same age, different health':s.getAttribute('aria-label'))
    button.append(box,caption)
    button.onclick=()=>{overview.replaceChildren();play(i)}
    overview.append(button)
  })
  overview.hidden=false
}
function toggleNotes(){if(overview.hidden)notes.hidden=!notes.hidden}
async function full(){
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
const actions={home:()=>play(0),end:()=>play(slides.length-1),prev:()=>advance(-1),next:()=>advance(1),replay:()=>play(current),grid:toggleOverview,notes:toggleNotes,full}
for(const [id,action] of Object.entries(actions))$('#'+id)?.addEventListener('click',action)
const keys={home:'home',end:'end',arrowleft:'prev',arrowright:'next',' ':'next',r:'replay',o:'grid',n:'notes',f:'full'}
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
  const action=keys[e.key.toLowerCase()]
  if(e.key==='Escape'){overview.hidden=true;overview.replaceChildren();notes.hidden=true}
  if(action){e.preventDefault();actions[action]()}
})
stage.addEventListener('click',e=>{
  if(e.target.closest('a,nav,button,aside,#overview'))return
  if(!notes.hidden){notes.hidden=true;return}
  advance(1)
})
stage.addEventListener('pointermove',showNav)
stage.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.clientY>innerHeight*.88)showNav()})
reduce.addEventListener('change',()=>{if(reduce.matches)timeline.progress(1)})
play(0)
