import {defaultParty} from './furniture-defaults.js'

// Only the portable furniture and stage change. The house, sign, paths and wall stay put.
export function collectSetup(scene,doors,kind,assemble){
 const index=scene.children.length,n=doors.barriers.length
 const result=assemble()
 for(const m of scene.children.slice(index))m.userData.garden=kind
 for(const b of doors.barriers.slice(n))b.garden=kind
 return result
}

export function gardenLayout(scene,home,walker,sound,viewer,checkbox,plan){
 const shapes=[]
 scene.traverse(m=>{if(m.userData.garden)shapes.push(m)})
 const obstacles=walker.doors.barriers.filter(b=>b.garden)
 const {spans,clearance}=walker
 // The navigation field is baked for the concert. Store just the changed grass cells
 // so even the raised lip of the podium is walkable at its real height in both layouts.
 const lawn=[]
 for(let row=25*(26+11);row<25*(36.5+11);row++){
   for(let col=54;col<239;col++){
     const i=(row*300+col)*5
     if(spans[i]>44&&spans[i]<78)lawn.push([i,spans[i],clearance[i]])
   }
 }
 let active=null
 function apply(enabled,move=true){
   if(active===enabled)return
   active=enabled
   checkbox.checked=enabled
   home.party.value=Number(enabled)
   const kind=enabled?'event':'normal'
   for(const m of shapes)m.userData.stored=m.userData.garden!==kind
   for(const b of home.chairs)if(b.type==='garden'&&!b.concealed){
     const stored=enabled&&b.mode==='home'
     if(stored)b.mode='stored'
     else if(b.mode==='stored')b.mode='home'
     b.group.visible=b.mode!=='stored'
   }
   for(const b of obstacles)b.stored=b.garden!==kind
   for(const [i,z,space] of lawn){
     spans[i]=enabled?z:44
     clearance[i]=enabled?space:15
   }
   plan.updateFloor(enabled)
   sound.setEvent(enabled)
   const p=walker.camera.position
   if(move&&p.y>17.7&&p.y<38.2&&p.z<4.5&&walker.level>=42&&
     walker.height(p.x,p.y,walker.level)!==walker.level){
     const yaw=walker.yaw,pitch=walker.pitch
     const relocate=(x,y)=>walker.place(['Jardín',null,[x,y,2.92],[x,y+1,2.92]])
     try{relocate(p.x,p.y)}catch{relocate(5.14,24.3)}
     walker.yaw=yaw;walker.pitch=pitch;walker.aim()
   }
   if(move){
     viewer.refreshShadows()
     viewer.resetView()
     walker.onInput()
   }
 }
 const layout={apply,get active(){return active}}
 checkbox.onchange=()=>{
   if(layout.intent){
     layout.intent(checkbox.checked)
     checkbox.checked=active
   }else apply(checkbox.checked)
 }
 checkbox.defaultChecked=defaultParty
 apply(defaultParty,false)
 plan.apply(new Map(),defaultParty)
 return layout
}

