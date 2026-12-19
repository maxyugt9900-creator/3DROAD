/* HeartFlow • Harbor House. All dimensions are in metres. */
function roomQuality(){
 const mobile=matchMedia('(pointer:coarse)').matches;
 let q=0,scale=1,last=0,total=0,n=0,delay=90;
 try{q=Number(localStorage.getItem('hf.room.scale'))||0}catch{}
 function apply(){
   const pixels=innerWidth*innerHeight;
   const limit=q===1?1200000:q===2?(mobile?4000000:9000000):(mobile?2250000:5200000);
   const target=q===1?1:q===2?Math.max(1.5,devicePixelRatio):Math.max(1.12,devicePixelRatio)*scale;
   render.setPixelRatio(Math.min(target,3,Math.sqrt(limit/pixels)));
   render.setSize(innerWidth,innerHeight,false);
   document.querySelectorAll('[data-q]').forEach(b=>{b.classList.toggle('on',+b.dataset.q===q);b.setAttribute('aria-pressed',+b.dataset.q===q)});
 }
 function tick(t){
   let dt=t-last;last=t;
   if(q||dt>250||dt<=0||document.hidden||!$('panel').hidden||arcade.open||delay-->0)return;
   total+=dt;n++;
   if(n<65)return;
   const avg=total/n;total=n=0;const old=scale;
   if(avg>39)scale=Math.max(.55,scale*.82);
   else if(avg<19)scale=Math.min(1,scale+.08);
   if(old!==scale){delay=60;apply()}
 }
 function clean(){
   reset();$('panel').hidden=true;
   document.body.classList.toggle('clean')
 }
 function bind(){
  $('clean').onclick=clean;
  for(const b of document.querySelectorAll('[data-q]'))b.onclick=()=>{
   q=Number(b.dataset.q);scale=1;delay=60;total=n=0;
   try{localStorage.setItem('hf.room.scale',String(q))}catch{}
   apply()
  }
  view.addEventListener('webglcontextrestored',()=>{render.shadowMap.needsUpdate=true;apply()});
 }
 return {mobile,apply,tick,bind,clean}
}
const roomTextures=new Map();
function roomMap(name,u=1,v=1){
 const id=[name,u,v].join('/');
 if(roomTextures.has(id))return roomTextures.get(id);
 const map=new T.TextureLoader().load('./room/'+name+'.webp');
 map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=Math.min(quality.mobile?4:8,render.capabilities.getMaxAnisotropy());
 if(u!==1||v!==1){map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(u,v)}
 roomTextures.set(id,map);return map
}
function portGlass(x){
 return new T.ShaderMaterial({
  uniforms:{pic:{value:skies[1]},tick:clockHF,bedroom:{value:x===.29?1:0}},
  vertexShader:`varying vec3 pos;varying vec2 v;
    void main(){v=uv;pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
  fragmentShader:`uniform sampler2D pic;uniform float tick,bedroom;
  varying vec3 pos;varying vec2 v;
  void main(){
    vec3 d=normalize(pos-cameraPosition);
    vec2 q=vec2(.546+.093*pos.x+.09*d.x,.490+.434*(pos.y-1.55)+.085*d.y);
    if(bedroom>.5)q.x=.55+.157*pos.x+.099*d.x;
    float wave=1.-smoothstep(.285,.340,q.y);
    q.x+=wave*(.0017*sin(q.y*310.+tick*1.55)+.0009*sin(q.y*155.+tick));
    q.y+=wave*.00093*sin(q.x*146.+q.y*228.+tick*1.4);
    gl_FragColor=texture2D(pic,q);
    gl_FragColor.rgb=gl_FragColor.rgb*1.24+vec3(.012,.019,.024)*pow(1.-abs(d.z),2.);
    #include <colorspace_fragment>
  }`
 })
}
function link(a,b,r,m,p=world,taper=1){
 const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start),mid=start.lerp(end,.5);
 const mesh=rod(mid.x,mid.y,mid.z,r,delta.length(),m,p,taper);
 mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
 return mesh
}
function trim(points,r,c,loop=false,p=world){
 let path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),loop);
 let tube=new T.Mesh(new T.TubeGeometry(path,Math.max(16,2*points.length),r,6,loop),mat(c));p.add(tube);return tube
}
function upholstered(c,u=2,v=2){
 const map=roomMap('linen',u,v);
 return new T.MeshStandardMaterial({map,color:c,bumpMap:map,bumpScale:.0035,roughness:.92})
}
// Two joined, inflated fabric panels with a welt around the perimeter.
function cushion(x,y,z,w,h,d,color,tilt=0,lean=0,seed=0){
 const group=set(new T.Group(),x,y,z);group.rotation.set(tilt,0,lean);
 const cloth=upholstered(color,1.3,1.65),edge=[];
 function pt(u,v,side){
  const drop=(1-u*u)*(1-v*v);
  const crease=.003* Math.sin(u*21+v*3+seed)*Math.pow(Math.abs(v),5)+.003*Math.sin(v*20+u*3)*Math.pow(Math.abs(u),5);
  return [u*w*.5*(.93+.07*v*v)+crease,side*(.002+h*.49*Math.pow(Math.max(0,drop),.52))+.018*Math.sin(3*u+seed)*v+crease,v*d*.5*(.94+.06*u*u)+crease]
 }
 for(let side of [-1,1]){
  const g=new T.PlaneGeometry(1,1,26,26),a=g.attributes.position;
  for(let j=0;j<a.count;j++)a.setXYZ(j,...pt(a.getX(j)*2,-side*a.getY(j)*2,side));
  g.computeVertexNormals();group.add(new T.Mesh(g,cloth));
 }
 for(let j=0;j<4;j++)for(let k=0;k<20;k++){
  const a=k/10-1;
  edge.push(pt(...[[a,-1],[1,a],[-a,1],[-1,-a]][j],0))
 }
 trim(edge,.0045,color,true,group);
}
function lounge(){
 const body=upholstered('#b6b9b4',3,5),up=upholstered('#f1ece0',2,2),slate=upholstered('#728e9f',2,2);
 block(-3.05,-1.61,1.15,3.68,1.15);
 block(-2.04,-2.74,1.03,1.11,.55);
 for(let z of [-3.30,.07,-2.25])for(let x of [-3.48,-2.64])rod(x,.075,z,.041,.15,oak,world,.75);
 box(-3.025,.224,-1.61,1.18,.275,3.66,body,.078);
 box(-3.52,.64,-1.61,.25,.88,3.66,body,.084);
 for(let s of [-1,1])box(-3.01,.438,-1.61+s*1.726,1.19,.676,.219,body,.072);
 for(let j=0;j<3;j++){
  const z=-2.68+j*1.071;
  box(-2.917,.433,z,.998,.216,1.062,slate,.082);
  piping(-2.917,.461,z,.5,.529,.09,mat('#91adbd'));
  const back=box(-3.298,.811,z,.316,.776,1.068,up,.139);back.rotation.z=.152;
  for(let off of [-.198,.198])ball(-3.141,.826,z+off,.012,.016,.016,'#c1b9aa')
 }
 box(-1.97,.227,-2.68,.887,.291,1.067,body,.077);
 box(-1.97,.435,-2.68,.905,.214,1.072,slate,.076);
 piping(-1.97,.461,-2.68,.453,.534,.075,mat('#91adbd'));
 for(let s of [-1,1])rod(-1.633,.064,-2.68+.41*s,.034,.13,oak);
 cushion(-2.947,.789,-2.93,.556,.258,.587,'#d68a48',.25,1.19,1);
 cushion(-3.005,.805,-.405,.59,.244,.574,'#365261',-.17,1.28,2);
 cushion(-2.8,.682,-.78,.435,.212,.592,'#eee5d9',.29,.51,3);
}
function plant(x,y,z,r){
 const clay=mat('#d4c2ab');
 rod(x,y+.45*r,z,r*.516,.9*r,clay,world,.74);
 rod(x,y+.865*r,z,.52*r,.086*r,clay);
 rod(x,y+.91*r,z,.48*r,.013*r,'#36291d');
 const leaves=['#305942','#477054','#5a8051','#789346'].map(col=>{
   const m=mat(col);m.side=T.DoubleSide;m.roughness=.48;return m
 });
 for(let j=0;j<25;j++){
  const a=2.4*j,ca=Math.cos(a),sa=Math.sin(a),size=.62+.35*Math.cos(j*4.7),level=.98+j*.085;
  const A=[x,y+.88*r,z],B=[x+r*ca*.36*size,y+r*level,z+r*sa*.36*size];
  link(A,B,r*.011,'#475e32');
  const g=new T.PlaneGeometry(1,1,5,10),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   let t=p.getY(i)+.5,v=p.getX(i)*2,b=Math.sin(Math.PI*t),w=.247*Math.pow(b,.71)*v;
   let length=t*size+.17*t;
   p.setXYZ(i,B[0]+(ca*length-sa*w)*r,B[1]+r*(t*(.91-size)+.26*b+.105*Math.abs(v)*b+.15*t*t*(1-2*size)),B[2]+(sa*length+ca*w)*r)
  }
  g.computeVertexNormals();world.add(new T.Mesh(g,leaves[j%4]))
 }
}
function diningChair(x,z){
 const s=x<0?-1:1,cover=upholstered('#51776e',1,1);
 block(x,z,.474,.52,.93);
 for(let sign of [-1,1]){
  for(let i of [-1,1])link([x+s*.201*i,.014,z+sign*.204],[x+s*.167*i,.419,z+sign*.165],.029,oak,world,.67);
  link([x+s*.167,.366,z+sign*.164],[x+s*.26,.904,z+sign*.207],.022,oak)
 }
 box(x,.394,z,.47,.076,.485,oak,.032);
 box(x,.452,z,.489,.083,.497,cover,.041);
 box(x+.217*s,.754,z,.09,.328,.518,cover,.044).rotation.z=-s*.17;
 box(x+.244*s,.914,z,.083,.037,.496,oak,.016)
}
function officeChair(){
 const base='#1e222a',leather='#30383e';
 block(2.36,-4.55,.65,.66,1.55);
 for(let i=0;i<5;i++){
  const a=i*1.256,dx=.311*Math.cos(a),dz=.311*Math.sin(a);
  link([2.385,.29,-4.55],[2.385+dx,.238,-4.55+dz],.024,base,world,1.6);
  for(let off of [-.023,.023])rod(2.385+dx,.183,-4.55+dz+off,.051,.032,base).rotation.x=1.57;
 }
 rod(2.385,.391,-4.55,.047,.339,steel);
 rod(2.385,.312,-4.55,.069,.16,base);
 box(2.379,.548,-4.55,.553,.085,.527,base,.037);
 box(2.379,.616,-4.55,.54,.136,.539,leather,.062);
 box(2.094,.988,-4.55,.116,.82,.564,base,.057).rotation.z=.128;
 box(2.142,1.023,-4.55,.118,.717,.474,leather,.056).rotation.z=.128;
 box(2.054,1.43,-4.55,.155,.203,.372,base,.062);
 for(let s of [-1,1]){
  link([2.35,.538,-4.55+s*.218],[2.34,.807,-4.55+s*.313],.024,base);
  box(2.36,.824,-4.55+s*.313,.297,.057,.084,base,.022);
  trim([[2.155,.7,-4.55+s*.258],[2.128,1.16,-4.55+s*.261],[2.077,1.371,-4.55+s*.235]],.009,'#997950')
 }
}
function vacuumbot(){
 rod(-3.55,.067,.8,.208,.108,white);rod(-3.55,.077,.8,.21,.035,ink);
 rod(-3.55,.125,.8,.19,.011,'#c8cacf');rod(-3.579,.152,.815,.063,.049,white);
 rod(-3.579,.169,.815,.059,.008,'#996843');rod(-3.427,.135,.8,.015,.006,ink)
}
function workstation(){
 box(3.51,1.04,-4.53,.12,.32,.11,ink,.015);
 box(3.507,.922,-4.53,.255,.023,.445,ink,.01);
 box(3.19,.915,-4.418,.385,.008,1.412,'#2e343d',.008);
 box(3.212,.935,-4.599,.209,.036,.623,'#141a23',.013);
 const caps=['#515d6a','#adb4b7','#bd804d'];
 for(let i=0;i<5;i++)for(let j=0;j<15;j++){
   if(i===4&&j>3&&j<9)continue;
   let space=i===4&&j===3;
   box(3.29-i*.038,.96,-4.877+.039*(space?5.5:j),.033,.02,space?.228:.034,caps[i===0&&j===0||i===2&&j===14?2:i&&j<13&&j>0?1:0],.003)
 }
 ball(3.269,.947,-4.11,.083,.045,.051,ink);
 box(3.292,.99,-4.11,.023,.008,.013,steel);
 // Glass-sided mini tower with fans on the upper shelf.
 box(3.51,2.471,-3.722,.43,.565,.369,'#202631',.024);
 box(3.291,2.471,-3.722,.014,.523,.33,'#101721');
 for(let j=0;j<2;j++){
  let y=2.35+j*.237;
  rod(3.275,y,-3.722,.11,.018,ink).rotation.z=1.571;
  for(let k=0;k<9;k++){
   let a=k*.698;
   let blade=ball(3.26,y+.057*Math.cos(a),-3.722+.057*Math.sin(a),.006,.046,.014,'#364354');blade.rotation.x=a+.49;
  }
  set(new T.Mesh(new T.TorusGeometry(.106,.005,6,48),flat(j?'#a8eaff':'#ffa37c')),3.256,y,-3.722).rotation.y=1.571;
  rod(3.249,y,-3.722,.027,.011,steel).rotation.z=1.571
 }
 for(let j=0;j<3;j++)box(3.339,2.231+j*.062,-4.55,.268,.058,.426,[ink,oak,'#8e9f9e'][j],.007);
 plant(3.313,2.185,-4.145,.115);
 for(let j=0;j<3;j++){
  let zz=-4.565+j*.032;
  trim([[3.583,1.34,zz],[3.78,.948,zz],[3.831,.925,zz],[3.919,1.26,zz],[3.919,2.11,zz+.07]],.006,ink)
 }
}
function gamepad(){
 const shell='#ebebe8',pad='#242a35';
 for(let s of [-1,1]){
  ball(3.138,.966,-3.899+s*.079,.092,.044,.057,shell).rotation.y=s*.26;
  rod(3.13,1.012,-3.899+s*.036,.018,.024,pad);
 }
 box(3.155,.977,-3.899,.123,.071,.164,pad,.033);
 for(let j=0;j<4;j++)rod(3.172+.019*Math.sin(j*1.571),1.008,-3.81+.019*Math.cos(j*1.571),.008,.011,['#f98982',blue,'#58ac91',gold][j]);
 for(let a of [0,1.57])box(3.163,1.01,-3.985,.047,.009,.016,pad,.003).rotation.y=a
}
function bedding(){
 for(let z of [11.34,12.375])cushion(3.338,.746,z,.636,.286,.91,'#fffbf0',0,-.109,z*9);
 const cover=upholstered('#7491a2',3,4);cover.side=T.DoubleSide;
 function quilt(u,v){
  let xl=Math.max(0,.14-u)/.14,zl=Math.max(0,Math.abs(v)-.84)/.16;
  let fold=.029*Math.sin(12*u+7*v)+.012*Math.sin(21*v-13*u)+.016*Math.cos(15*u+3*v)+.012*Math.sin(25*v+5*Math.cos(8*u));
  let turnup=.059*Math.exp(-(((u-.913)*29)**2));
  return [1.34+1.645*u+.116*xl**2+.024*Math.sin(v*9),.74+fold+turnup-.303*xl*xl-.273*zl*zl+.195*xl*zl,11.86+v*(1.177-.096*zl*zl)+.02*Math.sin(15*u)]
 }
 let g=new T.PlaneGeometry(1,1,72,88),a=g.attributes.position;
 for(let i=0;i<a.count;i++)a.setXYZ(i,...quilt(.5+a.getX(i),-2*a.getY(i)));
 g.computeVertexNormals();world.add(new T.Mesh(g,cover));
 for(let s of [-1,1])trim(Array.from({length:65},(_,i)=>quilt(i/64,s)),.007,'#b6c7c8');
 for(let k of [0,.871,1])trim(Array.from({length:78},(_,i)=>quilt(k,i/38.5-1)),k===.871?.004:.009,'#d3dee0');
 for(let z of [10.38,13.33]){
  for(let j=0;j<2;j++){
   box(2.979,.18+j*.279,z,.018,.265,.63,oak,.008);
   box(2.946,.247+j*.279,z,.038,.021,.151,gold,.006)
  }
 }
 box(2.24,.006,11.81,3.56,.009,3.48,upholstered('#b5a694',6,6));
}
function dress(){
 const rugMap=roomMap('wool');
 box(-1.19,.003,-1.22,2.26,.01,2.42,new T.MeshStandardMaterial({map:rugMap,bumpMap:rugMap,bumpScale:.006,roughness:.98}));
 for(let z of [-2.15,-1.3,-.45]){
   for(let j=0;j<15;j++)box(.695,.181,z-.354+.05*j,.022,.233,.038,oak,.004);
   box(.675,.268,z,.022,.014,.158,'#bb9459',.004)
 }
 // Retro radio and the table tennis paddle from the night story.
 box(.904,.478,-.244,.254,.248,.325,'#353b40',.021);
 for(let j=0;j<10;j++)box(.773,.479,-.36+.018*j,.009,.184,.008,steel);
 for(let j=0;j<2;j++)rod(.757,.429+.108*j,-.135,.031,.042,gold).rotation.z=1.571;
 rod(.907,.376,-.691,.105,.026,oak);
 rod(.907,.393,-.691,.104,.01,'#a62e2d');
 box(.907,.379,-.543,.056,.033,.155,oak,.011);
 ball(.974,.378,-.87,.028,.028,.028,white);
 // Stone, tap, back splash and a high shelf in the shower.
 for(let i=0;i<3;i++)for(let j=0;j<8;j++)box(3.914,1.075+i*.26,.547+.374*j,.026,.252,.367,['#a0aeab','#b3bfbd','#c8ceca'][(i+j)%3],.007);
 box(3.51,.958,1.91,.473,.009,.777,'#596c72',.01);
 trim([[3.753,.961,1.915],[3.753,1.29,1.915],[3.71,1.346,1.915],[3.51,1.346,1.915],[3.473,1.277,1.915]],.023,steel);
 for(let j=0;j<4;j++){
   const z=2.58+.113*j;
   rod(3.664,1.039,z,.048,.207,j===3?navy:'#ada48c');rod(3.664,1.157,z,.052,.044,oak)
 }
 for(let j=0;j<5;j++)for(let k=0;k<5;k++)box(.893,.026,6.964+j*.502, .59,.021,.497, (j+k)%2?'#afa99f':'#bebbb6').position.x=-.294+.594*k;
 for(let z of [6.74,8.125])box(1.53,1.256,z,.033,2.465,.032,steel);
 box(2,1.347,6.763,.48,.034,.124,oak);
 for(let j=0;j<3;j++)rod(1.859+j*.143,1.485,6.781,.05,.243,[white,navy,'#9f7043'][j]);
 for(let j=0;j<3;j++){
   let z=[5.04,6.56,8.12][j];
   set(new T.Mesh(new T.PlaneGeometry(.565,.805),new T.MeshStandardMaterial({map:roomMap('art'+(2-j))})),-2.24,1.58,z).rotation.y=Math.PI/2
 }
 for(let s of [-1,1])for(let z of [-4.3,-1.3,1.7,11.86]){
   box(s*3.923,2.884,z,.046,.119,z>9?4.36:3,cream,.008);
 }
 mat(gold).metalness=.45;mat(gold).roughness=.32;
}
// Static architectural faces have their own light coordinates, independent of the surface textures.
// Keep the two-pixel gutters when regenerating the packed light field.
const ROOM_ATLAS=3072;
function atlasLayout(list){
 const items=[];
 for(const m of list){
   const original=m.geometry,sz=original.userData.size,plane=original.type==='PlaneGeometry';
   if(!sz&&!plane)continue;
   let g=m.geometry=original.clone();
   if(plane&&g.attributes.position.count>6000)continue;
   const uv=g.attributes.uv,p=g.attributes.position,coords=new T.BufferAttribute(new Float32Array(uv.count*2),2);
   g.setAttribute('bakeUV',coords);
   let [w,h,d]=sz||[g.parameters.width,g.parameters.height,0];
   if(plane&&p.count>4){
    g.computeBoundingBox();const dim=g.boundingBox.getSize(new T.Vector3());
    w=Math.max(dim.x,dim.z*.65);h=Math.max(dim.y,dim.z)
   }
   const sides=plane?[[w,h]]:[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
   sides.forEach(([a,b],side)=>{
     const res= Math.max(a,b)>5?40:Math.max(a,b)>2.89?54:74;
     let nx=Math.max(2,Math.ceil(a*res)),ny=Math.max(2,Math.ceil(b*res)),turn=ny>nx;
     if(turn)[nx,ny]=[ny,nx];
     items.push({nx,ny,write(x,y){
      const count=uv.count/sides.length;
      for(let i=side*count;i<(side+1)*count;i++){
       let u=uv.getX(i),v=uv.getY(i);
       if(turn)[u,v]=[v,u];
       coords.setXY(i,(x+2.5+u*(nx-1))/ROOM_ATLAS,(y+2.5+v*(ny-1))/ROOM_ATLAS)
      }
     }})
   })
 }
 items.sort((a,b)=>b.ny-a.ny||b.nx-a.nx);
 const shelves=[];
 for(let item of items){
   const {nx,ny}=item;
   let row=shelves.find(r=>r.x+nx+4<=ROOM_ATLAS);
   if(!row){const prev=shelves[shelves.length-1];row={x:0,y:prev?prev.y+prev.h:0,h:ny+4};shelves.push(row)}
   item.write(row.x,row.y);row.x+=nx+4
 }
 const last=shelves[shelves.length-1];return last.y+last.h
}
function roomStatic(){
 const omit=new Set([...troupe.map(o=>o.root),pc.screen,tv.screen,tv2.screen,...deskTargets,...bedTargets]);
 const fixed=[];
 function visit(m){
  if(omit.has(m))return;
  if(m.isMesh&&m.material.isMeshStandardMaterial&&!m.material.transparent)fixed.push(m);
  m.children.forEach(visit)
 }
 world.updateMatrixWorld(true);visit(world);
 return fixed
}
// Blend the ambient visibility, window irradiance and interior area lights in linear colour.
// The sun and specular reflections use the current time and eye position.
function lightField(material,field,ready){
 material.onBeforeCompile=s=>{
   s.uniforms.hfPhase=phaseHF;s.uniforms.hfField={value:field};s.uniforms.hfReady=ready;
   s.vertexShader='attribute vec2 bakeUV;varying vec2 lightCoord;varying vec3 hfPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     hfPoint=(modelMatrix*vec4(transformed,1.)).xyz;
     lightCoord=bakeUV;`);
   s.fragmentShader=`varying vec2 lightCoord;varying vec3 hfPoint;
    uniform sampler2D hfField;uniform float hfPhase,hfReady;
    float roomPane(vec2 p,bool bed){
      float edge=bed?.745-abs(p.x-.29):max(1.63-abs(p.x+1.45),.98-abs(p.x-2.42));
      float bar=abs(p.x-(bed?.46:(p.x<.6?-1.09:2.64)));
      return smoothstep(-.028,.042,min(edge,min(p.y-.9,2.36-p.y)))*smoothstep(.006,.06,bar);
    }
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 P=hfPoint;
     bool bed=P.z>9.3;
     bool day=hfPhase<.5;
     bool night=hfPhase>1.5;
     vec3 N=inverseTransformDirection(normal,viewMatrix);
     float span=bed?P.z-9.45:P.z+5.8;
     vec3 V=normalize(cameraPosition-P);
     float fres=pow(1.-clamp(dot(N,V),0.,1.),4.);
     vec3 sun=normalize(vec3(day?.25:.42,day?.59:.278,-1.));
     float vis=1.;
     #if NUM_DIR_LIGHT_SHADOWS > 0
       DirectionalLightShadow hs=directionalLightShadows[0];
       vis=getShadow(directionalShadowMap[0],hs.shadowMapSize,hs.shadowBias,hs.shadowRadius,vDirectionalShadowCoord[0]);
     #endif
     float direct=(night?0.:1.)*vis*roomPane(P.xy+span*sun.xy/(-sun.z),bed)*max(0.,dot(N,sun));
     vec3 L=texture2D(hfField,lightCoord).rgb;
     float ambient=clamp(L.r*1.02,0.,1.);
     float windowL=L.g*L.g*1.852;
     float lamps=L.b*L.b*2.47;
     if(lightCoord.x<0.||hfReady<.5){
       ambient=.815;
       lamps=.34+.17*N.y;
       windowL=.4*max(0.,-N.z+.31)*exp(-.29*abs(span));
     }
     vec3 tint=day?vec3(.94,1.,1.08):(night?vec3(.24,.43,.95):vec3(1.,.666,.427));
     float roomFalloff=exp(-.31*abs(span));
     vec3 base=day?vec3(.41,.412,.39):night?vec3(.108,.136,.201):vec3(.32,.285,.277);
     vec3 warm=vec3(1.,.773,.556);
     vec3 rgb=base*(.85+.14*N.y)+tint*roomFalloff*(night?.105:.38);
     rgb+=warm*lamps*(day?.43:night?.926:.762);
     rgb+=windowL*tint*(night?.32:1.78);
     float shelf=smoothstep(2.73,3.1,P.x)*(1.-smoothstep(1.12,1.31,abs(P.z+2.03)));
     if(P.x<3.52) rgb+=shelf*vec3(.58,.505,.38);
     if(P.z< -3.&&P.x>2.33)rgb+=vec3(.15,.28,.47)*exp(-2.46*distance(P,vec3(3.23,1.43,-4.52)));
     if(P.z<4.&&P.z> -5.92){
        rgb+=warm*.94*exp(-6.2*abs(abs(P.x)-3.716)-8.*abs(P.y-2.87));
        if(P.x>1.03&&P.x<1.25){
          float edge=max(abs(P.z+1.3)-1.105,abs(P.y-1.4)-.635);
          rgb+=vec3(.29,.55,.73)*exp(-max(edge,0.)*8.)*(night?2.3:1.);
        }
     }
     vec3 glint=vec3(0.);
     vec3 R=reflect(-V,N);
     if(R.z<-.01&&span>0.&&span<9.8){
       vec2 hit=P.xy-span*R.xy/R.z;
       float softness=.04+roughnessFactor*.65;
       float pane=bed?.75-abs(hit.x-.29):max(1.64-abs(hit.x+1.45),.977-abs(hit.x-2.42));
       float refl=smoothstep(-softness,softness,min(pane,.754-abs(hit.y-1.62)));
       float mullion=min(abs(hit.x+1.09),abs(hit.x-2.64));
       refl*=.47+.53*smoothstep(.01,softness,mullion);
       glint+=tint*refl*(night?.17:1.)*(1.-.9*roughnessFactor)*(.14+1.24*fres+.6*metalnessFactor);
     }
     glint+=warm*pow(max(.0,R.y),16.)*(.081+.25*fres)*(1.-roughnessFactor);
     vec3 occlusion=mix(vec3(.159,.114,.096),vec3(1.),pow(ambient,1.44));
     vec3 linearColor=diffuseColor.rgb*(rgb*occlusion+direct*(day?vec3(2.48,2.13,1.59):vec3(3.62,1.45,.48)));
     linearColor+=occlusion*(glint+(.025+.114*metalnessFactor)*fres+reflectedLight.directSpecular*.58);
     outgoingLight=linearColor/(1.+.27*linearColor)*1.1;
     #include <opaque_fragment>`)
 }
}
// Combine by texture & room while leaving animated joints, interactive screens and colliders separate.
function combine(list,root,lit){
 const batches=new Map();
 for(let m of list){
  const a=m.material;
  let area=!lit?0:m.matrixWorld.elements[14]>9.3?3:m.matrixWorld.elements[14]>4?2:m.matrixWorld.elements[12]>1.43?1:0;
  let key=[area,a.map?.id,a.roughness,a.metalness,a.side,m.castShadow,a.flatShading].join('/');
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(m)
 }
 const inverse=root.matrixWorld.clone().invert();
 for(let batch of batches.values()){
  const props=[['position',3],['normal',3],['uv',2],['color',3],...(lit?[['bakeUV',2]]:[])];
  const geom=new T.BufferGeometry();
  let n=0,k=0;
  for(let m of batch){const g=m.geometry;n+=g.attributes.position.count;k+=g.index?g.index.count:g.attributes.position.count}
  for(let [name,size] of props)geom.setAttribute(name,new T.BufferAttribute(new Float32Array(n*size),size));
  let ids=n>65535?new Uint32Array(k):new Uint16Array(k);
  let off=0,index=0;
  for(let m of batch){
    const g=m.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld));
    let len=g.attributes.position.count,col=m.material.color;
    for(let [name,size] of props){
      const attr=geom.attributes[name],src=g.attributes[name];
      if(src)attr.array.set(src.array,off*size);
      else if(name==='color')for(let j=off;j<off+len;j++)attr.setXYZ(j,col.r,col.g,col.b);
      else if(name==='bakeUV')attr.array.fill(-1,off*size,(off+len)*size)
    }
    if(g.index)for(let j of g.index.array)ids[index++]=off+j;
    else for(let j=0;j<len;j++)ids[index++]=off+j;
    off+=len;m.removeFromParent()
  }
  geom.setIndex(new T.BufferAttribute(ids,1));
  let a=batch[0].material.clone();a.vertexColors=true;a.color.set(0xffffff);
  let mesh=new T.Mesh(geom,a);
  mesh.castShadow=batch[0].castShadow;mesh.receiveShadow=lit;root.add(mesh)
 }
}
function finishRoom(){
 const parts=roomStatic();
 const height=atlasLayout(parts);
 const ready={value:0};
 const map=new T.TextureLoader().load('./room/bounce.jpg',()=>{if(height===2269)ready.value=1});
 map.colorSpace=T.NoColorSpace;map.flipY=false;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
 for(const m of parts){
  const p=m.matrixWorld.elements;
  m.castShadow=!walls.includes(m)&&p[13]<2.68&&p[13]>.025&&p[14]>-5.77&&!(p[14]>9.33&&p[14]<9.525);
 }
 combine(parts,world,true);
 for(const m of world.children)if(m.receiveShadow&&m.geometry.attributes.bakeUV)lightField(m.material,map,ready);
 // Articulated assemblies get a separate batch for each pivot.
 function rig(group){
  group.updateMatrixWorld(true);
  const pivots=[];group.traverse(m=>{if(m.isGroup)pivots.push(m)});
  for(const p of pivots)combine(p.children.filter(m=>m.isMesh&&m.material.isMeshStandardMaterial),p,false)
 }
 rig(hero);for(const fig of troupe)rig(fig.root);
 for(const l of lightList)scene.remove(l);
 const lamp=new T.PointLight(0xffe1b5,2.18,5.9);lamp.position.set(2.65,1.91,-2.32);scene.add(lamp);
 glass.opacity=.098;glass.roughness=.18;glass.side=T.DoubleSide;
 render.shadowMap.type=T.PCFShadowMap
}
function porcelain(x,y,z,outline,scale,material){
 const geom=new T.LatheGeometry(outline.map(([u,v])=>new T.Vector2(u,v)),64);
 const mesh=set(new T.Mesh(geom,mat(material)),x,y,z);mesh.scale.z=scale;
 return mesh
}
function plate(x,z){
 porcelain(x,.783,z,[[.001,.004],[.091,.004],[.119,.011],[.154,.031],[.155,.035],[.15,.036],[.112,.017],[.085,.014],[.001,.014]],1,'#fbf1da');
 set(new T.Mesh(new T.TorusGeometry(.146,.0018,5,48),mat('#b99c68')),x,.818,z).rotation.x=1.571;
}
function flatware(x,z){
 const s=x<.37?1:-1;
 for(let j of [-1,1]){
  let zz=z+.187*j*s;
  box(x-.025*s,.8,zz,.157,.012,.014,steel,.004);
  if(j>0)ball(x+s*.079,.801,zz,.046,.01,.027,steel);
  else{
    box(x+.055*s,.8,zz,.033,.011,.033,steel,.004);
    for(let k=0;k<4;k++)box(x+.092*s,.801,zz+k*.009-.0135,.057,.008,.004,steel)
  }
 }
}
function basin(){
 solid(.21,8.99,1.31,.791,.46,oak,.02);
 box(.21,.815,8.96,1.35,.075,.566,white,.017);
 porcelain(.21,.848,8.917,[[.002,.003],[.23,.003],[.298,.021],[.352,.062],[.381,.139],[.385,.167],[.376,.17],[.366,.164],[.348,.108],[.306,.068],[.232,.039],[.037,.033],[.003,.033]],.528,'#faf8ee');
 rod(.21,.886,8.917,.042,.007,steel);
 const chrome=mat('#adb5b8');chrome.metalness=.58;chrome.roughness=.22;
 rod(.21,1.018,9.15,.031,.334,chrome);
 box(.21,1.167,9.044,.054,.039,.226,chrome,.008);
 rod(.21,1.137,8.952,.018,.03,chrome);box(.21,1.212,9.076,.03,.015,.176,chrome,.005).rotation.x=.09;
 for(let j=0;j<2;j++){
  box(.21,.204+.387*j,8.749,1.285,.38,.027,oak,.008);
  box(.21,.321+.387*j,8.722,.398,.019,.036,chrome,.006)
 }
 for(let x of [-.283,-.397]){
  rod(x,.944,8.965,.046,.178,x<-.31?'#684029':navy);rod(x,.954,8.965,.047,.073,cream);
  rod(x,1.041,8.965,.031,.029,ink);rod(x,1.075,8.965,.011,.044,steel);
  box(x,1.099,8.946,.024,.014,.069,ink,.004)
 }
 for(let j=0;j<3;j++)box(.703,.879+.054*j,8.964,.205,.055,.291,upholstered(j===1?'#939f9c':'#eee9de',1,1),.021);
}
function uniformDetails(){
 for(let s of [-1,1]){
  trim([[s*.047,.327,.143],[s*.109,.345,.142],[s*.17,.329,.105],[s*.201,.316,.056]],.0035,'#c7bb50',false,upper);
  trim([[s*.03,.052,-.12],[s*.098,.047,-.111],[s*.126,.046,.012]],.0036,'#252732',false,head);
  const rim=set(new T.Mesh(new T.TorusGeometry(.034,.0028,6,28),mat('#20232a')),s*.052,.041,-.12,head);
  rim.scale.set(1.19,.757,1);rim.rotation.y=s*-.119
 }
 link([-.015,.044,-.124],[.015,.044,-.124],.003,'#1a1b20',head);
 for(let {knee,arm,s} of limbs){
  rod(0,-.262,0,.079,.03,'#a6a9a9',knee);
  rod(0,-.237,0,.077,.012,'#cbd440',knee);
  box(s*.086,-.102,0,.009,.063,.087,'#424652',.004,arm);
  box(s*.092,-.09,0,.004,.014,.056,'#e1ce85',0,arm);
 }
 const id=tex((c,n)=>{
  c.fillStyle='#192534';c.fillRect(0,0,n,n);c.textAlign='center';
  c.font='750 175px sans-serif';c.fillStyle='#f9f3de';c.fillText('心流',256,226);
  c.fillStyle='#fae269';c.font='bold 82px monospace';c.fillText('HF PORT',256,372)
 },512);
 const badge=set(new T.Mesh(new T.PlaneGeometry(.169,.092),new T.MeshBasicMaterial({map:id})),0,.38,.134,upper);
}
