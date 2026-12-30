export function sceneActions({pc,sound,tip,viewer,monument,travel,bottles,walker,play,pay,pause,close,wall,wallInput,ideas,asados,board,pauseForWall}){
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
        if(inputType==='ui'&&!pointer)return wallInput.open()
        if(inputType==='keyboard'&&!pointer)wallInput.hold()
        return 'consumed'
      },
      cancel:wallInput?.cancel},
    {id:'postnet',priority:50,
      detect:({pointer})=>pay.target(pointer),
      describe:(_,target)=>target==='tv'?'Ver top de zaps':'Usar postnet',
      execute(_,target){pause();close();sound.enable();pay.open(target)}},
    {id:'ideas',priority:55,
      detect:({pointer})=>ideas?.target(pointer),
      describe:()=>'Abrir la mesa de ideas',
      execute({active}){ideas.open(active?pauseForWall():null,tip)}},
    {id:'asados',priority:56,
      detect:({pointer})=>asados?.target(pointer),
      describe:(_,part)=>part==='lid'?asados.lidLabel:'Ver asados',
      execute({active},part){
        if(part==='lid')return asados.toggle()
        asados.open(active?pauseForWall():null)
      }},
    {id:'pool-board',priority:57,
      detect:({pointer})=>board?.target(pointer),
      describe:(_,action)=>action.label,
      execute(_,action){
        if(action.op==='login'){
          pause()
          close()
          document.querySelector('#join')?.click()
          return
        }
        return board.use(action)
      }},
    {id:'play',priority:60,
      detect:({pointer})=>play.target(pointer),
      describe:(_,item)=>item,
      execute:(_,item)=>play.execute(item)},
    {id:'doors',priority:100,
      detect:({active,pointer})=>active&&(pointer?doors.hit(camera,pointer):doors.nearby(camera,walker.yaw)),
      describe:(_,door)=>door.blocked?'Dejá espacio para girar':(door.open?'Cerrar ':'Abrir ')+door.label,
      execute:(_,door)=>doors.operate(door)},
    {id:'sky-portal',intent:'travel',
      detect:()=>travel?.enabled&&!travel.button.hidden&&!bottles.carrying&&monument.nearby(),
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
