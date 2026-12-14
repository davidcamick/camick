// Original order and recording identifiers supplied for the club set.
export const setlist = [
  {name:"More Than A Feeling",artist:"Good Knights",id:'7kIFlRQ2c30qQHvaF4emlv',bpm:135,move:0},
  {name:"car crash",artist:"jigitz & Charlotte Plank",id:'7iTvPYqoZ5mN2kUikWLGo0',bpm:135,move:1},
  {name:"Colors - Audien Remix",artist:"Halsey & Audien",id:'3WtCu35qpzGCLIGa8pczdu',bpm:135,move:2},
  {name:"Already Know",artist:"The Chainsmokers & Oaks",id:'4fYhGMu338Ypi1e2g27E2Y',bpm:135,move:3},
  {name:"WESTWORLD 2025",artist:"EVAN GIIA & Tim Maggs",id:'5GX61Is2obaX62xYwVDkTu',bpm:136,move:4},
  {name:"All Night",artist:"Icona Pop",id:'15iosIuxC3C53BgsM5Uggs',bpm:123.94,move:5},
  {name:"Shake It",artist:"Vincent & Micah Martin",id:'6XE2Yb3vUtsi99OtDrtdn7',bpm:134,move:0},
  {name:"Movin' To The Sun",artist:"HUGEL & Ultra Naté",id:'25DgjoTlKK8KjstM4cZ8L2',bpm:125,move:2},
  {name:"Va Va Voom (Supa Nani Remix Edit)",artist:"Tuff Rider",id:'4q3ZBP61XBj0odPxwwDk60',bpm:127,move:1},
]

// Shuffling happens once when the page mounts. The UI, mixer and booth
// share these same indices even when the listener jumps to a particular song.
export function shuffledSet(previous, random=Math.random) {
  const order=setlist.map((s,slot)=>({...s,slot}))
  for(let i=order.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1))
    ;[order[i],order[j]]=[order[j],order[i]]
  }
  if(order[0].id===previous) {
    const j=1+Math.floor(random()*(order.length-1))
    ;[order[0],order[j]]=[order[j],order[0]]
  }
  return order
}

export function newSet() {
  let last
  try { last=localStorage.getItem('two-dimes.opener') } catch {}
  const order=shuffledSet(last)
  try { localStorage.setItem('two-dimes.opener',order[0].id) } catch {}
  return order
}
