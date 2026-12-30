import {flightKey,aerial} from './aerial'
import poses from './photo-angles.json'

const horizontal = new Set(['154451','155737','140747','140757','140831','140833','140839','140842'])
const rad = Math.PI / 180
function room(key,x,y,z){
  if(key==='1365')return 70
  if(z>6) return key==='180914'?12:y>14?13:17
  if(y>17.9) return key.startsWith('1414')?72:47
  if(y>12.5) return ({140605:86,140639:86,140642:87,140645:87,140648:88,140720:87})[key]??32
  if(y<3) return 7
  if(y<6) return 4
  return key==='140538'?9:8
}

export function photoStart(walker,viewer,select,stops){
  const key=new URLSearchParams(location.search).get('foto')
  const video=flightKey(),flight=aerial[video]
  const detail=stops.findIndex(row=>row[3]===key)
  if(!video&&detail>=0){
    select(detail)
    return true
  }
  const pose=video?[video,...flight.slice(1,6),0,[],flight[6]]:poses.find(row=>row[0]===key)
  if(!pose)return false
  const [,x,y,z]=pose
  const stop=video?47:room(key,x,y,z)
  select(stops.findIndex(([id])=>id===stop))
  return showPose(walker,viewer,pose,video,()=>select(stops.findIndex(([id])=>id===stop)))
}

export function detailView(walker,viewer,key,restore){
  showPose(walker,viewer,poses.find(row=>row[0]===key),null,restore,true)
}

function showPose(walker,viewer,pose,video,restore,detail=false){
  const [key,x,y,z,yaw,pitch,roll=0,closed=[],fov]=pose
  const {camera,doors}=walker
  const moved=doors.list.filter(d=>d.open&&closed.includes(d.parts[0].id))
  function setDoors(open){
    for(const door of moved)door.open=open
    if(doors.step(2,{x:-30,y:0,z:0}))viewer.refreshShadows()
  }
  if(video)viewer.showFlight(true)
  setDoors(false)
  camera.position.set(x,y,z)
  camera.rotation.set(Math.PI/2+pitch*rad,0,-yaw*rad,'ZXY')
  camera.rotateZ(roll*rad)
  function frame(){
    const vertical=fov??(horizontal.has(key)?58.9:74)
    const width=key==='1365'?2*Math.tan(vertical*rad/2)*1480/900:detail?({'1000156549':1.06,'1000156552':.915,'1000156569':.71}[key]??.65):0
    camera.fov=Math.max(vertical,2*Math.atan(width*innerHeight/(2*innerWidth))/rad)
    viewer.resetView()
  }
  frame()
  if(detail||key==='1365')window.addEventListener('resize',frame)
  const title=document.querySelector('#name'),previous=title.textContent
  if(!detail)title.textContent=video?aerial[video][0]:key==='1365'?'Villanueva 1365':key==='balcon'?'Balcón desde el jardín':'Foto '+key
  walker.exitPhoto=(explore=false)=>{
    walker.exitPhoto=null
    window.removeEventListener('resize',frame)
    if(video)viewer.showFlight(false)
    title.textContent=previous
    camera.fov=+document.querySelector('#fov').value
    camera.updateProjectionMatrix()
    if(video||(explore&&detail&&key!=='1000156569')){
      restore()
    }else if(explore){
      // Some references were taken near the ground or over furniture.
      const eye=key==='1365'?1.48:z>6?7.64:y<17.9?4.84:y<20.3?1.56:2.92
      try{
        walker.place([key,null,[x,y,eye],[x+Math.sin(yaw*rad),y+Math.cos(yaw*rad),eye]])
        walker.pitch=pitch*rad
        walker.aim()
      }catch{
        restore()
      }
    }else setDoors(true)
    const url=new URL(location.href)
    url.searchParams.delete(video?'video':'foto')
    history.replaceState(null,'',url)
    viewer.resetView()
  }
  return true
}
