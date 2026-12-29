import {seed} from './artwork'

// Elevations visible from the lawn. All distances are in the house coordinate system.
// These façades share the instanced geometry and the night lighting of the street.
export function courtyardBlock({box,face,flush,wall,glass,rail,masonry,leaf}){
 const rand=seed(9140)
 const white=0xf0efea,grey=0x978f82,iron=0x363b38,cream=0xe1d6c0,pi=Math.PI
 // The two buildings behind the villa use the original 2.92 m floor
 // spacing. Fit new glazing between the existing jambs and roller blinds.
 for(const [x,y,levels] of [[-10.9,-33.432,8],[9.3,-33.278,6]]){
   const roof=levels*2.92
   box(x,y+.025,roof+.065,10.31,.546,.19,cream,wall)
   box(x-1.91,y-2.35,roof+.896,3.66,3.3,1.8,0xc7beaa,wall)
   box(x-1.91,y-2.35,roof+1.809,3.94,3.53,.15,white,wall)
   for(const s of [-1,1])box(x+s*4.832,y+.084,roof*.5,.098,.131,roof,grey,25)
   for(let j=1;j<levels;j++){
     const z=j*2.92
     for(const i of [-1,0,1]){
       const u=x+i*10/3
       for(const s of [-1,1])
         face([u+.572*s,y+.106,z+1.491],1.076,1.284,pi,iron,glass)
       box(u,y+.176,z+2.231,2.58,.408,.089,cream,wall)
       if((i+j)%3===1){
         box(u,y+.304,z+.849,1.704,.257,.204,0x8c5a42,wall)
         for(let b=-2;b<=2;b++)
           face([u+.281*b,y+.404,z+1.047],.642,.5+.21*Math.sin(4*b+j),pi,0x667e42,leaf)
       }
     }
     if(j%3===1){
       face([x,y+.583,z+.511],9.988,.703,pi,iron,rail)
       box(x,y+.585,z+.887,10,.094,.064,iron)
       for(const s of [-1,1])box(x+s*4.946,y+.31,z+.51,.094,.601,.785,cream,wall)
     }
   }
 }
 flush('Villanueva · segunda línea de balcones')
 const condenser=(x,y,z,side)=>{
   box(x,y,z,.284,.819,.536,white,wall)
   box(x+side*.145,y-.101,z,.014,.462,.427,0x69645e,12)
   box(x+side*.158,y+.249,z+.119,.021,.159,.083,0xb2bdc4)
   for(const a of [-1,1])box(x,y+.271*a,z-.28,.403,.054,.043,iron)
 }
 // Low wall immediately behind the two flags. The window is seen through the gap.
 box(-.772,24.211,2.379,.26,7.63,4.755,0xb9afa0,13)
 box(-.803,24.211,4.735,.47,7.615,.152,0xeeeae2,wall)
 const h=3.689,u=23.861
 box(-.614,u,h,.132,1.279,1.088,white,wall)
 box(-.539,u,h,.023,1.118,.926,0x222225)
 for(const s of [-1,0,1])box(-.508,u+.346*s,h,.076,.043,.919,white)
 for(const s of [-1,1])box(-.502,u,h+s*.476,.104,1.29,.067,white)
 box(-.473,u,h-.51,.216,1.346,.08,cream,wall)
 box(-.49,u,h+.255,.068,1.201,.034,white)
 for(let i=0;i<3;i++)face([-.548,21.7+i*2.58,3.968],2.596,1.776,pi/2,0x626467,rail)
 flush('Jardín · ventana detrás de las banderas')
 // Light-coloured flats with deep bays, roller shutters and balcony dividers.
 const X=-8.172
 for(const [y,w,count,stucco,offset] of [[17.9,5.062,8,cream,.62],[24.786,8.69,9,0xf5f6f5,0],[33.357,8.452,8,0xe6d7b8,-.46]]){
   const height=2.96*count,x=X+offset
   box(x-2.08,y,height/2,4.16,w,height,stucco,wall)
   box(x-1.77,y,height,4.9,w+.085,.171,white,wall)
   const a=y-w*.233
   box(x+.591,a-w*.235,height*.5,1.2,.266,height,stucco,wall)
   box(x+.584,a+w*.236,height*.5,1.2,.282,height,stucco,wall)
   for(let i=1;i<count;i++){
     const z=2.96*i,b=w*.422
     face([x+.032,a,z+1.212],b,2.381,pi/2,iron,glass)
     box(x+.591,a,z,1.44,b+.47,.229,stucco,wall)
     box(x+.59,a,z-.141,1.192,b+.33,.059,0x7c766a)
     box(x+1.247,a,z+.306,.164,b+.24,.436,stucco,wall)
     face([x+1.305,a,z+.728],b+.188,.429,pi/2,0x727672,rail)
     box(x+1.321,a,z+.96,.036,b+.233,.052,iron)
     const depth=.081+rand()*1.369
     box(x+.051,a,z+2.38-depth/2,.086,b,depth,0xc4bbb1,12)
     if(rand()>.46){
       box(x+.952,a+.35,z+.581,.375,1.121,.319,0x494742)
       for(let j=0;j<5;j++){
         const h=.173+.686*rand()
         face([x+1.024,a-.13+j*.228,z+.671+h*.38],.704,h+.32,pi/2,0x657b41,leaf)
         face([x+1.071,a-.13+j*.228,z+.684+h*.43],.56,h+.32,pi*.73,0x597336,leaf)
       }
     }
     if(i%3!==1)condenser(x+.22,a+.417*b,z+1.89,1)
     for(let j=0;j<2;j++){
       const m=y+w*(.128+.231*j),d=.16+1.37*rand()
       box(x+.041,m,z+1.506,.094,w*.168,1.746,0x474644)
       face([x+.097,m,z+1.502],w*.164,1.702,pi/2,iron,glass)
       box(x+.136,m,z+1.506,.062,.045,1.692,white)
       box(x+.114,m,z+2.356-d*.5,.047,w*.164,d,j===0?0x9d8d7c:0xafa79a,12)
       box(x+.093,m,z+.657,.231,w*.174,.057,white)
     }
   }
 }
 flush('Pulmón · contrafrentes de revoque claro')
 // Twin recessed stacks on the brick building, seen looking up from the garden.
 const height=35.52
 box(18.918,11.348,28.052,10.715,15.806,14.973,0x955439,masonry)
 box(18.953,19.581,height/2,10.807,.703,height,0x955439,masonry)
 box(13.346,11.486,height/2,.473,16.833,height,0x955439,masonry)
 box(18.714,11.489,height,11.353,17.02,.176,0x71685e,wall)
 for(const [x,y,b,side] of [[16.154,19.928,1.51,0],[22.69,19.934,3.211,0],[13.081,13.412,1.928,1],[13.081,6.089,3.165,1]]){
   const block=(a,d,z,w,l,h,c,k)=>side?box(x-d,y-a,z,l,w,h,c,k):box(x+a,y+d,z,w,l,h,c,k)
   for(let i=1;i<12;i++){
     const z=i*2.96
     if(side)face([x-.047,y,z+1.282],b,2.359,-pi/2,iron,glass)
     else face([x,y+.068,z+1.282],b,2.359,pi,iron,glass)
     block(0,.521,z,b+.236,1.146,.246,white,wall)
     block(0,1.047,z+.366,b+.156,.096,.64,white,wall)
     block(0,1.052,z+.968,b+.189,.064,.058,iron)
     for(const r of [-1,1]){
       block(r*(b*.5+.049),.529,z+.429,.084,1.048,.671,white,wall)
       block(r*(b*.5+.048),.529,z+.964,.056,1.105,.058,iron)
       block(r*(b*.5+.048),1.053,z+.819,.043,.058,.31,iron)
     }
     if(rand()>.757){
       block(.121,.89,z+.741,.349,.308,.337,0x97553b,wall)
       for(const r of [-.43,0,.43])face(side?[x-.85,y-.121,z+1.01]:[x+.121,y+.85,z+1.01],
         .7,.77,(side?-pi/2:pi)+r,0x6c8239,leaf)
     }
     if(rand()>.8){
       block(0,1.028,z+1.884,b+.099,.019,2.005,0x444747,glass)
       for(const a of [-.5,0,.5])block(a*b,1.059,z+1.77,.044,.042,2.179,white)
     }
   }
 }
 for(let i=1;i<12;i++){
   const z=i*2.96
   box(13.092,17.421,z+1.962,.074,3.062,.19,0x4f3831)
   box(13.053,16.021,z+1.641,.056,.348,.64,0x8d7064,glass)
   if(i%4===2)condenser(12.947,18.937,z+.644,-1)
 }
 flush('Pulmón · torre de ladrillo y balcones')
}
