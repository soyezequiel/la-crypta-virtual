export const maps = ['dark_wood','dirty_concrete','brick_wall_006','grass_ground','red_brick_03']
export const surfaceFiles=['radiance.png','probes.jpg',...maps.flatMap(m=>[m+'.jpg',m+'-nr.jpg'])]

export function trimPlants(c,vertices,index,onTip){
  const hi=c.lo.map((x,j)=>x+c.size[j])
  const gardenWall=(hi[0]>8.48||c.lo[0]<1.58)&&hi[1]>13.18&&c.lo[1]<34.35&&hi[2]>1.25&&c.lo[2]<4.87
  const oldTree=hi[1]>33.5&&c.lo[1]<39.5&&hi[0]>-1.4&&c.lo[0]<4
  if(c.lo[1]<-6.1||gardenWall||oldTree){
    let end=0
    for(let j=0;j<index.length;j+=3){
      const k=index[j]*10,id=vertices[k+3]
      if(id===26||id>=59&&id<=71){
        const y=c.lo[1]+c.size[1]*vertices[k+1]/65535
        if(y< -6.1)continue
        // Replace only the old "Fondo" trunk and its high crown. The
        // vines and the mural's lower hedge use the same materials.
        if(oldTree&&y>33.5&&y<39.5){
          const x=c.lo[0]+c.size[0]*vertices[k]/65535
          const z=c.lo[2]+c.size[2]*vertices[k+2]/65535
          if(x> -1.4&&x<4&&z>4.9)continue
          if(id===26&&x>1.04&&x<1.52&&y>35.88&&y<36.72)continue
        }
        if(gardenWall&&y>13.18&&y<34.35){
          const x=c.lo[0]+c.size[0]*vertices[k]/65535
          const z=c.lo[2]+c.size[2]*vertices[k+2]/65535
          if(id!==26&&x>8.48&&x<10.48&&Math.abs(y-28.92)<2.29&&z>1.30&&z<3.7){
            // Releaf the freestanding branches at their original growing points.
            if(x<9.84&&z>1.38&&onTip)onTip([x,y,z])
            continue
          }
          if(x>.03&&x<1.58&&z<4.86)continue
          if(x>8.48&&x<10.4&&y>19.7&&z<4.08&&
            (id!==26||x>10.06||Math.abs(y-28.92)>2.29))continue
        }
      }
      index[end++]=index[j];index[end++]=index[j+1];index[end++]=index[j+2]
    }
    return end
  }
  return index.length
}
