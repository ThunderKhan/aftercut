'use client'
import {useState,useRef,useEffect} from 'react'
import {AnimatePresence,motion} from 'motion/react'
import Link from 'next/link'
import {ArrowUpRight,ChevronDown} from './icons'
import {usePathname} from 'next/navigation'
const menus=[
 [['Release brief','/#canvas','wave'],['Title strategies','/#canvas','form'],['Release films','/#storyboard','velocity'],['Sample collection','/#samples','peak'],['Open a release sample','/demo','pulse']],
 [['Walk through a kit','/demo','velocity'],['Motion samples','/#storyboard','peak'],['Open your studio','/studio','pulse'],['New release','/studio/new','form'],['Explore sample films','/#samples','wave'],['About Aftercut','/#about','peak']]
] as const
export function Logo(){return <Link href="/" className="wordmark" aria-label="Aftercut home"><svg width="41" height="33" viewBox="0 0 26 25" fill="currentColor" aria-hidden="true"><path d="M10 1h7L8 24H1zM19 1h7l-9 23h-7z"/></svg>Aftercut</Link>}
export function Navigation(){const path=usePathname();return <Header key={path}/>}
function Header(){
 const [open,set]=useState<number|null>(null)
 const ref=useRef<HTMLElement>(null)
 const triggers=useRef<(HTMLButtonElement|null)[]>([])
 useEffect(()=>{
 const outside=(e:Event)=>{if(!ref.current?.contains(e.target as Node))set(null)}
 document.addEventListener('pointerdown',outside)
 document.addEventListener('focusin',outside)
 return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside)}
 },[])
 function trigger(i:0|1,label:string){
 return <div className="nav-select">
 <button ref={el=>{triggers.current[i]=el}} aria-expanded={open===i} aria-controls={open===i?'panel'+i:undefined}
 onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();set(i);requestAnimationFrame(()=>document.querySelector<HTMLElement>('#panel'+i+' a')?.focus())}}}
 onClick={()=>set(open===i?null:i)}>{label}<ChevronDown size={14}/></button>
 <AnimatePresence>{open===i&&<motion.div className="panel" id={'panel'+i} initial={{y:-8,opacity:0,scale:.97}} animate={{y:0,opacity:1,scale:1}} exit={{opacity:0,y:-4,scale:.97}} transition={{duration:.18}}>
 {menus[i].map(([text,url,image],index)=><Link onClick={()=>set(null)} key={text} href={url} onKeyDown={e=>{
 if(!['ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault();const count=menus[i].length
 e.currentTarget.parentElement?.querySelectorAll('a')[(index+(e.key==='ArrowDown'?1:count-1))%count]?.focus()
 }}><span style={{backgroundImage:'url(/landing/tempo-media/images/'+image+'.webp)'}}/>{text}<ArrowUpRight size={16}/></Link>)}</motion.div>}</AnimatePresence></div>
 }
 return <header className="top"><Logo/><nav ref={ref} aria-label="Main" onKeyDown={e=>{if(e.key==='Escape'&&open!==null){triggers.current[open]?.focus();set(null)}}}>
 {trigger(0,'Workflow')}<Link href="#samples">Samples</Link><Link href="/studio">Studio</Link>{trigger(1,'Explore')}
 </nav><div className="top-actions"><Link href="/demo">Offline sample</Link><Link className="btn" href="/studio/new">Open studio <ArrowUpRight size={17}/></Link></div></header>
}
