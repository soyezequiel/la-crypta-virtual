export function contains(piece,pose,x,y,pad=0){
  const [cx,cy,a]=pose,dx=x-cx,dy=y-cy
  if(Math.abs(dx)>piece.radius+pad||Math.abs(dy)>piece.radius+pad)return false
  // Match the curved sides of the three patio poufs when furniture is movable.
  if(piece.id==='pouf0'||piece.id==='pouf1'||piece.id==='pouf2')
    return dx*dx+dy*dy<(Math.max(piece.w,piece.h)/2+pad)**2
  const c=Math.cos(a),s=Math.sin(a)
  return Math.abs(dx*c+dy*s)<piece.w/2+pad&&Math.abs(dy*c-dx*s)<piece.h/2+pad
}

