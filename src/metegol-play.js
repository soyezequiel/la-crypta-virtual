import {Matrix4,Ray,Vector3} from 'three'

// Leave a lane between the two lines of midfielders for the opening shot.
// The castings, painted shadows and collisions use the same rod positions.
const shifts=[0,.013,-.003,.042,.024,.001,-.028,-.034]
export const rows=[1,2,3,5,5,3,2,1].map((count,i)=>({
  y:(i-3.5)*.151,side:[-1,-1,1,-1,1,-1,1,1][i],
  xs:Array.from({length:count},(_,j)=>(j-(count-1)/2)*(.516/count)+shifts[i])
}))
export const ballStart=new Vector3(.106,-.159,.802)
const hz=240,goalDistance=.62-ballStart.y,straight=-ballStart.x/goalDistance

// Coordinates are local to the pitch. Advance in fixed steps so a slow frame
// can't skip a foot or turn a saved shot into a goal.
function shot(slope){
  const vy=1.82/Math.hypot(1,slope)
  return {x:ballStart.x,y:ballStart.y,vx:slope*vy,vy,tick:0,goal:false,lastKnock:-1}
}
function step(b){
  b.x+=b.vx/hz
  b.y+=b.vy/hz
  const drag=b.tick>.7*hz ? .982 : .998
  b.vx*=drag
  b.vy*=drag
  let bounce=false
  if(Math.abs(b.x)>.294){
    b.x=Math.sign(b.x)*.294
    b.vx*=-.69
    bounce=true
  }
  if(Math.abs(b.y)>.6){
    if(b.y>0&&Math.abs(b.x)<.086){
      b.goal=b.y>=.62
      return false
    }
    b.y=Math.sign(b.y)*.6
    b.vy*=-.61
    bounce=true
  }
  for(const row of rows){
    const dy=b.y-row.y
    if(Math.abs(dy)>.033)continue
    for(const x of row.xs){
      const dx=b.x-x,d2=dx*dx+dy*dy
      if(d2>=.033**2)continue
      const dot=b.vx*dx+b.vy*dy
      if(dot>=0)continue
      b.vx-=1.54*dot*dx/d2
      b.vy-=1.54*dot*dy/d2
      return true
    }
  }
  return bounce
}

export function metegolPlay(shaft,ball){
  const rest=ball.position.clone(),pivot=new Vector3(0,rows[2].y,.877)
  const base=new Matrix4().makeTranslation(rest.x,rest.y,rest.z)
  const pose=base.clone(),inverse=base.clone().invert()
  const center=rest.clone().setZ(rest.z+.785),local=new Ray(),p=new Vector3()
  const contact=ballStart.clone().applyMatrix4(pose)
  let play=null,started
  return {
    center,
    move(matrix,angle,hidden=false){
      this.hidden=hidden
      pose.multiplyMatrices(matrix,base)
      inverse.copy(pose).invert()
      center.set(0,0,.785).applyMatrix4(pose)
      contact.copy(ballStart).applyMatrix4(pose)
    },
    get active(){return !!play},
    aim(ray,direct){
      local.copy(ray).applyMatrix4(inverse)
      const {origin,direction}=local
      // A direct tap on the raised end wall projects beyond the pitch.
      if(direction.y>.01&&origin.y<.62){
        local.at((.62-origin.y)/direction.y,p)
        if(Math.abs(p.x)<.33&&p.z>=.785&&p.z<.94)return (p.x-ballStart.x)/goalDistance
      }
      if(direction.z<-.01&&origin.z>.785){
        local.at((.785-origin.z)/direction.z,p)
        if(Math.abs(p.x)<.33&&Math.abs(p.y)<.66){
          // Aim through the far half. On the near half a tap chooses a
          // lane, while the overview's E / action button shoots centrally.
          const lane=direct?(p.x-ballStart.x)/goalDistance:straight
          if(p.y<=0)return lane
          const through=(p.x-ballStart.x)/(p.y-ballStart.y)
          return lane+(through-lane)*Math.min(1,p.y/.2)
        }
      }
      if(!direct&&ray.distanceSqToPoint(center)<.38)return straight
    },
    kick(sound,slope=straight){
      if(play||this.hidden)return
      play=shot(slope)
      started=performance.now()
      sound.game('bar',contact,.18)
    },
    update(now,sound){
      if(!play)return false
      const t=Math.max(0,(now-started)/1000),swing=Math.min(1,t/.46)
      shaft.rotation.x=Math.sin(swing*Math.PI*2-Math.PI*.48)*.89*Math.sin(swing*Math.PI)
      shaft.position.copy(rest).add(pivot).sub(p.copy(pivot).applyQuaternion(shaft.quaternion))
      shaft.position.x-=.064*Math.sin(Math.PI*swing)
      shaft.updateMatrix()
      const flight=t-.208
      const ticks=Math.floor(Math.min(1.2,flight)*hz)
      if(!play.tick&&ticks>0&&flight<.2)sound.game('kick',contact,.26)
      while(!play.goal&&play.tick<ticks){
        play.tick++
        const bounce=step(play)
        const elapsed=play.tick/hz
        if((play.goal||bounce&&elapsed-play.lastKnock>.16)&&flight-elapsed<.18){
          const impact=new Vector3(play.x,play.y,.802).applyMatrix4(pose)
          if(play.goal)sound.game('return',impact,.23)
          else{
            sound.game('buffer',impact,.09*Math.min(1.5,Math.hypot(play.vx,play.vy)))
            play.lastKnock=elapsed
          }
        }
      }
      ball.position.copy(rest)
      if(flight>(play.goal?play.tick/hz+.34:1.2)){
        if(play.goal&&flight-play.tick/hz<.54)sound.game('buffer',contact,.1)
        play=null
      }else{
        ball.position.x+=play.x-ballStart.x
        ball.position.y+=play.y-ballStart.y
        if(play.goal){
          const drop=flight-play.tick/hz
          ball.position.y+=Math.min(.645-play.y,play.vy*drop)
          ball.position.z-=Math.min(.09,4.9*drop**2)
        }
      }
      ball.updateMatrix()
      return true
    }
  }
}
