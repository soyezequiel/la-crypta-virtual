import {validateDefinition} from './validator.js'

/** @param {import('./validator.js').AvatarDefinition[]} definitions */
export function createCatalog(definitions) {
  const catalog=new Map()
  for(const definition of definitions) {
    validateDefinition(definition)
    const {id}=definition
    if(catalog.has(id)) throw Error('Duplicate avatar id '+id)
    const entry={...definition,
      load:async ()=>(await import('./factory.js')).loadAnimal(entry)
    }
    catalog.set(id,Object.freeze(entry))
  }
  return catalog
}
