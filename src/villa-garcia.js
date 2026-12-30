import * as T from 'three'
import {garcia} from './street-layout.js'

// Context beyond the playable corner. Segment 2697 turns toward Olleros.
// Approximate the oblique footprint of 436311, the projecting bays of 436387
// and the half-timbered frontage in 05. No interiors in these volumes.
export function garciaOutlook({box,face,pole,add,flush,tree,wall,glass,masonry,rail,bush,turn}){
  const cream=0xe2d9c5,red=0x9a4d35,stone=0xa29178,wood=0x623829,slate=0x474747
  const slope=.222,angle=Math.atan(slope),axis=turn(angle)
  const street=x=>-14.65+(x-garcia)*slope
  for(const side of [-1,1]){
    box(215,street(215)+side*7,-.107,126,3.8,.214,0xada296,5,axis)
    box(215,street(215)+side*5.24,-.063,126,.245,.155,stone,26,axis)
  }
  box(215,street(215),-.182,134,10.38,.207,0x64615c,1,axis)
  for(let j=-4;j<=4;j++)
    box(155.38-j*.23,street(155.38)+j*1.032,-.064,2.63,.504,.016,0xe2dddd,0,axis)

  function basis(x,y,a){
    const c=Math.cos(a),s=Math.sin(a),q=turn(a)
    const point=(u,v,z)=>[x+u*c-v*s,y+u*s+v*c,z]
    const block=(u,v,z,w,d,h,color,k=wall)=>box(...point(u,v,z),w,d,h,color,k,q)
    const pane=(u,v,z,w,h,side=0,col=slate,k=glass)=>face(point(u,v,z),w,h,a+side,col,k)
    return {point,block,pane}
  }
  // Long horizontal white balcony fascias and a brick return across García.
  {
    const {point,block,pane}=basis(160.85,2.28,.347)
    block(0,9.2,44.76,11.81,17.13,89.6,red,masonry)
    block(.46,9,90.9,10.44,6.8,2.8,stone)
    block(-1.6,2.88,2.22,14,5.38,4.9,0x49423a)
    block(-5.14,.37,44.81,1.58,1.54,89.64,red,masonry)
    block(5.36,.37,44.81,1.26,1.54,89.64,red,masonry)
    block(-6.43,9.37,46.9,2.33,16.89,85.39,red,masonry)
    block(-7.74,10.02,45.35,.39,16.9,82.8,cream)
    pane(0,.143,2,8.75,3.42)
    // This face of the corner building looks directly along Villanueva.
    block(-8.19,9.59,44.61,.83,17.69,89.4,red,masonry)
    for(const v of [1.2,17.71])block(-8.82,v,44.6,1.84,2.38,89.3,red,masonry)
    block(-8.84,9.51,2.04,1.8,14.67,4.52,0x37372e,wall)
    pane(-9.762,9.4,2.3,13.78,3.62,-Math.PI/2)
    for(let i=0;i<5;i++)block(-10.1-.34*i,9.39,.063*(5-i),.355,11.71,.133*(5-i),stone)
    for(const v of [1.7,17.03])block(-10.88,v,1.33,4.2,.54,2.87,red,masonry)
    for(let i=0;i<28;i++){
      const z=4.74+i*3.027
      block(.15,-.31,z,9.14,2.04,.21,cream)
      block(.15,-1.28,z+.46,9.14,.22,1.13,cream)
      pane(.15,.559,z+1.63,9.06,2.53)
      for(const side of [-1,0,1])block(.15+side*2.34,.38,z+1.49,.169,.31,2.92,cream)
      block(-9.21,9.52,z,1.87,14.76,.21,cream)
      block(-10.16,9.51,z+.56,.19,14.61,1.18,cream)
      pane(-8.66,9.56,z+1.61,14.43,2.55,-Math.PI/2)
      for(let col=0;col<5;col++)block(-8.8,3+col*3.18,z+1.5,.23,.179,2.9,cream)
      block(-6.68,4.32,z,3.56,5,.25,cream)
      block(-8.35,4.32,z+.36,.27,5,.93,cream)
      pane(-7.63,4.37,z+1.5,4.64,2.28,-Math.PI/2)
      for(const side of [-1,1])pane(-7.97,12.33+side*1.89,z+1.54,1.41,1.23,-Math.PI/2)
    }
    for(let i=0;i<6;i++)block(.23,-.48-i*.319,.073*(6-i),8.8,.325,.136*(6-i),stone)
    for(const u of [-5,5]){
      block(u,-1.06,.34,2.7,3.41,.91,red,masonry)
      for(let j=0;j<3;j++)bush(...point(u,-2+j,1),.86)
    }
    flush('García · edificio de ladrillo sobre el cruce')
  }
  // Paired bay windows, tiled eaves and iron enclosure.
  const dark=0x302c29
  const {point,block,pane}=basis(171.12,-22.97,.334)
  block(.38,-6,3.99,12.3,11.47,8.26,cream)
  block(11.68,-6,4.19,10.43,11.16,8.44,cream)
  for(const [u,w] of [[.38,12.7],[11.68,10.82]]){
    for(let j=0;j<19;j++)block(u,-5.94,8.11+j*.142,w+.52-j*.32,12.35-j*.49,.17,red)
    for(const z of [3.63,7.94])block(u,-.11,z,w,.66,.22,stone)
  }
  for(const u of [-3.13,2.73,8.5,13.4]){
    const bay=u<6
    block(u,.28,5.82,3.26,1.94,3.86,cream)
    for(const z of [4.11,7.74])block(u,.34,z,3.6,2.42,.23,stone)
    for(const j of [-1,0,1]){
      pane(u+j*.88,1.267,5.78,.73,2.51,Math.PI)
      block(u+j*.88,1.31,6.29,.74,.07,.085,stone)
    }
    for(const s of [-1,1]){
      pane(u+s*1.65,.68,5.78,1.09,2.49,s*Math.PI/2)
      block(u+s*1.48,1.33,5.85,.183,.187,3.41,bay?stone:wood)
      block(u+s*1.49,.1,1.87,.314,.394,3.72,stone)
    }
    block(u,.046,1.91,2.28,.84,3.39,wood)
    pane(u,.5,2.18,1.88,2.55,Math.PI)
    pane(u,.59,2.11,2.08,2.98,Math.PI,dark,rail)
    if(!bay)for(const s of [-1,1])pole(point(u+s*1.43,1.367,7.48),point(u,1.367,4.46),.083,wood)
  }
  for(const j of [-1,0,1]){
    const v=-5.98+3.35*j
    block(-5.97,v,5.71,1.56,2.72,3.68,cream)
    for(const z of [3.93,7.66])block(-6.13,v,z,1.69,2.92,.191,stone)
    for(const t of [-1,0,1])pane(-6.782,v+t*.76,5.84,.64,2.21,-Math.PI/2)
    pane(-5.815,v,1.92,1.64,2.61,-Math.PI/2)
  }
  for(let i=0;i<11;i++){
    block(-6.57+i*2.48,2.35,1.42,.29,.34,2.84,stone)
    pane(-5.33+i*2.48,2.34,1.68,2.47,1.92,Math.PI,dark,rail)
    block(-5.33+i*2.48,2.34,.31,2.48,.29,.88,stone)
  }
  flush('García · miradores de la casa de tejas')
  for(const x of [161,169,175,185,192,200,209,216,224,235,246,260]){
    tree(x,street(x)-6.66,10.46+2.7*Math.sin(x),4.3)
    tree(x+3,street(x)+6.48,11.9+2.9*Math.cos(x),4.63)
  }
  for(const [x,y,h] of [[134.5,1,12],[131,6.3,13],[153,-4.5,12],[173,-9.5,14],[156,-29,12],[149,-40,13]]){
    tree(x,y,h,3.82)
  }
  // A low masonry fence closes the gap to the garden along the side street.
  fenceBeyond()
  function fenceBeyond(){
    block(.36,2.44,.61,12.51,.4,1.29,stone)
    block(-6.8,-5.55,.56,.33,15.58,1.31,stone)
    pane(-6.81,-5.55,1.73,15.54,1.26,-Math.PI/2,dark,rail)
    for(let j=0;j<8;j++){
      block(-6.82,1.8-2.1*j,1.37,.39,.34,2.72,cream)
      block(-6.82,1.8-2.1*j,2.86,.45,.45,.29,stone)
    }
    for(let j=0;j<12;j++)bush(...point(-6.28,1.5-j,1.09),1.04)
  }
  for(const [x,y,h] of [[171,-50,17],[176,-53,12],[187,-55,10],[162,-43.7,14.5]]){
    tree(x,y,h,4.89)
  }
  for(let j=0;j<3;j++){
    const u=172+j*14
    box(u,-59,6.8+j,14,11,14+2*j,cream,wall)
    for(let i=0;i<4;i++)box(u,-53.47,2+i*3.11,11,.21,1.48,slate)
  }
  // Side street canopy and distant buildings suggest continuity past the junction.
  for(const s of [-1,1]){
    for(let i=0;i<8;i++){
      const y=-14.37+s*(13.3+i*8.8)
      tree(148-.36*(y+14.37)+s*6.58,y,11.7,4)
    }
  }
  for(let i=0;i<4;i++){
    const x=250+i*14,y=street(x)
    box(x,y+11,11.3,12,8,22.8,cream,wall,axis)
    box(x,y-11,9.3,11,8,18.9,stone,wall,axis)
    tree(x,y+4.6,13.3,6.6)
    tree(x+5,y-4.6,11.9,6.2)
  }
  flush('Arbolado de la transversal')
}
