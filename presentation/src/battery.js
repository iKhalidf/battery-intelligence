import * as T from 'three'

// A single construction shared by the whole array. All dimensions relative to radius.
const W=1920,H=1080
export function population(mount, count){
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true})
  if(!gl) return null
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
  renderer.setSize(W,H,false)
  mount.append(canvas)
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-W/2,W/2,H/2,-H/2,.1,600)
  const places=[]
  for(let z=0;z<11;z++)for(let x=0;x<12;x++){
    if((z===0||z===10)&&(x<2||x>9))continue
    places.push(new T.Vector3((x-5.5)*2.38,0,(z-5)*2.38))
  }
  if(places.length!==count)throw Error('Cell count does not match study')
  const seed=places[places.findIndex(v=>v.z===0&&v.x>0)]
  const root=new T.Group()
  scene.add(root)
  const parts=[]
  const cohort=new T.InstancedBufferAttribute(new Float32Array(count),1)
  // The highlights are analytic studio softboxes on the curved metal surfaces.
  function metal(kind){
    return new T.ShaderMaterial({
      uniforms:{kind:{value:kind}},
      vertexShader:'attribute float cohort; varying float groupId; varying vec3 n; varying vec3 p; void main(){groupId=cohort;n=normalize(normalMatrix*mat3(instanceMatrix)*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader:[
        'uniform float kind; varying float groupId; varying vec3 n; varying vec3 p;',
        'float box(float u,float m,float w){float v=(u-m)/w;return exp(-v*v);}',
        'void main(){vec3 N=normalize(n);float s=N.x;float a=atan(p.x,p.z);',
        'float light=.26+.38*box(s,-.54,.36)+.72*box(s,.36,.25)+.4*box(s,-.89,.11)+.18*box(s,.89,.11);',
        'float bright=.42*box(s,-.6,.065)+.34*box(s,.45,.085)+.32*box(abs(s),.94,.045);',
        'float brushed=.60+.18*cos(2.*a+1.)+.17*sin(4.*a+.4)+.05*sin(8.*a);',
        'float top=smoothstep(.84,.99,abs(N.y)*.85+max(N.z,0.)*.52);',
        'float l=mix(light,brushed,top);',
        'vec3 steel=mix(vec3(.23,.30,.41),vec3(1.04,1.07,1.1),l);',
        'vec3 blue=mix(vec3(.005,.105,.29),vec3(.06,.59,1.),pow(l,1.75));',
        'vec3 orange=mix(vec3(.48,.16,.055),vec3(1.,.65,.28),l);',
        'blue=mix(blue,orange,max(0.,groupId));',
        'blue=mix(blue,vec3(.01,.51,.56)+l*.35,max(0.,-groupId));',
        'vec3 col=kind<.5?blue:steel; if(kind>1.5)col=vec3(.065,.145,.225)+l*.09;',
        'if(kind<1.5)col+=vec3(.87,.94,1.)*bright*(1.-top);',
        'if(kind<.5)col*=.93+.08*p.y;',
        'gl_FragColor=vec4(col,1.);}'
      ].join('\n')
    })
  }
  const blue=metal(0),steel=metal(1),seal=metal(2)
  function part(geometry,material,y,tilt=0){
    geometry.setAttribute('cohort',cohort)
    const mesh=new T.InstancedMesh(geometry,material,count)
    mesh.frustumCulled=false
    mesh.position.y=y
    if(tilt) geometry.rotateX(tilt)
    root.add(mesh)
    parts.push(mesh)
  }
  const cylinder=(r,h,y,mat)=>part(new T.CylinderGeometry(r,r,h,48),mat,y)
  const lip=(r,h,y,mat)=>part(new T.TorusGeometry(r,h,8,48),mat,y,Math.PI/2)
  cylinder(1,4.53,2.4,blue)
  cylinder(.987,.19,.13,steel)
  lip(.943,.054,.09,steel)
  lip(.934,.065,4.64,blue)
  cylinder(.895,.075,4.686,seal)
  cylinder(.786,.085,4.75,steel)
  lip(.767,.032,4.775,steel)
  cylinder(.515,.07,4.818,seal)
  cylinder(.468,.18,4.915,steel)
  lip(.44,.028,4.998,steel)
  part(new T.PlaneGeometry(4.8,4.8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 q; void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q; void main(){float d=length(q-vec2(.52,.49));gl_FragColor=vec4(.015,.135,.29,.37*(1.-smoothstep(.06,.49,d)));}'
  }),0,-Math.PI/2)
  const m=new T.Matrix4(), target=new T.Vector3()
  let previous=-1
  function draw(t,split=null,separation=0,fold=-1){
    const frame=[t,!!split,separation,fold].join('/')
    if(previous===frame)return
    previous=frame
    const u=Math.min(1,t*1.24)
    const elevation=T.MathUtils.lerp(.39,.794,t),azimuth=T.MathUtils.lerp(.29,.562,t)-.38*separation
    target.copy(seed).multiplyScalar(1-t)
    target.y=2.51
    camera.position.set(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation)).multiplyScalar(120).add(target)
    camera.lookAt(target)
    const zoom=split?21+4*separation:129*Math.pow(29.7/129,t)
    const cx=split?960:1314+266*(1-t),cy=split?577:528
    camera.left=-cx/zoom;camera.right=(W-cx)/zoom;camera.top=cy/zoom;camera.bottom=(cy-H)/zoom
    camera.updateProjectionMatrix()
    places.forEach((point,i)=>{
      const distance=point.distanceTo(seed)
      const amount=point===seed?1:T.MathUtils.smoothstep(u,.015+.029*distance,.31+.029*distance)
      const k=Math.max(.00001,amount)
      m.makeScale(k,k,k)
      cohort.setX(i,0)
      if(split){
        const test=i>=split.trainingCells,j=test?i-split.trainingCells:i
        const side=test?5:10
        const row=Math.floor(j/side)
        const active=!test && Math.floor(j/20)===fold
        const x=(j%side-(side-1)/2)*2.57+(test?18.25:-15.35)
        const z=(row-(side-1)/2)*2.5+(test?-3.38:2.86)
        cohort.setX(i,test?separation:active?-1:0)
        m.setPosition(T.MathUtils.lerp(point.x,x,separation),active?1.4:0,T.MathUtils.lerp(point.z,z,separation))
      } else m.setPosition(point.x,0,point.z)
      for(const mesh of parts)mesh.setMatrixAt(i,m)
    })
    cohort.needsUpdate=true
    for(const mesh of parts)mesh.instanceMatrix.needsUpdate=true
    renderer.render(scene,camera)
  }
  return {draw,canvas,count:places.length}
}
