import {gsap} from 'gsap'
import d from './manifest.json'

export function animate(section,tl,step,enter,render,reduce){
  const all=(selector,base=section)=>Array.from(base.querySelectorAll(selector))
  const fade=(sel,at=0,stagger=.06,duration=.48)=>{
    const els=typeof sel==='string'?all(sel):sel
    if(els.length)tl.fromTo(els,{opacity:0},{opacity:1,duration,stagger},at)
  }
  const draw=(sel,at=.2,stagger=.055,duration=.48)=>{
    const els=typeof sel==='string'?all(sel):sel
    els.forEach((el,i)=>{
      const l=el.getTotalLength()
      tl.fromTo(el,{strokeDasharray:l,strokeDashoffset:l},{strokeDashoffset:0,duration},at+i*stagger)
    })
  }
  const count=(el,n,at,precision=3,suffix='')=>{
    const obj={v:0}
    tl.fromTo(obj,{v:0},{v:+n,duration:.87,onUpdate(){el.textContent=obj.v.toFixed(precision)+suffix}},at)
  }
  if(enter){
    fade('header',0)
    fade('.foot:not(.extra,.hint)',.68)
    if(all('.object').length)tl.fromTo(all('.object'),{scale:.93,opacity:0},{scale:1,opacity:1,duration:.82},0)
  }
  switch(section.id){
    case 'thanks':
      tl.fromTo(all('.paper-stack'),{opacity:0,y:35},{opacity:1,y:0,duration:.74},.07)
        .fromTo(all('.left-page'),{x:0,rotation:0},{x:-146,rotation:-10,duration:.96},.32)
        .fromTo(all('.right-page'),{x:0,rotation:0},{x:146,rotation:10,duration:.96},.32)
        .fromTo(all('.macbook'),{opacity:0,y:36},{opacity:1,y:0,duration:.82},.18)
        .fromTo(all('.resource-name'),{opacity:0,y:10},{opacity:1,y:0,duration:.54,stagger:.12},.66)
        .fromTo(all('.repo-scroll'),{yPercent:0,y:0},{yPercent:-100,y:415,duration:1.38,ease:'power2.inOut'},1.28)
      break
    case 'team':
      // Crossfade two registered layers so skin tones stay natural throughout.
      tl.fromTo(all('.portrait'),{opacity:0,y:14},{opacity:1,y:0,duration:.58},0)
      all('.member').forEach((member,i)=>{
        const at=.56+i*.57
        tl.fromTo(member.querySelector('.mono'),{opacity:.72},{opacity:0,duration:.96,ease:'sine.inOut'},at)
          .fromTo(member.querySelector('.colour'),{opacity:0},{opacity:1,duration:.95,ease:'sine.inOut'},at)
          .fromTo(member.querySelectorAll('strong,span'),{opacity:0,y:13},{opacity:1,y:0,stagger:.11,duration:.58},at+.2)
      })
      break
    case 'features':
      draw('.trace',.23,.105)
      fade('.node',.45,.105)
      fade('.appear',.5,.105)
      tl.fromTo(all('.tile'),{scale:.25,opacity:0,transformOrigin:'50% 50%'},{scale:1,opacity:1,stagger:.058,duration:.44},.72)
      break
    case 'target':
      draw('.trace',.2,.19)
      fade('.node',.46,.55)
      fade('.appear',.45,.106)
      break
    case 'split':{
      const state={v:0}
      render(0)
      tl.to(state,{v:1,duration:1.24,ease:'power2.inOut',onUpdate:()=>render(state.v)},0)
      fade('.split-key h2',.65,.14)
      fade('.fold-note',1.08)
      if(!reduce&&section.querySelector('canvas')){
        const text=section.querySelector('.fold-note span')
        const label=text.textContent
        for(let i=0;i<d.split.folds;i++)tl.call(()=>{
          render(1,i)
          text.textContent='Validation fold '+(i+1)+' of 5'
        },null,1.45+i*.56)
        tl.call(()=>{render(1);text.textContent=label},null,1.45+d.split.folds*.56)
      }
      break
    }
    case 'models':
      all('.architecture').forEach((g,i)=>{
        const start=.18+.32*i
        const branches=all('.branch',g)
        if(i===0){fade(branches,.2,.22);fade(all('.bud',g),.75)}
        else {
          draw(branches,start,i===2?.013:.044,.28)
          fade(all('.bud',g),start,i===2?.015:.042,.32)
        }
        fade(all('.method',g),start+.36)
      })
      break
    case 'results':
      if(enter||!step){
        gsap.set(all('.extra'),{opacity:0})
        gsap.set(all('.hint'),{opacity:1})
        tl.fromTo(all('.bar'),{scaleX:0,transformOrigin:'left center'},{scaleX:1,duration:.87,stagger:.085},.13)
        all('.metric').forEach((el,i)=>count(el,d.models.scores[i].mae_pp,.13+i*.085))
        fade('.metric',.16,.085)
      }
      if(step){
        gsap.set(all('.hint'),{opacity:0})
        fade('.extra',enter?.53:0,.035)
      }
      break
    case 'uncertainty':
      fade('.lead',.2)
      tl.fromTo(all('.interval'),{scaleX:0,transformOrigin:'54% 50%'},{scaleX:1,duration:.74,ease:'power2.inOut'},.58)
      fade('.ci-label',1,.025)
      fade('.pair',1.05,.057)
      break
    case 'ablation':
      fade('.impact',.57)
      count(section.querySelector('b'),d.ablation.reductionPercent,.62,1,'%')
      tl.fromTo(all('.column'),{scaleY:0,transformOrigin:'center bottom'},{scaleY:1,duration:.76,stagger:.33},.12)
      fade('.value',.54,.33)
      break
    case 'importance':
      if(step){
        tl.to(all('.leaders'),{opacity:0,duration:.22},0)
        fade('.ranking',.22,0,.28)
        tl.fromTo(all('.rank-bar'),{scaleX:0,transformOrigin:'left center'},{scaleX:1,duration:.58,stagger:.035},.23)
        break
      }
      gsap.set(all('.leaders'),{opacity:1})
      gsap.set(all('.ranking'),{opacity:0})
      draw('.stem',.31,.32,.63)
      fade('.feature-name',.15,.32)
      fade('.value',.7,.32)
      fade('.endpoint',.7,.32)
      all('.channel').forEach((el,i)=>{
        const t=.22+Math.floor(i/2)*.32
        tl.fromTo(el,{opacity:0},{opacity:1,duration:.19},t).to(el,{opacity:.38,duration:.4},t+.27)
      })
      break
    case 'failure':
      if(enter||!step){
        gsap.set(all('.error-mark'),{opacity:0})
        // A shared x clip makes both curves advance at the same recorded cycle.
        tl.fromTo(all('.curve'),{clipPath:'inset(-10% 101% -10% -10%)'},{clipPath:'inset(-10% -2% -10% -10%)',duration:2.45,ease:'power1.inOut'},.12)
        fade('.last',2.14,.035)
      }
      if(step)fade('.error-mark',enter?2.46:0,.12)
      break
    case 'late':
    case 'protocols':
    case 'timedrop':
    case 'timing':
    case 'calibration':{
      const bars=all('.audit-bar')
      fade('.audit-row',.17,.12,.43)
      draw('.audit-line',.3,.1,.6)
      if(bars.length)tl.fromTo(bars,{scaleX:0,transformOrigin:'left center'},{scaleX:1,duration:.82,stagger:.12},.24)
      fade('.audit-point',.45,.06,.45)
      fade('.audit-tile',.46,.03,.4)
      fade('.audit-value',.71,.08,.42)
      break
    }
    case 'close':
      tl.fromTo(all('.takeaway'),{opacity:0,y:24},{opacity:1,y:0,duration:.65,stagger:.35},.15)
      tl.fromTo(all('.object'),{rotation:-5,scale:.88},{rotation:0,scale:1,duration:2.17},0)
      break
  }
}
