import {type MouseEvent,useEffect,useRef,useState} from 'react'
import photo from './eyes.webp'
import song from './song.m4a'

const name='JOSHITHA',W=1100,H=456,tilt=.039
const sat=(x:number)=>Math.min(1,Math.max(0,x))
function smooth(x:number){x=sat(x);return x*x*(3-2*x)}
function surface(w:number,h:number){
  const c=document.createElement('canvas');c.width=w;c.height=h
  return c.getContext('2d')!
}
// Traced lid landmarks in the upright, uncropped source.
const lids=[
 [[170,438,438],[193,422,465],[226,405,478],[263,396,482],[307,395,478],[350,404,473],[385,425,474],[406,447,475],[415,471,471]],
 [[714,467,467],[733,439,466],[774,399,461],[816,377,460],[858,373,458],[900,382,451],[938,397,437],[979,418,418]]
]
function portrait(img:HTMLImageElement){
 const src=surface(1182,665)
 src.translate(0,665);src.rotate(-Math.PI/2);src.drawImage(img,0,0)
 const rgb=src.getImageData(0,0,1182,665).data
 const grey=new Float32Array(1182*665)
 for(let i=0;i<grey.length;i++)grey[i]=(.23*rgb[i*4]+.67*rgb[i*4+1]+.1*rgb[i*4+2])/255
 const tone=new Float32Array(grey.length)
 for(let y=100;y<620;y++)for(let x=18;x<1164;x++){
   const i=y*1182+x,v=grey[i]
   let mean=0
   for(let j=-12;j<=12;j+=6)for(let k=-12;k<=12;k+=6)mean+=grey[i+j*1182+k]
   tone[i]=sat(.065+1.04*v**1.39+.55*(v-mean/25))
 }
 const field=surface(W,H),data=field.createImageData(W,H),buf=data.data
 const regions=lids.map((points,n)=>{
   const cx=n?864:311,cy=n?404:425,cols=[]
   let k=1
   for(let x=points[0][0];x<points.at(-1)![0];x++){
     while(x>points[k][0])k++
     const a=points[k-1],b=points[k],u=(x-a[0])/(b[0]-a[0])
     cols.push({x,top:a[1]+u*(b[1]-a[1]),bottom:a[2]+u*(b[2]-a[2]),edge:smooth(Math.min(x-points[0][0],points.at(-1)![0]-x)/26)})
   }
   return {cx,cy,cols}
 })
 function paint(x:number,y:number,v:number){
   const i=4*((y-140)*W+x-40)
   buf[i]=222*v;buf[i+1]=236*v;buf[i+2]=255*v;buf[i+3]=255
 }
 for(let y=140;y<596;y++)for(let x=40;x<1140;x++){
   const dy=y-368+tilt*(x-590)
   const fade=smooth((228-Math.abs(dy))/105)*smooth((550-Math.abs(x-590))/108)
   paint(x,y,tone[y*1182+x]*fade)
 }
 field.putImageData(data,0,0)
 function update(dx:number,dy:number,blink:number){
   for(const {cx,cy,cols} of regions){
    for(const {x,top,bottom,edge} of cols){
     const close=blink*(bottom-top),upper=top+close*.84,lower=bottom-close*.16
     for(let y=Math.floor(top)-48;y<bottom+24;y++){
       let sx=x,sy=y
       // Slide the upper lash line down, easing to zero at the brow.
       if(y<upper)sy-=close*.84*smooth((y-top+48)/(upper-top+48))
       else if(y>lower)sy+=close*.16*smooth((bottom+24-y)/(bottom+24-lower))
       else {
        const iris=smooth((91-Math.sqrt((x-cx)**2+(y-cy)**2))/32)*edge*smooth(Math.min(y-upper,lower-y)/7)
        sx-=dx*iris;sy-=dy*iris
       }
       const i=(sy|0)*1182+(sx|0),fx=sx%1,fy=sy%1
       let v=(tone[i]*(1-fx)+tone[i+1]*fx)*(1-fy)+(tone[i+1182]*(1-fx)+tone[i+1183]*fx)*fy
       if(y<upper){
         const blend=blink*edge*smooth((upper-y-7)/20)*smooth((y-top+48)/32)
         v+=blend*(tone[(Math.floor(top)-57)*1182+x]*.94-v)
       }
       paint(x,y,v*smooth((228-Math.abs(y-368+tilt*(x-590)))/105))
     }
    }
   }
   field.putImageData(data,0,0,120,150,830,232)
 }
 return {field,update,tone,buf}
}

// Extended cinematic timeline so the full-screen building animation lasts several seconds.
const T_SETTLED=10600

