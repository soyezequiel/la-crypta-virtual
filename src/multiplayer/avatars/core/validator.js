/**
 * @typedef {{top:number,bottom:number,rx:number,rz:number}} Panel
 * @typedef {{type:'shirt',dye?:{hem:number,collar:number,backRise?:number},torso:Panel,sleeve:Panel & {shoulder:number,reach:number}}} Shirt
 * @typedef {{type:'fixed'|'segmented'}|{type:'partial',pitch:number,yaw:number}} Neck
 * @typedef {object} AvatarDefinition
 * @property {string} id Stable signed value
 * @property {string} name UI label
 * @property {string} model Skinned mesh in the GLB
 * @property {string} asset
 * @property {string} portrait
 * @property {{eyes:number,height:number}} dimensions Metres above the feet
 * @property {{locomotion:{armSwing:number,armRest?:number,pincers?:boolean},facial:{jawAngle:number,lidAngle:number,lids:'pitch'|'lateral',ears:boolean},neck:Neck,tailBones:number,raisedTail?:boolean,tailLift?:number,wings?:{amplitude:number},trunkBones?:number}} capabilities
 * @property {Shirt} clothing
 */

function localResource(value) {
  try {
    const url=new URL(value),base=new URL(import.meta.url)
    return url.protocol===base.protocol && url.host===base.host || value.startsWith('data:')
  } catch {
    return false
  }
}

const positive=x=>Number.isFinite(x) && x>0
const angle=x=>positive(x) && x<=Math.PI
const fraction=x=>Number.isFinite(x) && x>=0 && x<=1
const label=x=>typeof x==='string' && !!x.trim()
const panel=p=>positive(p?.rx) && positive(p.rz) && positive(p.bottom) && Number.isFinite(p.top) && p.top>p.bottom

/** @param {AvatarDefinition} definition */
export function validateDefinition(definition) {
  const {id,name,model,asset,portrait,dimensions,capabilities,clothing}=definition
  function check(valid,field) {
    if(!valid) throw Error('Avatar '+id+' · '+field)
  }
  check(label(id) && /^[a-z][a-z0-9_-]*$/.test(id) && id!=='basic','id')
  check(label(name) && label(model),'name/model')
  check(localResource(asset) && localResource(portrait),'asset/portrait')
  check(positive(dimensions?.eyes) && positive(dimensions.height) && dimensions.eyes<dimensions.height,'dimensions')
  const {locomotion,facial,neck,tailBones,wings}=capabilities??{}
  check(capabilities && Object.keys(capabilities).every(key=>
    ['locomotion','facial','neck','tailBones','raisedTail','tailLift','wings','trunkBones'].includes(key)),'capabilities')
  if(capabilities.trunkBones!==undefined) check(Number.isSafeInteger(capabilities.trunkBones) &&
    capabilities.trunkBones>0,'trunkBones')
  if(capabilities.tailLift!==undefined) check(Number.isFinite(capabilities.tailLift) &&
    Math.abs(capabilities.tailLift)<=Math.PI && tailBones>0 && !capabilities.raisedTail,'tailLift')
  if(capabilities.raisedTail!==undefined) check(typeof capabilities.raisedTail==='boolean' &&
    (!capabilities.raisedTail || tailBones>0),'raisedTail')
  if(locomotion?.pincers!==undefined) check(typeof locomotion.pincers==='boolean','pincers')
  if(locomotion?.armRest!==undefined) check(fraction(locomotion.armRest),'armRest')
  if(wings!==undefined) check(angle(wings?.amplitude),'wings')
  check(angle(locomotion?.armSwing),'locomotion')
  check(angle(facial?.jawAngle) && angle(facial.lidAngle) && ['pitch','lateral'].includes(facial.lids)
    && typeof facial.ears==='boolean','facial')
  check(neck?.type==='partial' ? fraction(neck.pitch) && fraction(neck.yaw) :
    ['fixed','segmented'].includes(neck?.type) && neck.pitch===undefined && neck.yaw===undefined,'neck')
  check(Number.isSafeInteger(tailBones) && tailBones>=0,'tailBones')
  const {torso,sleeve,dye}=clothing??{}
  if(dye) check(positive(dye.hem) && positive(dye.collar) &&
    (dye.backRise===undefined || positive(dye.backRise)) && dye.hem+(dye.backRise??0)<dye.collar,'clothing.dye')
  check(clothing?.type==='shirt' && panel(torso) && panel(sleeve) && positive(sleeve.shoulder) && Number.isFinite(sleeve.reach),'clothing')
}

export function validateMesh({id,model},mesh) {
  if(!mesh?.isSkinnedMesh || mesh.name!==model) throw Error(id+' · mesh '+model)
  for(const key of ['position','normal','skinIndex','skinWeight','color','uv','uv1']) {
    if(!mesh.geometry.hasAttribute(key)) throw Error(id+' · '+key)
  }
}

// The same mesh can drive different sets of capabilities.
export function validateSkeleton({id,capabilities},skeleton) {
  const {facial,neck,tailBones}=capabilities
  const bones=new Set(skeleton.bones.map(b=>b.name))
  function need(name) {
    if(!bones.has(name)) throw Error(id+' · bone '+name)
  }
  for(const name of ['Pelvis','Spine','Chest','Head','Jaw']) need(name)
  if(neck.type!=='fixed') need('Neck')
  if(neck.type==='segmented') need('Nape')
  for(const side of ['L','R']) {
    for(const part of ['Eye','Lid','Arm','Forearm','Hand','Thigh','Shin','Foot','Toe']) need(part+side)
    if(facial.ears) need('Ear'+side)
    if(capabilities.locomotion.pincers) need('Fingers'+side)
    if(capabilities.wings) {
      need('Wing'+side)
      need('WingTip'+side)
    }
  }
  for(let i=0;i<tailBones;i++) need('Tail'+i)
  for(let i=0;i<(capabilities.trunkBones??0);i++) need('Trunk'+i)
}
