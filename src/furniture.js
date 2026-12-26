import * as T from 'three'
import {canvas} from './fittings'
import {emblem} from './entrance'
import {seed} from './artwork'

const ink=0x24282b, steel=0x989997, cream=0xf4ecda, pine=0xaf6e36
const pi=Math.PI

// Dimensions in metres, Z up. Profiles are listed as [radius, height] from the base.
export function furnish(kit,party=false){
  const {add,box,rod,bead,line,barrier,face}=kit
  function turned(x,y,z,profile,color){
    const section=profile.map(([r,h])=>new T.Vector2(r,h))
    add(new T.LatheGeometry(section,24).rotateX(pi/2),[x,y,z],color)
  }
  function rim(x,y,z,r,width,color){
    add(new T.TorusGeometry(r,width,6,24),[x,y,z],color)
  }
  function mug(x,y,z,angle,color=cream){
    turned(x,y,z,[[0,0],[.034,0],[.04,.087],[.035,.087],[.031,.008],[0,.008]],color)
    rim(x,y,z+.087,.0375,.0025,color)
    const points=[[.036,.072],[.061,.072],[.061,.042],[.035,.025]]
    line(points.map(([r,h])=>[x+r*Math.cos(angle),y+r*Math.sin(angle),z+h]),.005,color,0,12)
    rod([x,y,z+.058],[x,y,z+.061],.034,0x47281a,0,24)
  }
  function pot(x,y,z,r,h,color){
    turned(x,y,z,[[0,0],[r*.74,0],[r*.95,h*.82],[r,h*.83],[r,h],[r*.9,h],[r*.9,h*.9],[0,h*.9]],color)
    rod([x,y,z+h*.88],[x,y,z+h*.925],r*.9,0x35251d,0,24)
    rim(x,y,z+h,r*.955,r*.052,color)
    for(let j=0;j<26;j++){
      const angle=j*2.4, reach=r*(.3+1.38*j/26)
      const height=r*(1.92-1.42*j/26+.25*Math.sin(j*5))
      // A folded blade arches away from the centre and droops over the pot.
      const leaf=new T.PlaneGeometry(1,1,2,6)
      const pos=leaf.attributes.position
      for(let i=0;i<pos.count;i++){
        const t=pos.getY(i)+.5, side=pos.getX(i)
        const w=r*.57*Math.sin(t*pi)**.68
        pos.setXYZ(i,reach*t,side*w,height*t+reach*.62*Math.sin(pi*t)-Math.abs(side)*w*.44)
      }
      leaf.computeVertexNormals()
      add(leaf.rotateZ(angle),[x,y,z+h*.91],[0x597638,0x345b35,0x82994d,0x496b39][j%4])
    }
  }
  function garden(){
    const gravel=canvas(768,640,(g,w,h)=>{
      const random=seed(128)
      g.fillStyle='#787472'
      g.fillRect(0,0,w,h)
      for(let j=0;j<39000;j++){
        const x=random()*w,y=random()*h,r=1.2+random()*3.1
        g.fillStyle=['#aaa9a5','#d1ccc5','#efebe3','#c0b9ad','#e1e1dc'][j%5]
        g.beginPath()
        g.ellipse(x,y,r,r*.72,random()*pi,0,2*pi)
        g.fill()
      }
      g.fillStyle='#241c18'
      g.filter='blur(15px)'
      for(const [x,y,width,height] of [[1.74,30.25,.843,1.68],[2.97,29.89,.84,1.24],[4.17,29.91,.83,1.78],[3.23,31,.78,.62]]){
        g.fillRect((x-width/2-1.23)*w/3.44,(31.53-y-height/2)*h/2.84,width*w/3.44,height*h/2.84)
      }
    })
    add(new T.PlaneGeometry(3.44,2.84),[2.95,30.11,1.361],0xffffff,0,gravel)
    kit.moveWith('rattanTable')
    const x=2.97,y=29.89,z=1.768
    barrier([4.17,29.39,1.64],[4.17,30.43,1.64],.39)
    add(new T.PlaneGeometry(.81,1.175),[x,y,z],0x27353b,0,null,'glass')
    barrier([x,y-.211,1.58],[x,y+.211,1.58],.417)
    // French press, wire frame, coffee and plunger.
    const px=3.052,py=29.91
    turned(px,py,z,[[0,0],[.065,0],[.065,.015],[.058,.018],[.058,.157],[.064,.167],[0,.167]],0x393737)
    for(const dz of [.012,.119,.16])rim(px,py,z+dz,.06,.005,steel)
    for(const dx of [-.059,.059])rod([px+dx,py,z+.014],[px+dx,py,z+.16],.003,steel)
    line([[px,py+.06,z+.147],[px,py+.101,z+.14],[px,py+.1,z+.051],[px,py+.06,z+.039]],.01,ink,0,12)
    bead([px,py,z+.168],[.066,.066,.019],ink)
    rod([px,py,z+.174],[px,py,z+.206],.004,steel)
    bead([px,py,z+.208],[.021,.021,.012],ink)
    mug(2.744,29.64,z,3.8)
    mug(2.835,29.571,z,-.51)
    mug(2.855,29.713,z,1.56)
    // A phone, a notebook and an open tin of coloured sweets.
    box([2.803,30.235,z+.014],[.19,.254,.027],0x9e5c37,-.16,.006)
    box([2.803,30.235,z+.014],[.191,.248,.019],cream,-.16)
    box([2.82,30.24,z+.034],[.08,.157,.013],ink,.23,.006)
    box([2.82,30.24,z+.041],[.072,.143,.002],0x385367,.23)
    box([3.23,29.699,z+.011],[.118,.203,.022],ink,0,.006)
    for(let i=0;i<15;i++){
      bead([3.194+i%3*.036,29.622+Math.floor(i/3)*.038,z+.025],[.014,.015,.008],
        [0xea3d22,0xeaaa14,0x632818,0x892c37][(i*7)%4])
    }
    for(const [gx,gy] of [[3.17,30.27],[3.266,30.177]]){
      rim(gx,gy,z+.003,.032,.003,steel)
      rod([gx,gy,z],[gx,gy,z+.081],.003,0xb1c7cc)
      turned(gx,gy,z+.075,[[0,0],[.018,.005],[.037,.031],[.038,.045],[.029,.052],[0,.052]],0x70303c)
      rim(gx,gy,z+.152,.034,.0018,0xd3e3ed)
      for(const sign of [-1,1])line([[gx+sign*.036,gy,z+.118],[gx+sign*.037,gy,z+.132],[gx+sign*.034,gy,z+.152]],.0013,0xa3b7c5,0,6)
    }
  }
  function balcony(){
    kit.moveWith('balcony')
    const x=7.7,y=16.935,floor=6.092
    for(const sign of [-1,1]){
      for(const edge of [-1,1]){
        rod([x+sign*.172,y+edge*.179,floor],[x+sign*.086,y+edge*.094,floor+.709],.023,0xd1b799)
      }
      box([x+sign*.135,y,floor+.274],[.033,.307,.055],0xb99c81)
      box([x,y+sign*.142,floor+.26],[.316,.031,.06],0xc8aa8b)
    }
    turned(x,y,floor+.695,[[0,0],[.141,0],[.151,.01],[.151,.039],[.142,.052],[0,.052]],0xc4a782)
    barrier([x,y,floor+.34],[x,y,floor+.34],.174)
    turned(x,y,floor+.747,[[0,0],[.064,0],[.087,.115],[.091,.116],[.092,.142],[.08,.142],[.08,.125],[0,.125]],0x884a33)
    rod([x,y,floor+.867],[x,y,floor+.879],.078,0x342821,0,20)
    for(const [dx,dy,z,r] of [[-.02,0,.918,.058],[.04,.01,.901,.042],[-.026,-.02,.977,.033],[-.046,.015,1.01,.032]]){
      const c=[x+dx,y+dy,floor+z]
      add(new T.SphereGeometry(r,12,8),c,0x53633c)
      for(let i=0;i<31;i++){
        const a=i*2.4,t=Math.acos(1-i/16),b=(r)=>[x+dx+r*Math.cos(a)*Math.sin(t),y+dy+r*Math.sin(a)*Math.sin(t),floor+z+r*Math.cos(t)]
        rod(b(r*.865),b(r+.009),.0017,0xd1b579,0,4)
      }
    }
  }
  function office(){
    kit.moveWith('')
    const paper=0xf7f3dc
    const colors=[0xd89431,0x883527,0x385768,0xdcc99f,0x487164,0x382e2d]
    // White shelving sits on the existing sideboard.
    for(const x of [8.305,9.046,9.78]){
      box([x,11.461,7.362],[.032,.338,1.24],cream)
    }
    for(const z of [7.125,7.558,7.966])box([9.044,11.464,z],[1.5,.34,.032],cream)
    for(let i=0;i<13;i++){
      const x=8.373+.047*i,h=.22+.054*Math.sin(i*13)
      box([x,11.488,7.141+h/2],[.044,.182,h],colors[i%6])
      box([x,11.58,7.145+h*.72],[.034,.003,.025],paper)
      box([x,11.58,7.163],[.04,.003,.004],0xc9974d)
    }
    for(const [x,y,z,w,color] of [[9.404,11.46,7.141,.485,0xc0905f],[8.566,11.45,7.574,.365,0x486061]]){
      box([x,y,z+.106],[w,.281,.212],color)
      box([x,y,z+.214],[w+.012,.292,.033],color)
      box([x,y+.142,z+.12],[.116,.004,.053],paper)
      box([x,y+.146,z+.116],[.055,.003,.012],ink)
    }
    pot(9.425,11.471,7.574,.091,.137,0xc38763)
    // Recessed frame and a small architectural print over the stack of chairs.
    box([10.021,12.377,7.533],[.046,.563,.663],0x362720)
    face([9.997,12.377,7.533],.522,.62,-pi/2,canvas(420,500,g=>{
      g.fillStyle='#f2e5cc';g.fillRect(0,0,420,500)
      g.fillStyle='#182830';g.fillRect(28,28,364,444)
      g.fillStyle='#df7932';g.beginPath();g.arc(210,174,112,0,2*pi);g.fill()
      g.strokeStyle='#fae5bf';g.lineWidth=5
      for(let i=0;i<9;i++){
        g.beginPath();g.moveTo(75+10*i,394);g.arc(210,234,135-i*10,pi,2*pi)
        g.lineTo(345-i*10,394);g.stroke()
      }
      g.fillStyle='#f2e5cc';g.font='bold 22px Georgia';g.fillText('LA  CRYPTA',139,442)
    }))
    face([9.968,13.51,7.361],1.539,.847,-pi/2,canvas(1280,704,g=>{
      g.fillStyle='#ecece5';g.fillRect(0,0,1280,704)
      g.strokeStyle='#506270';g.fillStyle='#405969';g.lineWidth=3
      g.font='italic 37px Georgia'
      g.fillText('Taller de Bitcoin',85,94)
      g.fillRect(87,109,293,3)
      for(const [i,name] of ['Bloque 1','Bloque 2','Bloque 3'].entries()){
        const u=104+i*280,v=240+Math.sin(i*4)*14
        g.save();g.translate(u,v);g.rotate(.016*i-.026)
        g.strokeRect(0,0,193,124);g.font='italic 29px Georgia';g.fillText(name,37,51)
        g.font='21px monospace';g.fillText('0x00…'+['a7','ef','6b'][i],49,94)
        if(i<2)g.stroke(new Path2D('M193 64h72l-17 -12m17 12l-18 10'))
        g.restore()
      }
      g.strokeStyle='#b5493b';g.stroke(new Path2D('M410 377Q480 402 569 368 M545 397Q596 470 641 476'))
      g.fillStyle='#b5493b';g.font='italic 32px Georgia';g.fillText('hash',651,488)
      g.fillStyle='#506270';g.fillRect(948,87,2,518)
    }))
    for(let i=0;i<4;i++){
      const y=12.99+i%2*.115,z=7.54-Math.floor(i/2)*.125
      box([9.961,y,z],[.003,.096,.099],[0xf5d96f,0xe69876,0xa9cbcc,0xefe7a9][i],0)
      bead([9.955,y,z+.037],.008,ink)
    }
    box([9.931,13.513,6.932],[.093,1.5,.018],steel)
    for(let j=0;j<3;j++){
      const y=13.3+j*.158
      rod([9.921,y,6.952],[9.921,y+.132,6.952],.009,paper)
      rod([9.921,y,6.952],[9.921,y+.035,6.952],.01,colors[j+1])
    }
    for(const [x,y] of [[7.814,13.849],[9.827,13.51]]){
      kit.moveWith(x<8?'office1':'office2')
      turned(x,y,6.819,[[.04,0],[.041,.106],[.036,.106],[.035,0]],0x526373)
      for(let i=0;i<6;i++){
        const dx=.019*Math.cos(i*2),dy=.019*Math.sin(i*2)
        rod([x+dx,y+dy,6.819],[x+dx*2,y+dy*2,6.985+.025*Math.cos(i)],.005,colors[i])
      }
    }
    for(const [x,y,z,w,h,c,a] of [[7.508,13.557,6.835,.154,.204,0xe7b925,-.08],
      [9.297,13.254,6.835,.255,.173,0x252c38,.05],[9.299,13.251,6.903,.207,.157,paper,-.058]]){
      kit.moveWith(x<8?'office1':'office2')
      box([x,y,z+.034],[w,h,.068],c,a,.004)
      box([x,y,z+.062],[w+.004,h+.004,.016],c,a)
    }
    kit.moveWith('office1')
    for(let i=0;i<3;i++)rod([7.203+i*.025,13.548,6.836],[7.25+i*.013,13.676,6.836],.005,colors[i])
    pot(7.001,13.849,6.819,.065,.082,0xb0714a)
    kit.moveWith('office2')
    pot(9.14,13.05,6.819,.074,.094,0xe1bd99)
    box([9.075,13.492,6.825],[.09,.155,.011],ink,-.13,.004)
    box([9.075,13.492,6.831],[.081,.142,.002],0x43515e,-.13)
  }
  function storage(){
    kit.moveWith('')
    // Folded trestles and two hand trucks, clear of the door swing.
    for(let i=0;i<2;i++){
      const x=4.412+i*.072
      for(const y of [6.64,7.064]){
        box([x,y,.843],[.038,.048,1.56],pine)
        for(const z of [.296,1.29])rod([x,y,z],[x+.024,y,z],.012,steel)
      }
      for(const z of [.214,.937,1.52])box([x,6.852,z],[.042,.412,.05],pine)
      for(const y of [6.76,6.941])box([x, y,.834],[.034,.057,1.48],0xc18946)
    }
    barrier([4.413,6.72,.85],[4.413,6.961,.85],.117)
    for(const [x,y,h] of [[4.555,5.912,1.19],[6.116,6.099,1.03]]){
      const red=0xb52820
      const point=(dx,dy,z)=>[x+dx,y+dy,z]
      for(const sign of [-1,1]){
        const dx=sign*.142
        rod(point(dx,0,.057),point(dx,0,h),.017,red)
        line([point(dx,0,h-.09),point(dx,0,h),point(dx,.042,h+.027),point(dx,.163,h+.027)],.017,red,0,10)
        rod(point(dx,.077,h+.027),point(dx,.182,h+.027),.021,ink)
        add(new T.TorusGeometry(.075,.028,8,20).rotateY(pi/2),point(sign*.182,.042,.106),ink)
        rod(point(sign*.145,.042,.106),point(sign*.204,.042,.106),.056,steel)
      }
      for(const z of [.142,.36,.61,h-.036])rod(point(-.142,0,z),point(.142,0,z),.015,red)
      const toe=x<5 ? .082 : -.107
      box(point(0,toe,.021),[.353,2*Math.abs(toe),.027],0x9d3327)
      barrier(point(0,toe,.49),point(0,.045,.49),.19)
    }
    for(let i=0;i<5;i++){
      add(new T.TorusGeometry(.123,.013,6,26).rotateX(pi/2),[6.123,6.13,.423+i*.027],ink)
    }
    line([[6.175,6.136,.527],[6.255,6.05,.327],[6.273,6.33,.064],[6.023,6.372,.02],[6.048,6.21,.02]],.009,ink)
    for(const [i,z] of [0,.247].entries()){
      box([6.084,6.999,z+.122],[.394,.524,.244],i?0xbe905a:0x9f714b)
      box([6.084,6.999,z+.245],[.061,.525,.003],0xe2b979)
      box([5.885,6.94,z+.126],[.004,.158,.091],cream)
      for(let j=0;j<7;j++)box([5.882,6.899+j*.014,z+.13],[.002,.004+j%3*.002,.045],ink)
    }
    barrier([6.084,6.91,.29],[6.084,7.11,.29],.208)
  }
  function dining(){
    // A single perforated atlas for the club flyers behind the high table.
    const posters=canvas(960,1080,g=>{
      const titles=['LIGHTNING','NOSTR','BITCOIN','HALVING','21M','MEETUP','PIZZA DAY','BLOQUES','HODL']
      const palette=['#204f4b','#38284a','#202326','#c94251','#e39d2b','#30303d','#24232c','#482d58','#136677']
      for(const [i,title] of titles.entries()){
        g.save()
        g.translate(160+318*(i%3),180+359*Math.floor(i/3))
        g.rotate(.024*Math.sin(i*7))
        g.fillStyle=palette[i];g.fillRect(-154,-174,308,348)
        const accent=palette[(i+4)%9]
        g.fillStyle=accent;g.beginPath();g.arc(20,4,103,0,pi*2);g.fill()
        g.strokeStyle='#ffffff80';g.lineWidth=1.9
        for(let j=0;j<11;j++){
          g.beginPath()
          g.ellipse(-12,j*8-66,126,32,.3*Math.sin(i),0,pi*2)
          g.stroke()
        }
        if(i%2===0)emblem(g,-37,-47,80,'#fff7e6')
        else{
          g.fillStyle='#fff7e6';g.font='bold 110px Arial';g.textAlign='center'
          g.fillText('₿',0,32)
        }
        g.fillStyle='#fff7e6';g.textAlign='left';g.font='bold 16px Arial'
        g.fillText('la crypta',-133,-136)
        g.font='bold 44px Arial';g.fillText(title,-134,141,269)
        g.restore()
      }
    })
    face([1.046,7.966,4.801],1.218,1.37,pi,posters)
    kit.moveWith('obelisk')
    for(const [x,y,a,c] of [[.706,8.397,.19,0x67427b],[.83,8.669,-.08,0xa74340]]){
      box([x,y,4.498],[.144,.172,.03],cream,a)
      box([x,y,4.515],[.145,.173,.004],c,a)
    }
    // The coffee alcove has an espresso machine, a round table and open shelving.
    // The cup under the spouts is movable (coffee.js).
    kit.moveWith('pos')
    mug(3.478,13.913,4.485,.47,0x4c726a)
    turned(3.268,14.044,4.485,[[0,0],[.064,0],[.064,.104],[.046,.128],[0,.128]],cream)
    bead([3.268,14.044,4.618],.015,pine)
    kit.moveWith('shelf')
    for(const [i,x] of [3.926,4.119,4.301].entries()){
      const h=[.224,.254,.203][i]
      const c=[0x965934,ink,0x386354][i]
      box([x,14.111,4.526+h/2],[.146,.089,h],c,0,.014)
      box([x,14.111,4.533+h],[.15,.038,.026],c)
      box([x,14.061,4.646],[.097,.012,.09],cream)
      face([x,14.053,4.645],.065,.072,0,coffeeLabel)
    }
  }
  function laundry(){
    const shelf=1.381
    for(let j=0;j<4;j++){
      box([6.809,15.816,shelf+.029+j*.058],[.153,.312,.058],j%2?0xc4d6cd:cream,0,.021)
    }
    for(const y of [14.95,15.3]){
      rod([6.742,y,1.301],[6.899,y,1.301],.011,steel)
    }
    rod([6.899,14.939,1.301],[6.899,15.311,1.301],.013,steel)
    const towel=new T.PlaneGeometry(.303,.342,32,6)
    const v=towel.attributes.position
    for(let i=0;i<v.count;i++){
      const u=v.getX(i),t=v.getY(i)
      v.setXYZ(i,.017*Math.cos(u*112)+.039*(.171-t),u,t+.009*Math.cos(u*61))
    }
    towel.computeVertexNormals()
    add(towel,[6.91,15.123,1.13],0x698e94)
  }
  const coffeeLabel=canvas(128,144,g=>emblem(g,7,9,114,'#302320'))
  if(party){garden();return kit.finish()}
  dining()
  balcony()
  office()
  storage()
  laundry()
  return kit.finish()
}

