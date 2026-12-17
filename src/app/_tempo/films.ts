export const films = [
 {id:'velocity',name:'Trail Study',category:'Sport',description:'An illustrated motion study of a runner in flight.'},
 {id:'wave',name:'Signal Check',category:'Product',description:'A headphone study with a pulsing waveform.'},
 {id:'pulse',name:'Trackside',category:'Fashion',description:'An editorial racing portrait in warm light.'},
 {id:'peak',name:'Above the Line',category:'Field',description:'A quiet frame for an alpine field journal.'},
 {id:'form',name:'Object Study',category:'Product',description:'A chrome form studied against a pink studio backdrop.'},
] as const
export type Film = typeof films[number]
export const wrapIndex=(i:number,n:number)=>((i%n)+n)%n
export const offset=(i:number,current:number)=>wrapIndex(i-current+2,films.length)-2
export const beats=[{label:'Opening',frame:0},{label:'Build',frame:55},{label:'Cut',frame:98},{label:'Return',frame:150}]
