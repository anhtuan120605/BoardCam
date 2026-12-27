const el=id=>document.getElementById(id),board=el('board'),screenView=el('screen'),v=document.querySelector('video')
const b=board.getContext('2d',{willReadFrequently:true}),s=screenView.getContext('2d')
AR.DICTIONARIES.BOARD={nBits:16,codeList:[0xb532,0x0f9a],tau:1}
const detector=new AR.Detector({dictionaryName:'BOARD',maxHammingDistance:0})
const initial=()=>[[426,168],[850,542]],full=[0,0,1],guide=el('guide').textContent
let marks=initial(),drag=-1,shown=true,live=false,automatic=true,goal=full,pos=[...full],last=0,scan=-1000,lock,dirty=true
const clamp=(n,a,h)=>Math.min(h,Math.max(a,n))
function sample(){
 b.fillStyle='#fcfdf9';b.fillRect(0,0,1280,720)
 b.fillStyle='#d6e5e5'
 for(let x=20;x<1280;x+=32)for(let y=20;y<720;y+=32)b.fillRect(x,y,2,2)
 b.textAlign='center'
 function label(t,x,y,size,color='#1b3859'){b.fillStyle=color;b.font='italic '+size+'px Georgia';b.fillText(t,x,y)}
 label('Ôn tập  •  Đại số',640,85,52)
 const lessons=[['Bài 1','3x − 6 = 9','3x = 15','x = 5'],['Bài 2','2x + 4 = 10','2x = 6','x = 3'],['Bài 3','5x + 1 = 21','5x = 20','x = 4']]
 lessons.forEach((l,i)=>{let x=220+420*i
 l.forEach((t,j)=>label(t,x,235+j*86,j?48:42,j===3?'#c04338':j?'#1b3859':'#00796c'))
 if(i<2){b.fillStyle='#c7dbdd';b.fillRect(x+210,224,2,260)}})
 if(shown)marks.forEach(([x,y],i)=>{
 b.fillStyle='white';b.fillRect(x-40,y-40,80,80)
 b.fillStyle='black';b.fillRect(x-30,y-30,60,60)
 b.fillStyle='white';[0xb532,0x0f9a][i].toString(2).padStart(16,'0').split('').forEach((bit,k)=>{if(+bit)b.fillRect(x-20+10*(k%4),y-20+10*Math.floor(k/4),10,10)})
 })
}

