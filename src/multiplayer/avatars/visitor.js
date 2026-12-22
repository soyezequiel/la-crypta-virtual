// Empty wire ID. Rendered by basicBatch, never assigned as an animal or role.
export const visitor={
  id:'',name:'Avatar básico',model:'Visitante',
  asset:new URL('../basic.glb',import.meta.url).href,
  portrait:new URL('../basic.webp',import.meta.url).href,
  clothing:{
    type:'hoodie',
    torso:{top:1.11,bottom:.645,rx:.254,rz:.195},
    sleeve:{top:1.093,bottom:.737,rx:.092,rz:.102,shoulder:.266,reach:.06}
  }
}
