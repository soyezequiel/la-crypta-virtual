export function handActions(bottles){
  const pickup=({pointer,sample})=>sample?sample.pickup:bottles.aim(pointer)
  const take=(_,target)=>bottles.pickTarget(target)
  return [
    {id:'seat',intent:'sit',detect:ctx=>ctx.active&&bottles.seatTarget(pickup(ctx)),
      execute:(_,seat)=>bottles.toggleSeat(seat)},
    {id:'grab',intent:'pickup',detect:pickup,execute:take},
    {id:'charge',intent:'charge',
      detect:({source})=>source==='key'?bottles.held:bottles.carrying,
      execute:({source})=>bottles.beginCharge(source),
      cancel:()=>bottles.cancel()},
    {id:'throw',intent:'throw',execute:({source})=>bottles.finishCharge(source)},
    {id:'quick-throw',intent:'quick-throw',detect:()=>bottles.carrying,execute:()=>bottles.release('throw')},
    {id:'place',intent:'place',execute:()=>bottles.release('place')},
    {id:'return',intent:'return',execute:()=>bottles.release('return')},
    {id:'drop',intent:'drop',detect:()=>bottles.held,execute:()=>bottles.release('drop')},
    {id:'inspect',intent:'inspect',execute:({source})=>bottles.setInspection(source??!bottles.inspecting)},
    {id:'rotate',intent:'rotate',detect:()=>bottles.inspecting,execute:({x,y})=>bottles.rotate(x,y)},
    {id:'zoom',intent:'zoom',execute:({x})=>bottles.zoom(x)},
    {id:'held',priority:10,
      detect:({pointer})=>pointer?bottles.held:bottles.carrying,
      execute:({pointer})=>pointer?'consumed':bottles.release('interact')},
    {id:'pickup',priority:20,
      detect:pickup,execute:take}
  ]
}
