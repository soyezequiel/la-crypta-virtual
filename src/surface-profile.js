export function usesGardenMaps({lo,size}){
  return lo[1]+size[1]>13.18&&lo[0]<10.42&&lo[2]+size[2]>1.30
}

// Only specialize the static, opaque remainder of an exported mesh. A
// movable piece can cross any of these boundaries after a builder edit.
export function surfaceProfile(chunk,vertices,materials){
  const [x,y]=chunk.lo
  const [w,d]=chunk.size
  if(chunk.leaf||chunk.glass)return
  if(y+d<13.09)return 'interior'
  // Garden variants use the lawn and creeper maps in the map3/nr3 slots.
  if(y<13.15||!usesGardenMaps(chunk))return
  // The west wall and open garden cannot receive the office and laundry
  // corrections. Keep the general shader at the terrace transition.
  if(y<15.65||y<17.65&&x+w>6.30)return 'exterior'
  for(let i=3;i<vertices.length;i+=10){
    const id=vertices[i]
    if(!(id===26||id>=29&&id<=36||id>=59&&id<=71)||!materials[id]||materials[id].tex)return 'exterior'
  }
  return 'foliage'
}