const tile=document.createElement('canvas')
tile.width=960;tile.height=810
const detail=tile.getContext('2d',{willReadFrequently:true})
let sector=0,seen=[],pending=null
function resetTracking(){
 seen=[];pending=null;lockedPoints=null;goal=full;last=0;sector=0
}
function readTags(ctx,x=0,y=0,width=1,height=1){
 const W=ctx.canvas.width,H=ctx.canvas.height
 return detector.detect(ctx.getImageData(0,0,W,H),...(ctx===detail||ctx===local&&width<.1?[6,20]:[2,7])).map(tag=>({
  id:tag.id,corners:tag.corners.map(p=>({x:x+p.x/W*width,y:y+p.y/H*height}))
 }))
}
const eco=el('eco')
let rendered=-Infinity,stable=false
const patch=document.createElement('canvas')
patch.width=patch.height=216
const local=patch.getContext('2d',{willReadFrequently:true})
// Recheck only the previous marker neighbourhoods while the camera is stationary.
function nearby(){
 const W=Math.min(v.videoWidth,v.videoHeight*16/9),H=W*9/16
 const tags=[]
 for(const id of [0,1]){
  const {x,y}=lockedPoints[id]
  for(const size of [108,216]){
   const w=size/1280,h=size/720
   const left=clamp(x-w/2,0,1-w),top=clamp(y-h/2,0,1-h)
   local.drawImage(v,(v.videoWidth-W)/2+left*W,(v.videoHeight-H)/2+top*H,w*W,h*H,0,0,216,216)
   const tag=readTags(local,left,top,w,h).find(t=>t.id===id)
   if(tag){tags.push(tag);break}
  }
 }
 return tags
}
function detect(now){
 if(live&&eco.checked&&automatic&&goal!==full&&lockedPoints){
  const close=nearby()
  if(close.length===2){track(now,close);stable=true;return}
 }
 stable=false
 if(live)frame(b)
 const hits=readTags(b)
 // Scan overlapping portions of the original stream when the overview misses a tag.
 if(live&&new Set(hits.map(t=>t.id)).size<2){
  const x=sector%3*0.3125,y=sector<3?0:0.4375
  sector=(sector+1)%6
  const W=Math.min(v.videoWidth,v.videoHeight*16/9),H=W*9/16
  detail.drawImage(v,(v.videoWidth-W)/2+x*W,(v.videoHeight-H)/2+y*H,W*.375,H*.5625,0,0,960,810)
  for(const tag of readTags(detail,x,y,.375,.5625)){
   if(!hits.some(t=>t.id===tag.id))hits.push(tag)
  }
 }
 track(now,hits)
}
function track(now,hits){
 for(const tag of hits)seen[tag.id]={time:now,corners:tag.corners}
 const recent=[0,1].filter(id=>seen[id]&&now-seen[id].time<=3000)
 if(hits.length)last=now
 const valid=recent.length===2
 if(!automatic)goal=full
 else if(valid&&hits.length){
  // Use tag centres, leaving the entire writing area between the magnets visible.
  const points=seen.map(t=>t.corners.reduce((p,c)=>({x:p.x+c.x/4,y:p.y+c.y/4}),{x:0,y:0})),xs=points.map(p=>p.x),ys=points.map(p=>p.y)
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),d=Math.max(...ys)
  const w=clamp(Math.max(r-l,d-t)*1.03,.25,1)
  const next=[clamp((l+r-w)/2,0,1-w),clamp((t+d-w)/2,0,1-w),w]
  const near=(a,b,tol)=>a.every((v,i)=>Math.abs(v-b[i])<tol)
  if(!live||goal===full||hits.length===2&&hits[0].id!==hits[1].id||pending&&near(next,pending,.025)){
   if(goal===full||!near(next,goal,.012)||!lockedPoints||points.some((p,i)=>Math.hypot(p.x-lockedPoints[i].x,p.y-lockedPoints[i].y)>.015)){goal=next;lockedPoints=points}
  }
  pending=next
 }else if(!valid)pending=null
 const delay=live?12000:5000
 if(now-last>=delay&&(!live||!el('hold').checked))goal=full
 const state=valid?'Đã nhận A + B':recent.length?'Chỉ thấy '+('AB'[recent[0]]):'Mất cả hai thẻ'
 el('status').textContent=editing?'Đang chỉnh góc · tạm dừng zoom':!automatic?'Đã tắt zoom · '+state:valid?state:goal===full?(recent.length?state:'Chờ thẻ A + B'):state+' · Giữ zoom'
}
function frame(context,x=0,y=0,w=1){
 const W=Math.min(v.videoWidth,v.videoHeight*16/9),H=W*9/16
 context.drawImage(v,(v.videoWidth-W)/2+x*W,(v.videoHeight-H)/2+y*H,w*W,w*H,0,0,context.canvas.width,context.canvas.height)
}
function draw(now){
 requestAnimationFrame(draw)
 if(document.hidden||live&&(v.readyState<2||v.videoWidth<16))return
 if(live){
  const period=eco.checked?50:1000/30
  if(!dirty&&now-rendered<period-1)return
  rendered=now
 }
 const preview=!live||!document.body.classList.contains('present')
 if(now-scan>=(live&&eco.checked&&stable?500:200)||dirty){
 if(live){
  if(searchAt){frame(b);searchBoard(now)}
  if(automatic)detect(now)
  else{stable=false;goal=full;el('status').textContent='Toàn bảng · đã tắt quét thẻ'}
 }else{sample();detect(now)}
 scan=now;dirty=false
 }
 const target=live&&quad&&goal===full?boardView():goal
 const moving=pos.some((p,i)=>Math.abs(p-target[i])>.0001)
 if(!live&&!moving&&now!==scan)return
 pos=pos.map((p,i)=>moving?p+(target[i]-p)*.17:target[i])
 const [x,y,w]=pos
 const source=live?v:board,W=live?v.videoWidth:1280,H=live?v.videoHeight:720
 if(live){if(preview)frame(b)}else sample()
 if(live&&quad){if(!projectBoard())renderCrop(x,y,w)}else if(live)frame(s,x,y,w);else s.drawImage(source,x*W,y*H,w*W,w*H,0,0,1920,1080)
 if(!preview)return
 b.strokeStyle='#00a68b';b.lineWidth=5;b.strokeRect(x*1280,y*720,w*1280,w*720)
 if(live&&quad)drawCrop()
 if(live)seen.forEach(({time,corners},i)=>{
  if(now-time>3000)return
  const u=corners[0].x*1280,h=corners[0].y*720
  b.save();b.fillStyle=now-time<550?'#00665b':'#875300'
  b.fillRect(u-18,h-43,36,40);b.fillStyle='white';b.font='bold 26px Arial'
  b.fillText('AB'[i],u-9,h-13);b.restore()
 })
 if(live&&quad&&warp)el('zoom').textContent='Bảng · '+boardZoom.toFixed(2)+'×'
 if(!live&&shown)marks.forEach(([u,h],i)=>{
 b.fillStyle='#00655f';b.beginPath();b.arc(u,h+(h>360?-60:60),22,0,7);b.fill()
 b.fillStyle='white';b.font='bold 28px Arial';b.fillText('AB'[i],u,h+(h>360?-60:60)+10)
 })
 if(!live||!quad||!warp)el('zoom').textContent=(1/w).toFixed(2)+'×'
}
requestAnimationFrame(draw)
function point(e){const r=board.getBoundingClientRect();return [(e.clientX-r.left)*1280/r.width,(e.clientY-r.top)*720/r.height]}
board.onpointerdown=e=>{
 if(live&&editing){
 const [x,y]=point(e)
 const dist=quad.map(([u,h])=>Math.hypot(u*1280-x,h*720-y))
 handle=dist.indexOf(Math.min(...dist))
 board.setPointerCapture(e.pointerId);return
 }
 if(live||!shown)return
 const [x,y]=point(e)
 drag=marks.findIndex(([u,h])=>Math.abs(u-x)<70&&Math.abs(y-h)<95)
 if(drag>=0)board.setPointerCapture(e.pointerId)
}
board.onpointermove=e=>{
 if(editing&&handle>=0){
 const [x,y]=point(e),next=quad.slice()
 next[handle]=[clamp(x/1280,0,1),clamp(y/720,0,1)]
 if(validQuad(next))quad=next
 return
 }
 if(drag<0)return
 const [x,y]=point(e);marks[drag]=[Math.round(clamp(x,44,1236)),Math.round(clamp(y,44,676))];dirty=true}
