// IDs refer to the authored layout, before any movement or stack swaps.
// Changing a starting slot requires a new map version and a migration.
export const mapVersion = 'villanueva-1'
export const protocolVersion = 1

function slot(position) {
  const mm = position.toArray().map(value => Math.round(value * 1000))
  if (!mm.every(Number.isSafeInteger)) throw Error('Posición inicial inválida')
  return mm.join(',')
}

export function indexWorld({doors, bottles, cafe, table, pc, monument, layout, smoke, sound, home}) {
  const objects = new Map()
  const ids = new WeakMap()
  function add(id, object) {
    if (objects.has(id) || ids.has(object)) throw Error('Objeto duplicado: ' + id)
    objects.set(id, object)
    ids.set(object, id)
  }
  for (const door of doors.list) {
    // Preserve the previous signed chain on the primary leaf. The second
    // leaf has its own slot so two players can move opposite sides at once.
    add('door/' + (door.legacyId??door.parts.map(part => part.id).sort().join('+')),door)
  }
  for (const c of home.controls??[]) add('fixture/'+c.id,c)
  for (const chair of bottles.chairs) add('chair/' + slot(chair.home), chair)
  for (const item of bottles.items) add('vessel/' + slot(item.slot??item.home), item)
  for (const tap of home.taps) add('tap/' + slot(tap.tap), tap)
  add('coffee/cup', cafe.body)
  add('coffee/machine', cafe)
  // A shot changes the entire set. Racking replaces the individual balls.
  add('pool', table)
  add('studio/laptop', pc)
  add('dining/obelisk', monument)
  add('garden/layout', layout)
  add('garden/neon', doors.neon)
  add('garden/fire', smoke)
  add('garden/stage', sound)
  add('sky', home.night)
  return {objects, ids}
}
