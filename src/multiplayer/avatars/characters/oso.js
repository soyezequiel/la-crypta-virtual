/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'oso',name:'Oso',model:'Oso',
  asset:new URL('../../oso.glb',import.meta.url).href,
  portrait:new URL('../../oso.webp',import.meta.url).href,
  dimensions:{eyes:1.651,height:1.817},
  capabilities:{
    locomotion:{armSwing:.318},
    facial:{jawAngle:.26,lidAngle:.78,lids:'pitch',ears:true},
    neck:{type:'partial',pitch:.26,yaw:.38},
    tailBones:1
  },
  clothing:{
    type:'shirt',
    torso:{top:1.24,bottom:.806,rx:.248,rz:.197},
    sleeve:{top:1.255,bottom:1.07,rx:.112,rz:.143,shoulder:.305,reach:.035}
  }
}
