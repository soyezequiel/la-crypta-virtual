/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'ardilla',name:'Ardilla',model:'Ardilla',
  asset:new URL('../../ardilla.glb',import.meta.url).href,
  portrait:new URL('../../ardilla.webp',import.meta.url).href,
  dimensions:{eyes:1.564,height:1.788},
  capabilities:{
    locomotion:{armSwing:.34},
    facial:{jawAngle:.395,lidAngle:.217,lids:'pitch',ears:true},
    neck:{type:'segmented'},
    tailBones:8
  },
  clothing:{
    type:'shirt',
    dye:{hem:1.078,collar:1.403},
    torso:{top:1.37,bottom:1.091,rx:.109,rz:.096},
    sleeve:{top:1.338,bottom:1.249,rx:.05,rz:.052,shoulder:.136,reach:.028}
  }
}
