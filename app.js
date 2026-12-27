const el=id=>document.getElementById(id),board=el('board'),screenView=el('screen'),v=document.querySelector('video')
const b=board.getContext('2d',{willReadFrequently:true}),s=screenView.getContext('2d')
const detector=new AR.Detector({dictionaryName:'ARUCO_4X4_1000',maxHammingDistance:0})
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
function detect(now){
 const tags=detector.detect(b.getImageData(0,0,1280,720)).filter(t=>t.id===0||t.id===1)
 const valid=tags.length===2&&tags[0].id!==tags[1].id
 if(valid&&automatic){
 const points=tags.flatMap(t=>t.corners),xs=points.map(p=>p.x/1280),ys=points.map(p=>p.y/720)
 const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),d=Math.max(...ys)
 const w=clamp(Math.max(r-l,d-t)*1.08,.25,1)
 const next=[clamp((l+r-w)/2,0,1-w),clamp((t+d-w)/2,0,1-w),w]
 if(next.some((x,i)=>Math.abs(x-goal[i])>.004))goal=next
 last=now
 }
 if(!automatic||(!valid&&now-last>=5000))goal=full
 el('status').textContent=!automatic?'Toàn bảng':valid?'Đã nhận A + B':goal!==full?'Giữ hình '+Math.ceil((5000-now+last)/1000)+' giây':'Chờ thẻ A + B'
}
function frame(context,x=0,y=0,w=1){
 const W=Math.min(v.videoWidth,v.videoHeight*16/9),H=W*9/16
 context.drawImage(v,(v.videoWidth-W)/2+x*W,(v.videoHeight-H)/2+y*H,w*W,w*H,0,0,context.canvas.width,context.canvas.height)
}
function draw(now){
 requestAnimationFrame(draw)
 if(live&&v.readyState<2)return
 if(now-scan>200||dirty){
 if(live)frame(b);else sample()
 detect(now);scan=now;dirty=false
 }
 const moving=pos.some((p,i)=>Math.abs(p-goal[i])>.0001)
 if(!live&&!moving&&now!==scan)return
 pos=pos.map((p,i)=>moving?p+(goal[i]-p)*.17:goal[i])
 const [x,y,w]=pos
 const source=live?v:board,W=live?v.videoWidth:1280,H=live?v.videoHeight:720
 if(live)frame(b);else sample()
 if(live)frame(s,x,y,w);else s.drawImage(source,x*W,y*H,w*W,w*H,0,0,1920,1080)
 b.strokeStyle='#00a68b';b.lineWidth=5;b.strokeRect(x*1280,y*720,w*1280,w*720)
 if(!live&&shown)marks.forEach(([u,h],i)=>{
 b.fillStyle='#00655f';b.beginPath();b.arc(u,h+(h>360?-60:60),22,0,7);b.fill()
 b.fillStyle='white';b.font='bold 28px Arial';b.fillText('AB'[i],u,h+(h>360?-60:60)+10)
 })
 el('zoom').textContent=(1/w).toFixed(2)+'×'
}
requestAnimationFrame(draw)
function point(e){const r=board.getBoundingClientRect();return [(e.clientX-r.left)*1280/r.width,(e.clientY-r.top)*720/r.height]}
board.onpointerdown=e=>{
 if(live||!shown)return
 const [x,y]=point(e)
 drag=marks.findIndex(([u,h])=>Math.abs(u-x)<70&&Math.abs(y-h)<95)
 if(drag>=0)board.setPointerCapture(e.pointerId)
}
board.onpointermove=e=>{if(drag<0)return
 const [x,y]=point(e);marks[drag]=[Math.round(clamp(x,44,1236)),Math.round(clamp(y,44,676))];dirty=true}
board.onlostpointercapture=()=>drag=-1
function update(){
 for(const [id,val] of Object.entries({demo:!live,camera:live,auto:automatic,wide:!automatic}))el(id).setAttribute('aria-pressed',val)
 el('guide').textContent=live?'Đặt iPhone nằm ngang. Gắn hai thẻ lên hai góc đối diện rồi chọn Trình chiếu.':guide
 el('remove').hidden=live;el('remove').textContent=shown?'Tháo hai thẻ':'Gắn lại thẻ'
 dirty=true
}
el('remove').onclick=()=>{shown=!shown;update()}
el('auto').onclick=()=>{automatic=true;update()}
el('wide').onclick=()=>{automatic=false;update()}
function stop(){v.srcObject?.getTracks().forEach(t=>t.stop());v.srcObject=null;live=false;goal=full;update()}
el('demo').onclick=()=>{stop();marks=initial();shown=automatic=true;el('error').textContent='';update()}
el('camera').onclick=async()=>{
 if(live)return
 el('camera').disabled=true
 try{
 v.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080},aspectRatio:{ideal:16/9}},audio:false})
 await v.play();live=true;goal=full;el('error').textContent='';update()
 }catch(e){console.warn(e.name,e.message);stop();el('error').textContent='Không mở được camera. Hãy mở qua HTTPS và cấp quyền camera, hoặc thử Bảng mẫu.'}
 finally{el('camera').disabled=false}
}
el('fit').onclick=()=>{el('fit').textContent=document.body.classList.toggle('fill')?'Phủ kín · có thể cắt rìa':'Vừa khung'}
el('show').onclick=()=>{
 document.body.classList.add('present')
 document.documentElement.requestFullscreen?.().catch(()=>{})
 navigator.wakeLock?.request('screen').then(l=>lock=l).catch(()=>{})
}
function exitView(){document.body.classList.remove('present');lock?.release();if(document.fullscreenElement)document.exitFullscreen()}
screenView.onclick=exitView
document.onfullscreenchange=()=>{if(!document.fullscreenElement)exitView()}
document.onkeydown=e=>{if(e.key==='Escape')exitView()}
window.onpagehide=()=>{stop();exitView()}
if(location.protocol!=='file:'&&'serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>el('ready').textContent='Đã lưu ngoại tuyến · 16:9').catch(()=>{})
update()

