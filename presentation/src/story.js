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
 return title('Error on unseen cells',`Mean absolute error (MAE) gives each of the ${S.testCells} cells equal weight.`)+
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
function conclusion(){
 const lines=['Measurements improve estimation.','Fewer features may suffice.','Rapid degradation remains difficult.']
 return '<div class="light"></div>'+cell(1362,95,315,true)+svg('Three findings from validation and the held-out test',
 lines.map((line,i)=>{
   const y=314+i*217
   let icon
   if(i===0)icon=A.rows.slice(0,2).map((r,j)=>rect(148,y-37+j*42,51*r.validationMAE_pp,21,j?blue:silver,'',3)).join('')
   if(i===1)icon=repeat(13,j=>rect(148+j*11,y-34,7,68,j<7?teal:grid,'',2))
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
 ['features','From measurements to features',featureMatrix,'Seven readings describe the current cycle. Temperature contributes its mean, minimum, maximum and range. For resistance, mean temperature and charge time, we compute the prior median and the difference from it. Each median needs at least three valid observations among the previous ten.'],
 ['target','Measuring health',target,'We divide measured discharge capacity by the nominal 1.1 Ah and multiply by 100. Both charge and discharge capacity are excluded from the predictors. The estimator uses cycle summaries, so this is a current-cycle estimate.'],
 ['split','Unseen batteries',split,'We kept 25 cells untouched until final testing. Within the 99 training cells, five groups took turns as the validation set. The highlighted groups contain 20, 20, 20, 20 and 19 cells. The physical arrangement is illustrative.'],
 ['models','Four regressors',algorithms,'Ridge fits a linear model with an L2 penalty. A tree splits observations into regions. A forest averages randomized trees. XGBoost adds trees sequentially to reduce its regularized loss. Optuna used a tree-structured Parzen estimator to tune XGBoost in 40 trials.'],
 ['results','Held-out performance',results,'Mean absolute error averages the cycle errors within each cell first. A long-lived cell has the same weight as a short-lived one. Advance to see the pooled mean squared error and R². Lower MAE and MSE are better. Higher R² is better.'],
 ['uncertainty','How certain is the lead?',uncertainty,'The paired bootstrap resampled the 25 test cells 5,000 times. Zero lies within the 95% interval. The five additional comparisons used only development cells, with 79 for fitting and 20 for evaluation per split. The mean MAEs were 1.100 for XGBoost and 1.134 for random forest.'],
 ['ablation','Measurements matter',ablation,'The reduction compares all 13 predictors with cycle number alone. We held the XGBoost settings fixed. Mutual information selected the same seven features in every training fold. Their small validation advantage does not establish better performance on unseen test cells.'],
 ['importance','Feature importance',importance,'Advance from the four largest contributions to all 13 predictors. We sampled 100 cycles per test cell and gave each cell equal weight. Contributions measure model reliance and do not identify physical causes.'],
 ['failure','When the model fails',curves,'The solid line is measured SOH. The dashed line is the XGBoost estimate. Advance to reveal the final gap. All 170 recorded pairs are shown. This was the highest-error test cell for all four models.'],
 ['close','What we learned',conclusion,'Sensor measurements and history cut validation error by 57.8%. Seven predictors performed similarly in validation. The large miss on b2c1 shows why average error alone is insufficient.'],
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
