// Request just the boundary second before moving back. NIP-01 has no
// cursor within a second. Surface a saturated response instead of skipping it.
export function nextPage({filter,count,oldest,boundary}){
  const {limit=400,since=0}=filter
  if(boundary){
    if(count>=limit){
      if(limit>=6400)throw Error('Historial incompleto.')
      return {filter:{...filter,limit:limit*2},boundary}
    }
    if(since<=(boundary.since??0))return
    return {filter:{...boundary,until:since-1}}
  }
  if(!count||!Number.isFinite(oldest))return
  if(oldest<since||oldest>(filter.until??Infinity))throw Error('Página inválida.')
  return {filter:{...filter,since:oldest,until:oldest,limit:400},boundary:filter}
}
