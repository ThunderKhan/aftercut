'use client'
import {useState,useRef} from 'react'
import {ArrowUpRight,ArrowLeft,ArrowRight,Play} from './icons'
import {motion,useScroll,useTransform} from 'motion/react'
import Link from 'next/link'
import {films,offset,wrapIndex} from './films'
import {Player,Screen} from './Player'
import {usePaused} from './MotionProvider'
export function Hero(){
 const [current,set]=useState(0),[reel,show]=useState(false)
 const start=useRef(0),strip=useRef<HTMLDivElement>(null)
 const reelTrigger=useRef<HTMLButtonElement>(null)
 const step=(by:number)=>set(c=>wrapIndex(c+by,films.length))
 const {scrollYProgress}=useScroll({target:strip,offset:['start 52%','end start']})
 const rise=useTransform(scrollYProgress,[0,1],[0,-65])
 const paused=usePaused()
 return <section className="hero">
 <h1><span>Ready</span> <span>for</span> <em>release.<svg viewBox="0 0 363 32" preserveAspectRatio="none" aria-hidden="true"><path d="M5 25 Q160 -4 355 16 Q224 9 81 27" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" pathLength="1"/></svg></em></h1>
 <p>Draft titles, a description and tags for your release. Guest Studio uses local templates, not live generation.</p>
 <div className="actions"><Link className="btn blue" href="/studio/new">Start a release <ArrowUpRight size={19}/></Link><button className="btn light" id="sample-reel" ref={reelTrigger} onClick={()=>show(true)}><Play size={15} fill="currentColor"/>Watch sample reel</button></div>
 <div className="strip" ref={strip} role="region" aria-label="Featured films" aria-roledescription="carousel"
 onKeyDown={e=>{if(e.target instanceof HTMLInputElement)return;if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)}}
 onTouchStart={e=>{start.current=e.touches[0]?.clientX??0}} onTouchEnd={e=>{if(e.target instanceof HTMLInputElement)return;const dx=(e.changedTouches[0]?.clientX??start.current)-start.current;if(Math.abs(dx)>60)step(dx>0?-1:1)}}>
 {films.map((film,i)=>{
 const slot=offset(i,current)
 return <motion.div className="slide" key={film.id} data-slot={slot} style={{y:slot&&!paused?rise:0}}>
 {slot===0?<Player id={film.id} hold={reel}/>:<button aria-label={'Show '+film.name} className={'film-poster '+film.id} onClick={()=>set(i)}>
 <span className="poster-art" style={{backgroundImage:'url(/landing/tempo-media/images/'+film.id+'.webp)'}}/>
 <span className="film-title">{film.name}</span>
 <span className="hover-play-icon"><Play size={16} fill="currentColor"/></span>
 </button>}
 </motion.div>
 })}
 </div>
 <div className="paging"><button aria-label="Previous film" onClick={()=>step(-1)}><ArrowLeft size={19}/></button>
 {films.map((f,i)=>{const n=wrapIndex(i-2,films.length);return <button key={f.id} aria-label={'Select '+(films[n]?.name??'film')} aria-pressed={n===current} onClick={()=>set(n)}><span/></button>})}
 <button aria-label="Next film" onClick={()=>step(1)}><ArrowRight size={19}/></button></div>
 {reel&&<Screen id="reel" triggerRef={reelTrigger} close={()=>show(false)}/>}
 </section>
}
