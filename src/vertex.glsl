attribute float materialId;
attribute vec2 atlas, wood;
attribute vec2 direction;
uniform sampler2D lm;
uniform float rowCut,breeze,party;
uniform vec4 gravelCover;
varying vec3 worldP, worldN, detail;
varying vec2 vAtlas, vWood;
flat varying int mat;
uniform vec3 origin;
varying vec3 restP;
flat varying vec2 rot;
#ifndef PANE
attribute vec3 meshScale,meshOrigin;
uniform bool smoothGrille;
#endif
void main(){
  mat=int(materialId+.5);
  mat4 placement=modelMatrix;
#ifndef PANE
  // IDs 0..255 belong to the material table. Bit 8 indicates that this
  // vertex carries the scale and translation of its original mesh.
  if(mat>=256){
    mat-=256;
    placement=mat4(vec4(meshScale.x,0.,0.,0.),vec4(0.,meshScale.y,0.,0.),
      vec4(0.,0.,meshScale.z,0.),vec4(meshOrigin,1.));
  }
#endif
  rot=normalize(modelMatrix[0].xy);
  restP=origin+position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),modelMatrix[2].z);
  worldP=(placement*vec4(position,1.)).xyz;
  // Three UNORM8 components packed into two little-endian words.
  vec3 bytes=vec3(mod(direction.x,256.),floor(direction.x/256.),mod(direction.y,256.));
  worldN=(bytes*(1./255.))*2.-1.;
  if(!movingSurface){
    worldN.xy=mat2(normalize(placement[0].xy),normalize(placement[1].xy))*worldN.xy;
  }
  if(gardenSurface){
    if(mat>=29&&mat<=36&&worldP.y>18.3){
      vec2 q=worldP.xy;
      float cut=.39+.11*sin(7.*q.x+3.*q.y)+.09*sin(12.*q.y-q.x);
      cut*=1.-lawnFade(q);
      worldP.z=1.341+cut*(worldP.z-1.341);
      worldP.x+=breeze*.13*max(0.,worldP.z-1.35)*sin(q.x*3.+q.y);
    }
#ifndef FOLIAGE
    if(mat>=153&&mat<=157&&worldP.y>18.37&&worldP.z<1.4)worldP.z-=.009;
#endif
  }
  if(party>.5&&mat>=29&&mat<=36){
    vec2 delta=worldP.xy-gravelCover.xy;
    vec2 local=vec2(dot(delta,gravelCover.zw),dot(delta,vec2(-gravelCover.w,gravelCover.z)));
    if(all(lessThan(abs(local),vec2(1.72,1.42))))worldP.z=min(worldP.z,1.347);
  }
  if(!insideOnly&&mat>=29&&mat<=36&&worldP.x>8.7&&abs(worldP.y-29.15)<1.4){
    vec2 bed=(worldP.xy-vec2(9.65,29.15))/vec2(.83,1.25);
    float rim=length(bed)+.08*sin(worldP.y*13.)+.06*sin(worldP.x*19.);
    worldP.z=mix(min(worldP.z,1.347),worldP.z,smoothstep(.69,1.04,rim));
  }
#ifndef FOLIAGE
  // Pin the upper corners to the rail, keeping the folds outside the stone lip.
  if(!insideOnly&&mat==2&&worldP.y>17.50&&worldP.y<18.2&&worldP.z>5.94&&worldP.x>7.2&&worldP.x<9.3)
  {
    float tie=smoothstep(7.00,7.13,worldP.z);
    worldP.y=mix(17.61+.31*(worldP.y-17.51),17.456,tie);
    worldP.z+=tie*mix(-.077,.035,smoothstep(7.28,8.12,worldP.x));
    worldP.z-=max(0.,6.96-worldP.z)*.39;
    worldP.y+=.036*breeze*(1.-tie)*sin(7.*worldP.x+worldP.z*3.);
  }
#endif
  vAtlas=atlas;
  vWood=wood*4.-1.;
  detail=vec3(0.);
  if(atlas.y<rowCut){
    vec3 s;
    if(direction.y>=256.){
      vec2 code=floor(wood*65535.+.5);
      s=vec3(mod(code.x,256.),floor(code.x/256.),code.y)*(1./255.);
      vWood=vec2(-1.);
    }else s=texelFetch(lm,ivec2(atlas*vec2(textureSize(lm,0))),0).rgb;
    detail=12.*s*s*s;
  }
#ifdef XR_STEREO_VIEWS
  gl_Position=xrViewProjection[gl_ViewID_OVR]*vec4(worldP,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(worldP,1.);
#endif
#if !defined(PANE) && !defined(XR_STEREO_VIEWS)
  // In Balanced the five glass panes carry the dining room grille.
  if(!movingSurface&&smoothGrille&&mat==43&&abs(worldP.x-3.53)<1.57&&abs(worldP.y-14.)<.83&&abs(worldP.z-4.73)<.79)
    gl_Position=vec4(0.,0.,2.,1.);
#endif
}
