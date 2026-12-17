'use client'
import {useState} from 'react'
import Link from 'next/link'
import {ArrowUpRight,Search} from './icons'
import {films} from './films'
import {Player} from './Player'
const categories=['All',...new Set(films.map(f=>f.category))]
export function Gallery({limit=0,library=false}:{limit?:number;library?:boolean}){
 const [q,query]=useState(''),[category,filter]=useState('All')
 const cards=films.filter(f=>(category==='All'||f.category===category)&&(f.name+' '+f.description).toLowerCase().includes(q.toLowerCase().trim())).slice(0,limit||films.length)
 return <div>
 {!limit&&<div className="gallery-filters"><div className="switches">{categories.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>filter(c)}>{c}</button>)}</div>
 <label><Search size={17}/><input type="search" value={q} placeholder="Search by name or subject" aria-label="Search collection" onChange={e=>query(e.target.value)}/></label></div>}
 <div className="gallery">{cards.map(f=>{
 const media=f.video??f.poster
 const label=<><strong>{f.name}</strong><span>{library&&f.video&&f.duration>0?f.duration+' sec':f.category}</span></>
 return <article key={f.id}>
 <Player id={f.id} hover/>
 {media?<Link href={media} target="_blank" rel="noopener noreferrer" prefetch={false}
 aria-label={f.name+(f.video?': watch editorial study':': view artwork')+' (opens in a new tab)'}>{label}<ArrowUpRight size={20}/></Link>:
 <div className="gallery-caption">{label}</div>}
 </article>})}</div>
 {!cards.length&&<p className="centered py-20">No matching projects. <button type="button" className="underline" onClick={()=>{query('');filter('All')}}>Clear filters</button></p>}
 </div>
}
