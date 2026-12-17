'use client'
import {useEffect,useState,useRef} from 'react'
import {useInView} from 'motion/react'
import {Pause,Play,RotateCcw} from './icons'
import {beats,films} from './films'
import {usePaused} from './MotionProvider'
import {Player} from './Player'
const steps=[{id:0,label:'Styleframes'},{id:1,label:'Storyboard'},{id:2,label:'Film'}] as const
type StoryStep=(typeof steps)[number]['id']
const stillStyle=(still:string|null|undefined)=>
 still?{backgroundImage:`url(${JSON.stringify(still)})`}:undefined
export function Storyboard({initial=4}:{initial?:number}){
 const root=useRef<HTMLElement>(null)
 const visible=useInView(root,{amount:.25})
 const [index,select]=useState(initial),[step,stage]=useState<StoryStep>(0),[beat,frame]=useState(0)
 const [tour,auto]=useState(true),[replay,again]=useState(0)
 const paused=usePaused()
 const elapsed=useRef(0)
 const active=tour&&visible&&!paused
 const film=films[index]??films[0]
 const beatName=(beats[beat]??beats[0]).label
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
 function choose(s:StoryStep,b=0){auto(false);stage(s);frame(b);elapsed.current=([0,4000+1500*b,10000] as const)[s]}
 return <section id="storyboard" tabIndex={-1} className="story wrap block-gap" ref={root} aria-label="Campaign storyboard">
 <div className="story-copy"><div className="eyebrow">02 / Storyboard</div>
 <h2 className="display">Find the <em>rhythm.</em></h2>
 <p className="lead">{['Choose a direction to explore its campaign stills.','Step through each beat before you play the campaign clip.','Play the campaign clip. In Studio, review and approve copy before exporting it.'][step]}</p>
 <div className="switches">{steps.map(({id,label})=><button key={id} aria-pressed={id===step} onClick={()=>choose(id)}>{label}</button>)}</div>
 {!paused&&<button className="tour" onClick={()=>auto(!tour)}>{tour?<Pause size={14}/>:<Play size={14}/>} {tour?'Pause sequence':'Resume sequence'}</button>}
 </div>
 <div className="story-canvas" onFocusCapture={()=>auto(false)}>
 <div className="story-view" key={step}><div className="story-image" style={stillStyle(film.frames[beat])} key={film.id+beat} role="img" aria-label={film.frames[beat]?film.name+', '+beatName+'. '+film.description:film.name+' '+beatName+' (still unavailable)'}>{!film.frames[beat]&&<span>Still unavailable</span>}</div>
 {step===2&&<div className="screen" onPointerDownCapture={()=>auto(false)} onKeyDownCapture={()=>auto(false)}><Player key={replay} id={film.id} hold={tour&&!active}/></div>}</div>
 <div className="frames">
 {step===0&&films.map((f,i)=><button key={f.id} aria-label={f.name+' direction'+(f.poster?'':' (poster unavailable)')} aria-pressed={index===i} title={f.poster?f.name:f.name+' (poster unavailable)'} style={stillStyle(f.poster)} onClick={()=>{choose(0);select(i)}}/>)}
 {step===1&&beats.map((b,i)=><button key={b.label} aria-label={b.label+' frame'+(film.frames[i]?'':' (still unavailable)')} aria-pressed={beat===i} title={film.frames[i]?b.label:b.label+' (still unavailable)'} style={stillStyle(film.frames[i])} onClick={()=>choose(1,i)}/>)}
 {step===2&&<><strong>{film.name}</strong><button className="tour" disabled={!film.video} onClick={()=>{choose(2);again(n=>n+1)}}><RotateCcw size={15}/>{paused?'Reset preview':'Replay'}</button></>}
 </div>
 </div>
 </section>
}
