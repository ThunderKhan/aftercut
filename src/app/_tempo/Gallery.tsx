'use client'
import {useState} from 'react'
import {ArrowUpRight,Search} from './icons'
import {films} from './films'
import {Player} from './Player'
export function Gallery({limit=0,library=false}:{limit?:number;library?:boolean}){
 const [q,query]=useState(''),[category,filter]=useState('All')
 const cards=films.filter(f=>(category==='All'||f.category===category)&&(f.name+' '+f.description).toLowerCase().includes(q.toLowerCase().trim())).slice(0,limit||films.length)
 return <div>
 {!limit&&<div className="gallery-filters"><div className="switches">{['All','Product','Sport','Fashion','Field'].map(c=><button key={c} aria-pressed={category===c} onClick={()=>filter(c)}>{c}</button>)}</div>
 <label><Search size={17}/><input type="search" value={q} placeholder="Search by name or subject" aria-label="Search sample films" onChange={e=>query(e.target.value)}/></label></div>}
 <div className="gallery">{cards.map(f=><article key={f.id}>
 <Player id={f.id} hover/>
 <a href={'/landing/tempo-media/videos/'+f.id+'.mp4'} aria-label={'Open the '+f.name+' MP4'}><strong>{f.name}</strong><span>{library?'8 sec':f.category}</span><ArrowUpRight size={20}/></a>
 </article>)}</div>
 {!cards.length&&<p className="centered py-20">No matching films. <button className="underline" onClick={()=>{query('');filter('All')}}>Clear filters</button></p>}
 </div>
}
