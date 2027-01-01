export function sceneActions({house,state,pc,sound,tip,viewer,monument,travel,bottles,walker,play,pay,pause,close,wall,wallInput,ideas,asados,board,pauseForWall}){
  const {doors,camera}=walker
  return [
    {id:'wall',priority:30,
      detect:({pointer,active})=>wall.target(pointer,active),
      describe:({inputType})=>inputType==='touch'?'Interactuar con el muro':'Mantené para interactuar con el muro',
      execute({active,inputType,pointer},item){
        if(!active){
          if(pointer&&item===true)return 'consumed'
          wall.open(item)
          return
        }
        if(inputType==='xr')return wall.nextPage()
        if(inputType==='ui'&&!pointer)return wallInput.open()
        if(inputType==='keyboard'&&!pointer)wallInput.hold()
        return 'consumed'
      },
      cancel:wallInput?.cancel},
    {id:'postnet',priority:50,
      detect:({pointer})=>pay.target(pointer),
      describe:(_,target)=>target==='tv'?'Ver top de zaps':'Usar postnet',
      execute({inputType,pointer},target){
        if(inputType==='xr')return pay.xr(target,pointer)
        if(target==='pos'&&pointer&&pay.click?.(pointer))return true
        pause();close();sound.enable();pay.open(target)
      }},
    {id:'ideas-page',priority:5,
      detect:({inputType,pointer})=>inputType==='xr'&&ideas?.pageXR?.(pointer),
      execute:({pointer})=>ideas.actXR(pointer)},
    {id:'ideas',priority:55,
      detect:({pointer})=>ideas?.target(pointer),
      describe:()=>'Abrir la mesa de ideas',
      execute({active,inputType}){
        if(inputType==='xr'||state?.immersive)return ideas.openXR()
        ideas.open(active?pauseForWall():null,tip)
      }},
    {id:'asados',priority:56,
      detect:({pointer})=>asados?.target(pointer),
      describe:(_,part)=>part==='lid'?asados.lidLabel:part==='coals'?'Encender la parrilla':'Ver asados',
      execute({active,inputType},part){
        if(part==='coals')return asados.relight()
        if(inputType==='xr')return asados.toggle()
        if(part==='lid')return asados.toggle()
        asados.open(active?pauseForWall():null)
      }},
    {id:'pool-board',priority:57,
      detect:({pointer})=>board?.target(pointer),
      execute({inputType},action){
        if(action.op==='login'){
          if(inputType==='xr')return state.immersive.join()
          pause()
          close()
          document.querySelector('#join')?.click()
          return
        }
        return board.use(action)
      }},
    {id:'touch-button',intent:'press',
      detect:({active,inputType,pointer})=>active&&inputType==='xr'&&pointer&&play.touch(pointer.indexTip),
      execute:(ctx,item)=>play.execute(item,ctx)},
    {id:'house-fixture',priority:59,
      detect:({active,pointer})=>active&&house?.target(pointer),
      describe:(_,item)=>item.label,
      execute:(_,item)=>house.use(item)},
    {id:'play',priority:60,
      detect:({pointer})=>play.target(pointer),
      describe:(_,item)=>item,
      execute:(ctx,item)=>play.execute(item,ctx)},
    {id:'street-panel',priority:95,
      detect:({active,pointer})=>active&&walker.street?.actions?.target(pointer),
      describe:(_,item)=>(item.target>.5?'Cerrar ':'Abrir ')+(item.type==='lid'?'el contenedor':'la puerta del auto'),
      execute:(_,item)=>walker.street.actions.toggle(item)},
    {id:'grip-door',intent:'pickup',priority:100,
      detect:({inputType,pointer})=>inputType==='xr'&&pointer&&doors.hit(camera,pointer),
      execute:({pointer})=>doors.grasp(camera,pointer)},
    {id:'doors',priority:100,
      detect:({active,pointer})=>active&&(pointer?doors.hit(camera,pointer):doors.nearby(camera,walker.yaw)),
      describe:(_,door)=>door.blocked?'Dejá espacio para girar':(door.open?'Cerrar ':'Abrir ')+door.label,
      execute:({inputType,pointer},door)=>inputType==='xr'?doors.grasp(camera,pointer):doors.operate(door)},
    {id:'sky-portal',intent:'travel',
      detect:({inputType})=>inputType!=='xr'&&!state.immersive&&travel?.enabled&&!travel.button.hidden&&!bottles.carrying&&monument.nearby(),
      execute:()=>travel.leave()},
    {id:'obelisk',priority:70,
      detect:({pointer})=>pointer?monument.hit(pointer):monument.nearby(),
      describe:()=>({label:monument.active?'Ocultar Obelisco':'Encender Obelisco',keepTip:true}),
      execute(){
        const on=monument.toggle()
        if(on)sound.discover()
        viewer.resetView()
        tip(on?'Obelisco encendido · Mirá hacia el mural desde el jardín':'Obelisco apagado')
      }},
    {id:'stage',priority:80,
      detect:({pointer})=>sound.atStage(pointer),
      describe:()=>({label:sound.playing?'Detener música':'Escuchar escenario',keepTip:true}),
      execute({active}){
        if(sound.muted){tip('Subí Música en Ajustes para escuchar el escenario');return 'consumed'}
        sound.toggleStage()
        if(!active)tip(sound.playing?'Suena el escenario · E para detener':'Escenario en silencio')
      }},
    {id:'laptop',priority:90,
      detect:({pointer})=>pointer?pc.hit(pointer):pc.nearby(),
      describe:()=>pc.label(),
      execute:()=>pc.toggle()}
  ]
}
