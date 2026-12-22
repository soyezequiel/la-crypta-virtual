/** @satisfies {import('../core/validator.js').AvatarDefinition} */
export default {
  id:'tigre',name:'Tigre',model:'Tigre',
  // The standalone rig inspector bundles this module without a document URL.
  get asset(){return new URL('../../tigre.glb',import.meta.url).href},
  get portrait(){return new URL('../../tigre.webp',import.meta.url).href},
  dimensions:{eyes:1.58,height:1.78},
  capabilities:{
    locomotion:{armSwing:.36},
    facial:{jawAngle:.39,lidAngle:.73,lids:'pitch',ears:true},
    neck:{type:'fixed'},
    tailBones:9
  },
  clothing:{
    type:'shirt',
    torso:{top:1.208,bottom:.779,rx:.211,rz:.159},
    sleeve:{top:1.22,bottom:1.028,rx:.1,rz:.117,shoulder:.258,reach:.04}
  }
}
