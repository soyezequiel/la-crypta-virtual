// Pack only the source UV islands used by the meshes. No camera data or EXIF in the web bundle.
// Run from CryptaWeb with the December reference folder beside it.
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root=path.resolve('../multimedia la crypta')
const files=fs.readdirSync(root,{recursive:true})
const dir='src/surfaces'
fs.mkdirSync(dir,{recursive:true})
// [name, timestamp, portrait, x, y, width, height, output width]
const regions=[
 ['halloween','1000156552',false,162,134,440,450,440],
 ['velas','1000156552',false,144,646,422,34,422],
 ['ektar','1000156555',false,406,218,460,272,460],
 ['fiat','1000156559',false,500,258,228,170,228],
 ['floron','1000156549',false,382,110,178,146,178],
 ['calcos','1000156569',false,108,332,456,668,456],
 ['umbral','155737',false,630,1050,2760,644,1656],
 ['ventana-patio','140642',true,2336,886,316,748,316],
 ['palmera','140645',true,568,900,248,818,248],
 ['revoque','140639',true,2196,690,310,620,310],
 ['postigo','140639',true,1890,310,154,1002,154],
 ['corcho','140602',true,611,1136,654,146,654],
 ['botellas','140648',true,2120,2134,524,564,524],
 ['portallaves','140639',true,486,1750,108,186,108],
 ['plafon','140720',true,1240,1732,878,540,640],
 ['rejilla','140636',true,2050,1372,112,130,112],
 ['repisa','154451',false,540,568,3012,1200,1650],
 ['afiches','180730',true,160,520,2640,2800,1320],
 ['estudio','141133',true,1370,1216,332,740,332],
 ['repasadores','140648',true,110,2508,1284,488,1024],
 ['mesada','140648',true,108,2516,2152,1168,1264],
 ['eficiencia','140645',true,24,2514,226,390,226],
 ['adorno','140541',true,2462,386,502,762,392],
 ['mural','140757',false,804,986,3060,746,2448],
 ['marca','140842',false,134,722,3200,1518,1920],
 ['plan','140839',false,584,904,2088,1052,1462],
 ['cripta','140831',false,716,882,764,392,764],
 ['pabellon','140831',false,2246,866,1436,428,1436],
 ['laptop','173012',true,104,2726,1518,792,759],
 ['mamposteria','140831',false,2280,1362,1548,466,1238]
]
for(const [name,stamp,portrait,x,y,w,h,width] of regions){
 if(process.argv.length>2&&!process.argv.includes(name))continue
 const src=files.find(f=>f.endsWith('_'+stamp+'.jpg')||path.basename(f)===stamp+'.jpg')
 if(!src)throw Error('Falta la foto '+stamp)
 const file=dir+'/'+name+'.webp'
 const filter=(portrait?'transpose=clock,':'')+'crop='+w+':'+h+':'+x+':'+y+',scale='+width+':-2:flags=lanczos'
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-noautorotate','-i',path.join(root,src),'-an',
   '-map_metadata','-1','-vf',filter,'-frames:v','1','-quality','89','-pix_fmt','yuv420p','-y',file])
 console.log(name,fs.statSync(file).size)
}

