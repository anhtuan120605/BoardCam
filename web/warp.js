// Project a unit rectangle onto the camera quadrilateral.
function projection(q){
 const [[x,y],[a,b],[c,d],[e,f]]=q
 const dx=x-a+c-e,dy=y-b+d-f,det=(a-c)*(f-d)-(e-c)*(b-d)
 const g=(dx*(f-d)-dy*(e-c))/det,h=((a-c)*dy-(b-d)*dx)/det
 const A=a-x+g*a,B=e-x+h*e,C=b-y+g*b,D=f-y+h*f
 function inverse({x:u,y:v}){
  const i=A-u*g,j=B-u*h,k=C-v*g,l=D-v*h,z=i*l-k*j
  return [((u-x)*l-(v-y)*j)/z,((v-y)*i-(u-x)*k)/z]
 }
 const length=(p,r)=>Math.hypot((p[0]-r[0])*16/9,p[1]-r[1])
 const aspect=(length(q[0],q[1])+length(q[3],q[2]))/(length(q[0],q[3])+length(q[1],q[2]))
 return {matrix:[A,C,g,B,D,h,x,y,1],aspect,inverse}
}
function makeWarp(){
 const canvas=document.createElement('canvas')
 canvas.width=1920;canvas.height=1080
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false})
 if(!gl)return null
 const program=gl.createProgram()
 function shader(type,source){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,source);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh)
 }
 shader(gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 uv; void main(){uv=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0.,1.);}')
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 varying vec2 uv; uniform sampler2D img; uniform mat3 H;
 uniform vec4 rect; uniform vec2 scale;
 void main(){
  vec2 t=rect.xy+uv*rect.zw;
  if(min(t.x,t.y)<0.||max(t.x,t.y)>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec3 q=H*vec3(t,1.);
  gl_FragColor=texture2D(img,(q.xy/q.z-.5)*scale+.5);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL link')
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const p=gl.getAttribLocation(program,'p')
 gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 const uniform=name=>gl.getUniformLocation(program,name)
 const H=uniform('H'),rect=uniform('rect'),scale=uniform('scale')
 let view
 return (map,target)=>{
  if(gl.isContextLost())return false
  view=view?target.map((t,i)=>view[i]+(t-view[i])*.2):target
  const ratio=v.videoWidth/v.videoHeight/(16/9)
  gl.uniform2f(scale,Math.min(1,1/ratio),Math.min(1,ratio))
  gl.uniformMatrix3fv(H,false,map.matrix)
  gl.uniform4fv(rect,view)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v)
  gl.drawArrays(gl.TRIANGLES,0,3)
  s.drawImage(canvas,0,0)
  return true
 }
}
let warp,lockedPoints=null,boardZoom=1
function correctedView(){
 const map=projection(quad)
 const aspect=Number(el('ratio').value)||map.aspect
 const fill=document.body.classList.contains('fill')&&!editing
 const display=fill&&document.body.classList.contains('present')?innerWidth/innerHeight:16/9
 const ratio=display/aspect
 let w=fill?Math.min(1,ratio):Math.max(1,ratio),cx=.5,cy=.5
 const normalWidth=w
 if(automatic&&!editing&&goal!==full&&lockedPoints){
  const coords=lockedPoints.map(map.inverse)
  const xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1])
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),d=Math.max(...ys)
  cx=(l+r)/2;cy=(t+d)/2
  w=Math.min(w,Math.max(.22,1.14*(r-l),1.14*(d-t)*ratio))
 }
 boardZoom=normalWidth/w
 if(fill)w/=Number(el('extra').value)/100
 const h=w/ratio
 const center=(c,len)=>len>=1?.5:clamp(c,len/2,1-len/2)
 cx=center(cx,w);cy=center(cy,h)
 // CSS cover removes the excess outside the visible viewport.
 const width=w*Math.max(1,(16/9)/display),height=h*Math.max(1,display/(16/9))
 return [map,[cx-width/2,cy-height/2,width,height]]
}
function projectBoard(){
 try{
  if(warp===undefined)warp=makeWarp()
  if(warp)return warp(...correctedView())
 }catch(err){console.warn(err);warp=null}
 return false
}