board.onlostpointercapture=()=>{drag=handle=-1}
function update(){
 for(const [id,val] of Object.entries({demo:!live,camera:live,auto:automatic,wide:!automatic}))el(id).setAttribute('aria-pressed',val)
 el('show').textContent=automatic?'⛶ Trình chiếu tự zoom':'⛶ Chiếu toàn bảng'
 el('guide').textContent=live?'Đặt iPhone nằm ngang. Gắn hai thẻ lên hai góc đối diện rồi chọn Trình chiếu.':guide
 el('hold').parentElement.hidden=!live;el('remove').hidden=live;el('remove').textContent=shown?'Tháo hai thẻ':'Gắn lại thẻ'
 dirty=true
}
el('remove').onclick=()=>{shown=!shown;update()}
function finishCorners(){
 if(editing){editing=false;saveCorners();cropUI()}
}
el('auto').onclick=()=>{finishCorners();automatic=true;update()}
el('wide').onclick=()=>{finishCorners();automatic=false;goal=full;update()}
function stop(){v.srcObject?.getTracks().forEach(t=>t.stop());v.srcObject=null;live=false;initCrop();resetTracking();update()}
el('demo').onclick=()=>{stop();marks=initial();shown=automatic=true;el('error').textContent='';update()}
el('camera').onclick=async()=>{
 if(live)return
 el('camera').disabled=true
 try{
 v.srcObject=await navigator.mediaDevices.getUserMedia({video:{frameRate:{ideal:eco.checked?20:30},facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080},aspectRatio:{ideal:16/9}},audio:false})
 await v.play();live=true;automatic=true;initCrop();resetTracking();el('error').textContent='';update()
 }catch(e){console.warn(e.name,e.message);stop();el('error').textContent='Không mở được camera. Hãy mở qua HTTPS và cấp quyền camera, hoặc thử Bảng mẫu.'}
 finally{el('camera').disabled=false}
}
eco.onchange=()=>{
 stable=false;dirty=true
 const track=v.srcObject?.getVideoTracks()[0]
 if(track?.applyConstraints){
  const constraints=track.getConstraints()
  track.applyConstraints({...constraints,frameRate:{ideal:eco.checked?20:30}}).catch(()=>{})
 }
}
function setFit(fill){
 document.body.classList.toggle('fill',fill)
 el('fit').textContent=fill?'Phủ kín · cắt rìa':'Vừa khung'
 el('fit').setAttribute('aria-pressed',fill)
 el('more').hidden=!fill
}
setFit(true)
el('fit').onclick=()=>setFit(!document.body.classList.contains('fill'))
el('extra').oninput=()=>el('amount').textContent=el('extra').value+'%'
el('ratio').onchange=()=>{try{localStorage.setItem('boardcam-aspect',el('ratio').value)}catch{}}
try{el('ratio').value=localStorage.getItem('boardcam-aspect')||'0'}catch{}
el('show').onclick=()=>{
 finishCorners()
 document.body.classList.add('present')
 document.documentElement.requestFullscreen?.().catch(()=>{})
 navigator.wakeLock?.request('screen').then(l=>lock=l).catch(()=>{})
}
function exitView(){cancelHold();document.body.classList.remove('present');lock?.release();if(document.fullscreenElement)document.exitFullscreen()}
const out=el('out'),hint=el('holdHint')
let press=null
function cancelHold(){
 if(press)cancelAnimationFrame(press.animation)
 press=null
 hint.hidden=true
}
function progressHold(){
 if(!press)return
 const elapsed=performance.now()-press.start
 if(elapsed>=1000){exitView();return}
 if(elapsed>=150){
  hint.hidden=false
  hint.style.setProperty('--progress',elapsed/10+'%')
 }
 press.animation=requestAnimationFrame(progressHold)
}
out.onpointerdown=e=>{
 if(!document.body.classList.contains('present'))return
 if(press||!e.isPrimary||e.button!==0){cancelHold();return}
 e.preventDefault()
 out.setPointerCapture(e.pointerId)
 press={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now()}
 progressHold()
}
out.onpointermove=e=>{
 if(press&&press.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>18)cancelHold()
}
out.onpointerup=out.onpointercancel=out.onlostpointercapture=cancelHold
out.oncontextmenu=e=>{if(document.body.classList.contains('present'))e.preventDefault()}
window.addEventListener('blur',cancelHold)
document.addEventListener('visibilitychange',cancelHold)
document.onfullscreenchange=()=>{if(!document.fullscreenElement)exitView()}
document.onkeydown=e=>{if(e.key==='Escape')exitView()}
window.onpagehide=()=>{stop();exitView()}
if(location.protocol!=='file:'&&'serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>el('ready').textContent='Đã lưu ngoại tuyến · 16:9').catch(()=>{})
update()


