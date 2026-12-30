import * as T from 'three'
import {walledEstate} from './villa-1372.js'
import {galleryTower} from './villa-1391.js'
import {gardenTower} from './villa-1357.js'
import {garciaOutlook} from './villa-garcia.js'
import {brickTower} from './villa-1385.js'
import {pierTower} from './villa-1361.js'
import {redCorner} from './villa-1314.js'
import {whiteTower} from './villa-1347.js'
import {cornerTower} from './villa-1335.js'
import {campusTower} from './villa-ub.js'
import {leftNeighbor} from './villa-1369.js'
import {entryGarden} from './villa-1365-garden.js'
import {rightNeighbor} from './villa-1365.js'
import {estate} from './villa-estate.js'
import {uvMap} from './prints'
import {terraceEast} from './villa-1348.js'
import {terraceWest} from './villa-1352.js'
import {university} from './villa-1324.js'
import {pickup} from './villa-pickup.js'
import {seed} from './artwork'

// Frontages along segment 2608. Historic heights guide the envelopes only.
// The architectural details and estimated setbacks are listed in docs/villanueva.md.
export function streetFronts({box,face,pole,add,flush,tree,wall,glass,rail,leaf,masonry,lamp}){
  const random=seed(202406)
  const hedge=new T.IcosahedronGeometry(1,1)
  const pi=Math.PI,turn=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a)
  function bush(x,y,z,r){
    add(hedge,[x,y,z],[r*.78,r*.72,r*.62],0x566637,15)
    for(let j=0;j<12;j++){
      const a=j*2.4
      const h=j/12
      face([x+Math.sin(a)*r*.65,y+Math.cos(a)*r*.56,z+r*(h*.67-.24)],
        r*1.57,r*1.46,a+1.7,j%2?0x647647:0x839851,leaf,.27+.42*random())
    }
  }
  function label(rect,x,y,z,w,h,angle=pi){
    const panel=uvMap(new T.PlaneGeometry(),1024,1024,rect).rotateX(pi/2)
    add(panel,[x,y,z],[w,1,h],0xffffff,28,turn(angle))
  }
  const kit={box,face,pole,add,flush,tree,wall,glass,rail,leaf,masonry,lamp,bush,label,turn}
  // Odd numbers. Leave the exported house, its doors and garden in place.
  galleryTower(kit)
  brickTower(kit)
  leftNeighbor(kit)
  rightNeighbor(kit)
  entryGarden(kit)
  pierTower(kit)
  gardenTower(kit)
  whiteTower(kit)
  cornerTower(kit)

  // Even numbers and the two views across the intersections.
  walledEstate(kit)
  estate(kit)
  terraceWest(kit)
  terraceEast(kit)
  university(kit)
  redCorner(kit)
  campusTower(kit)
  garciaOutlook(kit)
  pickup(kit)
}
