import Link from 'next/link'
import {Logo} from './Nav'
import './landing-navigation.css'
const groups=[
 [['Studio','/studio'],['New draft','/studio/new'],['Guest preview','/#guest-preview'],['Account projects','/studio/account'],['Studio settings','/settings']],
 [['Getting started','/docs#getting-started'],['Review a release','/docs#workflow'],['Copy & export','/docs#exports'],['Provider setup','/docs#providers'],['Troubleshooting','/docs#troubleshooting']],
 [['Docs','/docs'],['Privacy & retention','/docs#privacy'],['Log in','/login']]
] as const

export function Footer(){
 return <footer className="wrap landing-footer"><div><Logo/><p>A release desk for films and music.<br/>Write, review and export the copy.</p></div>{groups.map((g,i)=><nav key={i} aria-label={['Product','Guides','Access'][i]}>{g.map(([text,url])=><Link href={url} prefetch={false} key={url}>{text}</Link>)}</nav>)}
  <span className="landing-footer-display" aria-hidden="true">Aftercut<span>.</span></span>
 </footer>
}
