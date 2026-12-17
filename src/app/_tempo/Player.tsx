'use client'
import {useState,useRef,useEffect,type RefObject} from 'react'
import {Maximize,Pause,Play,RotateCcw,X} from './icons'
import {usePaused} from './MotionProvider'
import {films} from './films'
type Props={id:string;hover?:boolean;expanded?:boolean;start?:number;reel?:boolean;hold?:boolean}
export function Player(props:Props){return <Playback key={props.id} {...props}/>}
function Playback({id,hover=false,expanded=false,start=0,reel=false,hold=false}:Props){
 const paused=usePaused()
 const ref=useRef<HTMLVideoElement>(null)
 const expandTrigger=useRef<HTMLButtonElement>(null)
 const [on,setOn]=useState(false),[over,setOver]=useState(false),[playing,setPlaying]=useState(false)
 const [manual,setManual]=useState<boolean|null>(null),[time,setTime]=useState(start),[enlarge,setEnlarge]=useState(false)
 const [error,setError]=useState(false)
 const name=reel?'Aftercut sample reel':films.find(f=>f.id===id)?.name??id
 const active=on&&!hold&&!enlarge&&(manual??((expanded||!paused)&&(!hover||over)))
 useEffect(()=>{
   const video=ref.current!
   let visible=false
   const sync=()=>setOn(!document.hidden&&visible)
   const io=new IntersectionObserver(([entry])=>{visible=entry?.isIntersecting??false;sync()},{threshold:0.01})
   io.observe(video);document.addEventListener('visibilitychange',sync)
   return ()=>{io.disconnect();document.removeEventListener('visibilitychange',sync)}
 },[])
 useEffect(()=>{
   const v=ref.current!
   if(active)v.play().catch(e=>{if(e.name!=='AbortError')setPlaying(false)})
   else v.pause()
 },[active])
 useEffect(()=>{if(paused&&!expanded){ref.current?.pause()}},[paused,expanded])
 function seek(value:number){const v=ref.current!;v.currentTime=value;setTime(value)}
 const duration=reel?40:8
 const toggle=()=>{const v=ref.current!;if(v.paused){setManual(true);v.play().catch(()=>setError(true))}else{setManual(false);v.pause()}}
 return <div className={'player'+(hover?' hover-play':'')} onPointerEnter={()=>setOver(true)} onPointerLeave={()=>setOver(false)}>
 <video ref={ref} aria-label={name+' silent motion study'} poster={'/landing/tempo-media/images/'+(reel?'velocity':id)+'-0.webp'} src={'/landing/tempo-media/videos/'+id+'.mp4'} muted loop playsInline preload="none"
 onLoadedMetadata={()=>{if(start)seek(start)}} onError={()=>setError(true)} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onTimeUpdate={e=>setTime(e.currentTarget.currentTime)} onClick={toggle}/>
 {error?<a className="player-error" href={'/landing/tempo-media/videos/'+id+'.mp4'}>Open MP4</a>:
 <div className="player-bar">
 <button aria-label={(playing?'Pause ':'Play ')+name} onClick={toggle}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>
 <input type="range" min={0} max={duration} step={.01} value={time} aria-label={'Seek '+name} onChange={e=>seek(+e.target.value)} style={{background:'linear-gradient(to right, white '+time/duration*100+'%, #ffffff52 0)'}}/>
 <span>0:{String(Math.floor(time)).padStart(2,'0')}</span>
 {expanded?<button aria-label="Replay film" onClick={()=>{seek(0);setManual(true)}}><RotateCcw/></button>:<button ref={expandTrigger} aria-label={'Expand '+name} onClick={()=>setEnlarge(true)}><Maximize/></button>}
 </div>}
 {enlarge&&<Screen id={id} start={time} triggerRef={expandTrigger} close={()=>setEnlarge(false)}/>}
 </div>
}
type ScreenProps = {id:string;close:()=>void;start?:number;triggerRef:RefObject<HTMLButtonElement|null>}
export function Screen({id,close,start=0,triggerRef}:ScreenProps){
 const d=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   const el=d.current!
   el.showModal()
   return ()=>{if(el.open)el.close()}
 },[])
 function dismiss(){
   const dialog=d.current
   // Release the native modal's inert state before restoring the actual opener.
   if(dialog?.open)dialog.close()
   const trigger=triggerRef.current
   if(trigger?.isConnected)trigger.focus({preventScroll:true})
   close()
 }
 return <dialog className="cinema" ref={d} onCancel={e=>{e.preventDefault();dismiss()}} onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
 <button className="close" aria-label="Close film" onClick={dismiss}><X/></button>
 <Player id={id} reel={id==='reel'} expanded start={start}/>
 </dialog>
}
