/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'escorpion',name:'Escorpión',model:'Escorpion',
  asset:new URL('../../escorpion.glb',import.meta.url).href,
  portrait:new URL('../../escorpion.webp',import.meta.url).href,
  dimensions:{eyes:1.557,height:1.903},
  capabilities:{
    locomotion:{armSwing:.27,pincers:true},
    facial:{jawAngle:.325,lidAngle:.214,lids:'pitch',ears:false},
    neck:{type:'segmented'},
    tailBones:9,raisedTail:true
  },
  clothing:{
    type:'shirt',
    dye:{hem:.977,collar:1.495},
    torso:{top:1.398,bottom:.997,rx:.204,rz:.164},
    sleeve:{top:1.38,bottom:1.21,rx:.083,rz:.1,shoulder:.20,reach:.076}
  }
}