function play(canvas:HTMLCanvasElement,img:HTMLImageElement,onState?:(s:{showCaption:boolean,zoomed:boolean})=>void){
 const ctx=canvas.getContext('2d')!,{field,update,tone,buf}=portrait(img)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const title=surface(W,H)
 title.font='600 144px Georgia,serif';title.textAlign='center';title.textBaseline='middle'
 title.fillStyle='white';title.fillText(name,550,234)
 const alpha=title.getImageData(0,0,W,H).data,origins:number[]=[]
 for(let i=0;i<W*H;i++)if(alpha[i*4+3]>160)origins.push(i)
 const stamp=surface(180,40)
 stamp.font='bold 39px monospace';stamp.textAlign='center';stamp.textBaseline='middle'
 stamp.strokeStyle='white';stamp.lineWidth=1.9;stamp.strokeText(name,90,21,172);stamp.fillStyle='white';stamp.fillText(name,90,21,172)
 const sprites=[surface(48,12),surface(24,9)]
 for(const sprite of sprites)sprite.drawImage(stamp.canvas,0,0,sprite.canvas.width,sprite.canvas.height)
 const grid=surface(W*2,H*2),layer=surface(W*2,H*2)
 grid.scale(2,2);layer.scale(2,2)
 let seed=42
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 type Part={x:number,y:number,w:number,h:number,ox:number,oy:number,rx:number,ry:number,delay:number}
 const particles:Part[]=[]
 for(let y=4,row=0;y<H;y+=6,row++){
   for(let x=12+(row%2)*12;x<W-8;x+=24){
    const index=(y+140)*1182+x+40
    const fine=Math.abs(tone[index-6]-tone[index+6])>.16||Math.abs(tone[index-7092]-tone[index+7092])>.16
    const parts=fine?2:1
    for(let j=0;j<parts;j++){
     const o=origins[Math.floor(rand()*origins.length)]
     const a=rand()*Math.PI*2
     const dist=.24+Math.sqrt(rand())*.74
     const p:Part={
      x:x+(j-(parts-1)/2)*12,
      y,
      w:24/parts,
      h:fine?4.6:5.85,
      ox:o%W,
      oy:Math.floor(o/W),
      // Normalized full-viewport scatter direction so words spread over the entire screen
      // on mobile, tablet, and laptop regardless of aspect ratio.
      rx:Math.cos(a)*dist,
      ry:Math.sin(a)*dist,
      delay:rand()*.72
     }
     particles.push(p)
     grid.drawImage(sprites[parts-1].canvas,p.x-p.w/2,y-p.h/2,p.w,p.h)
    }
   }
 }
 let width=0,height=0,s=1,dpr=1,mobile=false
 type Drop={x:number,y:number,len:number,speed:number,alpha:number,size:number,charIdx:number,isWord:boolean}
 type Star={x:number,y:number,size:number,phase:number,speed:number,hero:boolean,tint:string,baseAlpha:number}
 type Mote={x:number,y:number,vx:number,vy:number,r:number,phase:number,alpha:number}
 type Spark={x:number,y:number,vx:number,vy:number,size:number,born:number}
 let drops:Drop[]=[],stars:Star[]=[],motes:Mote[]=[],sparks:Spark[]=[]
 function initAmbient(){
  const rainCount=mobile?Math.max(24,Math.round(width/14)):Math.max(42,Math.round(width/24))
  drops=Array.from({length:rainCount},()=>{
   const z=.35+rand()*.65
   return {
    x:Math.round(rand()*width),
    y:-rand()*height*.6,
    len:Math.round(20+z*(mobile?60:84)),
    speed:90+z*210,
    alpha:.1+z*.24,
    size:mobile?(z>.72?2:1):(z>.78?1.6:1),
    charIdx:Math.floor(rand()*name.length),
    isWord:rand()<.34
   }
  })
  const starCount=mobile?62:78
  const tints=['244,249,255','196,222,255','255,248,232','214,234,255']
  stars=Array.from({length:starCount},(_,i)=>{
   const hero=i<(mobile?16:22)
   return {
    x:rand()*width,
    y:rand()*height,
    size:hero?(mobile?3+rand()*3:3.5+rand()*4.5):(mobile?(rand()>.55?2:1):(1+rand()*1.4)),
    phase:rand()*Math.PI*2,
    speed:.0012+rand()*.0024,
    hero,
    tint:tints[Math.floor(rand()*tints.length)],
    baseAlpha:hero?(.55+rand()*.42):(.28+rand()*.45)
   }
  })
  const moteCount=mobile?20:36
  motes=Array.from({length:moteCount},()=>({
   x:rand()*width,
   y:rand()*height,
   vx:(rand()-.5)*9,
   vy:-(3+rand()*8),
   r:mobile?(rand()>.65?2:1):(.8+rand()*1.5),
   phase:rand()*Math.PI*2,
   alpha:.14+rand()*.28
  }))
 }
 function resize(){
  width=innerWidth;height=innerHeight;dpr=Math.min(3,devicePixelRatio||1)
  mobile=width<640||height>width*1.15
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)
  canvas.style.imageRendering=mobile?'pixelated':'auto'
  // Keep portrait comfortably proportioned in the middle on every screen size & aspect ratio
  // (never stretched edge-to-edge on wide laptops or tablets).
  const fitW=mobile?width*.96:Math.min(width*.84,1220)
  const fitH=mobile?height*.62:Math.min(height*.72,560)
  s=Math.min(fitW/W,fitH/H)
  initAmbient()
 }
 resize()
 const taps:{x:number,y:number,t:number}[]=[]
 let cached=false;let start=performance.now(),last=start,frame=0,gx=0,gy=0,tx=0,ty=0,until=-1,blinkAt=11300,nextLook=10800,mx=0,my=0
 let zoomed=false,focusX=0,focusY=0,progress=0,lastCaption=false,lastZoomEmit=false
 function spawnSparks(sx:number,sy:number,now:number){
  for(let i=0;i<14;i++){
   const a=Math.PI*2*i/14+(rand()-.5)*.35
   const sp=28+rand()*68
   sparks.push({x:sx,y:sy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.85-8,size:mobile?(rand()>.5?2:1):(1.2+rand()*1.6),born:now})
  }
  if(sparks.length>70)sparks.splice(0,sparks.length-70)
 }
 function toggleZoom(active:boolean){
   zoomed=active
   canvas.style.cursor=active?'zoom-out':'zoom-in'
 }
 toggleZoom(false)
 function pointer(e:PointerEvent){
  const now=performance.now()
  if(!reduced.matches&&now-start<T_SETTLED+50)return
  const x=(e.clientX-width/2)/s,y=(e.clientY-height/2)/s
  tx=Math.tanh(x/300)*11;ty=Math.tanh(y/220)*4.5;until=now+1400
  if(e.type==='pointerdown'&&zoomed){toggleZoom(false);taps.length=0;return}
  if(e.type==='pointerdown'&&Math.abs(x)<=550&&Math.abs(y)<228){
    focusX=x;focusY=y;toggleZoom(true)
    taps.push({x,y,t:now});if(taps.length>6)taps.shift()
    if(!reduced.matches)spawnSparks(e.clientX-width/2,e.clientY-height/2,now)
    if(blinkAt>now-start+600)blinkAt=now-start+360
  }
 }
 function key(e:KeyboardEvent){
  if(e.key==='Escape'){toggleZoom(false);taps.length=0}
  if(e.key.toLowerCase()==='r'&&!e.repeat){
   toggleZoom(false);progress=0;cached=false;start=performance.now();taps.length=0;sparks.length=0;blinkAt=11300;nextLook=10800;gx=gy=mx=my=0;until=-1;update(0,0,0);initAmbient()
  }
 }
 function drawStar(sx:number,sy:number,size:number,rgb:string,a:number,hero:boolean){
  if(a<.015)return
  if(!hero){
   ctx.fillStyle=`rgba(${rgb},${a.toFixed(3)})`
   if(mobile){ctx.fillRect(Math.round(sx),Math.round(sy),size,size)}
   else{ctx.beginPath();ctx.arc(sx,sy,size,0,Math.PI*2);ctx.fill()}
   return
  }
  const rx=mobile?Math.round(sx):sx,ry=mobile?Math.round(sy):sy
  const glow=ctx.createRadialGradient(rx,ry,0,rx,ry,size*2.4)
  glow.addColorStop(0,`rgba(${rgb},${(a*.72).toFixed(3)})`)
  glow.addColorStop(.4,`rgba(${rgb},${(a*.22).toFixed(3)})`)
  glow.addColorStop(1,`rgba(${rgb},0)`)
  ctx.fillStyle=glow
  ctx.beginPath();ctx.arc(rx,ry,size*2.4,0,Math.PI*2);ctx.fill()
  ctx.fillStyle=`rgba(${rgb},${Math.min(1,a*1.05).toFixed(3)})`
  if(mobile){
   const arm=Math.max(3,Math.round(size))
   ctx.fillRect(rx-arm,ry,arm*2+1,1)
   ctx.fillRect(rx,ry-arm,1,arm*2+1)
   ctx.fillStyle=`rgba(255,255,255,${Math.min(1,a*1.2).toFixed(3)})`
   ctx.fillRect(rx,ry,1,1)
  }else{
   const arm=size*1.65,w=Math.max(.7,size*.16)
   ctx.beginPath()
   ctx.moveTo(rx,ry-arm);ctx.lineTo(rx+w,ry-w)
   ctx.lineTo(rx+arm,ry);ctx.lineTo(rx+w,ry+w)
   ctx.lineTo(rx,ry+arm);ctx.lineTo(rx-w,ry+w)
   ctx.lineTo(rx-arm,ry);ctx.lineTo(rx-w,ry-w)
   ctx.closePath();ctx.fill()
  }
 }
 function draw(now:number){
  const still=reduced.matches,t=still?T_SETTLED+2000:now-start,dt=Math.min(80,now-last),dtSec=dt/1000
  last=now
  ctx.setTransform(dpr,0,0,dpr,width*dpr/2,height*dpr/2)
  ctx.fillStyle='black';ctx.fillRect(-width/2,-height/2,width,height)
  progress=still?Number(zoomed):sat(progress+(zoomed?1:-1)*dt/680)
  const mix=smooth(progress),scale=s+(Math.max(4.4,s*3)-s)*mix
  ctx.imageSmoothingEnabled=!mobile||mix>0
  const panX=focusX*(scale-s*(1-mix)),panY=focusY*(scale-s*(1-mix))

  const showCap=t>T_SETTLED+1200&&!zoomed
  if(showCap!==lastCaption||zoomed!==lastZoomEmit){
   lastCaption=showCap;lastZoomEmit=zoomed
   onState?.({showCaption:showCap,zoomed})
  }

  // Soft breathing midnight-navy halo centered behind the eyes.
  const breath=.5+.5*Math.sin(t*.0011)
  const auraR=Math.max(width,height)*.56
  const aura=ctx.createRadialGradient(0,0,auraR*.06,0,0,auraR)
  aura.addColorStop(0,`rgba(18,34,62,${(.16+.06*breath)*(1-.4*mix)})`)
  aura.addColorStop(.55,`rgba(9,16,32,${(.07+.03*breath)*(1-.5*mix)})`)
  aura.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle=aura;ctx.fillRect(-width/2,-height/2,width,height)

  // Rain falls ONLY during intro & building phase (0 -> 10.6s).
  if(!still&&t<T_SETTLED&&drops.length){
   const rainFade=1-smooth((t-(T_SETTLED-1600))/1600)
   if(rainFade>.01){
    ctx.save()
    ctx.textAlign='center';ctx.textBaseline='bottom'
    for(const d of drops){
     d.y+=d.speed*dtSec
     if(d.y-d.len>height){d.y=-rand()*height*.35;d.x=Math.round(rand()*width);d.charIdx=Math.floor(rand()*name.length)}
     const rx=mobile?Math.round(d.x-width/2):d.x-width/2
     const ry=mobile?Math.round(d.y-height/2):d.y-height/2
     const a=d.alpha*rainFade
     if(a<.01)continue
     if(mobile){
      const segs=5,segH=Math.max(2,Math.round(d.len/segs))
      for(let i=0;i<segs;i++){
       const f=1-i/segs
       ctx.fillStyle=`rgba(196,222,255,${(a*f*.78).toFixed(3)})`
       ctx.fillRect(rx,ry-(i+1)*segH,d.size,segH)
      }
      if(d.isWord){
       ctx.font='bold 9px monospace'
       ctx.fillStyle=`rgba(222,238,255,${(a*1.15).toFixed(3)})`
       ctx.fillText(name[d.charIdx],rx+d.size/2,ry-2)
      }
      ctx.fillStyle=`rgba(240,248,255,${Math.min(.92,a*2.5).toFixed(3)})`
      ctx.fillRect(rx,ry,d.size,d.size)
     }else{
      const g=ctx.createLinearGradient(rx,ry-d.len,rx,ry)
      g.addColorStop(0,'rgba(170,210,255,0)')
      g.addColorStop(.82,`rgba(196,224,255,${(a*.65).toFixed(3)})`)
      g.addColorStop(1,`rgba(242,248,255,${Math.min(.88,a*1.95).toFixed(3)})`)
      ctx.fillStyle=g
      ctx.fillRect(rx,ry-d.len,d.size,d.len)
      if(d.isWord){
       ctx.font='bold 10px monospace'
       ctx.fillStyle=`rgba(218,236,255,${(a*.92).toFixed(3)})`
       ctx.fillText(name[d.charIdx],rx+d.size/2,ry-1)
      }
     }
    }
    ctx.restore()
   }
  }

  // Shining twinkling stars fade in behind the picture after the rain clears.
  if(t>T_SETTLED-1000&&stars.length){
   const starFadeIn=(still?1:smooth((t-(T_SETTLED-1000))/2200))*(1-.72*mix)
   if(starFadeIn>.01){
    ctx.save()
    ctx.globalCompositeOperation='screen'
    for(const st of stars){
     const twinkle=still?.75:(st.hero?(.22+.78*Math.pow(.5+.5*Math.sin(t*st.speed+st.phase),2.6)):(.3+.7*(.5+.5*Math.sin(t*st.speed+st.phase))))
     drawStar(st.x-width/2,st.y-height/2,st.size,st.tint,st.baseAlpha*twinkle*starFadeIn,st.hero)
    }
    ctx.restore()
   }
  }

  // Dreamy rising silver stardust motes after the rain clears.
  if(!still&&t>T_SETTLED-700&&motes.length){
   const moteIn=smooth((t-(T_SETTLED-700))/1800)*(1-.68*mix)
   if(moteIn>.01){
    ctx.save()
    for(const m of motes){
     m.x+=m.vx*dtSec;m.y+=m.vy*dtSec
     if(m.y<-8){m.y=height+8;m.x=rand()*width}
     if(m.x<-8)m.x=width+8;else if(m.x>width+8)m.x=-8
     const tw=.4+.6*(.5+.5*Math.sin(t*.0022+m.phase))
     const a=m.alpha*tw*moteIn
     if(a<.015)continue
     const mx2=mobile?Math.round(m.x-width/2):m.x-width/2
     const my2=mobile?Math.round(m.y-height/2):m.y-height/2
     ctx.fillStyle=`rgba(218,236,255,${a.toFixed(3)})`
     if(mobile){ctx.fillRect(mx2,my2,m.r,m.r)}
     else{ctx.beginPath();ctx.arc(mx2,my2,m.r,0,Math.PI*2);ctx.fill()}
    }
    ctx.restore()
   }
  }

  // 0 -> 2.8s: Large glowing JOSHITHA word dead center in the viewport.
  if(t<2800){
   ctx.save();ctx.scale(s,s)
   ctx.globalAlpha=smooth(t/1200)*(1-smooth((t-2000)/800))
   ctx.shadowColor='#adcfff';ctx.shadowBlur=22*s
   ctx.drawImage(title.canvas,-550,-228);ctx.shadowBlur=0;ctx.globalAlpha=1
   ctx.restore()
  }

  while(taps.length&&now-taps[0].t>2000)taps.shift()
  if(t>1850){
   if(t>T_SETTLED){
    if(t>nextLook){
     if(rand()<.35){mx=0;my=0}
     else{mx=(rand()*2-1)*8.5;my=(rand()*2-1)*3.4}
     nextLook=t+950+rand()*1350
    }
    // Average ~30 blinks/min: 290ms blink + ~1710ms gap (1480..1940ms) ≈ 2000ms cycle.
    if(t>blinkAt+290)blinkAt=t+1480+rand()*460
    const b=t-blinkAt,blink=b<0?0:b<100?smooth(b/100):1-smooth((b-100)/190)
    const driftX=Math.sin(t*.0011)*.9,driftY=Math.cos(t*.00085)*.5
    const ease=1-Math.exp(-dt/(now<until?95:220))
    const targetX=(now<until?tx:mx)+driftX,targetY=(now<until?ty:my)+driftY
    gx+=(targetX-gx)*ease;gy+=(targetY-gy)*ease
    update(still?0:gx,still?0:gy,still?0:blink*.995)
   }

   const drawTX=mobile&&mix===0?Math.round(-panX):-panX
   const drawTY=mobile&&mix===0?Math.round(-panY):-panY

   if(mix>0){
    ctx.save();ctx.translate(drawTX,drawTY);ctx.scale(scale,scale);ctx.rotate(tilt)
    const c=Math.cos(tilt),sn=Math.sin(tilt)
    const cx=(panX*c+panY*sn)/scale+550,cy=(panY*c-panX*sn)/scale+228
    const rx=(width+height*sn)/(2*scale)+24,ry=(height+width*sn)/(2*scale)+12
    for(const p of particles){
     if(Math.abs(p.x-cx)>rx||Math.abs(p.y-cy)>ry)continue
     let x=p.x-550,y=p.y-228
     const age=taps.length?(now-taps[taps.length-1].t)/760:1
     if(!still&&age<1){
      const dx=x-focusX*c-focusY*sn,dy=y+focusX*sn-focusY*c
      const r=Math.hypot(dx,dy)+.1
      const wave=9*Math.sin(age*Math.PI)*(1-age)*Math.exp(-(((r-190*age)/32)**2))/r
      x+=wave*dx;y+=wave*dy
     }
     const lum=buf[4*(p.y*W+p.x)+2]/255
     const edge=smooth((550-Math.abs(x))/75)*smooth((228-Math.abs(y))/75)
     ctx.globalAlpha=lum+(1-lum)*.24*mix*edge
     ctx.drawImage(stamp.canvas,x-p.w/2,y-p.h/2,p.w,p.h)
    }
    ctx.restore()
    cached=false
   }else if(t<T_SETTLED){
    // UNCLIPPED FULL-SCREEN SHATTER & RETURN TO CENTER!
    // Words start in the middle inside JOSHITHA, split out across the ENTIRE viewport
    // (scaled to each screen's own width, height & aspect ratio), then fly back to middle
    // to form the eyes.
    const ang=tilt*smooth((t-4900)/4900)
    const cosA=Math.cos(ang),sinA=Math.sin(ang)
    const spreadX=width*.46,spreadY=height*.46
    const flyAlphaFade=1-smooth((t-8600)/1600)
    if(flyAlphaFade>.01){
     for(const p of particles){
      const u=smooth((t-1900-p.delay*1100)/2900)
      const v=smooth((t-4150-p.delay*1750)/4600)
      const oxS=(p.ox-550)*s,oyS=(p.oy-228)*s
      const lx=p.x-550,ly=p.y-228
      const txS=(lx*cosA-ly*sinA)*s
      const tyS=(lx*sinA+ly*cosA)*s
      const sx=(oxS+(p.rx*spreadX-oxS)*u)*(1-v)+v*txS
      const sy=(oyS+(p.ry*spreadY-oyS)*u)*(1-v)+v*tyS
      const z=.35+.65*smooth(u*3)
      const pw=Math.max(10,p.w*s*z*(1+.28*(1-v)))
      const ph=Math.max(4,p.h*s*z*(1+.28*(1-v)))
      ctx.globalAlpha=smooth((t-1880-p.delay*1050)/380)*(.58+.42*v)*flyAlphaFade
      ctx.drawImage(sprites[p.w===24?0:1].canvas,sx-pw/2,sy-ph/2,pw,ph)
     }
     ctx.globalAlpha=1
    }
    // Smoothly materialize the exact luminance-mapped eyes portrait in the middle as words land.
    if(t>5200){
     layer.save()
     layer.clearRect(0,0,W,H)
     layer.drawImage(grid.canvas,0,0,W,H)
     layer.globalCompositeOperation='source-atop'
     layer.globalAlpha=smooth((t-5200)/900);layer.fillStyle='#cfdeee';layer.fillRect(0,0,W,H)
     layer.globalAlpha=smooth((t-5600)/4400)
     layer.drawImage(field.canvas,0,0)
     layer.globalAlpha=1;layer.globalCompositeOperation='source-over'
     layer.restore()
     ctx.save()
     ctx.translate(drawTX,drawTY);ctx.scale(s,s);ctx.rotate(ang)
     ctx.globalAlpha=smooth((t-5200)/3200)
     ctx.drawImage(layer.canvas,-550,-228,W,H)
     ctx.restore()
    }
    cached=false
   }else{
    // Settled interactive eyes portrait centered cleanly in the middle.
    ctx.save();ctx.translate(drawTX,drawTY);ctx.scale(s,s)
    layer.save()
    const moving=taps.some(tap=>now-tap.t<760)&&!still
    if(cached&&!moving){
      layer.beginPath();layer.rect(120,150,830,232);layer.clip()
    }
    cached=!moving
    layer.clearRect(0,0,W,H)
    const ripple=!still&&taps.length&&now-taps[taps.length-1].t<760
    if(!ripple)layer.drawImage(grid.canvas,0,0,W,H)
    else for(const p of particles){
      let x=p.x,y=p.y
      for(const tap of taps){
        const age=(now-tap.t)/760
        if(age>=1)continue
        const dx=x-550-tap.x,dy=y-228-tap.y-tilt*(p.x-550),r=Math.sqrt(dx*dx+dy*dy)+.1
        const wave=9*Math.sin(age*Math.PI)*(1-age)*Math.exp(-(((r-190*age)/32)**2))/r
        x+=wave*dx;y+=wave*dy
      }
      layer.drawImage(sprites[p.w===24?0:1].canvas,x-p.w/2,y-p.h/2,p.w,p.h)
    }
    layer.globalAlpha=1;layer.globalCompositeOperation='source-atop'
    layer.drawImage(field.canvas,0,0)
    layer.globalCompositeOperation='source-over'
    layer.restore()
    ctx.rotate(tilt);ctx.drawImage(layer.canvas,-550,-228,W,H)
    ctx.restore()
   }
  }

  // Delicate diagonal moonlight sheen drifting softly across the eyes every ~14s.
  if(!still&&t>T_SETTLED+2500&&mix<.2){
   const cycle=(t-(T_SETTLED+2500))%14000
   if(cycle<2400){
    const sp=cycle/2400
    const sx=-width*.7+sp*width*1.4
    const sh=ctx.createLinearGradient(sx-140,-height*.2,sx+140,height*.2)
    sh.addColorStop(0,'rgba(210,232,255,0)')
    sh.addColorStop(.5,`rgba(220,238,255,${(.06*Math.sin(sp*Math.PI)).toFixed(3)})`)
    sh.addColorStop(1,'rgba(210,232,255,0)')
    ctx.globalCompositeOperation='screen'
    ctx.fillStyle=sh;ctx.fillRect(-width/2,-height/2,width,height)
    ctx.globalCompositeOperation='source-over'
   }
  }

  // Sparkling silver tap rings and floating bursts on touch.
  if(!still&&sparks.length){
   for(let i=sparks.length-1;i>=0;i--){
    const sp=sparks[i],age=(now-sp.born)/900
    if(age>=1){sparks.splice(i,1);continue}
    const px=sp.x+sp.vx*age,py=sp.y+sp.vy*age+18*age*age
    const a=(1-age)*(1-age)*.88
    ctx.fillStyle=`rgba(232,244,255,${a.toFixed(3)})`
    if(mobile){ctx.fillRect(Math.round(px),Math.round(py),sp.size,sp.size)}
    else{ctx.beginPath();ctx.arc(px,py,sp.size*(1-age*.4),0,Math.PI*2);ctx.fill()}
   }
  }
  for(const tap of taps){
   const a=(now-tap.t)/2000
   const tx2=Math.min(width/2-44,Math.max(44-width/2,tap.x*scale-panX))
   const tyBase=tap.y*scale-panY
   const ty2=tyBase-(still?0:24*a)
   if(!still&&a<.45){
    const rp=a/.45
    ctx.strokeStyle=`rgba(208,230,255,${((1-rp)*(1-rp)*.35).toFixed(3)})`
    ctx.lineWidth=1.2
    ctx.beginPath();ctx.arc(tx2,tyBase,10+rp*74,0,Math.PI*2);ctx.stroke()
   }
   ctx.save();ctx.translate(tx2,ty2)
   const z=(still?1:.8+.2*smooth(a*8))*Math.min(1,width/540)
   ctx.scale(z,z);ctx.globalAlpha=smooth(a*9)*(1-smooth((a-.7)/.3))
   ctx.font='bold 17px monospace';ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.lineWidth=4;ctx.strokeStyle='#05090f';ctx.strokeText(name,0,0)
   ctx.fillStyle='white';ctx.shadowColor='#a3d4ff';ctx.shadowBlur=11;ctx.fillText(name,0,0);ctx.restore()
  }
  frame=requestAnimationFrame(draw)
 }
 frame=requestAnimationFrame(draw)
 window.addEventListener('resize',resize);window.addEventListener('keydown',key)
 canvas.addEventListener('pointermove',pointer);canvas.addEventListener('pointerdown',pointer)
 return ()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);window.removeEventListener('keydown',key);canvas.removeEventListener('pointermove',pointer);canvas.removeEventListener('pointerdown',pointer)}
}

