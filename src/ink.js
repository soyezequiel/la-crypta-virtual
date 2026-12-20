const pi=Math.PI
export function pen(g){
 g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineCap='round'
 const script='"Segoe Print","Comic Sans MS",cursive'
 function label(text,x,y,size,color,angle=0,font=script,border='',width=4,stretch=1){
   g.save();g.translate(x,y);g.rotate(angle);g.scale(stretch,1)
   g.font='bold '+size+'px '+font
   if(border){g.strokeStyle=border;g.lineWidth=width;g.strokeText(text,0,0)}
   g.fillStyle=color;g.fillText(text,0,0);g.restore()
 }
 function path(d,stroke,width=3,fill=''){
   const p=new Path2D(d)
   if(fill){g.fillStyle=fill;g.fill(p)}
   if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke(p)}
 }
 return {label,path}
}
export function signatures(g){
 const {label,path}=pen(g),ink='#332727',red='#9e3a29',green='#38685b'
 for(const [t,x,y,h,c,a] of [
  ['S₦',1235,52,47,red,.03],["Don't Worry",563,325,45,ink,-.16],['₿e Happy',610,392,49,red,-.17],
  ['₿',293,389,98,ink,-.34],['JOTAPE',570,487,37,ink,.08],['del Bolsón',623,527,21,green,.14],
  ['Jona',913,445,61,ink,-.42],['EL',1245,259,36,red,0],['CARPINCHO',334,531,29,red,.06],
  ['QUE',283,577,29,red,.13],['TWITTEA',320,624,33,red,.1],['$ell',534,602,51,green,.06],
  ['₿uy',544,675,53,red,.09],['Fierillo',882,664,46,red,-.28],['Jaqui',630,791,35,ink,-.14],
  ['Tanja♡',904,775,43,ink,.13],['Carlitos',1057,758,34,ink,-.41],['LÑ',792,769,30,green,.06],
  ['NEGRO',1114,847,37,ink,-.46],['S☉L',165,893,90,red,-.45],['Chule ❤',1270,874,38,ink,.21],
  ['Pizza',588,946,57,ink,-.04],['DAY',623,1002,52,ink,.16],['2025',583,1062,54,red,.09],
  ['Fred',1040,943,50,green,-.13],['NARANJA',1203,989,31,red,.06],['₿',1722,486,143,ink,.05],
  ['Burgos',1561,562,35,red,-.5],['MASCHE',1562,675,42,red,.04],['@MAS_CHE',1585,723,28,red,.08],
  ['AGUS',422,781,29,ink,-.51],['BLOCk',1732,907,36,green,-.16],['JOTA',1144,1167,22,ink,0],
  ['Santi',789,876,28,green,-.09],['♡',664,851,48,ink,.07],['∞',1398,1100,46,ink,-.9]
 ])label(t,x,y,h,c,a)
 Array.from('EVANGELISTA').forEach((t,i)=>{const a=(i-5)*.123;label(t,1244+225*Math.sin(a),503-200*Math.cos(a),34,red,a)})
 path('M891 488Q1046 422 945 494L1014 479M1001 817L1130 750M1025 822L1141 747M955 981L1111 952M766 794l60 3',ink,3)
 path('M358 1033L454 921Q489 955 512 989L470 1009q-9 59-16 12L419 1035q-17 65-18 5L366 1052Z',ink,5,'#dca071')
 for(const [x,y] of [[401,1011],[445,995],[453,958]]){g.beginPath();g.arc(x,y,14,0,pi*2);g.fillStyle=red;g.fill()}
 path('M1145 1041L1107 1036L1063 1072L1081 1082L1073 1132L1108 1122L1144 1150L1182 1124L1206 1131L1212 1082L1222 1073L1179 1038Z M1111 1067L1135 1081L1118 1080Z M1182 1067L1155 1081L1171 1080Z M1134 1092L1154 1092L1144 1103Z M1144 1103Q1109 1143 1115 1097 M1144 1103Q1180 1145 1172 1097',ink,4)
}
