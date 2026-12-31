export function coffeeActions(cafe){
  return [
    ...['grab','fill','sip','put'].map(action=>({
      id:'cup-'+action,intent:action,execute:()=>cafe.act(action)
    })),
    // F sips from the cup. Mouse and the throw button can still throw it.
    {id:'drink',intent:'charge',priority:10,
      detect:ctx=>ctx.inputType==='keyboard'&&cafe.state==='held',execute:()=>cafe.act('sip')},
    {id:'put',intent:'drop',priority:10,
      detect:()=>cafe.state==='held',execute:()=>cafe.act('put')},
    {id:'grip-cup',intent:'pickup',priority:40,
      detect:({inputType,pointer})=>inputType==='xr'&&cafe.target(pointer)==='grab',
      execute:({pointer})=>cafe.act('grab',pointer)},
    {id:'coffee',priority:40,
      detect:({pointer,sample})=>sample?sample.coffee:cafe.target(pointer),
      describe:(_,action)=>action==='panel'?'Consultar cafetera':null,
      execute:({pointer},action)=>action==='panel'?cafe.consult():cafe.act(action,pointer)}
  ]
}
