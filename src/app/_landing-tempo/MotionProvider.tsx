'use client'
import {createContext,useContext,useState,useSyncExternalStore} from 'react'
import {MotionConfig} from 'motion/react'
import {Pause,Play} from './icons'
const Context=createContext(false)
const query='(prefers-reduced-motion: reduce)'
function subscribe(cb:()=>void){
 const media=matchMedia(query)
 media.addEventListener('change',cb)
 return ()=>media.removeEventListener('change',cb)
}
export function usePaused(){return useContext(Context)}
export function MotionProvider({children}:{children:React.ReactNode}){
 const reduced=useSyncExternalStore(subscribe,()=>matchMedia(query).matches,()=>false)
 const [manual,set]=useState<boolean|null>(null)
 const paused=manual??reduced
 return <MotionConfig reducedMotion={paused?'always':'user'}><Context.Provider value={paused}>
 <div data-paused={paused} className="site-shell tempo-landing">{children}
 <button type="button" className="motion-switch" onClick={()=>set(!paused)} aria-label={paused?'Resume page motion':'Pause page motion'}>{paused?<Play size={14} fill="currentColor"/>:<Pause size={14} fill="currentColor"/>}<span>{paused?'Resume motion':'Pause motion'}</span></button></div>
 </Context.Provider></MotionConfig>
}
