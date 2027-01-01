// Local metres. X grows from Zabala to Teodoro García, +Y towards La Crypta.
// See docs/villanueva.md for the control points and the adapted section.
export const zabala=-66, garcia=148.06, kerb=-9.54, opposite=-19.93
export const streetEnd=y=>garcia-.36*(y+14.37)
export const poles=[-55,-35,-10,43,65,91,109,138]
export const lights=[-47.95,-26.95,-5.95,15.05,36.05,57.05,78.05,99.05,120.05,128.55]
// June 2024 road markers are props, like the parked cars.
export const roadCones=[[-55.1,-17.3],[-52.1,-17.36],[-49.5,-17.35],
  [-20.09,-19.12],[-16.61,-19.12],[24.6,-19.23],[25.48,-19.02]]
// The pickup is a dedicated mesh, unlike the instanced fleet.
export const pickupFootprint=[82.12,-10.91,5.2,2.05]
export const binX=-2.96, binY=-18.57
// Tree survey 2017-18 repeats the address position. Spread stems within the
// frontage, leaving the driveways open. Retain the tree seen from the gate.
export const streetTrees=[
  [-52,12],[-39,15],[-27,14],[-18.9,10],[-3.08,9.7],[5.94,6.51],
  [12.47,6.67],[21.98,10.3],[34,10],[45,7.4],[57,11],[69,13],[77.53,13],[86.39,13.4],
  [101.49,12],[106,15],[115,14],[121.54,15],[134,13],
  [-52.7,10,1],[-33.96,8,1],[-13,8,1],[1.59,10.4,1],[16.33,11,1],[20.13,9,1],
  [27,11,1],[39,8,1],[49,9,1],[60,10,1],[71,9,1],[81,11,1],[89,9,1],
  [102,12,1],[113,10,1],[121,9,1],[130,9,1],[132,8,1]
].map(([x,h,far])=>[x,far?-20.91:-8.51,h,Math.min(h*.32,4.65)])

// Staging, not a record of individual licence plates. Shared by drawing and walking.
export const parking=[
  [[-52,4],[-26,4],[-20,0],[-14,3],[-3,2],[6.6,0],
   [11.74,3],[17.33,0],[21.99,3],[28.5,2],[33.6,0],[39,0],[45,3],[52,4],[58,0],[65,2],[72,5],
   [77.01,1],[87.01,0],[91.77,4],[102,3],[109,2],[115,4],[120.96,3],[126.97,1]],
  [[-46.41,3],[-41.4,2],[-34.8,4],[-27,4],[1.8,3],[12.5,2],[18.4,3],
   [28,4],[34,1],[42,4],[48,5],[54,1],[61,3],[68,4],[81,0],
   [88,3],[95,4],[101,2],[108,0],[120,3],[126,0],[131.5,3],[140.5,2]]
].flatMap((row,i)=>row.map(([x,id])=>[x,(i?-18.54:x===17.33?-10.69:-10.91)+Math.sin(x)*.045,id,.022*Math.cos(x*5)]))

export function inStreet(x,y){
  return y>=-22.49&&y<=-6.16&&x>=zabala+5.7&&x<=streetEnd(y)-5.8
}