export default function Eyes(){
 const ref=useRef<HTMLCanvasElement>(null)
 const audioRef=useRef<HTMLAudioElement|null>(null)
 const userMutedRef=useRef(false)
 const fadeTimerRef=useRef<number|null>(null)
 const [soundOn,setSoundOn]=useState(false)
 const [ui,setUi]=useState({showCaption:false,zoomed:false})

 function fadeIn(audio:HTMLAudioElement,target=.82,duration=4800){
  if(fadeTimerRef.current!==null)clearInterval(fadeTimerRef.current)
  audio.volume=0
  const started=performance.now()
  fadeTimerRef.current=window.setInterval(()=>{
   const p=Math.min(1,(performance.now()-started)/duration)
   audio.volume=target*Math.pow(p,2.2)
   if(p>=1&&fadeTimerRef.current!==null){clearInterval(fadeTimerRef.current);fadeTimerRef.current=null}
  },30)
 }

 function startAudio(audio:HTMLAudioElement,restart=false){
  if(userMutedRef.current)return
  if(!restart&&!audio.paused){
   if(fadeTimerRef.current===null&&audio.volume<.05){setSoundOn(true);fadeIn(audio)}
   return
  }
  if(restart)audio.currentTime=0
  const req=audio.play()
  if(req)req.then(()=>{setSoundOn(true);fadeIn(audio)}).catch(()=>{setSoundOn(false)})
 }

 function pauseAudio(audio:HTMLAudioElement){
  userMutedRef.current=true
  if(fadeTimerRef.current!==null){clearInterval(fadeTimerRef.current);fadeTimerRef.current=null}
  audio.pause()
  setSoundOn(false)
 }

 function toggleSound(e:MouseEvent<HTMLButtonElement>){
  e.stopPropagation()
  const audio=audioRef.current
  if(!audio)return
  if(!audio.paused&&!userMutedRef.current)pauseAudio(audio)
  else{userMutedRef.current=false;startAudio(audio)}
 }

 useEffect(()=>{
  const audio=audioRef.current
  if(audio){
   audio.loop=true
   audio.volume=0
   startAudio(audio)
  }

  const unlock=()=>{
   const a=audioRef.current
   if(a&&!userMutedRef.current&&a.paused)startAudio(a)
  }
  const onVis=()=>{
   if(document.visibilityState==='visible')unlock()
  }
  const onKey=(e:KeyboardEvent)=>{
   if(e.metaKey||e.ctrlKey||e.altKey)return
   const a=audioRef.current
   if(!a)return
   const k=e.key.toLowerCase()
   if(k==='m'&&!e.repeat){
    if(!a.paused&&!userMutedRef.current)pauseAudio(a)
    else{userMutedRef.current=false;startAudio(a)}
   }else if(k==='r'&&!e.repeat&&!userMutedRef.current){
    startAudio(a,true)
   }else{
    unlock()
   }
  }
  window.addEventListener('pointerdown',unlock,{passive:true})
  window.addEventListener('touchstart',unlock,{passive:true})
  window.addEventListener('click',unlock,{passive:true})
  window.addEventListener('focus',unlock)
  window.addEventListener('keydown',onKey)
  document.addEventListener('visibilitychange',onVis)

  const img=new Image()
  let stop:(()=>void)|undefined
  img.onload=()=>{if(ref.current)stop=play(ref.current,img,setUi)}
  img.src=photo
  return ()=>{
   img.onload=null
   stop?.()
   window.removeEventListener('pointerdown',unlock)
   window.removeEventListener('touchstart',unlock)
   window.removeEventListener('click',unlock)
   window.removeEventListener('focus',unlock)
   window.removeEventListener('keydown',onKey)
   document.removeEventListener('visibilitychange',onVis)
   if(fadeTimerRef.current!==null){clearInterval(fadeTimerRef.current);fadeTimerRef.current=null}
   if(audio){audio.pause()}
  }
 },[])

 return <>
  <style>{`
   @keyframes joshBar1{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
   @keyframes joshBar2{0%,100%{transform:scaleY(.9)}50%{transform:scaleY(.3)}}
   @keyframes joshBar3{0%,100%{transform:scaleY(.5)}50%{transform:scaleY(1)}}
  `}</style>
  <audio ref={audioRef} src={song} autoPlay loop playsInline preload="auto" style={{display:'none'}}/>
  <canvas
   ref={ref}
   style={{
    position:'fixed',inset:0,width:'100%',height:'100%',touchAction:'none',background:'black',
    imageRendering:typeof window!=='undefined'&&(window.innerWidth<640||window.innerHeight>window.innerWidth*1.15)?'pixelated':'auto'
   }}
   aria-label="Joshitha word portrait. Tap to zoom into the names. Tap again or press Escape to zoom out. Press R to replay. Press M to mute or unmute."
  />
  {/* Delicate poetic whisper beneath the centered eyes once formed */}
  <div
   aria-hidden="true"
   style={{
    position:'fixed',left:0,right:0,bottom:'clamp(28px,8vh,74px)',
    textAlign:'center',pointerEvents:'none',zIndex:5,
    fontFamily:'Georgia,serif',fontStyle:'italic',
    fontSize:'clamp(11px,2.2vw,14px)',letterSpacing:'.22em',
    color:'rgba(218,232,255,.52)',
    textShadow:'0 0 18px rgba(155,200,255,.35)',
    opacity:ui.showCaption?1:0,
    transform:ui.showCaption?'translateY(0)':'translateY(8px)',
    transition:'opacity 1.8s ease, transform 1.8s ease'
   }}
  >
   every letter is your name.
  </div>
  {/* Minimal animated sound toggle */}
  <button
   type="button"
   onClick={toggleSound}
   onPointerDown={e=>e.stopPropagation()}
   aria-label={soundOn?'Mute music':'Play music'}
   title={soundOn?'Mute (M)':'Play music (M)'}
   style={{
    position:'fixed',right:16,bottom:16,zIndex:10,
    width:38,height:38,borderRadius:'50%',
    border:'1px solid rgba(208,226,255,0.24)',
    background:'rgba(8,10,16,0.54)',
    backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)',
    color:'rgba(232,242,255,0.9)',
    display:'grid',placeItems:'center',cursor:'pointer',
    padding:0,opacity:soundOn?.72:.88,transition:'opacity .2s ease'
   }}
   onMouseEnter={e=>{e.currentTarget.style.opacity='1'}}
   onMouseLeave={e=>{e.currentTarget.style.opacity=soundOn?'.72':'.88'}}
  >
   {soundOn?(
    <span style={{display:'inline-flex',alignItems:'flex-end',gap:2.5,height:13}} aria-hidden="true">
     <span style={{width:2.2,height:11,borderRadius:2,background:'currentColor',transformOrigin:'bottom',animation:'joshBar1 .95s ease-in-out infinite'}}/>
     <span style={{width:2.2,height:13,borderRadius:2,background:'currentColor',transformOrigin:'bottom',animation:'joshBar2 .78s ease-in-out infinite'}}/>
     <span style={{width:2.2,height:9,borderRadius:2,background:'currentColor',transformOrigin:'bottom',animation:'joshBar3 1.1s ease-in-out infinite'}}/>
    </span>
   ):(
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
     <path d="M11 5 6 9H2v6h4l5 4V5Z"/>
     <line x1="23" y1="9" x2="17" y2="15"/>
     <line x1="17" y1="9" x2="23" y2="15"/>
    </svg>
   )}
  </button>
 </>
}
