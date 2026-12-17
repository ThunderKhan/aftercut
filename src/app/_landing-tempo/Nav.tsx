'use client'
import {useState,useRef,useEffect,useId} from 'react'
import {AnimatePresence,motion} from 'motion/react'
import Link from 'next/link'
import {ArrowUpRight,ChevronDown} from './icons'
import {films,type FilmId} from './films'
import {usePathname} from 'next/navigation'
import './landing-navigation.css'
const menus=[
 [['Start a release','/studio/new','velocity'],['Release workspace','/#canvas','form'],['From brief to export','/#storyboard','wave'],['Guest preview','/#guest-preview','peak'],['Release studies','/#release-studies','pulse']],
 [['Studio guide','/docs','velocity'],['Getting started','/docs#getting-started','peak'],['Provider setup','/docs#providers','pulse'],['Privacy & retention','/docs#privacy','form'],['Troubleshooting','/docs#troubleshooting','wave'],['Log in','/login','peak']]
] as const satisfies readonly (readonly (readonly [string,string,FilmId])[])[]
export function Logo(){return <Link href="/" className="wordmark" aria-label="Aftercut home"><svg width="41" height="33" viewBox="0 0 41 33" fill="currentColor" aria-hidden="true"><text x="3" y="27" fontSize="28" fontWeight="800">A.</text></svg>Aftercut</Link>}
export function Nav(){const path=usePathname();return <Header key={path}/>}
function Header(){
 const [open,set]=useState<number|null>(null)
 const ref=useRef<HTMLElement>(null)
 const panelRoot=useId()
 const triggers=useRef<(HTMLButtonElement|null)[]>([])
 useEffect(()=>{
 const outside=(e:Event)=>{if(!ref.current?.contains(e.target as Node))set(null)}
 document.addEventListener('pointerdown',outside)
 document.addEventListener('focusin',outside)
 return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside)}
 },[])
 function trigger(i:0|1,label:string){
 const panelId=panelRoot+'-'+i
 return <div className="nav-select">
 <button type="button" ref={el=>{triggers.current[i]=el}} aria-expanded={open===i} aria-controls={open===i?panelId:undefined}
 onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();set(i);requestAnimationFrame(()=>document.getElementById(panelId)?.querySelector('a')?.focus())}}}
 onClick={()=>set(open===i?null:i)}>{label}<ChevronDown size={14}/></button>
 <AnimatePresence>{open===i&&<motion.div className="panel" id={panelId} initial={{y:-8,opacity:0,scale:.97}} animate={{y:0,opacity:1,scale:1}} exit={{opacity:0,y:-4,scale:.97}} transition={{duration:.18}}>
 {menus[i].map(([text,url,image],index)=>{
 const art=films.find(f=>f.id===image)?.poster
 return <Link onClick={()=>{triggers.current[i]?.focus();set(null)}} key={text} href={url} prefetch={false} onKeyDown={e=>{
 if(!['ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault();const count=menus[i].length
 e.currentTarget.parentElement?.querySelectorAll('a')[(index+(e.key==='ArrowDown'?1:count-1))%count]?.focus()
 }}><span aria-hidden="true" style={art?{backgroundImage:'url('+art+')'}:undefined}/>{text}<ArrowUpRight size={16}/></Link>})}</motion.div>}</AnimatePresence></div>
 }
 return <header className="top landing-nav"><Logo/><nav ref={ref} aria-label="Main" onKeyDown={e=>{if(e.key==='Escape'&&open!==null){e.preventDefault();triggers.current[open]?.focus();set(null)}}}>
 {trigger(0,'Workflow')}<Link href="/studio" prefetch={false}>Studio</Link><Link href="/docs" prefetch={false}>Docs</Link>{trigger(1,'Resources')}
 </nav><div className="top-actions"><Link className="landing-nav-login" href="/login" prefetch={false}>Log in</Link><Link className="btn landing-nav-cta" href="/studio/new" prefetch={false}>Open Studio <ArrowUpRight size={17}/></Link></div></header>
}