// Walkable part of the street between the two cross-street marks.
// The wider inStreet envelope remains available for scenery and traffic.
export const promenade=[-18,20]
export const passingModels=[3,4] // Corolla, Volvo V60
export function streetWalk(models){
  let nextModel=0
  // Fixed obstacles in 5 m strips. Expand by the same 20 cm radius as the indoor grid.
  const cells=new Map()
  const sector=x=>Math.floor(x/5)
  function obstacle(x,y,w,d){
    const dx=w/2+.2,dy=d/2+.2
    for(let i=sector(x-dx);i<=sector(x+dx);i++){
      if(!cells.has(i))cells.set(i,[])
      cells.get(i).push([x,y,dx,dy])
    }
  }
  for(const [x,y,h] of streetTrees)obstacle(x,y,h*.044,h*.044)
  for(const x of poles)obstacle(x,-7.125,.24,.24)
  for(const x of lights)obstacle(x-.6,-20.36,.42,.42)
  for(const [x,y] of roadCones)obstacle(x,y,.44,.44)
  obstacle(-18.36,-19.19,.31,1.08)
  obstacle(-25.36,-8.85,.11,.11)
  obstacle(...pickupFootprint)
  obstacle(8.33,-7.125,.19,.19)
  obstacle(binX,binY,2.23,1.43)
  obstacle(141.07,-20.61,.11,.11)
  for(const [x,y,id,angle] of parking){
    const b=models[id].boundingBox,k=id===5?.89:1
    const w=k*(b.x[1]-b.x[0]),d=k*(b.y[1]-b.y[0])
    obstacle(x,y,w+d*Math.abs(angle),d+w*Math.abs(angle))
  }
  return {
    car:null,
    model:null,
    last:null,
    speed:9,warned:false,waiting:0,
    traffic(x,player,elapsed){
      if(x!==null&&this.last===null&&this.car===null){
        // Keep the same driver if the traffic sound ends while blocked.
        this.model=passingModels[nextModel]
        nextModel=(nextModel+1)%passingModels.length
        this.car=x
        this.speed=9
        this.warned=false
        this.waiting=0
      }
      this.last=x
      if(this.car===null)return null
      const dt=Math.max(0,Math.min(.1,elapsed))
      const distance=player.x-this.car
      const ahead=Math.abs(player.y+14.2)<1.97&&distance>=0
      const room=ahead?distance-4.35:Infinity
      const target=Math.min(9,Math.sqrt(2*3.4*Math.max(0,room)))
      this.speed+=Math.max(-5.2*dt,Math.min(2.4*dt,target-this.speed))
      if(ahead&&room<6&&!this.warned){
        this.warned=true
        this.horn?.(this.car)
      }
      if(!ahead&&Math.abs(player.y+14.2)>2.45){this.warned=false;this.waiting=0}
      // A quick crossing only gets a horn. Wait for a sustained stop and
      // speak once, even if the pedestrian makes the driver back up.
      if(this.waiting<.85){
        this.waiting=ahead&&room<.1&&Math.abs(this.speed)<.1?this.waiting+dt:0
        if(this.waiting>=.85)this.complain?.(this.car,this.model)
      }
      // A sudden crossing can require an immediate stop. Never force the
      // pedestrian backwards or blindly reverse through a parked vehicle.
      if(ahead&&room<0){
        const rear=this.car-2.78
        const blocked=this.actions?.blocks(rear,-14.2)||cells.get(sector(rear))?.some(
          ([u,v,dx,dy])=>Math.abs(u-rear)<dx&&Math.abs(v+14.2)<dy+1)
        this.speed=blocked?0:Math.max(-.84,Math.min(0,this.speed)-dt*1.25)
        this.car+=Math.max(room,this.speed*dt)
      }else{
        const step=Math.min(Math.max(0,this.speed)*dt,room)
        this.car+=step
        if(step===room)this.speed=0
      }
      if(this.car>169)this.car=null
      return this.car
    },
    floor(x,y,scenic=false){
      if(!scenic&&(x<promenade[0]||x>promenade[1]))return null
      if(!inStreet(x,y)||this.actions?.blocks(x,y))return null
      if(this.car!==null&&Math.abs(x-this.car)<2.58&&Math.abs(y+14.2)<1.26)return null
      const row=cells.get(sector(x))
      if(row)for(const [u,v,dx,dy] of row)if(Math.abs(x-u)<dx&&Math.abs(y-v)<dy)return null
      // Same encoded heights as walk.bin, level = (metres + .4) * 25.
      return y>=kerb-.14?10:y<=opposite+.14?11:8
    }
  }
}

// The old export contains separate buildings and ground in front of the lot.
// Only detach whole, strictly exterior chunks. Keep shared threshold geometry.
export function removeOldStreet(scene,home){
  const removed=new Set()
  home.clusters=home.clusters.filter(c=>{
    const oldPaving=c.hi[1]<-5.79&&c.hi[2]<.01&&c.lo[1]<-9
    // The baked 1365 frontage was parallel to the kerb. Only the adjoining
    // shell falls in this box. Its replacement follows the oblique footprint.
    const oldNeighbor=c.lo[0]>=11.9&&c.hi[0]<=23.01&&c.lo[1]>=-3.23&&
      c.lo[1]<-3.17&&c.hi[1]<19.21&&c.hi[2]>20
    // Three aerial runs, exclusively cable material, extended past the old
    // pole over the 1365 entrance. The mixed chunk with foliage ends at X=8.33.
    const obsoleteWire=c.lo[0]>8.32&&c.hi[0]<21.03&&c.lo[1]>=-7.01&&
      c.hi[1]<-6.88&&c.lo[2]>3.45&&c.hi[2]<5.03
    if(c.leaf||(!oldPaving&&!oldNeighbor&&!obsoleteWire&&c.hi[1]>=-9))return true
    scene.remove(c.m)
    removed.add(c.m)
    return false
  })
  home.walls=home.walls.filter(w=>!removed.has(w.mesh))
}
