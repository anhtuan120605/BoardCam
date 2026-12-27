// Coordinates are fractions of the original 16:9 camera view.
function locateBoard({data,width:W,height:H}){
 function gray(x,y){
  const i=4*(y*W+x)
  return (data[i]+2*data[i+1]+data[i+2])/4
 }
 function side(vertical,sign){
  const length=vertical?H:W,depth=vertical?W:H,points=[]
  for(let k=0;k<=50;k++){
   const u=Math.round(length*(.14+.72*k/50))
   const read=j=>vertical?gray(j,u):gray(u,j)
   let best=28,edge
   for(let j=Math.round(depth*.5)+sign*12;j>4&&j<depth-5;j+=sign){
    const inside=read(j-3*sign)
    if(inside<95)continue
    const score=inside-(read(j)+read(j+sign)+read(j+2*sign))/3
    if(score>best){best=score;edge=j}
   }
   if(edge!==undefined)points.push([u/length,edge/depth])
  }
  // Keep the longest consistent straight edge, ignoring writing and reflections.
  let fit=[]
  for(const [x,y] of points)for(const [u,v] of points){
   if(u-x<.2)continue
   const m=(v-y)/(u-x)
   if(Math.abs(m)>.7)continue
   const group=points.filter(([a,b])=>Math.abs(b-y-m*(a-x))<.009)
   if(group.length>fit.length)fit=group
  }
  if(fit.length<17)return null
  const mean=f=>fit.reduce((s,p)=>s+f(...p),0)/fit.length
  const x=mean(a=>a),y=mean((a,b)=>b)
  const m=mean((a,b)=>(a-x)*(b-y))/mean(a=>(a-x)**2)
  return [m,y-m*x-sign*5/depth]
 }
 const edges=[side(true,-1),side(false,-1),side(true,1),side(false,1)]
 if(edges.filter(Boolean).length<3)return null
 const [l,t,r,d]=edges.map((e,i)=>e||[0,i<2?0:1])
 function corner([a,b],[m,n]){
  const x=(a*n+b)/(1-a*m)
  return [clamp(x,0,1),clamp(m*x+n,0,1)]
 }
 const q=[corner(l,t),corner(r,t),corner(r,d),corner(l,d)]
 return validQuad(q)?q:null
}
function validQuad(q){
 return Array.isArray(q)&&q.length===4&&q.every(([x,y],i)=>{
  const [a,b]=q[(i+1)%4],[c,d]=q[(i+2)%4]
  return x>=0&&x<=1&&y>=0&&y<=1&&(a-x)*(d-y)-(b-y)*(c-x)>.08
 })
}
let quad=null,editing=false,handle=-1,searchAt=0
let samples=[]
const cropKey='boardcam-manual-v4'
function initCrop(){
 quad=null;editing=false;handle=-1;searchAt=0;samples=[]
 if(live){
  try{const saved=JSON.parse(localStorage.getItem(cropKey));if(validQuad(saved))quad=saved}catch{}
  if(!quad)searchAt=performance.now()+1200
 }
 el('cropPanel').hidden=!live
 cropUI()
}
function cropUI(){
 el('adjust').textContent=editing?'Lưu 4 góc':'Chỉnh 4 góc'
 el('cropInfo').textContent=editing?'Kéo các chấm trên hình Toàn cảnh rồi lưu.':searchAt?'Đang tìm viền bảng…':quad?'Đã cắt bảng':'Đang dùng toàn cảnh'
 el('uncrop').disabled=!quad&&!searchAt
}
function saveCorners(){
 try{if(quad)localStorage.setItem(cropKey,JSON.stringify(quad));else localStorage.removeItem(cropKey)}catch{}
}
function searchBoard(now){
 if(!searchAt||now<searchAt)return
 searchAt=0
 const result=locateBoard(b.getImageData(0,0,1280,720))
 samples.push(result)
 if(samples.length<5){searchAt=now+170;return}
 const good=samples.filter(Boolean)
 if(good.length>=3){
  const middle=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)]
  const candidate=good[0].map((p,i)=>p.map((_,j)=>middle(good.map(q=>q[i][j]))))
  if(validQuad(candidate)){quad=candidate;try{localStorage.removeItem(cropKey)}catch{}}
 }
 samples=[]
 cropUI()
 if(good.length<3)el('cropInfo').textContent='Chưa tìm rõ viền. Chọn Chỉnh 4 góc để căn tay.'
}
document.getElementById('find').onclick=()=>{editing=false;samples=[];searchAt=1;resetTracking();cropUI();dirty=true}
document.getElementById('adjust').onclick=()=>{
 searchAt=0
 if(editing)saveCorners()
 else if(!quad)quad=[[.06,.08],[.94,.08],[.94,.92],[.06,.92]]
 editing=!editing;cropUI()
}
document.getElementById('uncrop').onclick=()=>{quad=null;editing=false;searchAt=0;saveCorners();cropUI()}
function drawCrop(){
 b.save();b.strokeStyle='#ffab19';b.lineWidth=5;b.beginPath()
 for(const [x,y] of quad)b.lineTo(x*1280,y*720)
 b.closePath();b.stroke()
 if(editing)for(const [x,y] of quad){
  b.beginPath();b.arc(x*1280,y*720,23,0,Math.PI*2)
  b.fillStyle='#054945';b.fill();b.stroke()
 }
 b.restore()
}
function boardView(){
 const xs=quad.map(p=>p[0]),ys=quad.map(p=>p[1])
 const l=Math.min(...xs),t=Math.min(...ys),r=Math.max(...xs),d=Math.max(...ys)
 const w=Math.max(r-l,d-t)
 return [(r+l-w)/2,(t+d-w)/2,w]
}
function renderCrop(x,y,w){
 s.fillStyle='black';s.fillRect(0,0,1920,1080)
 s.save();s.beginPath()
 for(const [u,h] of quad)s.lineTo((u-x)*1920/w,(h-y)*1080/w)
 s.closePath();s.clip()
 s.scale(1/w,1/w);s.translate(-x*1920,-y*1080);frame(s);s.restore()
}
