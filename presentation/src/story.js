import d from './manifest.json'
import './story.css'
import khalid from './assets/team/khalid.webp'
import ali from './assets/team/ali.webp'
import muhannad from './assets/team/muhannad.webp'
import osama from './assets/team/osama.webp'
import firstPage from './assets/links/page-1.png'
import secondPage from './assets/links/page-2.png'
import resultsPage from './assets/links/page-3.png'
import repositoryShot from './assets/links/repository.png'
const {inputs:I,split:S,models:M,uncertainty:U,repeats:R,ablation:A,importance:H,failure:F}=d
const ink='#102f46',blue='#075985',teal='#0e8098',muted='#536e84',grid='#c6d9e8',orange='#c26b37',silver='#7298b5'
const path=(v,c=blue,w=4,cls='trace',more='')=>`<path class="${cls}" d="${v}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`
const dot=(x,y,r=9,c=blue,cls='node')=>`<circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="3"/>`
const label=(x,y,str,size=34,c=ink,weight=500,align='start',cls='')=>`<text class="${cls}" x="${x}" y="${y}" fill="${c}" font-size="${size}" font-weight="${weight}" text-anchor="${align}">${str}</text>`
const rect=(x,y,w,h,c,cls='',rx=0)=>`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}"/>`
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const svg=(desc,body)=>`<svg class="diagram" role="img" aria-label="${desc}" viewBox="0 0 1920 1080">${body}</svg>`
const cell=(left,top,width,open=false)=>`<div class="product ${open?'hero':''}" style="left:${left}px;top:${top}px;width:${width}px;height:${width*2.56}px"><div class="object"></div></div>`
const title=(s,sub='')=>`<header><h2>${s}</h2>${sub?`<p>${sub}</p>`:''}</header>`
const cap=s=>`<div class="foot">${s}</div>`
const across=(x,y,n,c)=>repeat(n,i=>rect(x+61*i,y,46,46,c,'tile',5))
const format=x=>Number(x).toFixed(3).replace('-','−')
const shortName=s=>s.replace('Bayesian-tuned ','')
function featureMatrix(){
 const rows=[['Cycle count',1,0],['Resistance',1,2],['Temperature',4,2],['Charge time',1,2]]
 return cell(160,263,250)+title(`<b>${I.totalPredictors}</b> predictors`,'We combined current readings with each cell’s recent history.')+
 svg('Seven current predictors and six historical predictors',
 label(1060,331,'7 current',35,blue,640)+label(1480,331,'6 historical',35,teal,640)+
 rows.map(([name,n,h],i)=>{
   const y=425+128*i
   return path(`M390 ${482+68*i} H453 Q480 ${482+68*i} 493 ${(y+482+68*i)/2} T557 ${y} H605`,silver,3)+
    dot(605,y,8,blue)+label(645,y+13,name,42,ink,510,'start','appear')+
    across(1060,y-23,n,blue)+across(1480,y-23,h,teal)
 }).join(''))+cap('History uses the median of up to 10 prior cycles and the change from that median.')
}
function target(){
 return cell(167,204,284,true)+title('How healthy is a cell?')+
 svg('Measured discharge capacity defines the reference SOH. Other measurements feed the model.',
 path('M428 436 H500 Q530 436 565 391 L632 320 H704',teal,4)+dot(704,320,9,teal)+
 label(740,332,'Reference measurement',34,teal,620,'start','appear')+
 label(730,504,'SOH  =',72,blue,660,'start','appear')+
 label(1253,438,'Measured capacity',51,ink,530,'middle','appear')+
 path('M1000 478 H1506',ink,3)+label(1253,554,`${I.nominalAh} Ah`,51,ink,530,'middle','appear')+
 label(1550,504,'× 100',66,blue,570,'start','appear')+
 path('M428 634 H500 Q530 634 565 686 L632 763 H704',blue,4)+dot(704,763)+
 label(740,776,'13 predictors',42,blue,580,'start','appear')+path('M1046 761 H1184 M1166 746 L1184 761 L1166 776',silver)+
 label(1222,776,'Model',42,blue,580,'start','appear')+path('M1384 761 H1518 M1500 746 L1518 761 L1500 776',silver)+label(1556,776,'Estimate',42,blue,580,'start','appear'))+
 cap('Capacity defines the target. We excluded it from the predictors.')
}
function split(){
 return `<div class="population split-render"></div><div class="split-key"><h2><b>${S.trainingCells}</b> training cells</h2><h2><b>${S.testCells}</b> unseen test cells</h2></div>
 <div class="fold-note"><strong>${S.folds}-fold grouped validation</strong><span>All cycles from a cell stay together.</span></div>`
}
function tree(x,y,k=1,variant=0){
 const p=[[0,0],[-57,54],[57,54],[-84,114],[-29,114],[29,114],[84,114]]
 const keep=p.map((_,i)=>i).filter(i=>!(variant===1&&i>=5||variant===2&&(i===3||i===4)))
 return `<g transform="translate(${x} ${y}) scale(${k})">`+keep.slice(1).map(i=>{
   const [a,b]=p[Math.floor((i-1)/2)], [u,v]=p[i]
   return path(`M${a} ${b} L${u} ${v}`,silver,5,'branch')
 }).join('')+keep.map(i=>dot(...p[i],13,i>2||variant===1&&i===2||variant===2&&i===1?teal:blue,'bud')).join('')+'</g>'
}
function algorithms(){
 const names=['Ridge Regression','Decision Tree','Random Forest','XGBoost']
 const captions=['Shrinks coefficients','Splits by thresholds','Averages trees','Corrects prior errors']
 const centers=[314,739,1164,1589]
 return title('Four ways to estimate SOH','Bayesian tuning explored 40 XGBoost configurations.')+
 svg('Four regression mechanisms shown schematically',
 centers.map((x,i)=>{
 let g=''
 if(i===0)g=path('M177 350 V594 H459',silver,3,'branch')+
 path('M198 561 L438 350',grid,5,'branch','stroke-dasharray="10 12"')+
 path('M198 533 L438 416',blue,8,'branch')+
 label(308,382,'L₂',39,teal,650,'middle','bud')
 if(i===1)g=tree(x,366,1.65)
 if(i===2)g=repeat(3,j=>tree(x+(j-1)*124,380,.56,j))+
 path(`M${x-124} 480 L${x} 562 L${x+124} 480 M${x} 480 V562`,silver,4,'branch')+dot(x,562,15,blue,'bud')
 if(i===3)g=repeat(3,j=>tree(x+(j-1)*141,447,.49,j))+
 repeat(2,j=>path(`M${x-94+j*141} 472 h46 m-11 -10 l11 10 -11 10`,teal,4,'branch'))
 return `<g class="architecture">${g}${label(x,732,names[i],42,blue,650,'middle','method')}${label(x,795,captions[i],32,muted,450,'middle','method')}</g>`
 }).join(''))
}
function results(){
 const start=568,run=765,scale=x=>start+run*x/2.25
 const axes=repeat(5,i=>path(`M${scale(i*.5)} 345 V858`,grid,2,'')+label(scale(i*.5),907,(i*.5).toFixed(1),27,muted,480,'middle'))
 return title('Error on unseen cells',`Full-cycle models · Mean absolute error (MAE) weights all ${S.testCells} test cells equally.`)+
 svg('Held-out cell-weighted MAE with cycle-pooled MSE and R squared on the next step',
 label(start,307,'MAE · SOH points',31,muted,580)+axes+
 label(1545,307,'MSE · points²',30,muted,580,'middle','extra')+label(1732,307,'R²',30,muted,580,'middle','extra')+
 M.scores.map((r,i)=>{
 const y=412+i*130,x=scale(+r.mae_pp)
 return label(150,y+13,shortName(r.model),39,ink,550)+rect(start,y-22,x-start,44,[blue,teal,silver,silver][i],'bar',3)+
 label(x+24,y+13,r.mae_pp,38,ink,630,'start','metric')+
 label(1545,y+13,r.mse_pp2,36,ink,550,'middle','extra')+label(1732,y+13,r.R2,36,ink,550,'middle','extra')
 }).join(''))+`<div class="foot hint">Advance to compare MSE and R².</div><div class="foot extra">MSE and R² pool all ${S.testCycles.toLocaleString('en-US')} test cycles.</div>`
}
function uncertainty(){
 const gap=U.difference_pp,[lo,hi]=U.interval_pp
 const x=v=>155+(v+.10)*3230
 const q=v=>1275+(v-.9)*1110
 const pairs=R.bySeed_pp.map((r,i)=>{
   const y=432+i*89,a=q(r['Bayesian-tuned XGBoost']),b=q(r['Random Forest'])
   return label(1164,y+10,r.seed,28,muted,480,'middle')+
    path(`M${a} ${y-7} L${b} ${y+7}`,silver,3,'pair')+dot(a,y-7,9,blue,'pair')+dot(b,y+7,9,teal,'pair')
 }).join('')
 return title('No definitive winner','Random forest MAE minus XGBoost MAE on the same test cells.')+
 svg('Paired interval crosses zero. Five additional development splits show both models leading.',
 label(148,414,format(gap),119,blue,650,'start','lead')+label(490,412,'points',60,blue,460,'start','lead')+
 label(150,504,`${U.CI_percent}% confidence interval`,36,ink,500,'start','ci-label')+
 path(`M${x(0)} 584 V813`,muted,2,'ci-label','stroke-dasharray="8 9"')+
 path(`M${x(lo)} 695 H${x(hi)}`,teal,9,'interval')+
 [lo,hi].map(v=>path(`M${x(v)} 676 V714`,teal,5,'ci-label')+label(x(v),646,format(v),35,ink,550,'middle','ci-label')).join('')+
 dot(x(gap),695,17,blue,'lead')+label(x(0),858,'0',31,muted,520,'middle','ci-label')+
 label(150,832,'Favors forest',27,muted,460,'start','ci-label')+label(959,832,'Favors XGBoost',27,muted,460,'end','ci-label')+
 path('M1054 301 V894',grid,2,'')+
 label(1135,314,'Five additional training splits',38,blue,620)+
 label(1164,380,'Seed',26,muted,500,'middle')+dot(1290,371,9,blue,'')+label(1312,381,'XGBoost',27)+dot(1509,371,9,teal,'')+label(1530,381,'Random forest',27)+
 repeat(5,i=>path(`M${q(.9+.1*i)} 404 V820`,grid,2,'')+label(q(.9+.1*i),862,(.9+.1*i).toFixed(1),26,muted,480,'middle'))+pairs+
 label(1492,913,'Cell-weighted MAE · SOH points',26,muted,470,'middle'))+
 cap('The 95% interval includes zero. Either model could lead.')
}
function ablation(){
 const x=[870,1225,1580],y=v=>800-v*166
 return `<div class="impact"><h2><b>${A.reductionPercent}%</b><br>lower error</h2><p>All 13 predictors reduced error<br>compared with cycle count alone.</p></div>`+
 svg('Grouped validation MAE for three feature sets',
 label(781,219,'XGBoost · validation MAE in SOH points',38,ink,540)+
 repeat(4,i=>path(`M779 ${y(i)} H1749`,grid,2,'')+label(748,y(i)+10,i,28,muted,480,'end'))+
 A.rows.map((r,i)=>rect(x[i]-77,y(r.validationMAE_pp),154,800-y(r.validationMAE_pp),[silver,blue,teal][i],'column',4)+
 label(x[i],y(r.validationMAE_pp)-16,r.validationMAE_pp,44,ink,610,'middle','value')+
 label(x[i],863,['Cycle only','All 13','Selected 7'][i],36,ink,550,'middle')).join(''))+
 cap('Five-fold grouped validation. The seven-feature model had no separate test.')
}
function importance(){
 const names=['Cycle number','Charge-time change','Median charge time','Median resistance']
 const top=H.values.slice(0,4)
 const labels=[...names,'Charge time','Resistance','Minimum temperature','Temperature range','Mean temperature','Resistance change','Temperature change','Median temperature','Maximum temperature']
 const rank=H.values.map((row,i)=>{
    const y=383+i*45,w=row.mean_absolute_shap_pp*360
    return label(150,y+10,labels[i],30,ink,500)+rect(590,y-10,w,20,i<4?blue:silver,'rank-bar',2)+label(610+w,y+10,format(row.mean_absolute_shap_pp),29,ink,570)
 }).join('')
 return title('What shaped the estimates?','XGBoost feature importance across 2,500 test cycles.')+
 cell(1486,259,238,true)+
 svg('Top four features by mean absolute TreeSHAP contribution in SOH points',
 label(150,331,'Mean absolute TreeSHAP contribution · SOH points',32,muted,540)+
 '<g class="leaders">'+top.map((r,i)=>{
   const y=447+i*124, end=590+r.mean_absolute_shap_pp*360
   return label(150,y+12,names[i],37,ink,520,'start','feature-name')+path(`M590 ${y} H${end}`,i?teal:blue,13,'stem')+
   dot(end,y,14,i?teal:blue,'endpoint')+label(end+31,y+12,format(r.mean_absolute_shap_pp),39,ink,610,'start','value')+
   path(`M1400 ${y} H1438 L1513 ${y-60}`,silver,2,'channel')+dot(1513,y-60,10,teal,'channel')
 }).join('')+path('M590 397 V871',muted,2,'')+label(590,909,'0',26,muted,450,'middle')+'</g><g class="ranking">'+rank+path('M590 359 V945',muted,2,'')+'</g>')+
 cap('Change means the current reading minus its recent median. These scores describe the model’s predictions.')
}
function curves(){
 const x=v=>453+v*5.57,y=v=>839-(v-70)*17.9
 const line=j=>F.curve.map(([cycle,...v],i)=>(i?'L':'M')+x(cycle).toFixed(2)+' '+y(v[j]).toFixed(2)).join(' ')
 const end=x(F.cycle),meas=y(F.measuredPercent),est=y(F.estimatedPercent)
 return cell(116,321,185)+`<header><h2>Rapid degradation</h2><p>Held-out cell ${F.cell} · cycle ${F.cycle}</p></header>`+
 svg('Measured versus XGBoost SOH on cell b2c1 through cycle 170',
 label(385,282,'SOH (%)',30,muted,560)+
 repeat(7,i=>path(`M453 ${y(70+5*i)} H${end}`,grid,2,'')+label(421,y(70+5*i)+10,70+5*i,27,muted,500,'end'))+
 [1,40,80,120,170].map(n=>label(x(n),887,n,28,muted,470,'middle')).join('')+
 label((453+end)/2,941,'Cycle',30,muted,510,'middle')+
 path(line(0),blue,5,'curve')+path(line(1),teal,5,'curve','stroke-dasharray="12 8"')+
 dot(end,est,10,teal,'last')+dot(end,meas,10,blue,'last')+
 label(1487,est-6,`${F.estimatedPercent}%`,56,teal,640,'start','last')+label(1489,est+38,'estimated',32,teal,500,'start','last')+
 label(1487,meas-6,`${F.measuredPercent}%`,56,blue,640,'start','last')+label(1489,meas+38,'measured',32,blue,500,'start','last')+
 path(`M1426 ${est} h19 V${meas} h-19`,orange,4,'error-mark')+
 label(1459,140,`${F.overestimate_pp} points`,62,orange,670,'middle','error-mark')+
 label(1459,211,'overestimated',43,orange,500,'middle','error-mark'))+
 cap('XGBoost missed the sharp decline near the end of this cell’s life.')
}
const T=d.transfer,L=d.late
const auditRow=body=>'<g class="audit-row">'+body+'</g>'
const auditValue=(x,y,n,color=ink,align='start',size=40)=>label(x,y,format(n),size,color,630,align,'audit-value')
function lateLife(){
 const x=v=>520+v*242
 return title('How certain are late-life estimates?','Only nine test cells reached 80% SOH or below.')+
 svg('Mean absolute error by measured health with 95% cell-bootstrap intervals',
 label(150,318,'SOH band',32,muted)+label(434,318,'Cells',32,muted,500,'end')+
 label(520,318,'MAE · SOH points',32,muted)+label(1625,318,'95% interval',32,muted,500,'middle')+
 repeat(5,i=>path('M'+x(i)+' 355 V863',grid,2,'')+label(x(i),909,i,28,muted,480,'middle'))+
 L.rows.map((r,i)=>{
   const y=407+101*i,c=i===4?orange:blue
   return auditRow(label(150,y+12,r.bin.replace('<=','≤').replace('-','–')+'%',38,c,600)+
     label(434,y+12,r.cells,36,ink,500,'end')+path('M'+x(r.low)+' '+y+' H'+x(r.high),c,5,'audit-line')+
     dot(x(r.mae),y,12,c,'audit-point')+label(x(r.mae),y-20,r.mae.toFixed(2),29,c,620,'middle','audit-value')+
     label(1625,y+12,r.low.toFixed(2)+' – '+r.high.toFixed(2),34,c,550,'middle'))
 }).join(''))+cap('The lowest band contains 260 cycles. Resampling whole cells gives a wide interval.')
}
function protocols(){
 const bars=['cv','test'].map((key,i)=>{
   const y=444+i*270
   return label(880,y-46,i?'Held-out test':'Five-fold validation',37,ink,570)+
    ['cell','protocol'].map((kind,j)=>{
      const val=T[kind].full[key],w=val*506,cy=y+81*j
      return auditRow(rect(880,cy,w,40,j?teal:blue,'audit-bar',4)+auditValue(904+w,cy+33,val))
    }).join('')
 }).join('')
 return title('Does accuracy hold on unseen protocols?','The second split holds out entire charging protocols. We retuned XGBoost for each split.')+
 svg('Full-model error under cell and protocol grouping',
 label(150,501,T.protocols,155,blue,650,'start','audit-point')+
 label(150,582,'unseen protocols',58,ink,580)+label(151,666,T.cells+' test cells',44,muted)+
 path('M770 315 V860',grid,2,'')+
 dot(890,299,11,blue,'')+label(915,309,'By cell',30,ink)+dot(1080,299,11,teal,'')+label(1105,309,'By protocol',30,ink)+
 label(1755,309,'MAE · SOH points',30,muted,480,'end')+bars)+
 cap('Validation error rose more than test error. The two holdouts share only two cells.')
}
function chargeTime(){
 const rows=[['Protocol only','policy'],['Cycle only','cycle'],['No charge time','no_time'],['Restore change only','change_only_time'],['All 13 inputs','full']]
 const x=v=>605+v*295
 return title('What does charge time add?','We removed all three charge-time features, then restored only the change from the prior median.')+
 svg('XGBoost error on 14 unseen protocols, lower is better',
 label(605,313,'Test MAE · SOH points',32,muted,520)+
 repeat(4,i=>path('M'+x(i)+' 354 V873',grid,2,'')+label(x(i),919,i,28,muted,490,'middle'))+
 rows.map(([name,key],i)=>{
   const v=T.protocol[key].test,y=405+105*i
   return auditRow(label(150,y+13,name,38,ink,520)+rect(605,y-19,x(v)-605,38,[silver,silver,orange,teal,blue][i],'audit-bar',4)+
     auditValue(x(v)+23,y+13,v))
 }).join(''))+cap('On unseen protocols, the change from a cell’s own median recovered much of the lost accuracy.')
}
function timing(){
 const results=[['Charge complete','pre_discharge',teal,'8 inputs'],['Discharge complete','full',blue,'13 inputs']]
 return title('Can we estimate SOH before discharge?','At charge completion, we know the cycle count, charge time, resistance and prior readings.')+
 svg('Test errors at charge completion and discharge completion for two separate holdouts',
 label(150,610,'Test MAE',37,muted,550)+label(150,657,'SOH points',31,muted,450)+
 label(150,759,'Original holdout',37,ink,540)+label(150,870,'Unseen protocols',37,ink,540)+
 path('M150 432 H1760',silver,4,'audit-line')+
 results.map(([name,key,c,n],i)=>{
   const x=811+i*621
   return auditRow(label(x,366,name,44,c,610,'middle')+dot(x,432,18,c,'audit-point')+
    label(x,515,n,34,muted,540,'middle')+
    repeat(i?13:8,j=>rect(x+28*(j-(i?6:3.5))-9,569,18,40,c,'audit-tile',3))+
    auditValue(x,766,T.cell[key].test,c,'middle',66)+auditValue(x,877,T.protocol[key].test,c,'middle',66))
 }).join('')+path('M150 687 H1750',grid,2,''))+
 cap('Removing current-cycle temperature features changed test MAE by less than 0.011 points on either split.')
}
function calibration(){
 const x=v=>618+v*474
 return title('What counts as 100% health?','We compared the rated 1.1 Ah with each cell’s median capacity over cycles 2–6.')+
 svg('Nominal and initial-capacity targets compared after cycle six',
 dot(161,318,11,blue,'')+label(187,328,'Rated capacity',33,ink,510)+dot(521,318,11,teal,'')+label(547,328,'Initial capacity',33,ink,510)+
 label(1735,328,'Test MAE · SOH points',32,muted,480,'end')+
 repeat(4,i=>path('M'+x(.5+i*.5)+' 381 V873',grid,2,'')+label(x(.5+i*.5),919,(.5+i*.5).toFixed(1),28,muted,490,'middle'))+
 d.calibration.rows.map((r,i)=>{
   const y=447+121*i,a=x(r.relative),b=x(r.soh_percent)
   return auditRow(label(150,y+14,shortName(r.model),39,ink,550)+path('M'+a+' '+y+' H'+b,silver,5,'audit-line')+
     dot(a,y,12,teal,'audit-point')+dot(b,y,12,blue,'audit-point')+auditValue(a-24,y+13,r.relative,teal,'end',36)+
     auditValue(b+24,y+13,r.soh_percent,blue,'start',36))
 }).join(''))+cap('All four models improved after calibration, which requires five early discharge measurements.')
}
function conclusion(){
 const lines=['Sensors beat cycle count alone.','We can estimate SOH after charging.','Late-life accuracy is uncertain.']
 return '<div class="light"></div>'+cell(1362,95,315,true)+svg('Three findings from validation and the held-out test',
 lines.map((line,i)=>{
   const y=314+i*217
   let icon
   if(i===0)icon=A.rows.slice(0,2).map((r,j)=>rect(148,y-37+j*42,51*r.validationMAE_pp,21,j?blue:silver,'',3)).join('')
   if(i===1)icon=repeat(13,j=>rect(148+j*11,y-34,7,68,j<T.inputs?teal:grid,'',2))
   if(i===2)icon=[0,1].map(j=>path(F.curve.map(([cycle,m,p],k)=>(k?'L':'M')+(148+cycle*.83)+' '+(y+42-((j?p:m)-75)*3.65)).join(' '),j?orange:blue,3,'')).join('')
   return `<g class="takeaway">${icon}${label(355,y+16,line,53,i===2?ink:blue,580)}</g>`
 }).join(''))
}
const members=[
  ['Khalid AlAmoudi','2445931',khalid,'Wearing glasses and headphones'],
  ['Ali Karzon','2445963',ali,'Lining up a pool shot'],
  ['Muhannad AlGhazali','2445944',muhannad,'Holding a fishing line and his catch'],
  ['Osama AlSaadi','2445965',osama,'Wearing a white thobe and lanyard']
]
function team(){
  return title('Our team')+'<div class="lineup">'+members.map(([name,id,photo,action])=>
    '<figure class="member"><div class="portrait">'+
      '<img class="mono" alt="" aria-hidden="true" src="'+photo+'">'+
      '<img class="colour" alt="'+action+'" src="'+photo+'"></div>'+
      '<figcaption><strong>'+name+'</strong><span>'+id+'</span></figcaption></figure>'
  ).join('')+'</div>'
}
function resources(){
 const repo='https://github.com/iKhalidf/battery-intelligence'
 const hosted=location.hostname.endsWith('.vercel.app')
 const pdf=hosted?'./paper.pdf':URL.createObjectURL(new Blob(
   [Uint8Array.from(atob(__PAPER_BASE64__),char=>char.charCodeAt(0))],{type:'application/pdf'}))
 const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5 M5 5 H19 V19"/></svg>'
 return title('Thank you')+
   '<div class="destinations">'+
   '<a class="paper-link" href="'+pdf+'" target="_blank" rel="noopener noreferrer" aria-label="Open the research paper (PDF)">'+
     '<div class="paper-stack" aria-hidden="true">'+
       '<img class="sheet left-page" src="'+secondPage+'" alt="">'+
       '<img class="sheet right-page" src="'+resultsPage+'" alt="">'+
       '<img class="sheet front-page" src="'+firstPage+'" alt="">'+
     '</div><span class="resource-name">Paper (PDF)'+arrow+'</span></a>'+
   '<a class="repo-link" href="'+repo+'" target="_blank" rel="noopener noreferrer" aria-label="Open the GitHub repository">'+
     '<div class="macbook" aria-hidden="true"><div class="lid"><div class="glass">'+
       '<div class="mac-bar"><i></i><i></i><i></i><span>github.com/iKhalidf/battery-intelligence</span></div>'+
       '<div class="repo-window"><img class="repo-scroll" src="'+repositoryShot+'" alt=""></div>'+
     '</div></div><div class="keyboard-base"></div></div>'+
     '<span class="resource-name">GitHub repository'+arrow+'</span></a></div>'
}
export const content=[
 ['features','Cycle features',featureMatrix,'Seven readings describe the current cycle. Temperature contributes its mean, minimum, maximum and range. For resistance, mean temperature and charge time, we compute the prior median and the difference from it. Each median needs at least three valid observations among the previous ten.'],
 ['target','Measuring health',target,'We divide measured discharge capacity by the nominal 1.1 Ah and multiply by 100. Both charge and discharge capacity are excluded from the predictors. The estimator uses cycle summaries, so this is a current-cycle estimate.'],
 ['split','Unseen batteries',split,'We kept 25 cells untouched until final testing. Within the 99 training cells, five groups took turns as the validation set. The highlighted groups contain 20, 20, 20, 20 and 19 cells. The physical arrangement is illustrative.'],
 ['models','Four regressors',algorithms,'Ridge fits a linear model with an L2 penalty. A tree splits observations into regions. A forest averages randomized trees. XGBoost adds trees sequentially to reduce its regularized loss. Optuna used a tree-structured Parzen estimator to tune XGBoost in 40 trials.'],
 ['results','Held-out performance',results,'Mean absolute error averages the cycle errors within each cell first. A long-lived cell has the same weight as a short-lived one. Advance to see the pooled mean squared error and R². Lower MAE and MSE are better. Higher R² is better.'],
 ['uncertainty','How certain is the lead?',uncertainty,'The paired bootstrap resampled the 25 test cells 5,000 times. Zero lies within the 95% interval. The five additional comparisons used only development cells, with 79 for fitting and 20 for evaluation per split. The mean MAEs were 1.100 for XGBoost and 1.134 for random forest.'],
 ['ablation','Measurements matter',ablation,'The reduction compares all 13 predictors with cycle number alone. We held the XGBoost settings fixed. Mutual information selected the same seven features in every training fold. Their small validation advantage does not establish better performance on unseen test cells.'],
 ['importance','Feature importance',importance,'Advance from the four largest contributions to all 13 predictors. We sampled 100 cycles per test cell and gave each cell equal weight. Contributions measure model reliance and do not identify physical causes.'],
 ['failure','When the model fails',curves,'The solid line is measured SOH. The dashed line is the XGBoost estimate. Advance to reveal the final gap. All 170 recorded pairs are shown. This was the highest-error test cell for all four models.'],
 ['late','Late-life uncertainty',lateLife,`The dots show XGBoost MAE per cell and the lines show 95% intervals from 5,000 cell resamples. The lowest bin contains only nine cells. Across all 25 cells, MAE rose from ${L.first} points in the first fifth of recorded life to ${L.last} in the last fifth.`],
 ['protocols','Unseen protocols',protocols,'Thirteen original test cells shared a protocol with training cells. We grouped by both charge rates and the switching state of charge. With the same 99 development cells and fixed settings, grouping by protocol also increased validation error. Both holdouts stayed within the training range of charge times.'],
 ['timedrop','Charge-time ablation',chargeTime,'The first two rows use protocol settings or cycle number alone. The third keeps the other ten predictors. The fourth restores only the difference between current charge time and the cell’s recent median. We refitted each model using the full model’s settings.'],
 ['timing','Before discharge',timing,'The charge-completion model keeps the cycle count, charge time, resistance, three prior medians and two deviations. Resistance was measured during charging. No current temperature summary enters this estimate. Similar average errors do not establish equivalence.'],
 ['calibration','Capacity reference',calibration,'The rated capacity makes 80% SOH equal to 0.88 Ah for every cell. The alternative needs five early discharges. Both fits use identical cycles after cycle 6. The target changes, so lower error alone does not make it preferable.'],
 ['close','What we learned',conclusion,`Measurements cut validation error by 57.8% on cell folds. At charge completion, eight inputs gave ${T.protocol.pre_discharge.test} points of error on 25 cells from 14 unseen protocols. Only nine original test cells reached 80% SOH or below.`],
 ['team','Our team',team,'Khalid AlAmoudi, Ali Karzon, Muhannad AlGhazali and Osama AlSaadi.'],
 ['thanks','Thank you',resources,'Open the paper for the full study or visit GitHub for the dataset, notebook and model.']
]
export function addSlides(){
 for(const [id,name,make] of content){
   const el=document.createElement('section')
   el.id=id
   el.className='story'
   el.hidden=true
   el.setAttribute('aria-label',name)
   el.innerHTML=make()
   document.querySelector('#number').before(el)
 }
}
