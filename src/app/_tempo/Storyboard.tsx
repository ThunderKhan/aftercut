'use client'
import {useEffect,useState,useRef} from 'react'
import {useInView} from 'motion/react'
import {Pause,Play,RotateCcw} from './icons'
import {beats,films} from './films'
import {usePaused} from './MotionProvider'
import {Player} from './Player'
const steps=['Styleframes','Storyboard','Film']
export function Storyboard({initial=4}:{initial?:number}){
 const root=useRef<HTMLElement>(null)
 const visible=useInView(root,{amount:.25})
 const [index,select]=useState(initial),[step,stage]=useState(0),[beat,frame]=useState(0)
 const [tour,auto]=useState(true),[replay,again]=useState(0)
 const paused=usePaused()
 const elapsed=useRef(0)
 const active=tour&&visible&&!paused
 const film=films[index]??films[0]
 useEffect(()=>{
 if(!active)return
 let prev=performance.now(),raf=0
 function advance(now:number){
 if(!document.hidden)elapsed.current=(elapsed.current+Math.min(now-prev,120))%18000
 prev=now
 const ms=elapsed.current
 stage(ms<4000?0:ms<10000?1:2)
 frame(ms>=4000&&ms<10000?Math.floor((ms-4000)/1500):0)
 raf=requestAnimationFrame(advance)
 }
 raf=requestAnimationFrame(advance)
 return ()=>cancelAnimationFrame(raf)
 },[active])
 function choose(s:number,b=0){auto(false);stage(s);frame(b);elapsed.current=[0,4000+1500*b,10000][s]??0}
 return <section className="story wrap block-gap" id="storyboard" ref={root} aria-label="Fictional motion studies">
 <div className="story-copy"><div className="eyebrow">02 / Storyboard</div>
 <h2 className="display">Find the <em>rhythm.</em></h2>
 <p className="lead">{['Explore the visual direction behind a fictional release.','Inspect each beat before you roll the film.','See the frames come together in an eight-second loop.'][step]}</p>
 <div className="switches">{steps.map((s,i)=><button key={s} aria-pressed={i===step} onClick={()=>choose(i)}>{s}</button>)}</div>
 {!paused&&<button className="tour" onClick={()=>auto(!tour)}>{tour?<Pause size={14}/>:<Play size={14}/>} {tour?'Pause sequence':'Resume sequence'}</button>}
 </div>
 <div className="story-canvas">
 <div className="story-view" key={step}><div className="story-image" style={{backgroundImage:'url(/landing/tempo-media/images/'+film.id+'-'+beat+'.webp)'}} key={film.id+beat} role="img" aria-label={film.name+' '+(beats[beat]?.label??'frame')}/>
 {step===2&&<div className="screen" onPointerDownCapture={()=>auto(false)} onKeyDownCapture={()=>auto(false)}><Player key={replay} id={film.id} hold={tour&&!active}/></div>}</div>
 <div className="frames">
 {step===0&&films.map((f,i)=><button key={f.id} aria-label={f.name+' direction'} aria-pressed={index===i} style={{backgroundImage:'url(/landing/tempo-media/images/'+f.id+'.webp)'}} onClick={()=>{choose(0);select(i)}}/>)}
 {step===1&&beats.map((b,i)=><button key={b.label} aria-label={b.label+' frame'} aria-pressed={beat===i} style={{backgroundImage:'url(/landing/tempo-media/images/'+film.id+'-'+i+'.webp)'}} onClick={()=>choose(1,i)}/>)}
 {step===2&&<><strong>{film.name}</strong><button className="tour" onClick={()=>{choose(2);again(n=>n+1)}}><RotateCcw size={15}/>Replay</button></>}
 </div>
 </div>
 </section>
}
