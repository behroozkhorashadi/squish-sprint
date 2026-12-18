import * as THREE from './three.module.min.js';
import {defaultBindings,trickNames,rotateHalfTurn,dropHeight,followCamera,railLanding,railPoint,slopeAcceleration,landingQuality,crossesBox,nextComboCount,inwardPose} from './controls.mjs?v=fingerwhip';
const $=id=>document.getElementById(id), scene=new THREE.Scene(); scene.background=new THREE.Color(0xa5c9bb); scene.fog=new THREE.Fog(0xa5c9bb,100,260);
const camera=new THREE.PerspectiveCamera(53,innerWidth/innerHeight,.1,500); const renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(innerWidth,innerHeight); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1; $('scene').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe5f1ff,0x657365,.45)); const sun=new THREE.DirectionalLight(0xfff1dc,2.7); sun.position.set(-55,85,-35); sun.castShadow=true; sun.shadow.mapSize.set(4096,4096); sun.shadow.bias=-.0003; sun.shadow.normalBias=.04; Object.assign(sun.shadow.camera,{left:-70,right:70,top:70,bottom:-70,near:1,far:220}); scene.add(sun);scene.add(sun.target);
const mat=(c,rough=1)=>new THREE.MeshStandardMaterial({color:c,roughness:rough}); const concrete=mat(0xbcc7b5), dark=mat(0x45635b), pale=mat(0xe2e5ce), orange=mat(0xe99859), metal=mat(0x81978b,.55), wheel=mat(0x233d37), white=mat(0xf4eedd); let deckMat=mat(0xd4ed69); const world=new THREE.Group();scene.add(world);let surfaces=[],obstacles=[],rails=[],specialCourse=null,spaceTrampoline=false,parkLoop=null,loopCooldownUntil=0,clipRecording=false,replayVisible=false,destination=null,lowGravity=false,cosmosSurfaces=[],cosmosRails=[],npcRiders=[];
// Procedural surfaces keep the scene self-contained and lightweight.
function surfaceTexture(kind,repeats=1){return surfaceMaps(kind,repeats).color}
// Seamless 1024px concrete and grass made from layered noise, with a matching bump map for real surface relief.
const surfaceMapCache={};
function surfaceMaps(kind,repeats=1){let key=kind+repeats;if(surfaceMapCache[key])return surfaceMapCache[key];const N=1024;let col=document.createElement('canvas'),bmp=document.createElement('canvas');col.width=col.height=bmp.width=bmp.height=N;let g=col.getContext('2d'),b=bmp.getContext('2d'),seed=kind==='grass'?617:931;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 function wrap(draw,x,y,r){for(let ox of [-N,0,N])for(let oy of [-N,0,N])if(x+ox>-r&&x+ox<N+r&&y+oy>-r&&y+oy<N+r)draw(x+ox,y+oy)}
 function blob(ctx,x,y,r,rgb,a){wrap((px,py)=>{let gr=ctx.createRadialGradient(px,py,0,px,py,r);gr.addColorStop(0,`rgba(${rgb},${a})`);gr.addColorStop(1,`rgba(${rgb},0)`);ctx.fillStyle=gr;ctx.fillRect(px-r,py-r,r*2,r*2)},x,y,r)}
 if(kind==='grass'){g.fillStyle='#c9cfb8';g.fillRect(0,0,N,N);b.fillStyle='#808080';b.fillRect(0,0,N,N);
  for(let i=0;i<220;i++){let x=rand()*N,y=rand()*N,r=30+rand()*140,dark=rand()<.5;blob(g,x,y,r,dark?'70,82,52':'235,240,210',.05+rand()*.08)}
  for(let i=0;i<90000;i++){let x=rand()*N,y=rand()*N,l=2+rand()*5,a=rand()*Math.PI*2,dx=Math.cos(a)*l*.35,dy=-l;let shade=rand();g.strokeStyle=shade<.55?`rgba(52,66,40,${.08+rand()*.16})`:`rgba(245,248,225,${.06+rand()*.14})`;g.lineWidth=.6+rand()*.8;g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y+dy);g.stroke();b.strokeStyle=`rgba(${shade<.55?60:200},${shade<.55?60:200},${shade<.55?60:200},.35)`;b.lineWidth=g.lineWidth;b.beginPath();b.moveTo(x,y);b.lineTo(x+dx,y+dy);b.stroke()}}
 else{g.fillStyle='#d8d8d3';g.fillRect(0,0,N,N);b.fillStyle='#808080';b.fillRect(0,0,N,N);
  // Broad trowel mottling and weathering stains.
  for(let i=0;i<320;i++){let x=rand()*N,y=rand()*N,r=40+rand()*170,dark=rand()<.55;blob(g,x,y,r,dark?'95,98,92':'255,255,250',.012+rand()*.028);blob(b,x,y,r,dark?'60,60,60':'190,190,190',.05+rand()*.06)}
  for(let i=0;i<10;i++){let x=rand()*N,y=rand()*N,r=50+rand()*100;blob(g,x,y,r,'80,78,70',.03+rand()*.04)}
  // Exposed aggregate and pores.
  for(let i=0;i<70000;i++){let x=rand()*N,y=rand()*N,sz=.5+rand()*1.6,t=rand();if(t<.45){g.fillStyle=`rgba(70,72,68,${.05+rand()*.16})`;b.fillStyle=`rgba(40,40,40,${.25+rand()*.3})`}else if(t<.8){g.fillStyle=`rgba(255,255,252,${.05+rand()*.14})`;b.fillStyle=`rgba(230,230,230,${.2+rand()*.25})`}else{g.fillStyle=`rgba(150,140,125,${.06+rand()*.12})`;b.fillStyle=`rgba(170,170,170,.2)`}g.fillRect(x,y,sz,sz);b.fillRect(x,y,sz,sz)}
  // Hairline cracks.
  for(let c=0;c<7;c++){let x=rand()*N,y=rand()*N,a=rand()*Math.PI*2,steps=40+rand()*90;let pts=[[x,y]];for(let k=0;k<steps;k++){a+=(rand()-.5)*.9;x+=Math.cos(a)*4;y+=Math.sin(a)*4;pts.push([x,y])}for(let [ctx,st,w] of [[g,'rgba(55,56,52,.32)',.9],[b,'rgba(20,20,20,.7)',1.2]])for(let ox of [-N,0,N])for(let oy of [-N,0,N]){ctx.strokeStyle=st;ctx.lineWidth=w;ctx.beginPath();pts.forEach(([px,py],k)=>k?ctx.lineTo(px+ox,py+oy):ctx.moveTo(px+ox,py+oy));ctx.stroke()}}
  // Saw-cut control joints at the tile edge.
  for(let [ctx,st,w] of [[g,'rgba(60,64,60,.35)',3],[b,'rgba(10,10,10,.9)',4]]){ctx.strokeStyle=st;ctx.lineWidth=w;ctx.strokeRect(0,0,N,N)}
  g.strokeStyle='rgba(255,255,255,.16)';g.lineWidth=2;g.strokeRect(4,4,N-8,N-8)}
 let aniso=Math.min(8,renderer.capabilities.getMaxAnisotropy());function tex(canvas,srgb){let t=new THREE.CanvasTexture(canvas);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeats,repeats);t.anisotropy=aniso;return t}
 return surfaceMapCache[key]={color:tex(col,true),bump:tex(bmp,false)}}
const concreteTexture=surfaceTexture('concrete'),groundTexture=surfaceTexture('concrete',1),grassTexture=surfaceTexture('grass',1);concrete.color.setHex(0xcfd0ca);concrete.map=concreteTexture;concrete.bumpMap=surfaceMaps('concrete').bump;concrete.bumpScale=2.2;concrete.roughness=.92;dark.roughness=.82;dark.bumpMap=surfaceMaps('concrete').bump;dark.bumpScale=1.4;metal.metalness=.88;metal.roughness=.3;
const parkGroundMats=[0xc9cbc5,0xc5c9bf,0xd3cabb].map(color=>new THREE.MeshStandardMaterial({color,map:groundTexture,bumpMap:surfaceMaps('concrete',1).bump,bumpScale:2.2,roughness:.94}));const parkGrassMats=[0x7f9a70,0x789468,0xa39572].map(color=>new THREE.MeshStandardMaterial({color,map:grassTexture,bumpMap:surfaceMaps('grass',1).bump,bumpScale:3,roughness:1}));
function skyTexture(type){const W=2048,H=1024;let c=document.createElement('canvas');c.width=W;c.height=H;let g=c.getContext('2d'),seed=301+type*97;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 let p=type===2?{zen:'#2e3f6e',mid:'#b9877f',hor:'#ffd09a',gnd:'#7d6655',sun:[1380,452],glow:'255,190,120',cloud:'255,214,180',shade:'150,110,120'}:type===1?{zen:'#4f7896',mid:'#9cb9c7',hor:'#e2e8e3',gnd:'#727d6c',sun:[1380,260],glow:'255,250,235',cloud:'250,252,252',shade:'160,172,182'}:{zen:'#2a62a8',mid:'#5f9fd8',hor:'#c3dcec',gnd:'#8d8d84',sun:[1380,200],glow:'255,250,232',cloud:'255,255,255',shade:'168,182,200'};
 let sky=g.createLinearGradient(0,0,0,H/2);sky.addColorStop(0,p.zen);sky.addColorStop(.62,p.mid);sky.addColorStop(1,p.hor);g.fillStyle=sky;g.fillRect(0,0,W,H/2);
 let low=g.createLinearGradient(0,H/2,0,H);low.addColorStop(0,p.hor);low.addColorStop(.06,p.gnd);low.addColorStop(1,p.gnd);g.fillStyle=low;g.fillRect(0,H/2,W,H/2);
 // Sun disc and atmospheric glow.
 let [sx,sy]=p.sun;for(let [r,a] of [[520,.22],[220,.35],[70,.7],[22,1]]){let gr=g.createRadialGradient(sx,sy,0,sx,sy,r);gr.addColorStop(0,`rgba(${p.glow},${a})`);gr.addColorStop(1,`rgba(${p.glow},0)`);g.fillStyle=gr;g.fillRect(sx-r,sy-r,r*2,r*2)}
 // Horizon haze.
 let haze=g.createLinearGradient(0,H/2-90,0,H/2+6);haze.addColorStop(0,'rgba(255,255,255,0)');haze.addColorStop(1,`rgba(${p.glow},.35)`);g.fillStyle=haze;g.fillRect(0,H/2-90,W,96);
 // Cumulus clouds built from many soft puffs with shaded bottoms; flatter and smaller toward the horizon.
 let clouds=type===1?46:type===2?30:34;for(let k=0;k<clouds;k++){let cx=rand()*W,cy=150+rand()*330,dist=(cy-150)/330,scale=1.25-dist*.8,wide=(110+rand()*170)*scale,puffs=10+Math.floor(rand()*12);
  for(let ox of [-W,0,W]){for(let q=0;q<puffs;q++){let px=cx+ox+(rand()-.5)*wide*1.6,py=cy-rand()*wide*.28*scale,r=(26+rand()*46)*scale;
    let sh=g.createRadialGradient(px,py+r*.35,0,px,py+r*.35,r*1.1);sh.addColorStop(0,`rgba(${p.shade},.22)`);sh.addColorStop(1,`rgba(${p.shade},0)`);g.fillStyle=sh;g.fillRect(px-r*1.2,py-r*.8,r*2.4,r*2.4);
    let lit=g.createRadialGradient(px,py-r*.2,0,px,py-r*.2,r);lit.addColorStop(0,`rgba(${p.cloud},${.55+rand()*.25})`);lit.addColorStop(.6,`rgba(${p.cloud},.25)`);lit.addColorStop(1,`rgba(${p.cloud},0)`);g.fillStyle=lit;g.fillRect(px-r,py-r*1.2,r*2,r*2)}}}
 let t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;return t}const skies=[skyTexture(0),skyTexture(1),skyTexture(2)];
// Light the scene with the sky itself so metal, paint and concrete pick up realistic reflections and bounce light.
const pmrem=new THREE.PMREMGenerator(renderer);const skyEnvs=skies.map(t=>pmrem.fromEquirectangular(t).texture);let spaceEnv=null;function spaceEnvironment(){return spaceEnv||(spaceEnv=pmrem.fromEquirectangular(spaceSky).texture)}
// A starfield and soft nebula surround the separate low-gravity run.
function spaceSkyTexture(){let c=document.createElement('canvas');c.width=2048;c.height=1024;let g=c.getContext('2d'),bg=g.createLinearGradient(0,0,0,1024);bg.addColorStop(0,'#050819');bg.addColorStop(.48,'#11143a');bg.addColorStop(1,'#04091b');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);for(let [x,y,r,color] of [[450,390,420,'rgba(78,49,162,.28)'],[1350,470,500,'rgba(17,122,159,.18)'],[1750,230,300,'rgba(116,32,139,.17)']]){let nebula=g.createRadialGradient(x,y,0,x,y,r);nebula.addColorStop(0,color);nebula.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=nebula;g.fillRect(x-r,y-r,r*2,r*2)}let seed=4049;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}for(let i=0;i<1600;i++){let x=rand()*2048,y=rand()*1024,r=rand()>.98?2.2:.35+rand()*.9;g.fillStyle='rgba(220,240,255,'+(.35+rand()*.65)+')';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}let t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;return t}const spaceSky=spaceSkyTexture();
function applySpaceSky(){scene.background=spaceSky;scene.environment=spaceEnvironment();scene.environmentIntensity=.45;scene.fog.color.setHex(0x090d25);scene.fog.near=260;scene.fog.far=720;camera.far=900;camera.updateProjectionMatrix();sun.color.setHex(0xb6eaff)}
function applySky(type){scene.environment=skyEnvs[type];scene.environmentIntensity=.6;scene.fog.near=140;scene.fog.far=420;camera.far=500;camera.updateProjectionMatrix();scene.background=skies[type];scene.fog.color.setHex(type===2?0xe3b996:type===1?0xd2dcd8:0xc0d8e8);sun.color.setHex(type===2?0xffd2a0:0xffefd5)}
// Curved meshes need world-scale UVs so their concrete texture stays consistent.
function addSurfaceUV(geometry){let pos=geometry.getAttribute('position'),uv=[];for(let i=0;i<pos.count;i++)uv.push(pos.getX(i)/8,pos.getZ(i)/8);geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))}
function capsule(w,h,d,x,y,z,m,parent){let mesh=new THREE.Mesh(new THREE.CapsuleGeometry(w/2,Math.max(.01,h-w),4,10),m);mesh.scale.z=d/w;mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}function oval(w,h,d,x,y,z,m,parent){let mesh=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),m);mesh.scale.set(w/2,h/2,d/2);mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh}
function box(w,h,d,x,y,z,m, parent=world){let o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function cyl(r,h,x,y,z,m,parent=world){let o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,20),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
// Graffiti is painted onto the actual sidewall mesh, so it stays inside each ramp's silhouette.
function makeGraffitiTexture(){let c=document.createElement('canvas');c.width=1024;c.height=256;let g=c.getContext('2d'),seed=8217;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}for(let i=0;i<180;i++){let x=rand()*1024,y=rand()*256,r=1+rand()*6;g.fillStyle=['#fb9971','#c8ef64','#75d5d1','#f0b8e2'][i%4];g.globalAlpha=.3+rand()*.55;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}g.globalAlpha=1;g.lineJoin='round';g.lineCap='round';function tag(text,x,y,color,scale){g.save();g.translate(x,y);g.transform(1,-.1,-.18,1,0,0);g.font='900 '+scale+'px system-ui,sans-serif';g.lineWidth=18;g.strokeStyle='#193d39';g.strokeText(text,0,0);g.lineWidth=8;g.strokeStyle='#f7f3d1';g.strokeText(text,0,0);g.fillStyle=color;g.fillText(text,0,0);g.restore()}tag('FLOW',38,135,'#b9ed6d',96);tag('SEND IT',480,155,'#fb8f75',78);g.strokeStyle='#78d9d5';g.lineWidth=9;g.beginPath();g.moveTo(58,178);g.bezierCurveTo(175,215,286,152,402,180);g.stroke();g.strokeStyle='#f6c1e5';g.lineWidth=7;g.beginPath();g.moveTo(548,190);g.quadraticCurveTo(700,227,930,175);g.stroke();for(let i=0;i<20;i++){let x=60+rand()*900,y=145+rand()*50;g.strokeStyle=['#b9ed6d','#fb8f75','#78d9d5'][i%3];g.lineWidth=2+rand()*5;g.beginPath();g.moveTo(x,y);g.lineTo(x,y+8+rand()*28);g.stroke()}let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}const graffitiTexture=makeGraffitiTexture();const graffitiMaterial=new THREE.MeshBasicMaterial({map:graffitiTexture,transparent:true,depthWrite:false,side:THREE.DoubleSide});
function rampSides(x,z,w,l,heightAt){
 const count=32,front=z-l/2,sideMaterial=new THREE.MeshStandardMaterial({color:0x45635b,side:THREE.DoubleSide});let maxHeight=0;for(let i=0;i<=count;i++)maxHeight=Math.max(maxHeight,heightAt(i/count));if(maxHeight<=0)return;
 for(let side of [-1,1]){let xx=x+side*w/2,points=[],uv=[],indices=[];for(let i=0;i<=count;i++){let t=i/count,zz=front+l*t,h=heightAt(t);points.push(xx,0,zz,xx,h,zz);uv.push(t,0,t,h/maxHeight)}for(let i=0;i<count;i++){let a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2)}let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();world.add(new THREE.Mesh(g,sideMaterial));let painted=new THREE.Mesh(g,graffitiMaterial);painted.position.x=side*.025;world.add(painted)}
}
function ramp(x,z,w,l,h,flip=false){ // rises toward negative z, or positive z
 const verts=new Float32Array([-w/2,0,-l/2, w/2,0,-l/2, -w/2,0,l/2, w/2,0,l/2, -w/2,h,flip?l/2:-l/2, w/2,h,flip?l/2:-l/2]);
 const idx=flip?[0,4,1,1,4,5,0,4,2,1,3,5,2,4,5,2,5,3]:[4,2,5,5,2,3,0,4,2,1,3,5,0,1,5,0,5,4];let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();addSurfaceUV(g);let o=new THREE.Mesh(g,concrete);o.position.set(x,0,z);o.castShadow=true;o.receiveShadow=true;world.add(o);surfaces.push((px,pz)=>Math.abs(px-x)<=w/2&&Math.abs(pz-z)<=l/2?h*(flip?(pz-(z-l/2))/l:((z+l/2)-pz)/l):0);rampSides(x,z,w,l,t=>h*(flip?t:1-t));
}
function curvedDrop(x,z,w,l,h,flip=false){
 const count=48,front=z-l/2;
 function strip(left,right,lift,material){let points=[],indices=[];for(let i=0;i<=count;i++){let t=i/count,y=dropHeight(flip?1-t:t,h)+lift,zz=front+l*t;points.push(left,y,zz,right,y,zz)}for(let i=0;i<count;i++){let a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3)}let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();addSurfaceUV(g);let mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;world.add(mesh)}
 strip(x-w/2,x+w/2,0,concrete);for(let edge of [-w/2+2,w/2-2])strip(x+edge-.13,x+edge+.13,.05,white);
 rampSides(x,z,w,l,t=>dropHeight(flip?1-t:t,h));
 surfaces.push((px,pz)=>Math.abs(px-x)<=w/2&&pz>=front&&pz<=front+l?dropHeight(flip?1-(pz-front)/l:(pz-front)/l,h):0);
}
function platform(x,z,w,l,h,m=concrete){box(w,h,l,x,h/2,z,m);surfaces.push((px,pz)=>Math.abs(px-x)<=w/2&&Math.abs(pz-z)<=l/2?h:0)}
// A raised, curved bowl with a bank up to its rim. The same height function
// drives both the visible mesh and the rider's contact with the transition.
function bowl(x,z,r,h){
 const bowlHeight=d=>h*Math.max(0,(d-4)/(r-4))**2;
 const rings=24,segments=64,positions=[],indices=[];
 for(let i=0;i<=rings;i++){let radius=r*i/rings;for(let j=0;j<=segments;j++){let a=j/segments*Math.PI*2;positions.push(x+radius*Math.cos(a),bowlHeight(radius),z+radius*Math.sin(a))}}
 for(let i=0;i<rings;i++)for(let j=0;j<segments;j++){let a=i*(segments+1)+j,b=a+1,c=a+segments+1,d=c+1;indices.push(a,b,c,b,d,c)}
 let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();addSurfaceUV(g);let mesh=new THREE.Mesh(g,concrete);mesh.receiveShadow=true;world.add(mesh);
 let rim=new THREE.Mesh(new THREE.TorusGeometry(r,.18,8,64),metal);rim.rotation.x=Math.PI/2;rim.position.set(x,h+.12,z);world.add(rim);
 // Outside wall communicates the bowl's raised edge without covering the interior.
 let wall=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,64,1,true),dark);wall.material.side=THREE.DoubleSide;wall.position.set(x,h/2,z);world.add(wall);
 surfaces.push((px,pz)=>{let d=Math.hypot(px-x,pz-z);return d<=r?bowlHeight(d):0});
}
function coping(x,y,z,length){let pipe=cyl(.18,length,x,y,z,metal);pipe.rotation.z=Math.PI/2}
const treeTrunk=mat(0x6f604b),treeLeaves=[mat(0x496e55),mat(0x547c5b),mat(0x64876a)],treeCrownGeometry=new THREE.ConeGeometry(1,1,10);function tree(x,z,scale=1){obstacles.push({x,z,w:.9*scale,d:.9*scale,h:4*scale});palm(x,z,scale*1.15)}
function rail(x,z,len,rot=0){rails.push({x,z,len,rot});obstacles.push({x,z,w:rot?len:.65,d:rot?.65:len,h:1.3,isRail:true});const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=rot;world.add(group);let railBar=cyl(.11,len,0,1.15,0,metal,group);railBar.rotation.x=Math.PI/2;for(let a of [-len/2+.5,len/2-.5])cyl(.09,1.1,0,.55,a,metal,group)}
// Curved rail geometry and grind physics follow the same S-shaped path.
function curvedRail(x,z,len,curve){let rail={x,z,len,curve};rails.push(rail);let points=[];for(let i=0;i<=48;i++){let p=railPoint(rail,-len/2+len*i/48);points.push(new THREE.Vector3(p.x,1.15,p.z))}let path=new THREE.CatmullRomCurve3(points);let mesh=new THREE.Mesh(new THREE.TubeGeometry(path,96,.13,8,false),metal);mesh.castShadow=true;world.add(mesh);for(let i of [0,12,24,36,48]){let p=points[i];cyl(.09,1.1,p.x,.55,p.z,metal)}for(let i=0;i<48;i++){let a=points[i],b=points[i+1];obstacles.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,w:Math.abs(a.x-b.x)+.25,d:Math.abs(a.z-b.z)+.25,h:1.3,isRail:true})}}
// The portal leads to a self-contained stunt line beyond the free-roam park.
function buildWaterfallPortal(){let glow=new THREE.MeshStandardMaterial({color:0x54e7fa,emissive:0x1686b3,emissiveIntensity:1.5,metalness:.35,roughness:.25}),portal=new THREE.Mesh(new THREE.TorusGeometry(4,.4,12,48),glow);portal.position.set(0,4.5,-68);world.add(portal);let field=new THREE.Mesh(new THREE.CircleGeometry(3.65,48),new THREE.MeshBasicMaterial({color:0x5dd9f4,transparent:true,opacity:.58,side:THREE.DoubleSide}));field.position.set(0,4.5,-68);world.add(field);let c=document.createElement('canvas');c.width=512;c.height=100;let g=c.getContext('2d');g.fillStyle='#143c4c';g.fillRect(0,0,512,100);g.fillStyle='#c9f7ff';g.font='bold 45px sans-serif';g.textAlign='center';g.fillText('WATERFALL PORTAL',256,66);let sign=new THREE.Mesh(new THREE.PlaneGeometry(12,2.3),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),side:THREE.DoubleSide}));sign.position.set(0,10,-68);world.add(sign)}
function buildWaterfallCourse(){const x=1000,water=new THREE.MeshStandardMaterial({color:0x135c9b,emissive:0x082c68,emissiveIntensity:.9,roughness:.28,metalness:.42,side:THREE.DoubleSide}),foam=new THREE.MeshBasicMaterial({color:0x7ff8ff}),track=new THREE.MeshStandardMaterial({color:0x465a9c,emissive:0x111b50,emissiveIntensity:.65,roughness:.32,metalness:.7,side:THREE.DoubleSide}),neon=new THREE.MeshBasicMaterial({color:0x7ff8ff}),violet=new THREE.MeshBasicMaterial({color:0xd684ff});box(36,.4,160,x,-.1,1285,track);
 // Large ringed worlds and glowing structures make the drop feel suspended in space.
 let planet=new THREE.Mesh(new THREE.SphereGeometry(30,32,24),new THREE.MeshStandardMaterial({color:0x3983a9,emissive:0x10223e,roughness:.7}));planet.position.set(x+110,135,60);world.add(planet);let planetRing=new THREE.Mesh(new THREE.TorusGeometry(44,.8,8,80),new THREE.MeshBasicMaterial({color:0x6de8f2}));planetRing.position.copy(planet.position);planetRing.rotation.set(1.1,.25,.4);world.add(planetRing);let moon=new THREE.Mesh(new THREE.SphereGeometry(19,24,16),new THREE.MeshStandardMaterial({color:0x9a548e,emissive:0x331544,roughness:.8}));moon.position.set(x-110,55,60);world.add(moon);
 for(let z=15;z<1210;z+=100)for(let side of [-1,1]){let beacon=new THREE.Mesh(new THREE.OctahedronGeometry(2.5,0),side<0?neon:violet);beacon.position.set(x+side*58,22+(z%200?12:0),z);world.add(beacon);let halo=new THREE.Mesh(new THREE.TorusGeometry(6,.18,6,32),side<0?neon:violet);halo.position.copy(beacon.position);halo.rotation.y=Math.PI/2;world.add(halo)}
let verts=[],idx=[],n=80;for(let i=0;i<=n;i++){let t=i/n,z=-100+160*t,y=130*(1-t)*(1-t);verts.push(x-12,y,z,x+12,y,z)}for(let i=0;i<n;i++){let a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();addSurfaceUV(geo);world.add(new THREE.Mesh(geo,water));for(let lane of [-9,-5,0,5,9]){let points=[];for(let i=0;i<=40;i++){let t=i/40;points.push(new THREE.Vector3(x+lane,130*(1-t)*(1-t)+.1,-100+160*t))}world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),80,.09,5,false),foam))}box(26,1,30,x,-.5,75,track);
 // A wide vertical circular track with visible rails on both edges.
 let loopVerts=[],loopIdx=[];for(let i=0;i<=96;i++){let a=i/96*Math.PI*2,z=90+18*Math.sin(a),y=18*(1-Math.cos(a));loopVerts.push(x-10,y,z,x+10,y,z)}for(let i=0;i<96;i++){let a=i*2;loopIdx.push(a,a+2,a+1,a+1,a+2,a+3)}let loopGeometry=new THREE.BufferGeometry();loopGeometry.setAttribute('position',new THREE.Float32BufferAttribute(loopVerts,3));loopGeometry.setIndex(loopIdx);loopGeometry.computeVertexNormals();addSurfaceUV(loopGeometry);world.add(new THREE.Mesh(loopGeometry,track));for(let side of [-10,10]){let pts=[];for(let i=0;i<=64;i++){let a=i/64*Math.PI*2;pts.push(new THREE.Vector3(x+side,18*(1-Math.cos(a))+.08,90+18*Math.sin(a)))}world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),128,.22,6,false),foam))}
 let rampVerts=[],rampIdx=[];for(let i=0;i<=40;i++){let t=i/40;rampVerts.push(x-12,30*t*t,90+45*t,x+12,30*t*t,90+45*t)}for(let i=0;i<40;i++){let a=i*2;rampIdx.push(a,a+2,a+1,a+1,a+2,a+3)}let rampGeo=new THREE.BufferGeometry();rampGeo.setAttribute('position',new THREE.Float32BufferAttribute(rampVerts,3));rampGeo.setIndex(rampIdx);rampGeo.computeVertexNormals();addSurfaceUV(rampGeo);world.add(new THREE.Mesh(rampGeo,track));for(let z=230;z<1210;z+=80)for(let side of [-1,1]){cyl(.35,22,x+side*42,11,z,track);box(4,.5,4,x+side*42,22,z,side<0?neon:violet)}}
// A separate springy arena floats in the same galaxy as the waterfall run.
function buildTrampolineArena(){let x=3000,frame=new THREE.MeshStandardMaterial({color:0x3b467a,metalness:.75,roughness:.3}),bed=new THREE.MeshStandardMaterial({color:0x1a2359,roughness:.9,side:THREE.DoubleSide}),glow=new THREE.MeshBasicMaterial({color:0x71efff}),pink=new THREE.MeshBasicMaterial({color:0xd789ff});
 // A connected five-by-five field gives every jump a safe surface to land on.
 box(200,.7,200,x,-.35,0,frame);let centers=[];for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)centers.push([x+dx*40,dz*40]);
 function instances(w,h,d,material,positions){let mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(w,h,d),material,positions.length),m=new THREE.Matrix4();positions.forEach(([px,py,pz],i)=>{m.makeTranslation(px,py,pz);mesh.setMatrixAt(i,m)});mesh.instanceMatrix.needsUpdate=true;world.add(mesh)}
 instances(39,.35,39,bed,centers.map(([cx,cz])=>[cx,-.175,cz]));let horizontal=[],vertical=[],cyanEdges=[],pinkEdges=[];for(let [cx,cz] of centers){for(let i=-3;i<=3;i++){horizontal.push([cx,.05,cz+i*5]);vertical.push([cx+i*5,.05,cz])}for(let side of [-1,1]){cyanEdges.push([cx,.12,cz+side*19.6]);pinkEdges.push([cx+side*19.6,.12,cz])}}instances(34,.04,.1,glow,horizontal);instances(.1,.04,34,glow,vertical);instances(40,.24,.8,glow,cyanEdges);instances(.8,.24,40,pink,pinkEdges);
 // The visible perimeter encloses the whole field rather than the first pad.
 for(let side of [-1,1]){box(200,.7,1,x,.35,side*100,glow);box(1,.7,200,x+side*100,.35,0,pink)}let p=new THREE.Mesh(new THREE.SphereGeometry(27,32,24),new THREE.MeshStandardMaterial({color:0x6351a2,emissive:0x20173b,roughness:.65}));p.position.set(x+65,52,165);world.add(p);let ring=new THREE.Mesh(new THREE.TorusGeometry(42,.65,8,80),glow);ring.position.copy(p.position);ring.rotation.set(1.15,.3,.3);world.add(ring);for(let side of [-1,1])for(let z of [-115,115]){let lamp=new THREE.Mesh(new THREE.OctahedronGeometry(2,0),side<0?glow:pink);lamp.position.set(x+side*115,10,z);world.add(lamp)}}
// An accessible ground-level loop in the park; its track and ride path match.
const PARK_LOOP_X=75,PARK_LOOP_Z=92,PARK_LOOP_RADIUS=20;
function buildParkLoop(){let vertices=[],indices=[],steps=96,loopMat=new THREE.MeshStandardMaterial({color:0x7d9f9a,roughness:.6,metalness:.2,side:THREE.DoubleSide}),trim=new THREE.MeshBasicMaterial({color:0xd5f67a});for(let i=0;i<=steps;i++){let a=i/steps*Math.PI*2,y=PARK_LOOP_RADIUS*(1-Math.cos(a)),z=PARK_LOOP_Z+PARK_LOOP_RADIUS*Math.sin(a);vertices.push(PARK_LOOP_X-9,y,z,PARK_LOOP_X+9,y,z)}for(let i=0;i<steps;i++){let a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3)}let geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();addSurfaceUV(geometry);world.add(new THREE.Mesh(geometry,loopMat));for(let side of [-9,9]){let points=[];for(let i=0;i<=64;i++){let a=i/64*Math.PI*2;points.push(new THREE.Vector3(PARK_LOOP_X+side,PARK_LOOP_RADIUS*(1-Math.cos(a))+.08,PARK_LOOP_Z+PARK_LOOP_RADIUS*Math.sin(a)))}world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),128,.25,6,false),trim))}for(let z of [PARK_LOOP_Z-12,PARK_LOOP_Z+12])box(12,.05,.6,PARK_LOOP_X,.1,z,pale)}
function beginParkLoop(direction){parkLoop={time:0,direction,pitch:0,x:THREE.MathUtils.clamp(pos.x,PARK_LOOP_X-7,PARK_LOOP_X+7),speed:Math.max(18,Math.abs(vel))};heading=direction>0?0:Math.PI;fakie=false;driftX=driftZ=0;showToast('LOOP-DE-LOOP! ↻')}
function updateParkLoop(dt){let loop=parkLoop;loop.time+=dt;let t=Math.min(loop.time/3.2,1),a=t*Math.PI*2;pos.set(loop.x,PARK_LOOP_RADIUS*(1-Math.cos(a)),PARK_LOOP_Z+loop.direction*PARK_LOOP_RADIUS*Math.sin(a));loop.pitch=-a;vel=loop.speed;air=false;vy=0;if(t>=1){pos.set(loop.x,0,PARK_LOOP_Z+loop.direction*4);heading=loop.direction>0?0:Math.PI;vel=loop.speed;fakie=false;parkLoop=null;loopCooldownUntil=performance.now()+2500;showToast('LOOP COMPLETE! ✳')}}
// Concrete-plaza features shared by every park: sunken kidney bowls, a full pipe, a dome,
// a vert wall, palm planters and railings. Sunken bowls cut real holes in the ground slab.
var parkPits=[],parkHoles=[],parkKeepPits=[];
const plazaRail=mat(0x9aa3a0,.4),palmTrunk=mat(0x8a7356),palmLeaf=new THREE.MeshStandardMaterial({color:0x3f6b3a,roughness:.9,side:THREE.DoubleSide}),planterGrass=mat(0x5c7a45);
function worldUVGrid(xs,zs,heightAt,material,yOffset=.075){let positions=[],uv=[],indices=[],nx=xs.length,nz=zs.length;for(let i=0;i<nz;i++)for(let j=0;j<nx;j++){let x=xs[j],z=zs[i];positions.push(x,heightAt(x,z)+yOffset,z);uv.push(x/8,z/8)}for(let i=0;i<nz-1;i++)for(let j=0;j<nx-1;j++){let a=i*nx+j,b=a+1,c=a+nx,d=c+1;indices.push(a,c,b,b,c,d)}let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();let mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;world.add(mesh);return mesh}
function range(a,b,step){let out=[];let n=Math.max(1,Math.ceil((b-a)/step));for(let i=0;i<=n;i++)out.push(a+(b-a)*i/n);return out}
// circles: [{x,z,r,depth,floor}] — each lobe has a flat floor and a smooth transition up to its lip.
function sunkenBowl(circles,keep=false){
 const lobe=(c,px,pz)=>{let d=Math.hypot(px-c.x,pz-c.z);if(d>=c.r)return 0;let flat=c.floor??c.r*.35;if(d<=flat)return -c.depth;let t=(d-flat)/(c.r-flat);return -c.depth*(1-t*t)};
 const heightAt=(px,pz)=>{let h=0;for(let c of circles)h=Math.min(h,lobe(c,px,pz));return h};
 parkPits.push(heightAt);if(keep)parkKeepPits.push({heightAt,depth:Math.max(...circles.map(c=>c.depth))});
 let x0=Math.min(...circles.map(c=>c.x-c.r))-1,x1=Math.max(...circles.map(c=>c.x+c.r))+1,z0=Math.min(...circles.map(c=>c.z-c.r))-1,z1=Math.max(...circles.map(c=>c.z+c.r))+1;
 parkHoles.push({x0,x1,z0,z1});worldUVGrid(range(x0,x1,.5),range(z0,z1,.5),heightAt,concrete);
 // Coping runs only along the outer lip, not across where lobes merge.
 for(let c of circles){let n=128,ok=[];for(let i=0;i<n;i++){let a=i/n*Math.PI*2,px=c.x+Math.cos(a)*c.r,pz=c.z+Math.sin(a)*c.r;ok.push(!circles.some(o=>o!==c&&Math.hypot(px-o.x,pz-o.z)<o.r-.2))}
  let start=ok.indexOf(false);if(start<0)start=0;let run=[];const flush=()=>{if(run.length>2){let pts=run.map(a=>new THREE.Vector3(c.x+Math.cos(a)*c.r,.2,c.z+Math.sin(a)*c.r));let tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,ok.every(Boolean)),pts.length*2,.16,6,ok.every(Boolean)),metal);tube.castShadow=true;world.add(tube)}run=[]};
  for(let k=0;k<=n;k++){let i=(start+k)%n;if(ok[i])run.push(i/n*Math.PI*2+(start+k>=n&&!ok.every(Boolean)?Math.PI*2:0));else flush()}flush()}
 return heightAt
}
// Subtract axis-aligned holes from a rectangle and fill the rest with boxes.
function slabWithHoles(size,y,h,material,uvScale){let half=size/2,holes=parkHoles.filter(r=>r.x1>-half&&r.x0<half);let xs=[...new Set([-half,half,...holes.flatMap(r=>[Math.max(-half,r.x0),Math.min(half,r.x1)])])].sort((a,b)=>a-b);
 for(let i=0;i<xs.length-1;i++){let a=xs[i],b=xs[i+1],mid=(a+b)/2,cuts=holes.filter(r=>r.x0<=mid&&r.x1>=mid).map(r=>[r.z0,r.z1]).sort((p,q)=>p[0]-q[0]),z=-half;
  const piece=(z0,z1)=>{if(z1-z0<.01)return;let o=box(b-a,h,z1-z0,mid,y,(z0+z1)/2,material);if(uvScale){let g=o.geometry,p=g.getAttribute('position'),uv=g.getAttribute('uv');for(let k=0;k<p.count;k++)uv.setXY(k,(p.getX(k)+mid)/uvScale,(p.getZ(k)+(z0+z1)/2)/uvScale);uv.needsUpdate=true}};
  for(let [c0,c1] of cuts){piece(z,Math.max(z,c0));z=Math.max(z,c1)}piece(z,half)}}
// A full pipe: ride along its floor and carve up the walls; the closed top is scenery.
function fullPipe(x,z,r,len){let shell=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,40,1,true),new THREE.MeshStandardMaterial({color:concrete.color,map:concreteTexture,roughness:.95,side:THREE.DoubleSide}));shell.rotation.x=Math.PI/2;shell.position.set(x,r,z);shell.castShadow=true;shell.receiveShadow=true;world.add(shell);
 for(let end of [-1,1]){let lip=new THREE.Mesh(new THREE.TorusGeometry(r,.2,8,40),metal);lip.position.set(x,r,z+end*len/2);world.add(lip)}
 let cap=r*.86;surfaces.push((px,pz)=>{if(Math.abs(pz-z)>len/2)return 0;let dx=Math.min(Math.abs(px-x),cap);return Math.abs(px-x)<r?r-Math.sqrt(r*r-dx*dx):0});
 for(let side of [-1,1])obstacles.push({x:x+side*(r+.25),z,w:.5,d:len,h:r*2+1})}
// A smooth concrete dome you can roll up and over.
function dome(x,z,r,h){let pts=[];for(let i=0;i<=24;i++){let d=r*i/24;pts.push(new THREE.Vector2(d,h*(.5+.5*Math.cos(Math.PI*d/r))))}pts.reverse();let g=new THREE.LatheGeometry(pts,48);addSurfaceUV(g);let m=new THREE.Mesh(g,concrete);m.position.set(x,.07,z);m.castShadow=true;m.receiveShadow=true;world.add(m);surfaces.push((px,pz)=>{let d=Math.hypot(px-x,pz-z);return d<r?h*(.5+.5*Math.cos(Math.PI*d/r)):0})}
const vertWalls=[];
// A tall vert wall: a big transition up to a deck, with a fin wall standing behind it.
function vertWall(x,z,w,h){vertWalls.push({x,w,h,lip:z-6});curvedDrop(x,z,w,12,h);platform(x,z-8,w,4,h,concrete);coping(x,h+.16,z-6,w);box(w,5,1,x,h+2.5,z-9.6,concrete);obstacles.push({x,z:z-9.6,w,d:1,h:h+5})}
function railing(x0,z0,x1,z1){let len=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(len/2.5)),g=new THREE.Group();g.position.set(x0,0,z0);g.rotation.y=Math.atan2(x1-x0,z1-z0);world.add(g);for(let i=0;i<=n;i++)cyl(.06,1.1,0,.55,len*i/n,plazaRail,g);for(let y of [1.1,.6]){let bar=cyl(.05,len,0,y,len/2,plazaRail,g);bar.rotation.x=Math.PI/2}}
function palm(x,z,scale=1){let trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22*scale,.36*scale,7*scale,8),palmTrunk);trunk.position.set(x,3.5*scale,z);trunk.rotation.z=(Math.sin(x*3.1+z)*.12);trunk.castShadow=true;world.add(trunk);let top=new THREE.Vector3(x-Math.sin(trunk.rotation.z)*3.5*scale,7*scale,z);
 for(let i=0;i<9;i++){let a=i/9*Math.PI*2,leaf=new THREE.Mesh(new THREE.PlaneGeometry(.9*scale,4.2*scale),palmLeaf),pivot=new THREE.Group();pivot.position.copy(top);pivot.rotation.y=a;world.add(pivot);leaf.position.set(0,0,2*scale);leaf.rotation.x=-Math.PI/2+.55;leaf.castShadow=true;pivot.add(leaf)}}
function palmPlanter(x,z,r=3.2,count=2){cyl(r,.55,x,.28,z,concrete);cyl(r-.25,.05,x,.57,z,planterGrass);obstacles.push({x,z,w:r*1.6,d:r*1.6,h:.55});for(let i=0;i<count;i++){let a=i/count*Math.PI*2+x;palm(x+Math.cos(a)*r*.4*(count>1?1:0),z+Math.sin(a)*r*.4*(count>1?1:0),.9+((i*7+Math.abs(x))%3)*.1)}}
// Mini bowls hold you in: riding up the wall carves you back down. Only a jump gets you out.
function keepBowlAt(x,z){if(destination)return null;for(let p of parkKeepPits)if(p.heightAt(x,z)<-.05)return p;return null}
function bowlWallBounce(oldX,oldZ){let p=keepBowlAt(oldX,oldZ);if(!p||p.heightAt(pos.x,pos.z)<-.6)return false;pos.x=oldX;pos.z=oldZ;let e=.3,gx=p.heightAt(oldX+e,oldZ)-p.heightAt(oldX-e,oldZ),gz=p.heightAt(oldX,oldZ+e)-p.heightAt(oldX,oldZ-e),len=Math.hypot(gx,gz);if(len<1e-6)return true;gx/=len;gz/=len;let vx=Math.sin(heading)*vel+driftX,vz=Math.cos(heading)*vel+driftZ,out=vx*gx+vz*gz;if(out<=0)return true;vx-=2*out*gx;vz-=2*out*gz;let speed=Math.hypot(vx,vz)*.85;heading=Math.atan2(vx,vz)+(fakie?Math.PI:0);vel=fakie?-speed:speed;driftX=0;driftZ=0;return true}
function buildPlaza(){
 // Central kidney bowl and a deep pool off the main drop line.
 sunkenBowl([{x:-70,z:10,r:12,depth:5.5},{x:-53,z:20,r:10,depth:4.5}]);
 railing(-84,-4,-60,-4);railing(-84,-4,-84,22);
 sunkenBowl([{x:-30,z:-90,r:12,depth:4.5},{x:-17,z:-97,r:9,depth:4}],true);
 fullPipe(90,-60,5.5,22);
 dome(36,-70,7.5,5.5);dome(-30,35,5.5,2.4);
 vertWall(-75,-100,14,9);
 // Each outer district gets its own little pool and a palm planter.
 for(let x of [-135,135])for(let z of [-135,0,135]){sunkenBowl([{x:x+10,z:z+30,r:12,depth:4.5},{x:x+16,z:z+40,r:9,depth:4}],true);palmPlanter(x-50,z+30,3,2)}
 for(let [x,z] of [[-40,-15],[25,-90],[-95,30],[55,60],[-45,58],[100,-20],[-110,-60],[30,100]])palmPlanter(x,z,3,2);
 for(let s of [-1,1]){railing(-190,s*196,190,s*196);railing(s*196,-190,s*196,190)}
}
const BIG_DROP_HEIGHT=16,BIG_LAUNCH_HEIGHT=15;
function buildPark(type){world.clear();surfaces=[];obstacles=[];rails=[];specialCourse=null;parkLoop=null;parkPits=[];parkHoles=[];parkKeepPits=[];buildPlaza();slabWithHoles(460,-.25,.4,parkGrassMats[type],11);slabWithHoles(410,0,.15,parkGroundMats[type],8.5);
 // the main central landmark
 platform(0,-48,28,20,BIG_DROP_HEIGHT,dark); curvedDrop(0,-23,28,30,BIG_DROP_HEIGHT); coping(0,BIG_DROP_HEIGHT+.16,-38,28); box(30,.35,1,0,BIG_DROP_HEIGHT,-57,orange);for(let x of [-15,15]){box(.35,1,20,x,BIG_DROP_HEIGHT+.5,-48,white);box(.5,BIG_DROP_HEIGHT+1,.5,x,(BIG_DROP_HEIGHT+1)/2,-57,orange);obstacles.push({x,z:-48,w:.5,d:20,h:BIG_DROP_HEIGHT+1});obstacles.push({x,z:-57,w:.6,d:.6,h:BIG_DROP_HEIGHT+1})}
 // Purpose-built lines: a roll-in to a tabletop, and a mini-ramp with opposing transitions.
 {
   // A curved bowl at the left edge, reached by riding up its bank.
   bowl(-65,-52,20,8.5);ramp(-65,-25,16,14,8.5);
   // A spine is two opposed transitions meeting at a coped ridge.
   curvedDrop(64,-35,18,24,7.5,true);curvedDrop(64,-11,18,24,7.5);coping(64,7.65,-23,18);
   // A large curved launch and landing, directly in line with the big drop.
   curvedDrop(0,20,26,34,BIG_LAUNCH_HEIGHT,true);platform(0,41,26,8,BIG_LAUNCH_HEIGHT,dark);curvedDrop(0,62,26,34,BIG_LAUNCH_HEIGHT);coping(0,BIG_LAUNCH_HEIGHT+.15,37,26);
   // A taller bank-to-bank jump.
   ramp(42,6,24,18,8,true);platform(42,18,24,6,8,dark);ramp(42,30,24,18,8);
   buildParkLoop();
   curvedRail(-25,80,24,4);curvedRail(110,75,24,5);curvedRail(-100,-105,24,4);
   rail(-80,50,14);rail(22,48,12,Math.PI/2);
 }
 // Outer riding districts keep the main landmark recognizable while giving more space to explore.
 for(let x of [-135,135])for(let z of [-135,0,135]){
   curvedDrop(x,z-14,18,16,9,true);curvedDrop(x,z+2,18,16,9);coping(x,9.15,z-6,18);
   ramp(x-29,z+18,15,14,7,true);platform(x-29,z+28,15,6,7,dark);ramp(x-29,z+38,15,14,7);
   rail(x+29,z+12,18);rail(x+25,z-35,16,Math.PI/2);
 }
 for(let q=-180;q<=180;q+=30){tree(q,-205,1);tree(q,205,1);tree(-205,q,1);tree(205,q,1)}
 buildWaterfallPortal();buildWaterfallCourse();buildTrampolineArena();
 // landmark sign
 box(19,3,.5,0,BIG_DROP_HEIGHT+4,-57,dark); // large high-contrast text using canvas texture
 const c=document.createElement('canvas');c.width=1024;c.height=160;let ctx=c.getContext('2d');ctx.fillStyle='#344f46';ctx.fillRect(0,0,1024,160);ctx.fillStyle='#e0fa85';ctx.font='bold 100px sans-serif';ctx.textAlign='center';ctx.fillText(type===0?'THE BIG DROP':type===1?'PINE RIDGE':'SUNSET PLAZA',512,115);let sign=new THREE.Mesh(new THREE.PlaneGeometry(18,2.8),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),side:THREE.DoubleSide}));sign.position.set(0,BIG_DROP_HEIGHT+4,-56.7);world.add(sign);
 if(type===1){for(let i=0;i<12;i++)tree(-75+(i%6)*30,-73+Math.floor(i/6)*145,.7)}npcRiders=[];for(let [i,r] of rails.filter(r=>Math.abs(r.x)<90&&Math.abs(r.z)<100).slice(0,3).entries())createGrinder(world,r,i*1.7,i%2?0xe88a9c:0x65bfdb);applySky(type)
}
const barMat=mat(0x81978b,.55),gripMat=mat(0x233d37),wheelMat=mat(0x233d37),hubMat=mat(0xe2e5ce),scooterHubMat=mat(0xe2e5ce),shirtMat=mat(0x315b55),pantsMat=mat(0x263d3a),shoeMat=mat(0x233d37),skinMat=mat(0xe7ba94),helmetMat=mat(0xe99859);
const rider=new THREE.Group();rider.rotation.order='YXZ';scene.add(rider);const bryPivot=new THREE.Group();bryPivot.position.set(0,2.6,1);rider.add(bryPivot);const scooter=new THREE.Group();scooter.position.set(0,-2.6,-1);bryPivot.add(scooter);const deckPivot=new THREE.Group();deckPivot.position.z=1.05;scooter.add(deckPivot);const scooterDeck=box(1.1,.18,2.7,0,.47,-1.05,deckMat,deckPivot);const gripTapeMat=mat(0x233d37);const gripTape=box(.91,.03,2.35,0,.575,-1.05,gripTapeMat,deckPivot);const brake=box(.6,.1,.42,0,.79,-2.05,gripTapeMat,deckPivot);brake.rotation.x=-.25;for(let [z,parent] of [[-2.1,deckPivot],[1.05,scooter]]){let w=cyl(.38,.24,0,.4,z,wheelMat,parent);w.rotation.z=Math.PI/2;let hub=cyl(.14,.27,0,.4,z,scooterHubMat,parent);hub.rotation.z=Math.PI/2}const bars=new THREE.Group();bars.position.set(0,.55,1);scooter.add(bars);let stem=cyl(.08,2.4,0,1.2,0,barMat,bars);stem.rotation.x=-.18;const handlebar=new THREE.Group();handlebar.position.set(0,2.4,-.22);bars.add(handlebar);const clamp=cyl(.18,.23,0,.17,0,barMat,bars);const forkLeft=box(.1,.7,.14,-.15,-.02,.05,barMat,bars);const forkRight=box(.1,.7,.14,.15,-.02,.05,barMat,bars);function setBarStyle(style){for(let part of handlebar.children)part.geometry.dispose();handlebar.clear();let width=style===1?1.85:style===2?1.55:style===3?1.65:style===4?1.7:1.35;let crossbar=cyl(.065,width,0,0,0,barMat,handlebar);crossbar.rotation.z=Math.PI/2;if(style===2){for(let side of [-1,1])box(.12,.45,.12,side*(width/2-.12),.22,0,barMat,handlebar);box(width-.3,.1,.1,0,.34,0,barMat,handlebar)}if(style===3||style===4){for(let side of [-1,1])tube(handlebar,[0,-.55,0],[side*(width*.38),-.03,0],.055,barMat);if(style===4)box(width*.58,.09,.09,0,-.22,0,barMat,handlebar)}let y=style===2 ? .45 : 0;for(let side of [-1,1]){let grip=cyl(.095,.28,side*(width/2-.1),y,0,gripMat,handlebar);grip.rotation.z=Math.PI/2}}
// Sticker images stay on this device and move with the scooter during tricks.
const stickerSlots={top:{label:'Deck top',parent:deckPivot,size:[.66,.66],position:[0,.601,-1.05],rotation:[-Math.PI/2,0,0]},side:{label:'Deck side',parent:deckPivot,size:[1,.15],position:[.557,.47,-1.05],rotation:[0,Math.PI/2,0]},stem:{label:'Handlebar stem',parent:bars,size:[.22,1.35],position:[0,1.25,.12],rotation:[-.18,0,0]}};const stickerMeshes={},stickerLoads={top:0,side:0,stem:0};let stickerImages={top:'',side:'',stem:''},stickerSlot='top',stickerNotice='';try{let saved=JSON.parse(localStorage.getItem('scooterStickers')||'{}');for(let slot of Object.keys(stickerSlots))if(typeof saved[slot]==='string'&&saved[slot].startsWith('data:image/png;base64,')&&saved[slot].length<600000)stickerImages[slot]=saved[slot]}catch{};for(let [slot,info] of Object.entries(stickerSlots)){let mesh=new THREE.Mesh(new THREE.PlaneGeometry(...info.size),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide}));mesh.position.set(...info.position);mesh.rotation.set(...info.rotation);mesh.visible=false;info.parent.add(mesh);stickerMeshes[slot]=mesh}
function renderSticker(slot){let mesh=stickerMeshes[slot],data=stickerImages[slot],generation=++stickerLoads[slot];if(!data){mesh.visible=false;if(mesh.material.map){mesh.material.map.dispose();mesh.material.map=null}return}let image=new Image();image.onload=()=>{if(generation!==stickerLoads[slot])return;
// Older text stickers were square and horizontal; rotate only the recognizable text design.
if(slot==='stem'&&image.width===256&&image.height===256){let probe=document.createElement('canvas');probe.width=256;probe.height=256;let pctx=probe.getContext('2d');pctx.drawImage(image,0,0);let pixel=pctx.getImageData(20,128,1,1).data,corner=pctx.getImageData(0,0,1,1).data;if(pixel[0]===224&&pixel[1]===246&&pixel[2]===139&&pixel[3]===255&&corner[3]===0){let portrait=document.createElement('canvas');portrait.width=160;portrait.height=1024;let ctx=portrait.getContext('2d');ctx.fillStyle='#e0f68b';ctx.beginPath();ctx.roundRect(8,12,144,1000,20);ctx.fill();ctx.translate(80,512);ctx.rotate(Math.PI/2);ctx.drawImage(image,20,91,216,74,-460,-70,920,140);let updated=portrait.toDataURL('image/png');stickerImages.stem=updated;try{localStorage.setItem('scooterStickers',JSON.stringify(stickerImages))}catch{}renderSticker(slot);return}}
if(slot==='stem'){let isText=image.width===160&&image.height===1024;mesh.scale.set(isText?1:.18/.22,isText?1:.5/1.35,1)}if(mesh.material.map)mesh.material.map.dispose();let texture=new THREE.Texture(image);texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;mesh.material.map=texture;mesh.material.needsUpdate=true;mesh.visible=true};image.onerror=()=>{if(generation===stickerLoads[slot])mesh.visible=false};image.src=data}function storeSticker(slot,data){let next={...stickerImages,[slot]:data};try{localStorage.setItem('scooterStickers',JSON.stringify(next))}catch{stickerNotice='Could not save this sticker on this device. Try a smaller image or free browser storage.';if(drawer==='setup')displayDrawer('setup');return}stickerImages=next;stickerNotice=data?'Sticker saved on this device.':'Sticker removed.';renderSticker(slot);if(drawer==='setup')displayDrawer('setup')}for(let slot of Object.keys(stickerSlots))renderSticker(slot);
function stickerCanvas(){let canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;return canvas}function makeSticker(symbol){let canvas=stickerCanvas(),ctx=canvas.getContext('2d');ctx.fillStyle='#fffbea';ctx.beginPath();ctx.arc(128,128,116,0,Math.PI*2);ctx.fill();ctx.lineWidth=8;ctx.strokeStyle='#213c37';ctx.stroke();ctx.fillStyle=symbol==='✦'?'#e48638':symbol==='⚡'?'#a9ca33':symbol==='♥'?'#eb6c80':'#357b88';ctx.font='bold 156px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(symbol,128,138);return canvas.toDataURL('image/png')}function textSticker(value,slot){let canvas=stickerCanvas();if(slot==='stem'){canvas.width=160;canvas.height=1024}let ctx=canvas.getContext('2d');ctx.fillStyle='#e0f68b';ctx.beginPath();if(slot==='stem')ctx.roundRect(8,12,144,1000,20);else ctx.roundRect(12,65,232,126,24);ctx.fill();ctx.lineWidth=7;ctx.strokeStyle='#24443b';ctx.stroke();ctx.fillStyle='#24443b';ctx.textAlign='center';ctx.textBaseline='middle';if(slot==='stem'){let letters=Array.from(value),step=900/letters.length,size=Math.min(120,step*.82);ctx.font='bold '+size+'px sans-serif';for(let i=0;i<letters.length;i++)ctx.fillText(letters[i],80,62+step*(i+.5),128)}else{ctx.font='bold 42px sans-serif';ctx.fillText(value,128,128,210)}return canvas.toDataURL('image/png')}
function stickerOptions(c){let heading=document.createElement('div');heading.className='section-label';heading.textContent='SCOOTER STICKERS';c.appendChild(heading);let note=document.createElement('p');note.className='binding-note';note.textContent='Choose a spot, then pick a sticker, write one, or add an image from your device. Stickers are saved in this browser.';c.appendChild(note);let spots=document.createElement('div');spots.className='shape-options';for(let [id,info] of Object.entries(stickerSlots)){let b=document.createElement('button');b.className='binding'+(id===stickerSlot?' selected':'');b.textContent=info.label+(stickerImages[id]?' ✓':'');b.setAttribute('aria-pressed',String(id===stickerSlot));b.onclick=()=>{stickerSlot=id;stickerNotice='';displayDrawer('setup')};spots.appendChild(b)}c.appendChild(spots);let choices=document.createElement('div');choices.className='shape-options';for(let [label,symbol] of [['Star','✦'],['Lightning','⚡'],['Heart','♥'],['Smiley','☺']]){let b=document.createElement('button');b.className='binding';b.textContent=symbol+' '+label;b.setAttribute('aria-label','Apply '+label+' sticker');b.onclick=()=>storeSticker(stickerSlot,makeSticker(symbol));choices.appendChild(b)}c.appendChild(choices);let form=document.createElement('form');form.className='sticker-form';let input=document.createElement('input');input.type='text';input.maxLength=14;input.placeholder='Your sticker text';input.setAttribute('aria-label','Sticker text');let add=document.createElement('button');add.type='submit';add.className='binding';add.textContent='ADD TEXT';form.append(input,add);form.onsubmit=e=>{e.preventDefault();let value=input.value.trim();if(value)storeSticker(stickerSlot,textSticker(value,stickerSlot))};c.appendChild(form);let uploadLabel=document.createElement('label');uploadLabel.className='sticker-upload';uploadLabel.textContent='ADD YOUR OWN IMAGE';let upload=document.createElement('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp';upload.setAttribute('aria-label','Choose sticker image');upload.onchange=()=>{let file=upload.files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024){stickerNotice='Choose a PNG, JPEG or WebP image under 8 MB.';displayDrawer('setup');return}let target=stickerSlot,url=URL.createObjectURL(file),image=new Image();image.onload=()=>{let canvas=stickerCanvas(),ctx=canvas.getContext('2d'),scale=Math.min(256/image.width,256/image.height),w=image.width*scale,h=image.height*scale;ctx.drawImage(image,(256-w)/2,(256-h)/2,w,h);URL.revokeObjectURL(url);storeSticker(target,canvas.toDataURL('image/png'))};image.onerror=()=>{URL.revokeObjectURL(url);stickerNotice='That image could not be opened. Try another PNG, JPEG or WebP.';displayDrawer('setup')};image.src=url};uploadLabel.appendChild(upload);c.appendChild(uploadLabel);let remove=document.createElement('button');remove.className='binding';remove.textContent='REMOVE STICKER';remove.disabled=!stickerImages[stickerSlot];remove.onclick=()=>storeSticker(stickerSlot,'');c.appendChild(remove);if(stickerNotice){let status=document.createElement('p');status.className='binding-note sticker-status';status.setAttribute('role','status');status.textContent=stickerNotice;c.appendChild(status)}}
// The bike and board share the rider and park physics, but have independent trick pivots.
const bike=new THREE.Group();bike.position.set(0,-2.6,-1);bryPivot.add(bike);
function tube(parent,a,b,r,material){let start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);let m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),8),material);m.position.copy(start).add(end).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());parent.add(m);return m}
function bikeWheel(parent,z,y=.78){let tire=new THREE.Mesh(new THREE.TorusGeometry(.67,.11,8,28),wheelMat);tire.position.set(0,y,z);tire.rotation.y=Math.PI/2;parent.add(tire);let hub=cyl(.13,.22,0,y,z,hubMat,parent);hub.rotation.z=Math.PI/2;for(let i=0;i<6;i++){let a=i*Math.PI/3;tube(parent,[0,y,z],[0,y+.6*Math.cos(a),z+.6*Math.sin(a)],.025,hubMat)}}
const bikeFrame=new THREE.Group();bikeFrame.position.set(0,1.5,1.05);bike.add(bikeFrame);bikeWheel(bikeFrame,-2.65,-.72);for(let [a,b] of [[[0,-.72,-2.65],[0,-.72,-1.25]],[[0,-.72,-2.65],[0,.25,-1.7]],[[0,.25,-1.7],[0,-.72,-1.25]],[[0,.25,-1.7],[0,.25,0]],[[0,.25,0],[0,-.72,-1.25]]])tube(bikeFrame,a,b,.09,deckMat);box(.6,.14,.5,0,.42,-1.7,gripMat,bikeFrame);box(.9,.1,.25,0,-.72,-1.25,barMat,bikeFrame);
const bikeBars=new THREE.Group();bikeBars.position.set(0,1.75,1.05);bike.add(bikeBars);bikeWheel(bikeBars,.5,-.97);tube(bikeBars,[0,-.97,.5],[0,0,0],.09,barMat);tube(bikeBars,[0,0,0],[0,.7,-.2],.08,barMat);box(1.6,.12,.12,0,.7,-.2,barMat,bikeBars);for(let side of [-1,1])box(.3,.17,.17,side*.7,.7,-.2,gripMat,bikeBars);
const board=new THREE.Group();board.position.set(0,-2.6,-1);bryPivot.add(board);const boardDeck=new THREE.Group();board.add(boardDeck);box(.9,.16,2.3,0,.48,0,deckMat,boardDeck);for(let side of [-1,1]){let tip=box(.9,.16,.45,0,.54,side*1.3,deckMat,boardDeck);tip.rotation.x=side*.25}for(let x of [-.51,.51])for(let z of [-.8,.8]){let w=cyl(.21,.18,x,.25,z,wheelMat,boardDeck);w.rotation.z=Math.PI/2;let h=cyl(.075,.19,x,.25,z,hubMat,boardDeck);h.rotation.z=Math.PI/2}
// The torso, legs and head pivot at the shoulders for Superman; arms stay on the bars.
const performer=new THREE.Group();rider.add(performer);const person=new THREE.Group();person.position.set(0,2.65,.2);performer.add(person);
capsule(.58,1.4,.55,0,2.15,-.27,shirtMat,person);capsule(.25,.95,.25,-.12,1.13,.24,pantsMat,person);capsule(.25,.95,.25,.12,1.13,-.56,pantsMat,person);
// Join the angled legs to the hips so the sideways scooter stance stays connected.
for(let [x,hipZ,kneeZ] of [[-.12,-.17,.24],[.12,-.32,-.56]]){tube(person,[x,1.64,hipZ],[x,1.14,kneeZ],.125,pantsMat);let hip=new THREE.Mesh(new THREE.SphereGeometry(.125,12,8),pantsMat);hip.position.set(x,1.64,hipZ);hip.castShadow=true;person.add(hip)}let frontFoot=oval(.48,.22,.7,-.12,.65,.26,shoeMat,person);frontFoot.rotation.y=.65;let rearFoot=oval(.48,.22,.7,.12,.65,-.56,shoeMat,person);rearFoot.rotation.y=.65;const leftArm=capsule(.24,1,.24,-.47,2.2,.15,shirtMat,performer);leftArm.rotation.x=-.8;const rightArm=new THREE.Group();rightArm.position.set(.42,2.65,-.1);performer.add(rightArm);capsule(.24,1,.24,0,-.45,0,shirtMat,rightArm);let hand=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),skinMat);hand.position.set(0,-.95,0);rightArm.add(hand);rightArm.rotation.x=-.8;let head=new THREE.Mesh(new THREE.SphereGeometry(.42,16,12),skinMat);head.position.set(0,3.15,-.25);person.add(head);let helmet=new THREE.Mesh(new THREE.SphereGeometry(.46,16,12,0,Math.PI*2,0,Math.PI/2),helmetMat);helmet.position.set(0,3.22,-.25);person.add(helmet);let helmetRim=new THREE.Mesh(new THREE.TorusGeometry(.445,.025,8,24),helmetMat);helmetRim.rotation.x=Math.PI/2;helmetRim.position.set(0,3.22,-.25);person.add(helmetRim);for(let side of [-1,1])tube(person,[side*.37,3.19,-.2],[side*.22,2.86,-.04],.025,wheel);
// During handlebar tricks, articulated arms reach the moving grips.
const gripArms=new THREE.Group();rider.add(gripArms);gripArms.visible=false;const gripArmParts=[];for(let side of [-1,1]){let upper=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,1,10),shirtMat),lower=new THREE.Mesh(new THREE.CylinderGeometry(.105,.105,1,10),shirtMat),palm=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),skinMat);gripArms.add(upper,lower,palm);gripArmParts.push({side,upper,lower,palm})}function positionArmSegment(mesh,a,b){let d=new THREE.Vector3().subVectors(b,a);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.scale.set(1,d.length(),1);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())}function updateGripArms(){let holding=rideMode==='scooter'&&trickAnim&&['bry','buttercup','buttercupKickBri','barspin','dpadDown','quintKickless'].includes(trickAnim.kind);gripArms.visible=!!holding;leftArm.visible=!holding;rightArm.visible=!holding;if(!holding)return;rider.updateMatrixWorld(true);let width=look.barStyle===1?1.85:look.barStyle===2?1.55:look.barStyle===3?1.65:look.barStyle===4?1.7:1.35,gripY=look.barStyle===2?.45:0;for(let part of gripArmParts){let shoulder=performer.localToWorld(new THREE.Vector3(part.side*.42,2.65,-.1));rider.worldToLocal(shoulder);let target=handlebar.localToWorld(new THREE.Vector3(part.side*(width/2-.1),gripY,0));rider.worldToLocal(target);if(trickAnim.kind==='quintKickless'&&part.side===1){let t=visualTrickProgress(Math.min(trickAnim.time/trickAnim.duration,1)),reach=Math.min(THREE.MathUtils.clamp((t-.08)/.2,0,1),THREE.MathUtils.clamp((.6-t)/.22,0,1));let deckTarget=deckPivot.localToWorld(new THREE.Vector3(.4,.6,-1));rider.worldToLocal(deckTarget);target.lerp(deckTarget,reach)}let elbow=shoulder.clone().lerp(target,.52);elbow.y-=.2;elbow.x+=part.side*.1;positionArmSegment(part.upper,shoulder,elbow);positionArmSegment(part.lower,elbow,target);part.palm.position.copy(target)}}
// An optional hairstyle moves with the same expressive rider and helmet.
const hairMat=mat(0x493027);const girlHair=new THREE.Group();girlHair.position.set(0,3.02,-.58);person.add(girlHair);oval(.63,.48,.17,0,0,0,hairMat,girlHair);capsule(.28,.76,.24,0,-.45,-.08,hairMat,girlHair);for(let side of [-1,1])capsule(.12,.43,.22,side*.33,-.12,.09,hairMat,girlHair);const hairColors=[['Dark brown',0x493027],['Black',0x252425],['Blonde',0xd8b674],['Auburn',0xa05438]];let riderAppearance={rider:'original',hair:0};try{let saved=JSON.parse(localStorage.getItem('scooterRiderAppearance')||'{}');if(['original','girl'].includes(saved.rider))riderAppearance.rider=saved.rider;if(Number.isInteger(saved.hair)&&saved.hair>=0&&saved.hair<hairColors.length)riderAppearance.hair=saved.hair}catch{}function applyRiderAppearance(){girlHair.visible=riderAppearance.rider==='girl';hairMat.color.setHex(hairColors[riderAppearance.hair][1])}function saveRiderAppearance(){try{localStorage.setItem('scooterRiderAppearance',JSON.stringify(riderAppearance))}catch{}saveActiveProfile()}applyRiderAppearance();
// Wardrobe details follow the rider through every trick and expression.
const clothesAccent=mat(0xe9e4d3),hoodieDetails=new THREE.Group(),jacketDetails=new THREE.Group();person.add(hoodieDetails,jacketDetails);box(.54,.18,.58,0,2.82,-.27,shirtMat,hoodieDetails);box(.36,.3,.045,0,1.98,.035,shirtMat,hoodieDetails);box(.035,1.2,.035,0,2.15,.025,clothesAccent,jacketDetails);for(let side of [-1,1])box(.17,.055,.035,side*.19,2.42,.025,clothesAccent,jacketDetails);
// Wearable wings and clothing details live on the rider, so they follow every pose.
// A bright studio reflection gives metal recognizable highlights in every park.
const wingStudioCanvas=document.createElement('canvas');wingStudioCanvas.width=512;wingStudioCanvas.height=256;const wingStudioCtx=wingStudioCanvas.getContext('2d');let wingGradient=wingStudioCtx.createLinearGradient(0,0,0,256);for(let [stop,color] of [[0,'#f7fbff'],[.22,'#a6c3d8'],[.42,'#f7fbff'],[.5,'#536b80'],[.56,'#e7f1f7'],[.72,'#738b9d'],[1,'#eaf4ff']])wingGradient.addColorStop(stop,color);wingStudioCtx.fillStyle=wingGradient;wingStudioCtx.fillRect(0,0,512,256);for(let x of [55,170,310,430]){wingStudioCtx.fillStyle='rgba(255,255,255,.96)';wingStudioCtx.fillRect(x,30,20,155)}const wingStudio=new THREE.CanvasTexture(wingStudioCanvas);wingStudio.mapping=THREE.EquirectangularReflectionMapping;wingStudio.colorSpace=THREE.SRGBColorSpace;
const chromeCanvas=document.createElement('canvas');chromeCanvas.width=256;chromeCanvas.height=256;let chromeCtx=chromeCanvas.getContext('2d'),chromeGradient=chromeCtx.createLinearGradient(0,40,220,220);for(let [stop,color] of [[0,'#657b8c'],[.18,'#d7e1e9'],[.27,'#ffffff'],[.33,'#8292a1'],[.51,'#ced8df'],[.57,'#ffffff'],[.64,'#718598'],[.83,'#c4d2df'],[1,'#f9fcff']])chromeGradient.addColorStop(stop,color);chromeCtx.fillStyle=chromeGradient;chromeCtx.fillRect(0,0,256,256);const chromeTexture=new THREE.CanvasTexture(chromeCanvas);chromeTexture.colorSpace=THREE.SRGBColorSpace;
const wingMat=new THREE.MeshPhysicalMaterial({color:0xeae9dd,map:chromeTexture,side:THREE.DoubleSide,metalness:.8,roughness:.09,clearcoat:1,clearcoatRoughness:.05,envMap:wingStudio,envMapIntensity:2,emissive:0xeae9dd,emissiveIntensity:.18}),wingDetailMat=new THREE.MeshPhysicalMaterial({color:0xf8fbff,metalness:.3,roughness:.12,clearcoat:1,emissive:0xb7c9de,emissiveIntensity:.22}),sweaterAccentMat=mat(0xeae9dd),shoeAccentMat=mat(0xeae9dd),soleMat=mat(0xeae9dd);
const wingStyles=[],wingFlaps=[];
for(let style=0;style<3;style++){let group=new THREE.Group();group.position.set(0,2.2,-.65);person.add(group);wingStyles.push(group);for(let side of [-1,1]){let panel=new THREE.Group();group.add(panel);wingFlaps.push({panel,side});let shape=new THREE.Shape();shape.moveTo(0,0);if(style===0){shape.bezierCurveTo(side*.5,.7,side*1.65,1.45,side*2.35,1.1);shape.bezierCurveTo(side*2.05,.65,side*1.9,.4,side*1.72,.27);shape.lineTo(side*1.92,.16);shape.lineTo(side*1.5,-.05);shape.lineTo(side*1.58,-.2);shape.lineTo(side*1.08,-.28);shape.lineTo(side*.75,-.45)}else if(style===1){shape.lineTo(side*.7,1.15);shape.lineTo(side*1.25,.65);shape.lineTo(side*2.3,1.35);shape.lineTo(side*1.85,.3);shape.lineTo(side*2.15,-.1);shape.lineTo(side*1,-.22)}else{shape.lineTo(side*.55,1.25);shape.lineTo(side*1.1,.72);shape.lineTo(side*2.25,1.1);shape.lineTo(side*1.7,.15);shape.lineTo(side*1.45,.35);shape.lineTo(side*1.15,-.35);shape.lineTo(side*.8,-.12)}shape.closePath();let wingGeometry=new THREE.ShapeGeometry(shape),wingPositions=wingGeometry.getAttribute('position'),wingUV=wingGeometry.getAttribute('uv');for(let i=0;i<wingPositions.count;i++)wingUV.setXY(i,Math.abs(wingPositions.getX(i))/2.35,(wingPositions.getY(i)+.45)/1.9);wingUV.needsUpdate=true;let mesh=new THREE.Mesh(wingGeometry,wingMat);panel.add(mesh);for(let k=0;k<3;k++){let end=[side*(.85+k*.38),.38+k*.18,.025];tube(panel,[0,0,.025],end,.025,wingDetailMat)}}}
const sweaterDetails=new THREE.Group(),stripeDetails=new THREE.Group(),starDetails=new THREE.Group();person.add(sweaterDetails,stripeDetails,starDetails);box(.54,.08,.6,0,1.55,-.27,sweaterAccentMat,sweaterDetails);box(.5,.065,.04,0,2.46,.035,sweaterAccentMat,sweaterDetails);for(let y of [1.91,2.08,2.25])box(.5,.06,.045,0,y,.035,sweaterAccentMat,stripeDetails);let starShape=new THREE.Shape();for(let i=0;i<10;i++){let angle=Math.PI/2+i*Math.PI/5,r=i%2?.09:.22,x=Math.cos(angle)*r,y=Math.sin(angle)*r;if(i===0)starShape.moveTo(x,y);else starShape.lineTo(x,y)}starShape.closePath();let star=new THREE.Mesh(new THREE.ShapeGeometry(starShape),sweaterAccentMat);star.position.set(0,2.13,.05);starDetails.add(star);
const shoeStyles=[new THREE.Group(),new THREE.Group(),new THREE.Group()];for(let group of shoeStyles)person.add(group);for(let [x,z] of [[-.12,.26],[.12,-.56]])for(let [i,group] of shoeStyles.entries()){let foot=new THREE.Group();foot.position.set(x,.65,z);foot.rotation.y=.65;group.add(foot);box(.49,.055,.7,0,-.08,0,soleMat,foot);if(i===1){box(.38,.27,.31,0,.12,-.16,shoeMat,foot);box(.4,.07,.32,0,.23,-.16,shoeAccentMat,foot);box(.045,.12,.38,.24,.02,.02,shoeAccentMat,foot)}if(i===2){box(.045,.12,.46,.24,.02,0,shoeAccentMat,foot);box(.045,.12,.46,-.24,.02,0,shoeAccentMat,foot)}for(let lace of [-.06,.06,.18])box(.27,.025,.025,0,.12,lace,shoeAccentMat,foot)}
const outfitNames=['T-shirt','Hoodie','Jacket','Sweater'],pantsColors=[['Forest',0x263d3a],['Black',0x252a2b],['Denim',0x425d80],['Tan',0xa88b62],['Violet',0x695c84]],shoeColors=[['Black',0x233d37],['White',0xeae9dd],['Coral',0xe07f61],['Blue',0x6b9fc6],['Gold',0xe6b935]],accessoryColors=[['White',0xeae9dd],['Black',0x252a2b],['Pink',0xe26b9a],['Blue',0x6b9fc6],['Purple',0x8874ad],['Gold',0xe6b935],['Lime',0xd4ed69],['Coral',0xe07f61]],wingNames=['None','Feathered','Crystal','Dragon'],sweaterPatterns=['Plain','Stripes','Star'],shoeNames=['Classic','High-top','Sport'];
const defaultWardrobe={outfit:0,pants:0,shoes:0,wings:0,wingColor:0,sweaterPattern:0,sweaterAccent:0,shoeStyle:0,shoeAccent:0};const wardrobeLimits={outfit:outfitNames.length,pants:pantsColors.length,shoes:shoeColors.length,wings:wingNames.length,wingColor:accessoryColors.length,sweaterPattern:sweaterPatterns.length,sweaterAccent:accessoryColors.length,shoeStyle:shoeNames.length,shoeAccent:accessoryColors.length};let wardrobe={...defaultWardrobe};try{let saved=JSON.parse(localStorage.getItem('scooterWardrobe')||'{}');for(let [key,limit] of Object.entries(wardrobeLimits))if(Number.isInteger(saved[key])&&saved[key]>=0&&saved[key]<limit)wardrobe[key]=saved[key]}catch{}
function applyWardrobe(){hoodieDetails.visible=wardrobe.outfit===1;jacketDetails.visible=wardrobe.outfit===2;sweaterDetails.visible=wardrobe.outfit===3;stripeDetails.visible=wardrobe.outfit===3&&wardrobe.sweaterPattern===1;starDetails.visible=wardrobe.outfit===3&&wardrobe.sweaterPattern===2;for(let [i,group] of wingStyles.entries())group.visible=wardrobe.wings===i+1;for(let [i,group] of shoeStyles.entries())group.visible=wardrobe.shoeStyle===i;wingMat.color.setHex(accessoryColors[wardrobe.wingColor][1]);wingMat.emissive.copy(wingMat.color).lerp(new THREE.Color(0xffffff),.12);sweaterAccentMat.color.setHex(accessoryColors[wardrobe.sweaterAccent][1]);shoeAccentMat.color.setHex(accessoryColors[wardrobe.shoeAccent][1]);pantsMat.color.setHex(pantsColors[wardrobe.pants][1]);shoeMat.color.setHex(shoeColors[wardrobe.shoes][1]);applyEquippedSkin()}function saveWardrobe(){try{localStorage.setItem('scooterWardrobe',JSON.stringify(wardrobe))}catch{}saveActiveProfile()}applyWardrobe();
// Expressions are drawn as textures so the rider can react to landings.
function faceTexture(kind){let c=document.createElement('canvas');c.width=128;c.height=96;let ctx=c.getContext('2d');ctx.clearRect(0,0,128,96);ctx.strokeStyle='#27433b';ctx.fillStyle='#27433b';ctx.lineWidth=6;ctx.lineCap='round';if(kind==='happy'){for(let x of [40,88]){ctx.beginPath();ctx.moveTo(x-10,36);ctx.quadraticCurveTo(x,25,x+10,36);ctx.stroke()}}else{for(let x of [40,88]){ctx.beginPath();ctx.arc(x,35,5,0,Math.PI*2);ctx.fill()}}ctx.beginPath();if(kind==='ouch'){ctx.arc(64,67,8,0,Math.PI*2);ctx.stroke()}else if(kind==='sketchy'){ctx.moveTo(47,72);ctx.quadraticCurveTo(57,60,65,70);ctx.quadraticCurveTo(73,78,81,66);ctx.stroke()}else{ctx.arc(64,55,19,.15*Math.PI,.85*Math.PI);ctx.stroke()}return new THREE.CanvasTexture(c)}
const faces={normal:faceTexture('normal'),happy:faceTexture('happy'),sketchy:faceTexture('sketchy'),ouch:faceTexture('ouch')};const face=new THREE.Mesh(new THREE.PlaneGeometry(.68,.5),new THREE.MeshBasicMaterial({map:faces.normal,transparent:true,depthWrite:false}));face.position.set(0,3.17,.18);person.add(face);for(let part of person.children){part.position.y-=2.65;part.position.z-=.2}
function bubbleTexture(text){let c=document.createElement('canvas');c.width=512;c.height=160;let ctx=c.getContext('2d');ctx.fillStyle='#f7f7e8';ctx.beginPath();ctx.roundRect(20,10,472,110,30);ctx.fill();ctx.fillStyle='#24473a';ctx.font='bold 62px sans-serif';ctx.textAlign='center';ctx.fillText(text,256,87);let texture=new THREE.CanvasTexture(c);texture.needsUpdate=true;return texture}
const bubbles={happy:bubbleTexture('HOORAY!'),sketchy:bubbleTexture('WHOA!'),ouch:bubbleTexture('OUCH!')};const bubble=new THREE.Sprite(new THREE.SpriteMaterial({map:bubbles.happy,transparent:true,depthWrite:false}));bubble.position.set(0,4.35,0);bubble.scale.set(3.1,.96,1);bubble.visible=false;rider.add(bubble);let reactionTimer=0,reactionKind='normal';function react(kind){reactionKind=kind;reactionTimer=1.8;face.material.map=faces[kind];face.material.needsUpdate=true;bubble.material.map=bubbles[kind];bubble.material.needsUpdate=true;bubble.visible=true}

const parks=[{name:'THE BIG PARK',desc:'Big drop → big launch · bowl right · spine left'},{name:'PINE RIDGE',desc:'Big drop, bowl and spine among the trees'},{name:'SUNSET PLAZA',desc:'Big drop, bowl and spine in warm sunset light'}];let grind=null,driftX=0,driftZ=0,bmxDrift=false,driftLean=0,driftSteer=0,driftYaw=0,driftDir=1,airPitch=0,tiltUsed=false,autoAlign=false,airClock=0,comboCount=0,lastTrickAt=-10,trickQueue=[];let park=0,setup=0,color=0,started=false,drawer='',keys={},pos=new THREE.Vector3(),vel=0,heading=0,vy=0,air=false,spin=0,spinTotal=0,toastTime=0, trickAnim=null, bindingAction=null, crashTimer=0, slopeVelocity=0, fakie=false, cameraOrbit=0, cameraPitch=.49;let cameraSettings={horizontal:1,vertical:-1};try{let current=localStorage.getItem('scooterCameraV2'),saved=JSON.parse(current||localStorage.getItem('scooterCamera')||'{}');for(let axis of ['horizontal','vertical'])if(saved[axis]===1||saved[axis]===-1)cameraSettings[axis]=current?saved[axis]:-saved[axis];if(!current)localStorage.setItem('scooterCameraV2',JSON.stringify(cameraSettings))}catch{};let bindings={...defaultBindings};try{bindings={...bindings,...JSON.parse(localStorage.getItem('scooterBindingsV2')||'{}')}}catch{};for(let reserved of ['bry','align','quintKickless','dpadDown','dpadLeft','dpadRight'])for(let action of Object.keys(bindings)){if(action!==reserved&&!['bry','align','quintKickless','dpadDown','dpadLeft','dpadRight'].includes(action)&&bindings[action]===bindings[reserved]){let used=new Set(Object.entries(bindings).filter(([key])=>key!==action).map(([,value])=>value));let candidate=[defaultBindings[action],0,1,2,3,5,6,7,8,9].find(value=>!used.has(value));if(candidate!==undefined)bindings[action]=candidate}};const palettes={deck:[['Lime',0xd4ed69],['Coral',0xf28f6d],['Sky',0x85b9e3],['Cream',0xe9dfc6],['Violet',0x75679e],['Black',0x273432],['Rose',0xe26b9a],['Gold',0xf3c752],['Mint',0x70cabb],['Oil slick',0xffffff],['Vokul purple',0x873fb1]],bars:[['Silver',0x9caaa4],['Black',0x263532],['Gold',0xe4be62],['Blue',0x6b9fc6],['White',0xeae9dd],['Purple',0x8874ad],['Oil slick',0xffffff]],grips:[['Black',0x233d37],['Lime',0xd4ed69],['Coral',0xf28f6d],['Blue',0x6b9fc6],['Purple',0x8874ad],['White',0xeae9dd],['Gold',0xe6b935]],wheels:[['Black',0x233d37],['White',0xeae9dd],['Coral',0xf28f6d],['Blue',0x6b9fc6],['Lime',0xd4ed69],['Violet',0x8874ad],['Gold',0xe6b935]],shirt:[['Forest',0x315b55],['Coral',0xe07f61],['Sky',0x79a6bd],['Violet',0x75679e],['Cream',0xe9dfc6],['Black',0x303a37]],helmet:[['Orange',0xe99859],['Lime',0xd4ed69],['Blue',0x85b9e3],['Black',0x303a37],['White',0xe9dfc6],['Pink',0xe26b9a]],skin:[['Light',0xe7ba94],['Warm',0xc68b64],['Tan',0xa46946],['Brown',0x794a31],['Deep',0x4d3024]]};let look={deck:0,bars:0,grips:0,wheels:0,shirt:0,helmet:0,skin:0,barStyle:0};try{let saved=JSON.parse(localStorage.getItem('scooterLook')||'{}');for(let k of Object.keys(look)){let limit=k==='barStyle'?5:palettes[k].length;if(Number.isInteger(saved[k])&&saved[k]>=0&&saved[k]<limit)look[k]=saved[k]}}catch{}const scooterModels={custom:{name:'Custom scooter',desc:'Your colors and handlebar shape',deckScale:[1,1]},prodigyOil:{name:'Envy Prodigy X One · Oil Slick',desc:'Oil-slick finish · Y-style bars · park deck',deck:'Oil slick',bars:'Oil slick',grips:'Black',wheels:'Black',barStyle:3,deckScale:[1,1]},prodigyStreet:{name:'Envy Prodigy X Street · Black',desc:'Black finish · T-bar · wider street deck',deck:'Black',bars:'Black',grips:'Black',wheels:'Black',barStyle:1,deckScale:[1.1,1.08]},prospectMint:{name:'Lucky Prospect · Mint',desc:'Mint deck · chrome kink-style bars · black wheels',deck:'Mint',bars:'Silver',grips:'Black',wheels:'Black',barStyle:4,deckScale:[1,1]},vokulK1:{name:'Vokul Bzit K1 · Purple',desc:'Purple deck and wheel cores · black Y-style bars',deck:'Vokul purple',bars:'Black',grips:'Black',wheels:'Black',barStyle:3,deckScale:[.88,1.05]}};let selectedModel='custom';try{let saved=localStorage.getItem('scooterModel');if(scooterModels[saved])selectedModel=saved}catch{};const oilCanvas=document.createElement('canvas');oilCanvas.width=256;oilCanvas.height=32;let oilContext=oilCanvas.getContext('2d'),oilGradient=oilContext.createLinearGradient(0,0,256,32);for(let [offset,color] of [[0,'#315f88'],[.22,'#754c9c'],[.43,'#5d9b8c'],[.65,'#b69058'],[.82,'#73599c'],[1,'#377c91']])oilGradient.addColorStop(offset,color);oilContext.fillStyle=oilGradient;oilContext.fillRect(0,0,256,32);const oilTexture=new THREE.CanvasTexture(oilCanvas);oilTexture.colorSpace=THREE.SRGBColorSpace;function chooseScooterModel(id){let model=scooterModels[id];if(!model)return;selectedModel=id;if(id!=='custom'){for(let k of ['deck','bars','grips','wheels'])look[k]=palettes[k].findIndex(([name])=>name===model[k]);look.barStyle=model.barStyle}try{localStorage.setItem('scooterModel',id)}catch{}applyLook();saveLook()}function applyLook(){for(let [key,material] of [['deck',deckMat],['bars',barMat],['grips',gripMat],['wheels',wheelMat],['shirt',shirtMat],['helmet',helmetMat],['skin',skinMat]]){let [name,value]=palettes[key][look[key]];material.color.setHex(value);material.map=name==='Oil slick'?oilTexture:null;material.needsUpdate=true;material.metalness=name==='Gold' ? .85 : name==='Oil slick' ? .7 : key==='bars' ? .75 : key==='deck' ? .25 : 0;material.roughness=name==='Gold'||name==='Oil slick' ? .25 : key==='bars' ? .28 : key==='deck' ? .38 : key==='helmet' ? .35 : key==='skin' ? .62 : key==='wheels' ? .82 : .92}let goldWheels=palettes.wheels[look.wheels][0]==='Gold';hubMat.color.setHex(goldWheels?0xf3c752:0xe2e5ce);hubMat.metalness=goldWheels ? .85 : .8;hubMat.roughness=goldWheels ? .25 : .3;scooterHubMat.color.setHex(goldWheels?0xf3c752:selectedModel==='vokulK1'?palettes.deck[look.deck][1]:0xe2e5ce);scooterHubMat.metalness=goldWheels ? .85 : .8;scooterHubMat.roughness=goldWheels ? .25 : .3;let allGold=['deck','bars','grips','wheels'].every(k=>palettes[k][look[k]][0]==='Gold');gripTapeMat.color.setHex(allGold?0xe6b935:0x233d37);gripTapeMat.metalness=allGold ? .2 : 0;gripTapeMat.roughness=allGold ? .32 : 1;setBarStyle(look.barStyle);let [width,length]=scooterModels[selectedModel].deckScale;scooterDeck.scale.set(width,1,length);gripTape.scale.set(width,1,length);stickerMeshes.side.position.x=.55*width+.007;stickerMeshes.top.scale.set(width,length,1);stickerMeshes.side.scale.x=length;applyEquippedSkin()}function saveLook(){try{localStorage.setItem('scooterLook',JSON.stringify(look))}catch{}saveActiveProfile()}applyLook();const rideModes={scooter:{name:'SCOOTER',desc:'Classic scooter tricks and balanced speed',speed:1,jump:1},bmx:{name:'BMX',desc:'Faster riding, tailwhips and barspins',speed:1.12,jump:.95},skateboard:{name:'SKATEBOARD',desc:'A nimble board with flips and shove-its',speed:.88,jump:1.05}};let rideMode='scooter';try{let saved=localStorage.getItem('scooterRideMode');if(rideModes[saved])rideMode=saved}catch{};const modeTricks={scooter:{buttercupKickBri:'BUTTERCUP KICK BRI FLIP'},bmx:{dpadDown:'BIKE TOSS & TUMBLE',bry:'NO-HANDER',buttercup:'BARSPIN TAILWHIP',kickless:'TABLETOP',quintKickless:'DOUBLE TAILWHIP',buttercupKickBri:'360 TAILWHIP BARSPIN',dpadLeft:'360 DOUBLE TAILWHIP',dpadRight:'BACKFLIP DOUBLE BARSPIN'},skateboard:{dpadDown:'BOARD TOSS & TUMBLE',bry:'VARIAL FLIP',buttercup:'360 FLIP',tailwhip:'KICKFLIP',barspin:'POP SHOVE-IT',kickless:'HEELFLIP',flip:'360 KICKFLIP BODY VARIAL',superman:'HARDFLIP',freeWilly:'360 HARDFLIP',quintKickless:'LASER FLIP',buttercupKickBri:'360 DOUBLE FLIP',dpadLeft:'540 FLIP',dpadRight:'DOUBLE LASER FLIP'}};function trickName(kind,mode=rideMode){return modeTricks[mode]?.[kind]||trickNames[kind]}function resetVehiclePose(){performer.position.set(0,0,0);person.position.y=2.65;leftArm.rotation.x=rideMode==='skateboard'?0:-.8;rightArm.rotation.x=rideMode==='skateboard'?0:-.8;bike.rotation.set(0,0,0);bikeFrame.rotation.set(0,0,0);bikeBars.rotation.set(0,0,0);boardDeck.rotation.set(0,0,0);frontFoot.position.y=-2;rearFoot.position.y=-2;leftArm.rotation.z=rideMode==='skateboard'?.9:0}function setRideMode(mode,save=true){if(!rideModes[mode])return;rideMode=mode;scooter.visible=mode==='scooter';bike.visible=mode==='bmx';board.visible=mode==='skateboard';leftArm.rotation.x=mode==='skateboard'?0:-.8;leftArm.rotation.z=mode==='skateboard'?.9:0;rightArm.rotation.x=mode==='skateboard'?0:-.8;rightArm.rotation.z=mode==='skateboard'?-.9:0;$('rideModeLabel').textContent=rideModes[mode].name;$('primaryTrick').textContent=trickName('bry');$('specialUp').textContent=trickName('quintKickless');$('specialBoth').textContent=trickName('buttercupKickBri');$('helpUp').textContent=trickName('quintKickless');$('downHint').textContent=trickName('dpadDown');$('helpDown').textContent=trickName('dpadDown');$('helpBoth').textContent=trickName('buttercupKickBri');$('helpFlip').textContent=trickName('flip');$('helpLeft').textContent=trickName('dpadLeft');$('helpRight').textContent=trickName('dpadRight');$('helpPadTricks').textContent='D-pad ↑ '+trickName('quintKickless')+' · ↓ '+trickName('dpadDown')+' · ← '+trickName('dpadLeft')+' · → '+trickName('dpadRight');$('helpControllerTricks').textContent='L '+trickName('bry')+' · ZL '+trickName('tailwhip')+' · ZR '+trickName('barspin')+' · R 180 · X 360 · Y '+trickName('flip')+' · A '+trickName('kickless');$('helpCombos').textContent=mode==='scooter'?'B + Q buttercup · Q + E + Z Superman · all four Free Willy':mode==='bmx'?'B + Q barspin tailwhip · Q + E + Z Superman · all four Free Willy · ZL + ZR drift':'B + Q 360 flip · Q + E + Z hardflip · all four 360 hardflip';$('helpControllerCombos').textContent=mode==='scooter'?'L + ZL buttercup · ZL + ZR + R Superman · all four Free Willy':mode==='bmx'?'L + ZL barspin tailwhip · ZL + ZR + R Superman · all four Free Willy':'L + ZL 360 flip · ZL + ZR + R hardflip · all four 360 hardflip';$('modeTrickGuide').textContent=mode==='scooter'?'Scooter: Q tailwhip · E barspin · V kickless · B bryflip':mode==='bmx'?'BMX: Q tailwhip · E barspin · V tabletop · B no-hander':'Skateboard: Q kickflip · E pop shove-it · V heelflip · B varial flip';if(save)try{localStorage.setItem('scooterRideMode',mode)}catch{}}setRideMode(rideMode,false);const setups=[{name:'Cruiser',desc:'Balanced speed and hop',speed:36,jump:12.5},{name:'Speed wheels',desc:'More speed, a little less pop',speed:48,jump:11},{name:'High-hop deck',desc:'More pop, a little less speed',speed:31.5,jump:15.5}];
// Profiles save rider appearance independently of the selected ride and scooter design.
function captureAvatar(){return {rider:{...riderAppearance},wardrobe:{...wardrobe},colors:{shirt:look.shirt,helmet:look.helmet,skin:look.skin}}}
let avatarProfiles=[],activeAvatarId='',avatarNotice='';
try{let saved=JSON.parse(localStorage.getItem('trickboundAvatarProfiles')||'null');if(saved&&Array.isArray(saved.profiles)){avatarProfiles=saved.profiles.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&p.avatar&&p.avatar.rider&&p.avatar.wardrobe&&p.avatar.colors).slice(0,20);activeAvatarId=saved.activeId}}catch{}
if(!avatarProfiles.length){activeAvatarId='avatar-1';avatarProfiles=[{id:activeAvatarId,name:'Rider 1',avatar:captureAvatar()}]}else if(!avatarProfiles.some(p=>p.id===activeAvatarId)){activeAvatarId=avatarProfiles[0].id}
function saveProfiles(){try{localStorage.setItem('trickboundAvatarProfiles',JSON.stringify({activeId:activeAvatarId,profiles:avatarProfiles}));avatarNotice=''}catch{avatarNotice='Could not save profiles on this device. Check your browser storage.'}}
function saveActiveProfile(){let profile=avatarProfiles.find(p=>p.id===activeAvatarId);if(profile){profile.avatar=captureAvatar();saveProfiles()}}
function selectAvatar(id){let profile=avatarProfiles.find(p=>p.id===id);if(!profile)return;saveActiveProfile();activeAvatarId=id;let a=profile.avatar;if(['original','girl'].includes(a.rider.rider))riderAppearance.rider=a.rider.rider;if(Number.isInteger(a.rider.hair)&&a.rider.hair>=0&&a.rider.hair<hairColors.length)riderAppearance.hair=a.rider.hair;for(let [key,limit] of Object.entries(wardrobeLimits)){let value=a.wardrobe?.[key];wardrobe[key]=Number.isInteger(value)&&value>=0&&value<limit?value:defaultWardrobe[key]}for(let key of ['shirt','helmet','skin'])if(Number.isInteger(a.colors[key])&&a.colors[key]>=0&&a.colors[key]<palettes[key].length)look[key]=a.colors[key];applyRiderAppearance();applyWardrobe();applyLook();saveRiderAppearance();saveWardrobe();saveLook();saveProfiles()}
function avatarOptions(c){let title=document.createElement('div');title.className='section-label';title.textContent='AVATAR PROFILES';c.appendChild(title);let note=document.createElement('p');note.className='binding-note';note.textContent='Switch riders or make a new one. Changes to the selected avatar save automatically on this device.';c.appendChild(note);let row=document.createElement('div');row.className='shape-options';for(let p of avatarProfiles){let b=document.createElement('button');b.className='binding'+(p.id===activeAvatarId?' selected':'');b.textContent=p.name;b.setAttribute('aria-pressed',String(p.id===activeAvatarId));b.onclick=()=>{selectAvatar(p.id);displayDrawer('setup')};row.appendChild(b)}c.appendChild(row);let form=document.createElement('form');form.className='avatar-create';let input=document.createElement('input');input.type='text';input.maxLength=24;input.placeholder='New avatar name';input.setAttribute('aria-label','New avatar name');let add=document.createElement('button');add.type='submit';add.className='binding';add.textContent='+ NEW AVATAR';add.disabled=avatarProfiles.length>=20;form.append(input,add);form.onsubmit=e=>{e.preventDefault();if(avatarProfiles.length>=20)return;saveActiveProfile();let name=input.value.trim()||'Rider '+(avatarProfiles.length+1),id='avatar-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);avatarProfiles.push({id,name,avatar:captureAvatar()});activeAvatarId=id;saveProfiles();displayDrawer('setup')};c.appendChild(form);if(avatarProfiles.length>1){let remove=document.createElement('button');remove.className='binding avatar-remove';remove.textContent='DELETE '+avatarProfiles.find(p=>p.id===activeAvatarId).name.toUpperCase();remove.onclick=()=>{let current=avatarProfiles.find(p=>p.id===activeAvatarId);if(!confirm('Delete avatar “'+current.name+'”?'))return;avatarProfiles=avatarProfiles.filter(p=>p.id!==activeAvatarId);activeAvatarId='';selectAvatar(avatarProfiles[0].id);displayDrawer('setup')};c.appendChild(remove)}if(avatarNotice){let warning=document.createElement('p');warning.className='binding-note';warning.setAttribute('role','status');warning.textContent=avatarNotice;c.appendChild(warning)}}
const speedPreferences={unit:'mph',trickMotion:'normal'};try{let saved=JSON.parse(localStorage.getItem('trickboundSpeedPreferences')||'{}');if(['mph','kmh'].includes(saved.unit))speedPreferences.unit=saved.unit;if(['normal','fast'].includes(saved.trickMotion))speedPreferences.trickMotion=saved.trickMotion}catch{};function saveSpeedPreferences(){try{localStorage.setItem('trickboundSpeedPreferences',JSON.stringify(speedPreferences))}catch{}}function visualTrickProgress(progress){let t=Math.min(1,progress*(speedPreferences.trickMotion==='fast'?1.6:1));return .4*t+.6*(t-Math.sin(2*Math.PI*t)/(2*Math.PI))}function updateSpeedDisplay(){$('speed').textContent=Math.round(Math.abs(vel)*(speedPreferences.unit==='mph'?2.236936:3.6));$('speedUnit').textContent=speedPreferences.unit==='mph'?'MPH':'KM/H'}updateSpeedDisplay();
const speedCanvas=$('speedFx'),speedContext=speedCanvas.getContext('2d'),speedLines=Array.from({length:22},(_,i)=>({angle:(i+.5)*Math.PI*2/22,phase:Math.random()}));function resizeSpeedEffects(){speedCanvas.width=innerWidth;speedCanvas.height=innerHeight}resizeSpeedEffects();addEventListener('resize',resizeSpeedEffects);function drawSpeedEffects(dt){let w=speedCanvas.width,h=speedCanvas.height,strength=started&&!drawer?THREE.MathUtils.clamp((Math.abs(vel)-15)/40,0,1):0;speedContext.clearRect(0,0,w,h);if(strength<=.01)return;speedContext.strokeStyle='rgba(255,255,255,'+(.2*strength)+')';speedContext.lineWidth=1.3;for(let line of speedLines){line.phase=(line.phase+dt*(.4+strength*.9))%1;let radius=.68+line.phase*.48,dx=Math.cos(line.angle),dy=Math.sin(line.angle),x=w/2+dx*w*.6*radius,y=h/2+dy*h*.6*radius,length=18+line.phase*50*strength;speedContext.beginPath();speedContext.moveTo(x,y);speedContext.lineTo(x+dx*length,y+dy*length);speedContext.stroke()}}
function speedOptions(c){let label=document.createElement('div');label.className='section-label';label.textContent='SPEED & TRICK MOTION';c.appendChild(label);let note=document.createElement('p');note.className='binding-note';note.textContent='Fast-looking tricks animate more quickly but still need the same airtime to land clean.';c.appendChild(note);for(let [key,options] of [['unit',[['mph','Speedometer · MPH'],['kmh','Speedometer · KM/H']]],['trickMotion',[['normal','Trick motion · Normal'],['fast','Trick motion · Fast-looking']]]]){let row=document.createElement('div');row.className='shape-options';for(let [value,title] of options){let b=document.createElement('button');b.className='binding'+(speedPreferences[key]===value?' selected':'');b.textContent=title;b.setAttribute('aria-pressed',String(speedPreferences[key]===value));b.onclick=()=>{speedPreferences[key]=value;saveSpeedPreferences();updateSpeedDisplay();displayDrawer('setup')};row.appendChild(b)}c.appendChild(row)}}
function clearCombo(){airClock=0;comboCount=0;lastTrickAt=-10;trickQueue=[]}
// Separate rideable worlds keep the original park intact while you explore.
const cosmosWorld=new THREE.Group();cosmosWorld.visible=false;scene.add(cosmosWorld);
const destinations={bowl:{name:'THE BIG BOWL',desc:'A dedicated bowl · roll in and carve the walls',ground:0x74817d,accent:0xaddcbe,planet:0xcdddc9,sky:0x445c62},moon:{name:'THE MOON',desc:'Crater plains · lunar ramps',ground:0x9a9fa5,accent:0xd9e6f2,planet:0x4c80b7,sky:0x080c1e},sun:{name:'THE SUN',desc:'A fantasy solar surf park · glowing ramps',ground:0xaa4c17,accent:0xffc02e,planet:0xffed8b,sky:0x431007},mars:{name:'MARS',desc:'Red dunes · rover ramps',ground:0x9c4c31,accent:0xf7b070,planet:0xd1704d,sky:0x361018},space:{name:'OUTER SPACE',desc:'A floating space station · starry ramps',ground:0x364957,accent:0x75e3f2,planet:0x77a4e2,sky:0x080d20},milky:{name:'THE MILKY WAY',desc:'Ride under the galaxy · cosmic ramps',ground:0x3b315c,accent:0xc5a6ff,planet:0xffc5f2,sky:0x100a2d},past:{name:'TIME TRAVEL · PAST',desc:'A prehistoric ride through time',ground:0x786747,accent:0xcbbf8d,planet:0xf4c97f,sky:0x594834},future:{name:'TIME TRAVEL · FUTURE',desc:'Neon ramps in the far future',ground:0x273c50,accent:0x6effe5,planet:0xaa85ff,sky:0x0b1630}};
// Surface values in m/s²; orbital free fall uses zero effective gravity.
const EARTH_G=8.5;// a little lighter than real Earth (9.81) so jumps float a bit longer
const destinationGravity={bowl:EARTH_G,moon:1.62,mars:3.71,sun:274,space:0,milky:0,past:EARTH_G,future:EARTH_G};
function currentGravity(){let natural=destination?destinationGravity[destination]:(spaceTrampoline?12:EARTH_G);return lowGravity?Math.min(natural,1.62):natural}
// The rider is about 3 world units tall (~1.75 m), so one metre is ~1.7 units; scale m/s² into world units.
// On Earth-gravity rides, pull the rider down a bit harder so jumps don't carry as far.
const EARTH_JUMP_GRAVITY=1.3;
function physicsGravity(){let g=currentGravity();return g*1.7*(g===9.81?EARTH_JUMP_GRAVITY:1)}
function gravityDescription(){let g=currentGravity();if(specialCourse)return 'SPACE WATERFALL · SCRIPTED LOW GRAVITY';if(spaceTrampoline)return 'TRAMPOLINE · '+g.toFixed(2)+' m/s²';if(destination==='space'||destination==='milky')return 'MICROGRAVITY · HOLD S / ↓ TO DESCEND';return (lowGravity?'LOW GRAVITY · ':destination==='past'||destination==='future'?'EARTH GRAVITY · ':'GRAVITY · ')+g.toFixed(2)+' m/s²'}
function refreshGravityInfo(){$('gravityInfo').textContent=gravityDescription()}
// Park NPCs roam, hop and throw tricks; ride up to one and challenge them to a game of Scoot.
function npcNameTag(text,color){let c=document.createElement('canvas');c.width=256;c.height=64;let g=c.getContext('2d');g.fillStyle='rgba(12,37,37,.78)';g.beginPath();g.roundRect(8,10,240,44,22);g.fill();g.fillStyle='#'+color.toString(16).padStart(6,'0');g.beginPath();g.arc(36,32,9,0,Math.PI*2);g.fill();g.font='700 26px "Space Grotesk",system-ui,sans-serif';g.fillStyle='#f7f6e9';g.textAlign='center';g.textBaseline='middle';g.fillText(text,138,33);let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;let sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,transparent:true}));sprite.scale.set(2.6,.65,1);return sprite}
function createGrinder(parent,rail,phase=0,color=0x6bc6d1){
 const profiles=[{name:'KAI',level:'ROOKIE',skill:.22,reward:50},{name:'MILA',level:'LOCAL',skill:.14,reward:90},{name:'REX',level:'PRO',skill:.08,reward:150}];
 let profile=profiles[npcRiders.length%profiles.length];
 let actor=new THREE.Group(),shirt=mat(color),skin=mat(0xc99370),pants=mat(0x202d3e),metallic=mat(0xdce7e2);actor.userData.grinder=true;parent.add(actor);
 let pivot=new THREE.Group();pivot.position.y=1.4;actor.add(pivot);let inner=new THREE.Group();inner.position.y=-1.4;pivot.add(inner);
 let deck=new THREE.Group();deck.position.z=.55;inner.add(deck);box(.55,.12,1.4,0,.12,-.55,shirt,deck);for(let z of [-1.1,0]){let w=new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),pants);w.position.set(0,.2,z);deck.add(w)}
 tube(inner,[0,.22,.55],[0,1.9,.55],.08,metallic);tube(inner,[-.55,1.9,.55],[.55,1.9,.55],.07,metallic);capsule(.55,.95,.4,0,2.1,-.1,shirt,inner);for(let side of [-1,1]){capsule(.22,1.4,.22,side*.15,.92,side*.18,pants,inner);tube(inner,[side*.25,2.4,0],[side*.5,1.9,.55],.1,shirt)}
 let head=new THREE.Mesh(new THREE.SphereGeometry(.32,12,8),skin);head.position.set(0,2.95,-.08);inner.add(head);let helmet=new THREE.Mesh(new THREE.SphereGeometry(.35,12,8,0,Math.PI*2,0,Math.PI/2),shirt);helmet.position.set(0,3.0,-.08);inner.add(helmet);
 let tag=npcNameTag(profile.name+' · '+profile.level,color);tag.position.y=4;actor.add(tag);
 let home=railPoint(rail,0);
 let npc={actor,pivot,deck,rail,phase,color,...profile,home:{x:home.x+home.tz*4,z:home.z-home.tx*4},x:home.x+home.tz*4,z:home.z-home.tx*4,y:0,h:phase*2,speed:0,target:null,air:false,vy:0,trick:null,trickTime:0,airTime:1,fallen:0,bumpCooldown:0,nextHop:1.5+phase};
 actor.position.set(npc.x,0,npc.z);npcRiders.push(npc)
}
var NPC_TRICKS=[{name:'TAILWHIP',whip:1},{name:'360',spin:1},{name:'BACKFLIP',flip:1},{name:'DOUBLE WHIP',whip:2},{name:'360 TAILWHIP',spin:1,whip:1},{name:'FLAIR WHIP',flip:1,whip:1}];
function npcFlatPath(x0,z0,x1,z1){if(Math.abs(x1)>88||Math.abs(z1)>98)return false;for(let i=0;i<=8;i++){let t=i/8;if(Math.abs(ground(x0+(x1-x0)*t,z0+(z1-z0)*t))>.25)return false}for(let o of obstacles)if(crossesBox(x0,z0,x1,z1,o,1.2))return false;return true}
function npcPickTarget(n){for(let i=0;i<10;i++){let a=Math.random()*Math.PI*2,r=6+Math.random()*20,x=n.home.x+Math.cos(a)*r,z=n.home.z+Math.sin(a)*r;if(npcFlatPath(n.x,n.z,x,z)){n.target={x,z};return}}n.target={x:n.home.x+(Math.random()-.5)*4,z:n.home.z+(Math.random()-.5)*4}}
function npcFall(n,message){n.fallen=1.9;n.air=false;n.trick=null;n.vy=0;n.speed=0;n.deck.rotation.y=0;n.pivot.rotation.set(0,0,0);if(message)showToast(message)}
function updateGrinders(now,dt=.016){
 let match=scootMatch&&scootMatch.phase==='live'?scootMatch:null;
 for(let n of npcRiders){
  n.bumpCooldown=Math.max(0,n.bumpCooldown-dt);
  if(n.fallen>0){n.fallen=Math.max(0,n.fallen-dt);n.pivot.rotation.z=THREE.MathUtils.lerp(n.pivot.rotation.z,n.fallen>.25?1.35:0,1-Math.exp(-10*dt));n.y=THREE.MathUtils.lerp(n.y,ground(n.x,n.z)-.9*(n.fallen>.25?1:0),1-Math.exp(-10*dt));n.actor.position.set(n.x,n.y,n.z);continue}
  let opponent=scootMatch&&scootMatch.npc===n;
  // Steering: wander the park, or shadow the player during a Scoot match.
  let tx,tz,cruise;
  if(opponent){let orbit=now*.0007+n.phase,lead=Math.min(Math.abs(vel)*.4,8);tx=pos.x+Math.cos(orbit)*7+Math.sin(heading)*lead;tz=pos.z+Math.sin(orbit)*7+Math.cos(heading)*lead;let dist=Math.hypot(tx-n.x,tz-n.z);cruise=Math.min(40,Math.max(8,Math.abs(vel)+dist*.8))}
  else{if(!n.target||Math.hypot(n.target.x-n.x,n.target.z-n.z)<2)npcPickTarget(n);tx=n.target.x;tz=n.target.z;cruise=7+n.skill*0+(n.name==='REX'?3:n.name==='MILA'?1.5:0)}
  let want=Math.atan2(tx-n.x,tz-n.z),diff=Math.atan2(Math.sin(want-n.h),Math.cos(want-n.h));if(!n.air)n.h+=THREE.MathUtils.clamp(diff,-2.6*dt,2.6*dt);
  
  n.speed=THREE.MathUtils.lerp(n.speed,cruise*(Math.abs(diff)>1.4&&!opponent?.4:1),1-Math.exp(-2*dt));
  let nx=n.x+Math.sin(n.h)*n.speed*dt,nz=n.z+Math.cos(n.h)*n.speed*dt;
  if(!opponent&&!destination&&obstacles.some(o=>crossesBox(n.x,n.z,nx,nz,o,.8)&&!crossesBox(n.x,n.z,n.x,n.z,o,.8))){n.target=null;n.speed*=.3}else{n.x=nx;n.z=nz}
  // Hops and tricks.
  n.nextHop-=dt;let floor=ground(n.x,n.z);
  if(!n.air&&n.nextHop<=0&&n.speed>3){let t=NPC_TRICKS[Math.floor(Math.random()*NPC_TRICKS.length)];n.trick=t;n.air=true;n.vy=t.flip?12:10.5;n.airTime=2*n.vy/physicsGravity();n.trickTime=0;n.nextHop=opponent?1.8+Math.random()*1.4:2.5+Math.random()*3.5}
  if(n.air){n.vy-=physicsGravity()*dt;n.y+=n.vy*dt;n.trickTime+=dt;let p=Math.min(1,n.trickTime/n.airTime),e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2,t=n.trick;n.deck.rotation.y=(t.whip||0)*Math.PI*2*e;n.pivot.rotation.y=(t.spin||0)*Math.PI*2*e;n.pivot.rotation.x=-(t.flip||0)*Math.PI*2*e;
   if(n.y<=floor&&n.vy<0){n.air=false;n.y=floor;n.deck.rotation.y=0;n.pivot.rotation.set(0,0,0);let chance=opponent&&match?Math.min(.6,n.skill+match.npcTricks*.03):.06;
    if(Math.random()<chance){npcFall(n,opponent?null:n.name+' BAILED!');if(opponent)scootNpcFell()}
    else if(opponent&&match){match.npcTricks++;match.lastNpcTrick=t.name;refreshScootHud()}
    n.trick=null}}
  else n.y=THREE.MathUtils.lerp(n.y,floor,1-Math.exp(-12*dt));
  n.actor.position.set(n.x,n.y,n.z);n.actor.rotation.y=n.h;n.pivot.rotation.z=n.air?0:Math.sin(now*.004+n.phase)*.05;
  // Running into a rider bumps them.
  if(started&&!destination&&n.bumpCooldown<=0&&crashTimer<=0&&Math.hypot(pos.x-n.x,pos.z-n.z)<1.7&&Math.abs(pos.y-n.y)<2.2){
   n.bumpCooldown=1.2;let ax=n.x-pos.x,az=n.z-pos.z,len=Math.hypot(ax,az)||1;n.x+=ax/len*1.4;n.z+=az/len*1.4;vel*=.45;
   if(opponent)showToast('BUMP! · KEEP RIDING');else{npcFall(n,'BONK! YOU KNOCKED OVER '+n.name);n.target=null}}
 }
 updateScoot(dt)
}
// Scoot: first rider to fall loses. Land a trick every 10 seconds to stay in.
var scootMatch=null,scootSave=null,scootPromptNpc=undefined;
var SCOOT_TRICK_WINDOW=10;
var SHOP_SCOOTERS=[{id:'stock',name:'STOCK SCOOT',desc:'Your trusty ride. Keeps your custom look.',price:0,speed:1,jump:1,deck:null},{id:'street',name:'STREET RIPPER',desc:'+8% speed · +5% pop',price:100,speed:1.08,jump:1.05,deck:0x3fa7d6},{id:'pogo',name:'POGO POP',desc:'+18% pop for big airs',price:200,speed:1,jump:1.18,deck:0xf28fb0},{id:'rocket',name:'ROCKET DECK',desc:'+22% speed · +5% pop',price:350,speed:1.22,jump:1.05,deck:0xe8553d},{id:'legend',name:'GOLDEN LEGEND',desc:'+20% speed · +20% pop · solid gold',price:600,speed:1.2,jump:1.2,deck:0xf3c752,gold:true}];
applyEquippedSkin&&setTimeout(()=>{try{applyEquippedSkin()}catch{}},0);
// Skid marks and dust kicked up by the BMX's back wheel.
var skidMarks=[],skidDust=[],skidTimer=0,dustTimer=0;
function setupSkidEffects(){if(skidMarks.length)return;let geo=new THREE.PlaneGeometry(.22,.75);for(let i=0;i<220;i++){let m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x151515,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));m.rotation.order='YXZ';m.rotation.x=-Math.PI/2;m.visible=false;m.userData.life=0;scene.add(m);skidMarks.push(m)}
 let c=document.createElement('canvas');c.width=c.height=64;let g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(205,195,180,.55)');r.addColorStop(.6,'rgba(190,180,165,.22)');r.addColorStop(1,'rgba(190,180,165,0)');g.fillStyle=r;g.fillRect(0,0,64,64);let tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
 for(let i=0;i<60;i++){let sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:0}));sp.visible=false;sp.userData={life:0,vx:0,vy:0,vz:0};scene.add(sp);skidDust.push(sp)}}
function updateSkidEffects(dt){setupSkidEffects();let skidding=rideMode==='bmx'&&bmxDrift&&!air&&crashTimer<=0&&Math.abs(vel)>3;
 if(skidding){let y=heading+driftYaw,fx=pos.x+1.55*Math.sin(heading),fz=pos.z+1.55*Math.cos(heading),rx=fx-3.15*Math.sin(y),rz=fz-3.15*Math.cos(y);
  skidTimer-=dt;if(skidTimer<=0){skidTimer=.025;let m=skidMarks.find(x=>!x.visible)||skidMarks.reduce((a,b)=>a.userData.life<b.userData.life?a:b);m.position.set(rx,ground(rx,rz)+.03,rz);m.rotation.y=heading;m.userData.life=8;m.material.opacity=.5*Math.min(1,Math.abs(driftYaw)/.6+.3);m.userData.start=m.material.opacity;m.visible=true}
  dustTimer-=dt;if(dustTimer<=0){dustTimer=.035;let d=skidDust.find(x=>!x.visible);if(d){let side=Math.cos(y)*-Math.sign(driftYaw||1),sideZ=-Math.sin(y)*-Math.sign(driftYaw||1);d.position.set(rx,ground(rx,rz)+.25,rz);d.userData={life:.9,max:.9,vx:side*2.5-Math.sin(heading)*vel*.15+(Math.random()-.5),vy:.8+Math.random()*.8,vz:sideZ*2.5-Math.cos(heading)*vel*.15+(Math.random()-.5)};d.scale.setScalar(.6);d.material.opacity=.7;d.visible=true}}}
 for(let m of skidMarks)if(m.visible){m.userData.life-=dt;if(m.userData.life<=0)m.visible=false;else m.material.opacity=m.userData.start*Math.min(1,m.userData.life/3)}
 for(let d of skidDust)if(d.visible){let u=d.userData;u.life-=dt;if(u.life<=0){d.visible=false;continue}d.position.x+=u.vx*dt;d.position.y+=u.vy*dt;d.position.z+=u.vz*dt;u.vx*=Math.exp(-2*dt);u.vz*=Math.exp(-2*dt);let k=1-u.life/u.max;d.scale.setScalar(.6+k*2.6);d.material.opacity=.55*(1-k)}}
function scootData(){if(scootSave)return scootSave;scootSave={points:0,owned:['stock'],equipped:'stock',skinsOwned:['none'],skin:'none'};try{let s=JSON.parse(localStorage.getItem('trickboundScoot')||'{}');if(Number.isFinite(s.points)&&s.points>=0)scootSave.points=Math.floor(s.points);if(Array.isArray(s.owned))scootSave.owned=[...new Set(['stock',...s.owned.filter(id=>SHOP_SCOOTERS.some(x=>x.id===id))])];if(scootSave.owned.includes(s.equipped))scootSave.equipped=s.equipped;if(Array.isArray(s.skinsOwned))scootSave.skinsOwned=[...new Set(['none',...s.skinsOwned.filter(id=>SHOP_SKINS.some(x=>x.id===id))])];if(scootSave.skinsOwned.includes(s.skin))scootSave.skin=s.skin}catch{}return scootSave}
function saveScoot(){try{localStorage.setItem('trickboundScoot',JSON.stringify(scootData()))}catch{}refreshShopButton()}
function equippedScooter(){return SHOP_SCOOTERS.find(s=>s.id===scootData().equipped)||SHOP_SCOOTERS[0]}
function scooterBoost(stat){return rideMode==='scooter'?equippedScooter()[stat]:1}
function applyEquippedScooter(){let s=equippedScooter();if(s.deck===null){applyLook();return}deckMat.color.setHex(s.deck);deckMat.map=null;deckMat.metalness=s.gold?.6:.1;deckMat.roughness=s.gold?.3:.6;deckMat.needsUpdate=true}
function refreshShopButton(){let b=$('shopBtn');if(b)b.innerHTML='◎ <span>SHOP · '+scootData().points+' TP</span>'}
// Rider skins recolor the shirt, helmet and pants on top of the rider's own look.
var SHOP_SKINS=[{id:'none',name:'YOUR LOOK',desc:'Your own outfit colors',price:0},{id:'camo',name:'STREET CAMO',desc:'Olive camo greens',price:100,shirt:0x5b6b3a,helmet:0x3d4a2a,pants:0x7a6a4a},{id:'neon',name:'NEON RIDER',desc:'Glowing green and pink',price:150,shirt:0x39ff88,helmet:0xff3cac,pants:0x1b1b2f,glow:true},{id:'ice',name:'ICE KING',desc:'Frosty blues and white',price:250,shirt:0xbfe9ff,helmet:0xffffff,pants:0x6fa8d6},{id:'lava',name:'LAVA',desc:'Molten orange with a glow',price:300,shirt:0xff5a1f,helmet:0x2a0f08,pants:0x8a1c0c,glow:true},{id:'galaxy',name:'GALAXY',desc:'Deep purple space suit',price:450,shirt:0x5a2d9c,helmet:0x16123a,pants:0x2b1f5c,glow:true},{id:'goldChamp',name:'GOLD CHAMP',desc:'Solid gold, head to toe',price:800,shirt:0xf3c752,helmet:0xf3c752,pants:0xd9a93a,gold:true}];
function applyEquippedSkin(){if(typeof SHOP_SKINS==='undefined'||!SHOP_SKINS||typeof SHOP_SCOOTERS==='undefined'||!SHOP_SCOOTERS)return;let k=SHOP_SKINS.find(x=>x.id===scootData().skin);for(let m of [shirtMat,helmetMat,pantsMat]){if(m.emissive)m.emissive.setHex(0x000000)}if(!k||k.id==='none')return;for(let [m,c] of [[shirtMat,k.shirt],[helmetMat,k.helmet],[pantsMat,k.pants]]){m.color.setHex(c);m.map=null;m.metalness=k.gold?.6:0;m.roughness=k.gold?.3:1;if(k.glow&&m.emissive){m.emissive.setHex(c);m.emissiveIntensity=.35}m.needsUpdate=true}}
// Every landed trick earns Trick points; clean landings and combos earn more.
function awardTrickPoints(quality,tricks,combo){let earned=tricks*(quality==='sketchy'?4:10)+(combo>=3?combo*5:0);if(earned<=0)return;scootData().points+=earned;saveScoot();$('trick').textContent+=' · +'+earned+' TP'}
function refreshScootHud(){let h=$('scootHud');if(!scootMatch){h.classList.add('hidden');return}h.classList.remove('hidden');let m=scootMatch;if(m.phase==='countdown'){h.innerHTML=`<b>SCOOT vs ${m.npc.name}</b><span>First to fall loses · land a trick every ${SCOOT_TRICK_WINDOW}s</span><em>${Math.ceil(m.countdown)}</em>`;return}let left=Math.max(0,m.window);h.innerHTML=`<b>SCOOT vs ${m.npc.name}</b><span>YOU ${m.playerTricks} · ${m.npc.name} ${m.npcTricks}${m.lastNpcTrick?' · '+m.npc.name+': '+m.lastNpcTrick+' ✓':''}</span><em class="${left<4?'urgent':''}">LAND A TRICK · ${left.toFixed(1)}s</em>`}
function scootChallenge(npc=scootPromptNpc){if(!npc||scootMatch||!started||drawer||destination||crashTimer>0||npc.fallen>0)return;scootMatch={npc,phase:'countdown',countdown:3,window:SCOOT_TRICK_WINDOW,playerTricks:0,npcTricks:0,lastNpcTrick:''};npc.target=null;showToast(npc.name+': "YOU\'RE ON!"');refreshScootHud()}
function scootEnd(won,reason){let m=scootMatch;if(!m)return;scootMatch=null;refreshScootHud();if(won){let earned=m.npc.reward+m.playerTricks*5;scootData().points+=earned;saveScoot();showToast(reason+' · YOU WIN +'+earned+' TP');toastTime=4}else{showToast(reason+' · '+m.npc.name+' WINS');toastTime=4}}
function scootNpcFell(){if(scootMatch&&scootMatch.phase==='live')scootEnd(true,scootMatch.npc.name+' FELL!')}
function scootPlayerFell(){if(scootMatch&&scootMatch.phase==='live')setTimeout(()=>scootEnd(false,'YOU FELL!'),0)}
function scootPlayerLanded(){if(scootMatch&&scootMatch.phase==='live'){scootMatch.playerTricks++;scootMatch.window=SCOOT_TRICK_WINDOW;refreshScootHud()}}
function scootCancel(){if(scootMatch){scootMatch=null;refreshScootHud();setTimeout(()=>showToast('SCOOT CANCELLED'),0)}}
function updateScoot(dt){
 let m=scootMatch;
 if(m){if(drawer||!started)return;if(m.phase==='countdown'){m.countdown-=dt;if(m.countdown<=0){m.phase='live';showToast('SCOOT! · GO!')}refreshScootHud()}else{m.window-=dt;if(m.window<=0){scootEnd(false,'TOO SLOW! NO TRICK IN '+SCOOT_TRICK_WINDOW+'s');return}refreshScootHud()}}
 let nearest=null;if(!m&&started&&!drawer&&!destination&&crashTimer<=0){let best=7;for(let n of npcRiders){if(n.fallen>0)continue;let d=Math.hypot(n.x-pos.x,n.z-pos.z);if(d<best){best=d;nearest=n}}}
 if(nearest!==scootPromptNpc){scootPromptNpc=nearest;let p=$('scootPrompt');if(nearest){p.innerHTML=`<b>Y</b> PLAY SCOOT WITH ${nearest.name} <small>${nearest.level} · WIN ${nearest.reward}+ TP</small>`;p.classList.remove('hidden')}else p.classList.add('hidden')}
}
function scootShop(c){let d=scootData();let intro=document.createElement('p');intro.className='chart-intro';intro.innerHTML=`You have <b>${d.points} Trick points</b>. Every trick you land earns points — clean landings and combos earn more. You can also ride up to a rider in the park and press <b>Y</b> to play Scoot for bonus points.`;c.appendChild(intro);if(rideMode!=='scooter'){let n=document.createElement('p');n.className='binding-note';n.textContent='Scooter boosts only apply when you ride the scooter.';c.appendChild(n)}
 for(let s of SHOP_SCOOTERS){let owned=d.owned.includes(s.id),equipped=d.equipped===s.id,b=document.createElement('button');b.className='option shop-item'+(equipped?' active':'');let dot=s.deck===null?'linear-gradient(135deg,#d4ed69,#65bfdb)':'#'+s.deck.toString(16).padStart(6,'0');b.innerHTML=`<i style="background:${dot}"></i><strong>${s.name}</strong><span>${s.desc}</span><em>${equipped?'RIDING':owned?'EQUIP':s.price+' TP'}</em>`;if(!owned&&d.points<s.price)b.classList.add('locked');b.onclick=()=>{if(equipped)return;if(!owned){if(d.points<s.price){showToast('NEED '+(s.price-d.points)+' MORE TP');return}d.points-=s.price;d.owned.push(s.id);showToast('BOUGHT '+s.name+'!')}else showToast('RIDING '+s.name);d.equipped=s.id;saveScoot();applyEquippedScooter();displayDrawer('shop')};c.appendChild(b)}
 let skinHead=document.createElement('div');skinHead.className='section-label';skinHead.textContent='RIDER SKINS';c.appendChild(skinHead);
 for(let k of SHOP_SKINS){let owned=d.skinsOwned.includes(k.id),worn=d.skin===k.id,b=document.createElement('button');b.className='option shop-item'+(worn?' active':'');let dot=k.id==='none'?'linear-gradient(135deg,#315b55,#e99859)':`linear-gradient(135deg,#${k.helmet.toString(16).padStart(6,'0')},#${k.shirt.toString(16).padStart(6,'0')} 55%,#${k.pants.toString(16).padStart(6,'0')})`;b.innerHTML=`<i style="background:${dot}"></i><strong>${k.name}</strong><span>${k.desc}</span><em>${worn?'WEARING':owned?'WEAR':k.price+' TP'}</em>`;if(!owned&&d.points<k.price)b.classList.add('locked');b.onclick=()=>{if(worn)return;if(!owned){if(d.points<k.price){showToast('NEED '+(k.price-d.points)+' MORE TP');return}d.points-=k.price;d.skinsOwned.push(k.id);showToast('BOUGHT '+k.name+'!')}else showToast('WEARING '+k.name);d.skin=k.id;saveScoot();applyLook();applyWardrobe();displayDrawer('shop')};c.appendChild(b)}}
function buildDestination(id){let d=destinations[id];cosmosWorld.clear();cosmosSurfaces=[];cosmosRails=[];npcRiders=[];let groundMat=new THREE.MeshStandardMaterial({color:d.ground,roughness:.85}),accentMat=new THREE.MeshStandardMaterial({color:d.accent,emissive:d.accent,emissiveIntensity:.25,metalness:.35,roughness:.4}),sphereMat=new THREE.MeshStandardMaterial({color:d.planet,emissive:d.planet,emissiveIntensity:.18,roughness:.7});let floor=new THREE.Mesh(new THREE.BoxGeometry(410,.3,410),groundMat);floor.position.y=-.2;floor.receiveShadow=true;cosmosWorld.add(floor);
 if(id==='bowl'){let cx=0,cz=25,radius=50,height=16,positions=[],indices=[],rings=30,segments=80;function bowlRise(r){return height*Math.max(0,(r-10)/(radius-10))**2}for(let i=0;i<=rings;i++){let r=radius*i/rings,y=bowlRise(r);for(let j=0;j<=segments;j++){let a=j/segments*Math.PI*2;positions.push(cx+r*Math.cos(a),y,cz+r*Math.sin(a))}}for(let i=0;i<rings;i++)for(let j=0;j<segments;j++){let a=i*(segments+1)+j,b=a+1,c=a+segments+1,e=c+1;indices.push(a,b,c,b,e,c)}let geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();let bowlMesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0xc2d6c6,roughness:.75,side:THREE.DoubleSide}));bowlMesh.receiveShadow=true;cosmosWorld.add(bowlMesh);cosmosSurfaces.push((x,z)=>{let r=Math.hypot(x-cx,z-cz);return r<=radius?bowlRise(r):0});let rim=new THREE.Mesh(new THREE.TorusGeometry(radius,.24,10,80),accentMat);rim.rotation.x=Math.PI/2;rim.position.set(cx,height+.12,cz);cosmosWorld.add(rim);let wall=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,80,1,true),groundMat);wall.material.side=THREE.DoubleSide;wall.position.set(cx,height/2,cz);cosmosWorld.add(wall);
 // A long bank lets riders reach the rim from the flat start.
 let bankGeo=new THREE.BufferGeometry();bankGeo.setAttribute('position',new THREE.Float32BufferAttribute([-11,0,-65,11,0,-65,-11,16,-25,11,16,-25],3));bankGeo.setIndex([0,2,1,1,2,3]);bankGeo.computeVertexNormals();cosmosWorld.add(new THREE.Mesh(bankGeo,new THREE.MeshStandardMaterial({color:0xa4c9b1,side:THREE.DoubleSide,roughness:.7})));cosmosSurfaces.push((x,z)=>Math.abs(x)<=11&&z>=-65&&z<=-25?16*(z+65)/40:0);for(let side of [-11,11])tube(cosmosWorld,[side,.12,-65],[side,16.12,-25],.22,accentMat);
 for(let side of [-1,1]){let track={x:side*65,z:-38,len:34,rot:0,curve:side>0?5:0};cosmosRails.push(track);let pts=[];for(let i=0;i<=48;i++){let pt=railPoint(track,-track.len/2+track.len*i/48);pts.push(new THREE.Vector3(pt.x,1.15,pt.z))}cosmosWorld.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),96,.16,8,false),accentMat));for(let i of [0,12,24,36,48])tube(cosmosWorld,[pts[i].x,0,pts[i].z],[pts[i].x,1.15,pts[i].z],.1,accentMat);createGrinder(cosmosWorld,track,side>0?1:3,side>0?0xe877a1:0x61bfdf)}return}
 let v=['moon','sun','mars','space','milky','past','future'].indexOf(id),layouts=[[[ -55,0,24,48,8],[55,0,24,48,8],[0,72,24,28,7]],[[ -46,-4,28,36,12],[52,16,20,44,9],[0,75,28,34,10]],[[ -62,10,25,52,7],[52,-6,30,40,10],[0,68,20,38,8]],[[ -50,8,20,38,9],[58,-10,30,48,7],[0,70,32,30,10]],[[ -62,-5,28,42,10],[46,12,20,52,8],[0,74,26,38,12]],[[ -48,12,32,48,6],[60,-10,24,36,11],[0,70,30,40,7]],[[ -58,2,22,40,11],[50,10,28,48,8],[0,72,26,32,12]]];
 for(let [x,z,w,l,h] of layouts[v]){let points=[x-w/2,0,z-l/2,x+w/2,0,z-l/2,x-w/2,h,z,x+w/2,h,z,x-w/2,0,z+l/2,x+w/2,0,z+l/2],geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geometry.setIndex([0,2,1,1,2,3,2,4,3,3,4,5]);geometry.computeVertexNormals();let ramp=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:d.accent,side:THREE.DoubleSide,roughness:.58,metalness:.2}));cosmosWorld.add(ramp);cosmosSurfaces.push((px,pz)=>Math.abs(px-x)<w/2&&Math.abs(pz-z)<l/2?h*(1-Math.abs(pz-z)/(l/2)):0);for(let side of [-w/2,w/2])tube(cosmosWorld,[x+side,.08,z-l/2],[x+side,h+.08,z],.16,accentMat),tube(cosmosWorld,[x+side,h+.08,z],[x+side,.08,z+l/2],.16,accentMat)}
 // Each world gets its own rail shapes and a rolling launch mound.
 let variant=['moon','sun','mars','space','milky','past','future'].indexOf(id),moundX=variant%2?0:4,moundZ=42,moundR=14+variant%3*2,moundH=4+variant%4;let moundPositions=[],moundIndices=[],rings=12,segments=48;for(let i=0;i<=rings;i++){let r=moundR*i/rings,y=moundH*(1-r/moundR)**2;for(let j=0;j<=segments;j++){let a=j/segments*Math.PI*2;moundPositions.push(moundX+r*Math.cos(a),y,moundZ+r*Math.sin(a))}}for(let i=0;i<rings;i++)for(let j=0;j<segments;j++){let a=i*(segments+1)+j,b=a+1,c=a+segments+1,e=c+1;moundIndices.push(a,c,b,b,c,e)}let moundGeo=new THREE.BufferGeometry();moundGeo.setAttribute('position',new THREE.Float32BufferAttribute(moundPositions,3));moundGeo.setIndex(moundIndices);moundGeo.computeVertexNormals();cosmosWorld.add(new THREE.Mesh(moundGeo,new THREE.MeshStandardMaterial({color:d.accent,side:THREE.DoubleSide,metalness:.22,roughness:.65})));cosmosSurfaces.push((x,z)=>{let r=Math.hypot(x-moundX,z-moundZ);return r<moundR?moundH*(1-r/moundR)**2:0});
 for(let side of [-1,1]){let track={x:side*(24+variant%3*2),z:8+variant%2*8,len:30+variant%3*4,rot:0,curve:side===1?5+variant%3*2:0};cosmosRails.push(track);let pts=[];for(let i=0;i<=48;i++){let point=railPoint(track,-track.len/2+track.len*i/48);pts.push(new THREE.Vector3(point.x,1.15,point.z))}let railMesh=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),96,.16,8,false),accentMat);cosmosWorld.add(railMesh);for(let i of [0,12,24,36,48])tube(cosmosWorld,[pts[i].x,0,pts[i].z],[pts[i].x,1.15,pts[i].z],.1,accentMat);createGrinder(cosmosWorld,track,side>0?2:0,side>0?0xe877a1:0x61bfdf)}
 let planet=new THREE.Mesh(new THREE.SphereGeometry(id==='sun'?27:18,32,20),sphereMat);planet.position.set(-85,55,135);cosmosWorld.add(planet);if(id==='milky'||id==='future'||id==='past'){let ring=new THREE.Mesh(new THREE.TorusGeometry(id==='milky'?39:27,id==='milky'?1.5:.85,10,80),accentMat);ring.position.set(90,45,130);ring.rotation.set(.55,.15,.4);cosmosWorld.add(ring);if(id==='past'||id==='future')for(let i=0;i<12;i++){let a=i*Math.PI/6;let mark=new THREE.Mesh(new THREE.BoxGeometry(1.2,4,.5),accentMat);mark.position.set(90+Math.sin(a)*24,45+Math.cos(a)*24,130);mark.rotation.z=-a;cosmosWorld.add(mark)}}
 for(let i=0;i<20;i++){let angle=i*2.399,x=Math.sin(angle)*(90+(i%3)*26),z=Math.cos(angle)*(90+(i%4)*22);if(id==='moon'||id==='mars'){let stone=new THREE.Mesh(new THREE.DodecahedronGeometry(2+(i%3),0),groundMat);stone.position.set(x,1,z);cosmosWorld.add(stone)}else{let tower=new THREE.Mesh(new THREE.ConeGeometry(1.4,5+(i%4)*2,5),accentMat);tower.position.set(x,3,z);cosmosWorld.add(tower)}}}
function setLowGravity(enabled){lowGravity=enabled;let b=$('lowGravityBtn');b.textContent=enabled?'☾ LOW GRAVITY ON':'☾ LOW GRAVITY OFF';b.setAttribute('aria-pressed',String(enabled));refreshGravityInfo();if(started)showToast(enabled?'LOW GRAVITY ON':'DESTINATION GRAVITY')}
function travelTo(id){$('travelMenu').classList.add('hidden');$('travelBtn').setAttribute('aria-expanded','false');if(drawer)closeDrawer();reset();if(id==='park'){showToast('BACK AT THE PARK');return}let d=destinations[id];if(!d)return;destination=id;buildDestination(id);world.visible=false;cosmosWorld.visible=true;scene.background=id==='bowl'?skies[park]:spaceSky;scene.environment=id==='bowl'?skyEnvs[park]:spaceEnvironment();scene.environmentIntensity=id==='bowl'?.6:.45;scene.fog.color.setHex(d.sky);scene.fog.near=220;scene.fog.far=650;camera.far=900;camera.updateProjectionMatrix();sun.color.setHex(id==='sun'?0xffc374:0xdceaff);pos.set(0,0,id==='bowl'?-82:-35);rider.position.copy(pos);camera.position.set(0,9,id==='bowl'?-98:-51);camera.lookAt(pos);$('parkName').textContent=d.name;$('parkDesc').textContent=d.desc;refreshGravityInfo();showToast(d.name+' ✦')}
$('lowGravityBtn').onclick=()=>setLowGravity(!lowGravity);$('travelBtn').onclick=()=>{let menu=$('travelMenu');menu.classList.toggle('hidden');$('travelBtn').setAttribute('aria-expanded',String(!menu.classList.contains('hidden')))};for(let b of document.querySelectorAll('[data-destination]'))b.onclick=()=>{if(!started){started=true;$('welcome').classList.add('hidden');$('hud').classList.remove('hidden');$('slowControls').classList.remove('hidden')}travelTo(b.dataset.destination)};setLowGravity(false);
function ground(x,z){if(destination){let h=0;for(let surface of cosmosSurfaces)h=Math.max(h,surface(x,z));return h}let h=0;for(let s of surfaces)h=Math.max(h,s(x,z));if(h<=0)for(let p of parkPits)h=Math.min(h,p(x,z));return h}function surfacePitch(x,z,angle){let dx=Math.sin(angle)*.7,dz=Math.cos(angle)*.7;return THREE.MathUtils.clamp(-Math.atan2(ground(x+dx,z+dz)-ground(x-dx,z-dz),1.4),-.85,.85)}function reset(){scootCancel();let returningFromSpace=!!specialCourse||spaceTrampoline||!!destination;if(destination){world.children.filter(child=>child.userData.grinder).forEach(child=>world.remove(child));npcRiders=[];for(let [i,r] of rails.filter(r=>Math.abs(r.x)<90&&Math.abs(r.z)<100).slice(0,3).entries())createGrinder(world,r,i*1.7,i%2?0xe88a9c:0x65bfdb)}destination=null;world.visible=true;cosmosWorld.visible=false;specialCourse=null;parkLoop=null;loopCooldownUntil=0;spaceTrampoline=false;applySky(park);$('gravityLabel').classList.add('hidden');$('parkName').textContent=parks[park].name;$('parkDesc').textContent=parks[park].desc;refreshGravityInfo();pos.set(0,BIG_DROP_HEIGHT,-48);heading=0;vel=0;vy=0;air=false;grind=null;driftX=0;driftZ=0;airPitch=0;tiltUsed=false;autoAlign=false;clearCombo();fakie=false;cameraOrbit=0;cameraPitch=.49;spin=0;spinTotal=0;reactionTimer=0;reactionKind='normal';bubble.visible=false;face.material.map=faces.normal;face.material.needsUpdate=true;rightArm.rotation.z=rideMode==='skateboard'?-.9:0;crashTimer=0;slopeVelocity=0;trickAnim=null;performer.rotation.set(0,0,0);person.rotation.x=0;bryPivot.position.set(0,2.6,1);bryPivot.rotation.x=0;scooter.rotation.set(0,0,0);deckPivot.rotation.y=0;bars.rotation.y=0;resetVehiclePose();rider.rotation.x=0;rider.rotation.z=0;rider.position.copy(pos);if(returningFromSpace){camera.position.set(0,BIG_DROP_HEIGHT+8,-62);camera.lookAt(pos)}}buildPark(0);reset();
function startWaterfall(){parkLoop=null;spaceTrampoline=false;specialCourse={stage:'drop',time:0,pitch:0};applySpaceSky();$('gravityLabel').textContent='✦ LOW GRAVITY';$('gravityLabel').classList.remove('hidden');grind=null;trickAnim=null;performer.rotation.set(0,0,0);bryPivot.position.set(0,2.6,1);bryPivot.rotation.set(0,0,0);resetVehiclePose();clearCombo();spinTotal=0;fakie=false;cameraOrbit=0;cameraPitch=.49;heading=0;vel=35;vy=0;air=false;driftX=driftZ=0;pos.set(1000,130,-100);camera.position.set(1000,138,-115);camera.lookAt(pos);$('parkName').textContent='SPACE WATERFALL';$('parkDesc').textContent='Low gravity · waterfall → loop → mega jump';refreshGravityInfo();showToast('LOW GRAVITY ↘')}
function startSpaceTrampoline(){if(destination)reset();parkLoop=null;specialCourse=null;spaceTrampoline=true;setRideMode('scooter');applySpaceSky();$('gravityLabel').textContent='✦ SPACE TRAMPOLINE · LOW GRAVITY';$('gravityLabel').classList.remove('hidden');$('parkName').textContent='SPACE TRAMPOLINE';$('parkDesc').textContent='Bounce between trampolines · reset to return';grind=null;trickAnim=null;performer.rotation.set(0,0,0);bryPivot.position.set(0,2.6,1);bryPivot.rotation.set(0,0,0);resetVehiclePose();clearCombo();spinTotal=0;fakie=false;cameraOrbit=0;cameraPitch=.49;heading=0;vel=0;driftX=driftZ=0;airPitch=0;tiltUsed=false;autoAlign=false;crashTimer=0;pos.set(3000,0,0);vy=32;air=true;rider.position.copy(pos);camera.position.set(3000,12,-20);camera.lookAt(pos);refreshGravityInfo();showToast('SUPER BOUNCE! ↗')}
function updateWaterfall(dt){let c=specialCourse;c.time+=dt;heading=0;driftX=driftZ=0;if(c.stage==='drop'){let t=Math.min(c.time/5.5,1);pos.set(1000,130*(1-t)*(1-t),-100+160*t);c.pitch=Math.atan2(260*(1-t),160);vel=45;if(t>=1){c.stage='run';c.time=0;c.pitch=0}}else if(c.stage==='run'){let t=Math.min(c.time/.8,1);pos.set(1000,0,60+30*t);c.pitch=0;vel=38;if(t>=1){c.stage='loop';c.time=0;showToast('LOOP-DE-LOOP ↻')}}else if(c.stage==='loop'){let t=Math.min(c.time/4,1),a=t*Math.PI*2;pos.set(1000,18*(1-Math.cos(a)),90+18*Math.sin(a));c.pitch=-a;vel=38;if(t>=1){c.stage='launch';c.time=0;c.pitch=0}}else if(c.stage==='launch'){let t=Math.min(c.time/2.5,1);pos.set(1000,30*t*t,90+45*t);c.pitch=-Math.atan2(60*t,45);vel=42;if(t>=1){c.stage='air';c.time=0;air=true;vy=0;airPitch=0;spinTotal=0;clearCombo();showToast('MEGA JUMP! · CHAIN YOUR TRICKS ↗')}}else if(c.stage==='air'){let t=Math.min(c.time/60,1);pos.set(1000,30*(1-t)+175*Math.sin(Math.PI*t),135+1080*t);vel=18;air=true;if(t>=1){air=false;c.stage='finish';c.time=0;let count=comboCount,progress=trickAnim?trickAnim.time/trickAnim.duration:null;let quality=landingQuality(progress,0);if(quality==='crash'){crash();showToast('WIPEOUT! · RESET TO TRY AGAIN')}else{trickAnim=null;trickQueue=[];performer.rotation.set(0,0,0);person.rotation.x=0;bryPivot.position.set(0,2.6,1);bryPivot.rotation.x=0;deckPivot.rotation.y=0;bars.rotation.y=0;resetVehiclePose();rider.rotation.x=0;rider.rotation.z=0;showToast(count>=3?count+'-TRICK COMBO · '+(quality==='sketchy'?'SKETCHY':'CLEAN')+' LANDING!':'MEGA JUMP COMPLETE!');if(count)react('happy')}spinTotal=0;clearCombo()}}else if(c.stage==='finish'){pos.set(1000,0,1215+Math.min(c.time*8,50));vel=0;if(c.time>6){reset();showToast('BACK AT THE PARK ↺')}}}
function crash(){if(crashTimer>0)return;crashSlide=specialCourse?null:{x:Math.sin(heading)*vel+driftX,z:Math.cos(heading)*vel+driftZ};scootPlayerFell();parkLoop=null;crashTimer=1.6;pos.y=ground(pos.x,pos.z);vel=0;vy=0;air=false;grind=null;driftX=0;driftZ=0;autoAlign=false;trickAnim=null;spinTotal=0;clearCombo();performer.rotation.set(0,0,0);person.rotation.x=0;bryPivot.position.set(0,2.6,1);bryPivot.rotation.x=0;scooter.rotation.set(0,0,0);deckPivot.rotation.y=0;bars.rotation.y=0;resetVehiclePose();react('ouch');showToast(hardCrash?'TOO BIG A DROP · WIPEOUT!':'WIPEOUT!  ↺ BACK UP IN A MOMENT');hardCrash=false}function showToast(t){$('trick').textContent=t;toastTime=2}function jump(){if(!started||drawer||air||parkLoop||crashTimer>0)return;if(grind)grind=null;clearCombo();spinTotal=0;airPitch=rider.rotation.x;tiltUsed=false;autoAlign=false;vy=spaceTrampoline?32:setups[setup].jump*rideModes[rideMode].jump*scooterBoost('jump');let bowlNow=keepBowlAt(pos.x,pos.z);if(bowlNow){vy=Math.max(vy,Math.sqrt(2*physicsGravity()*(bowlNow.depth+3)));let travel=vel<0?-1:1;if(Math.abs(vel)<12)vel=travel*12}air=true;showToast('HOP!')}function activateAirAssist(){if(started&&air&&!drawer&&crashTimer<=0){autoAlign=true;tiltUsed=true;showToast('AUTO ALIGN ↘')}}// Wilhelm scream audio: CC0/public domain, Wikimedia Commons, File:Wilhelm Scream.ogg.
const tumbleScream=new Audio('tumble-scream.mp3');tumbleScream.preload='auto';tumbleScream.volume=.72;function playTumbleScream(){try{tumbleScream.currentTime=0;const playback=tumbleScream.play();if(playback)playback.catch(()=>{})}catch{}}
function startTrick(kind){trickAnim={kind,time:0,duration:kind==='dpadDown' ? (rideMode==='scooter'?1:1.45) : kind==='dpadLeft'||kind==='dpadRight' ? 1.2 : kind==='quintKickless' ? 1.15 : kind==='buttercupKickBri' ? 1.5 : kind==='bry' ? .9 : kind==='buttercup' ? 1.05 : kind==='superman' ? .65 : kind==='freeWilly' ? .8 : trickTime(kind)};spinTotal++;showToast(trickName(kind)+' ↻');if(kind==='dpadDown'&&rideMode!=='scooter'){react('sketchy');playTumbleScream()}}function trick(kind='tailwhip'){if(!started||drawer||crashTimer>0)return;if(!air){showToast('HOP FIRST, THEN TRICK ↗');return}if(trickAnim){if(trickQueue.length<3)trickQueue.push(kind);return}startTrick(kind)}function buttercup(){if(!started||drawer||crashTimer>0||!air){trick('buttercup');return}if(trickAnim&&(trickAnim.kind==='bry'||trickAnim.kind==='tailwhip')){trickAnim.kind='buttercup';trickAnim.duration=1.05;trickAnim.time=0;showToast(trickName('buttercup')+' ↻');return}let last=trickQueue.length-1;if(last>=0&&(trickQueue[last]==='bry'||trickQueue[last]==='tailwhip')){trickQueue[last]='buttercup';showToast(trickName('buttercup')+' QUEUED');return}trick('buttercup')}function superman(){if(!started||drawer||crashTimer>0||!air){trick('superman');return}let parts=['tailwhip','barspin','turn'];if(trickAnim&&parts.includes(trickAnim.kind)){trickAnim.kind='superman';trickAnim.duration=.65;trickAnim.time=0;trickQueue=trickQueue.filter(kind=>!parts.includes(kind));deckPivot.rotation.y=0;bars.rotation.y=0;resetVehiclePose();rider.rotation.z=0;showToast(trickName('superman')+' ↗');return}trickQueue=trickQueue.filter(kind=>!parts.includes(kind));trick('superman')}function freeWilly(){if(!started||drawer||crashTimer>0||!air){trick('freeWilly');return}let parts=['bry','tailwhip','barspin','turn','buttercup','superman'];if(trickAnim&&parts.includes(trickAnim.kind)){trickAnim.kind='freeWilly';trickAnim.duration=.8;trickAnim.time=0;trickQueue=trickQueue.filter(kind=>!parts.includes(kind));performer.rotation.set(0,0,0);person.rotation.x=0;bryPivot.position.set(0,2.6,1);bryPivot.rotation.x=0;deckPivot.rotation.y=0;bars.rotation.y=0;resetVehiclePose();rider.rotation.z=0;showToast(trickName('freeWilly')+' ↗');return}trickQueue=trickQueue.filter(kind=>!parts.includes(kind));trick('freeWilly')}function recordTrick(){comboCount=specialCourse?.stage==='air'?(airClock-lastTrickAt<=2?comboCount+1:1):nextComboCount(comboCount,airClock,lastTrickAt);lastTrickAt=airClock;if(comboCount>=3)showToast(comboCount+'-TRICK COMBO · LAND IT!');else if(comboCount===2)showToast('2 TRICKS · KEEP GOING!')}
function controllerSettings(c){let label=document.createElement('div');label.className='section-label';label.textContent='CONTROLLER BUTTONS';c.appendChild(label);let note=document.createElement('p');note.className='binding-note';note.textContent='Nintendo defaults: B hop · left-stick click auto-align · D-pad up '+trickName('quintKickless')+'. L, ZL, ZR, R, X, Y and A do tricks. Choose an action and press a button to remap it.';c.appendChild(note);for(let action of ['hop','align','bry','tailwhip','barspin','turn','spin360','flip','kickless','quintKickless','dpadDown','dpadLeft','dpadRight','reset']){let b=document.createElement('button');b.className='binding';b.textContent=(({hop:'HOP',align:'AUTO-ALIGN',reset:'RESET'})[action]||trickName(action))+'  ·  '+(bindingAction===action?'PRESS A BUTTON…':'BUTTON '+(bindings[action]+1));b.onclick=()=>{bindingAction=action;displayDrawer('setup')};c.appendChild(b)}let clear=document.createElement('button');clear.className='binding';clear.textContent='RESTORE DEFAULT BUTTONS';clear.onclick=()=>{bindings={...defaultBindings};bindingAction=null;localStorage.setItem('scooterBindingsV2',JSON.stringify(bindings));displayDrawer('setup')};c.appendChild(clear)}
function cameraOptions(c){let label=document.createElement('div');label.className='section-label';label.textContent='RIGHT-STICK CAMERA';c.appendChild(label);let note=document.createElement('p');note.className='binding-note';note.textContent='Switch either axis if the camera feels backwards on your controller.';c.appendChild(note);for(let axis of ['horizontal','vertical']){let b=document.createElement('button');b.className='binding';b.textContent=axis.toUpperCase()+' · '+(cameraSettings[axis]===(axis==='horizontal'?1:-1)?'STANDARD':'REVERSED');b.onclick=()=>{cameraSettings[axis]*=-1;try{localStorage.setItem('scooterCameraV2',JSON.stringify(cameraSettings))}catch{}displayDrawer('setup')};c.appendChild(b)}}
function lookOptions(c){
 function section(title){let label=document.createElement('div');label.className='section-label';label.textContent=title;c.appendChild(label)}
 function swatchRow(key,title){section(title+' · '+palettes[key][look[key]][0].toUpperCase());let row=document.createElement('div');row.className='swatches';for(let [i,[name,value]] of palettes[key].entries()){let b=document.createElement('button');b.className='swatch'+(look[key]===i?' active':'');b.style.background=name==='Oil slick'?'linear-gradient(135deg,#315f88,#754c9c,#5d9b8c,#b69058)':'#'+value.toString(16).padStart(6,'0');b.setAttribute('aria-label',title+': '+name);b.setAttribute('aria-pressed',String(look[key]===i));b.onclick=()=>{look[key]=i;applyLook();saveLook();displayDrawer('setup')};row.appendChild(b)}c.appendChild(row)}
 section('RIDER');let riders=document.createElement('div');riders.className='shape-options';for(let [id,label] of [['original','Original rider'],['girl','Girl rider']]){let b=document.createElement('button');b.className='binding'+(riderAppearance.rider===id?' selected':'');b.textContent=label;b.setAttribute('aria-pressed',String(riderAppearance.rider===id));b.onclick=()=>{riderAppearance.rider=id;applyRiderAppearance();saveRiderAppearance();displayDrawer('setup')};riders.appendChild(b)}c.appendChild(riders);if(riderAppearance.rider==='girl'){section('HAIR COLOR · '+hairColors[riderAppearance.hair][0].toUpperCase());let hairSwatches=document.createElement('div');hairSwatches.className='swatches';for(let [i,[name,value]] of hairColors.entries()){let b=document.createElement('button');b.className='swatch'+(riderAppearance.hair===i?' active':'');b.style.background='#'+value.toString(16).padStart(6,'0');b.setAttribute('aria-label','Hair: '+name);b.setAttribute('aria-pressed',String(riderAppearance.hair===i));b.onclick=()=>{riderAppearance.hair=i;applyRiderAppearance();saveRiderAppearance();displayDrawer('setup')};hairSwatches.appendChild(b)}c.appendChild(hairSwatches)}
 section('CLOTHES');let outfits=document.createElement('div');outfits.className='shape-options';for(let [i,name] of outfitNames.entries()){let b=document.createElement('button');b.className='binding'+(wardrobe.outfit===i?' selected':'');b.textContent=name;b.setAttribute('aria-pressed',String(wardrobe.outfit===i));b.onclick=()=>{wardrobe.outfit=i;applyWardrobe();saveWardrobe();displayDrawer('setup')};outfits.appendChild(b)}c.appendChild(outfits);function clothingColors(key,title,colors){section(title+' · '+colors[wardrobe[key]][0].toUpperCase());let row=document.createElement('div');row.className='swatches';for(let [i,[name,value]] of colors.entries()){let b=document.createElement('button');b.className='swatch'+(wardrobe[key]===i?' active':'');b.style.background='#'+value.toString(16).padStart(6,'0');b.setAttribute('aria-label',title+': '+name);b.setAttribute('aria-pressed',String(wardrobe[key]===i));b.onclick=()=>{wardrobe[key]=i;applyWardrobe();saveWardrobe();displayDrawer('setup')};row.appendChild(b)}c.appendChild(row)}function wardrobeChoices(key,title,names){section(title);let row=document.createElement('div');row.className='shape-options';for(let [i,name] of names.entries()){let b=document.createElement('button');b.className='binding'+(wardrobe[key]===i?' selected':'');b.textContent=name;b.setAttribute('aria-pressed',String(wardrobe[key]===i));b.onclick=()=>{wardrobe[key]=i;applyWardrobe();saveWardrobe();displayDrawer('setup')};row.appendChild(b)}c.appendChild(row)}wardrobeChoices('wings','WINGS',wingNames);if(wardrobe.wings)clothingColors('wingColor','Wing color',accessoryColors);if(wardrobe.outfit===3){wardrobeChoices('sweaterPattern','SWEATER DESIGN',sweaterPatterns);clothingColors('sweaterAccent','Sweater accent',accessoryColors)}clothingColors('pants','Pants',pantsColors);wardrobeChoices('shoeStyle','SNEAKER STYLE',shoeNames);clothingColors('shoes','Shoes',shoeColors);clothingColors('shoeAccent','Sneaker accent',accessoryColors);
 if(rideMode==='scooter'){section('REAL SCOOTER DESIGNS');let note=document.createElement('p');note.className='binding-note';note.textContent='Stylized designs inspired by real scooters. Pick one, then customize its colors below.';c.appendChild(note);for(let [id,model] of Object.entries(scooterModels)){let b=document.createElement('button');b.className='option'+(selectedModel===id?' active':'');b.innerHTML=`<strong>${model.name}</strong><span>${model.desc}</span>`;b.setAttribute('aria-pressed',String(selectedModel===id));b.onclick=()=>{chooseScooterModel(id);displayDrawer('setup')};c.appendChild(b)}stickerOptions(c)}section('FULL RIDE');let gold=document.createElement('button');let allGold=['deck','bars','grips','wheels'].every(k=>palettes[k][look[k]][0]==='Gold');gold.className='gold-preset'+(allGold?' selected':'');gold.textContent='✦  ALL GOLD';gold.setAttribute('aria-pressed',String(allGold));gold.onclick=()=>{for(let k of ['deck','bars','grips','wheels'])look[k]=palettes[k].findIndex(option=>option[0]==='Gold');applyLook();saveLook();displayDrawer('setup')};c.appendChild(gold);swatchRow('deck',rideMode==='bmx'?'Frame':'Deck');section('HANDLEBAR SHAPE');let shapes=document.createElement('div');shapes.className='shape-options';['Classic T','Wide T','Rise','Reaper Y','Kink'].forEach((name,i)=>{let b=document.createElement('button');b.className='binding'+(look.barStyle===i?' selected':'');b.textContent=name;b.setAttribute('aria-pressed',String(look.barStyle===i));b.onclick=()=>{look.barStyle=i;applyLook();saveLook();displayDrawer('setup')};shapes.appendChild(b)});c.appendChild(shapes);swatchRow('bars','Handlebars');swatchRow('grips','Grips');swatchRow('wheels','Wheels');swatchRow('shirt','Rider shirt');swatchRow('helmet','Helmet');swatchRow('skin','Skin tone');
}
// Each chart entry uses the same action and bindings as the live controls.
const trickChartEntries=[{kind:'tailwhip',key:'Q'},{kind:'barspin',key:'E'},{kind:'turn',key:'Z'},{kind:'spin360',key:'C'},{kind:'flip',key:'X'},{kind:'kickless',key:'V'},{kind:'bry',key:'B'},{kind:'quintKickless',key:'H'},{kind:'dpadDown',key:'T'},{kind:'dpadLeft',key:'F'},{kind:'dpadRight',key:'G'},{kind:'buttercup',key:'B + Q',chord:['bry','tailwhip']},{kind:'superman',key:'Q + E + Z',chord:['tailwhip','barspin','turn']},{kind:'freeWilly',key:'B + Q + E + Z',chord:['bry','tailwhip','barspin','turn']},{kind:'buttercupKickBri',key:'N',stickChord:true}];let chartMode=rideMode;
function padLabel(index){let names=['B','A','Y','X','L','R','ZL','ZR','−','+','Left stick click','Right stick click','D-pad ↑','D-pad ↓','D-pad ←','D-pad →'];return names[index]||('Button '+(index+1))}function trickChart(c){let lead=document.createElement('p');lead.className='chart-intro';lead.textContent='Hop first, then press a trick while you’re in the air. Pick a ride to see every move.';c.appendChild(lead);let tabs=document.createElement('div');tabs.className='chart-tabs';tabs.setAttribute('aria-label','Choose a ride’s trick chart');for(let [id,mode] of Object.entries(rideModes)){let b=document.createElement('button');b.className='binding'+(chartMode===id?' selected':'');b.textContent=mode.name;b.setAttribute('aria-pressed',String(chartMode===id));b.onclick=()=>{chartMode=id;displayDrawer('tricks')};tabs.appendChild(b)}c.appendChild(tabs);let how=document.createElement('p');how.className='chart-note';how.textContent='CONTROLLER BUTTONS FOLLOW YOUR SETUP';c.appendChild(how);let list=document.createElement('div');list.className='trick-list';for(let [i,entry] of trickChartEntries.entries()){let row=document.createElement('div');row.className='chart-row';let number=document.createElement('span');number.className='chart-number';number.textContent=String(i+1).padStart(2,'0');let content=document.createElement('div');let title=document.createElement('strong');title.textContent=trickName(entry.kind,chartMode);let controls=document.createElement('div');controls.className='chart-controls';let pad=entry.stickChord?'Left stick click + Right stick click':(entry.chord||[entry.kind]).map(action=>padLabel(bindings[action])).join(' + ');let gamepad=document.createElement('span');gamepad.textContent='CONTROLLER  '+pad;let keyboard=document.createElement('span');keyboard.textContent='KEYBOARD  '+entry.key;controls.append(gamepad,keyboard);content.append(title,controls);row.append(number,content);list.appendChild(row)}c.appendChild(list);let extra=document.createElement('p');extra.className='chart-extra';extra.textContent='Grind: hop onto a rail while riding along it. Chain 3 or more quick tricks in one jump and land clean for a combo. The 180 can put you into fakie.';c.appendChild(extra)}
function displayDrawer(which){if(which==='tricks'&&drawer!=='tricks')chartMode=rideMode;let savedScroll=which===drawer?$('drawer').scrollTop:0;drawer=which;$('drawer').classList.remove('hidden');$('drawerTitle').textContent=which==='shop'?'Scooter shop':which==='parks'?'Pick a park':which==='rides'?'Choose your ride':which==='tricks'?'Trick chart':'Ride setup';$('drawerEyebrow').textContent=which==='shop'?'SPEND YOUR SCOOT POINTS':which==='parks'?'CHANGE YOUR SCENERY':which==='rides'?'SWITCH IT UP':which==='tricks'?'THE COMPLETE MOVE LIST':'MAKE IT YOURS';let c=$('drawerContent');c.innerHTML='';if(which==='parks'){parks.forEach((p,i)=>{let b=document.createElement('button');b.className='option'+(park===i?' active':'');b.innerHTML=`<strong>${p.name}</strong><span>${p.desc}</span>`;b.onclick=()=>{park=i;buildPark(park);reset();$('parkName').textContent=p.name;$('parkDesc').textContent=p.desc;closeDrawer()};c.appendChild(b)})}else if(which==='rides'){for(let [id,mode] of Object.entries(rideModes)){let b=document.createElement('button');b.className='option'+(rideMode===id?' active':'');b.innerHTML=`<strong>${mode.name}</strong><span>${mode.desc}</span>`;b.onclick=()=>{setRideMode(id);reset();closeDrawer()};c.appendChild(b)}let trampoline=document.createElement('button');trampoline.className='option';trampoline.innerHTML='<strong>SPACE TRAMPOLINE</strong><span>Scooter tricks on a super-bouncy trampoline in the galaxy</span>';trampoline.onclick=()=>{closeDrawer();startSpaceTrampoline()};c.appendChild(trampoline);let note=document.createElement('p');note.className='binding-note';note.textContent='Choose a ride or bounce in space. Trick names and animations change with your ride.';c.appendChild(note)}else if(which==='shop'){scootShop(c)}else if(which==='tricks'){trickChart(c)}else{avatarOptions(c);let label=document.createElement('div');label.className='section-label';label.textContent='RIDE STYLE';c.appendChild(label);setups.forEach((p,i)=>{let b=document.createElement('button');b.className='option'+(setup===i?' active':'');b.innerHTML=`<strong>${p.name}</strong><span>${p.desc}</span>`;b.onclick=()=>{setup=i;displayDrawer('setup')};c.appendChild(b)});speedOptions(c);lookOptions(c);cameraOptions(c);controllerSettings(c)}$('drawer').scrollTop=savedScroll}function closeDrawer(){bindingAction=null;drawer='';$('drawer').classList.add('hidden')}
// Keep the game effects available to the recording, without airborne music.
let airAudio=null,airCaptureAudio=null;
function unlockAirAudio(){try{if(!airAudio){let AudioClass=window.AudioContext||window.webkitAudioContext;if(!AudioClass)return;airAudio=new AudioClass();try{airCaptureAudio=airAudio.createMediaStreamDestination();let effect=airAudio.createMediaElementSource(tumbleScream);effect.connect(airAudio.destination);effect.connect(airCaptureAudio)}catch{airCaptureAudio=null}}if(airAudio.state==='suspended')airAudio.resume().catch(()=>{})}catch{}}
addEventListener('pointerdown',unlockAirAudio);addEventListener('keydown',unlockAirAudio);
// Record gameplay at normal speed; replay and export the finished clip at half speed.
let activeClip=null,clipUrl='',slowClipUrl='',clipProcessing=false,slowExport=null,clipGeneration=0;function refreshRecordButton(){let b=$('slowMoBtn');b.textContent=clipRecording?'■ STOP RECORDING':'● RECORD CLIP';b.classList.toggle('active',clipRecording);b.setAttribute('aria-pressed',String(clipRecording))}
function openClip(){if(!clipUrl)return;replayVisible=true;$('photoCard').classList.add('hidden');$('clipCard').classList.remove('hidden');let v=$('clipVideo');v.playbackRate=.5;v.currentTime=0;let result=v.play();if(result)result.catch(()=>{})}function closeClip(){replayVisible=false;$('clipVideo').pause();$('clipCard').classList.add('hidden')}$('closeClip').onclick=closeClip;$('replayBtn').onclick=openClip;
$('clipDownload').onclick=e=>{if($('clipDownload').getAttribute('aria-disabled')==='true')e.preventDefault()};
function setClipDownload(url,type,notice){let link=$('clipDownload');link.href=url;link.download=type.includes('mp4')?'trickbound-slow-motion.mp4':'trickbound-slow-motion.webm';link.textContent='↓ SAVE CLIP';link.setAttribute('aria-disabled','false');link.classList.remove('disabled');$('clipNotice').textContent=notice}
function cancelSlowExport(){if(!slowExport)return;let e=slowExport;slowExport=null;e.video.pause();if(e.recorder&&e.recorder.state!=='inactive')e.recorder.stop();if(e.stream)e.stream.getTracks().forEach(track=>track.stop());if(e.audioSource)e.audioSource.disconnect()}
function prepareSlowExport(rawUrl,type,hasAudio){cancelSlowExport();let generation=++clipGeneration,video=document.createElement('video');video.playsInline=true;video.preload='auto';video.defaultPlaybackRate=.5;video.playbackRate=.5;let exp={video,recorder:null,stream:null,audioSource:null};slowExport=exp;let link=$('clipDownload');link.removeAttribute('href');link.textContent='PREPARING SLOW-MOTION CLIP…';link.setAttribute('aria-disabled','true');link.classList.add('disabled');$('clipNotice').textContent='The slow-motion download is being prepared while you watch.';
 function fallback(){if(generation!==clipGeneration)return;cancelSlowExport();setClipDownload(rawUrl,type,'Slow-motion replay is available; this download is normal speed.')}
 video.onerror=fallback;video.onloadedmetadata=()=>{try{video.playbackRate=.5;let canvas=document.createElement('canvas');canvas.width=Math.max(2,video.videoWidth);canvas.height=Math.max(2,video.videoHeight);let ctx=canvas.getContext('2d',{alpha:false});if(!ctx||!canvas.captureStream)throw Error('Capture unavailable');let stream=canvas.captureStream(30);exp.stream=stream;let audioIncluded=false;if(hasAudio&&airAudio&&airAudio.state==='running'){try{let destination=airAudio.createMediaStreamDestination(),source=airAudio.createMediaElementSource(video);source.connect(destination);exp.audioSource=source;let track=destination.stream.getAudioTracks()[0];if(track){stream.addTrack(track.clone());audioIncluded=true}}catch{}}let opts={videoBitsPerSecond:2500000};if(type&&MediaRecorder.isTypeSupported?.(type))opts.mimeType=type;let recorder=new MediaRecorder(stream,opts),chunks=[];exp.recorder=recorder;recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};recorder.onerror=fallback;recorder.onstop=()=>{stream.getTracks().forEach(track=>track.stop());if(exp.audioSource)exp.audioSource.disconnect();if(generation!==clipGeneration||slowExport!==exp)return;slowExport=null;let format=recorder.mimeType||type||'video/webm',blob=new Blob(chunks,{type:format});if(!blob.size){fallback();return}if(slowClipUrl)URL.revokeObjectURL(slowClipUrl);slowClipUrl=URL.createObjectURL(blob);setClipDownload(slowClipUrl,format,audioIncluded?'Slow-motion video with game audio.':'Slow-motion video.');};video.onended=()=>{if(recorder.state!=='inactive')recorder.stop()};recorder.start(1000);function draw(){if(slowExport!==exp)return;if(video.readyState>=2)ctx.drawImage(video,0,0,canvas.width,canvas.height);if(!video.ended)requestAnimationFrame(draw)}draw();let result=video.play();if(result)result.catch(fallback)}catch{fallback()}};video.src=rawUrl;video.load()}
function startClip(){if(!window.MediaRecorder||!renderer.domElement.captureStream){showToast('RECORDING NOT SUPPORTED');return false}let stream=null;try{unlockAirAudio();let source=renderer.domElement,scale=Math.min(1,1280/source.width,720/source.height),captureCanvas=document.createElement('canvas');captureCanvas.width=Math.max(2,Math.floor(source.width*scale/2)*2);captureCanvas.height=Math.max(2,Math.floor(source.height*scale/2)*2);let captureContext=captureCanvas.getContext('2d',{alpha:false}),hasAudio=false;stream=captureCanvas.captureStream(30);if(airCaptureAudio){let audioTrack=airCaptureAudio.stream.getAudioTracks()[0];if(audioTrack){stream.addTrack(audioTrack.clone());hasAudio=true}}let mime=['video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(type=>MediaRecorder.isTypeSupported?.(type)),options={videoBitsPerSecond:2500000};if(mime)options.mimeType=mime;let recorder=new MediaRecorder(stream,options),clip={recorder,stream,chunks:[],hasAudio,captureCanvas,captureContext};activeClip=clip;recorder.ondataavailable=e=>{if(e.data&&e.data.size)clip.chunks.push(e.data)};recorder.onerror=()=>{showToast('CLIP RECORDING FAILED')};recorder.onstop=()=>{clipProcessing=false;clip.stream.getTracks().forEach(track=>track.stop());if(activeClip===clip)activeClip=null;let type=recorder.mimeType||mime||'video/webm',blob=new Blob(clip.chunks,{type});if(!blob.size){showToast('COULD NOT SAVE CLIP');return}cancelSlowExport();if(clipUrl)URL.revokeObjectURL(clipUrl);clipUrl=URL.createObjectURL(blob);$('clipVideo').src=clipUrl;$('replayBtn').classList.remove('hidden');showToast('SLOW-MOTION REPLAY!');openClip();prepareSlowExport(clipUrl,type,clip.hasAudio)};recorder.start(1000);showToast('RECORDING ●');return true}catch{if(stream)stream.getTracks().forEach(track=>track.stop());activeClip=null;showToast('RECORDING UNAVAILABLE');return false}}
function toggleSlowMotion(){if(!started||drawer||replayVisible||clipProcessing)return;if(!clipRecording){if(!startClip())return;clipRecording=true}else{clipRecording=false;if(activeClip&&activeClip.recorder.state!=='inactive'){clipProcessing=true;activeClip.recorder.stop()}else showToast('RECORDING STOPPED')}refreshRecordButton()}$('slowMoBtn').onclick=toggleSlowMotion;
// Capture the actual rendered frame immediately after drawing, while the rider is in the air.
let photoRequested=false;function requestAirPhoto(){if(started&&air&&!drawer&&crashTimer<=0)photoRequested=true}function captureAirPhoto(){photoRequested=false;try{let image=renderer.domElement.toDataURL('image/png');$('photoPreview').src=image;$('photoDownload').href=image;$('photoCard').classList.remove('hidden');showToast('PHOTO TAKEN! ✳')}catch{showToast('COULD NOT TAKE PHOTO')}}$('closePhoto').onclick=()=>{$('photoCard').classList.add('hidden')};
$('ride').onclick=()=>{started=true;$('welcome').classList.add('hidden');$('hud').classList.remove('hidden');$('slowControls').classList.remove('hidden')};$('helpBtn').onclick=()=>$('help').classList.remove('hidden');$('closeHelp').onclick=$('gotIt').onclick=()=>$('help').classList.add('hidden');$('parksBtn').onclick=()=>displayDrawer('parks');$('ridesBtn').onclick=()=>displayDrawer('rides');$('setupBtn').onclick=()=>displayDrawer('setup');$('tricksBtn').onclick=()=>displayDrawer('tricks');$('shopBtn').onclick=()=>displayDrawer('shop');$('scootPrompt').onclick=()=>scootChallenge();$('helpTricksBtn').onclick=()=>{$('help').classList.add('hidden');displayDrawer('tricks')};$('closeDrawer').onclick=closeDrawer;$('resetBtn').onclick=reset;
addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||e.target.closest?.('#photoCard, #clipCard'))return;if(e.target.closest?.('#slowControls')&&(e.code==='Space'||e.code==='Enter'))return;if(replayVisible){if(e.code==='Escape')closeClip();return}if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(!keys[e.code]){let superChord=(keys.KeyQ||e.code==='KeyQ')&&(keys.KeyE||e.code==='KeyE')&&(keys.KeyZ||e.code==='KeyZ');let allChord=superChord&&(keys.KeyB||e.code==='KeyB');if(allChord&&['KeyQ','KeyE','KeyZ','KeyB'].includes(e.code))freeWilly();else if(superChord&&['KeyQ','KeyE','KeyZ'].includes(e.code))superman();if(e.code==='Space'){if(wardrobe.wings){if(!air)jump();if(started&&!drawer&&crashTimer<=0)showToast('HOLD SPACE TO FLY ↗')}else if(air)requestAirPhoto();else jump()}if(e.code==='KeyO')requestAirPhoto();if(e.code==='ShiftLeft'||e.code==='ShiftRight')activateAirAssist();if(e.code==='KeyB'&&!allChord){if(keys.KeyQ)buttercup();else trick('bry')}if(e.code==='KeyQ'&&!superChord&&!allChord){if(keys.KeyB)buttercup();else trick('tailwhip')}if(e.code==='KeyE'&&!superChord&&!allChord)trick('barspin');if(e.code==='KeyZ'&&!superChord&&!allChord)trick('turn');if(e.code==='KeyX')trick('flip');if(e.code==='KeyC')trick('spin360');if(e.code==='KeyV')trick('kickless');if(e.code==='KeyN')trick('buttercupKickBri');if(e.code==='KeyH')trick('quintKickless');if(e.code==='KeyT')trick('dpadDown');if(e.code==='KeyP')toggleSlowMotion();if(e.code==='KeyF')trick('dpadLeft');if(e.code==='KeyG')trick('dpadRight');if(e.code==='KeyR')reset();if(e.code==='KeyY')scootChallenge();if(e.code==='Escape')closeDrawer()}keys[e.code]=true});addEventListener('keyup',e=>keys[e.code]=false);addEventListener('focusin',e=>{if(e.target instanceof HTMLInputElement)keys={}});addEventListener('blur',()=>keys={});addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
let last=performance.now(),prevButtons=[],pendingStickAlign=0,pendingStickCamera=0;function frame(now){requestAnimationFrame(frame);let dt=THREE.MathUtils.clamp((now-last)/1000,0,.033);last=now;if(replayVisible){renderer.render(scene,camera);return}let gp=[...(navigator.getGamepads?.()||[])].find(Boolean);$('padStatus').innerHTML=gp?'<i></i> CONTROLLER CONNECTED':'<i></i> KEYBOARD READY';let axis=gp&&Math.abs(gp.axes[0]||0)>.14?gp.axes[0]:0;let vert=gp&&Math.abs(gp.axes[1]||0)>.35?gp.axes[1]:0;let buttons=gp?gp.buttons.map(b=>b.pressed||b.value>.5):[];let wasDrift=bmxDrift;let trig=i=>!!(gp&&gp.buttons[i]&&(gp.buttons[i].pressed||gp.buttons[i].value>.3));bmxDrift=((trig(bindings.tailwhip)&&trig(bindings.barspin))||(trig(6)&&trig(7))||!!keys.ShiftLeft||!!keys.ShiftRight)&&rideMode==='bmx'&&started&&!drawer&&!air&&!grind&&!parkLoop&&!specialCourse&&crashTimer<=0&&Math.abs(vel)>1.5;if(bmxDrift&&!wasDrift)showToast('DRIFT!');function pressed(i){return buttons[i]&&!prevButtons[i]}let fresh=buttons.findIndex((v,i)=>v&&!prevButtons[i]);if(bindingAction&&fresh>=0){let old=bindings[bindingAction];for(let action of Object.keys(bindings)){if(action!==bindingAction&&bindings[action]===fresh)bindings[action]=old}bindings[bindingAction]=fresh;bindingAction=null;try{localStorage.setItem('scooterBindingsV2',JSON.stringify(bindings))}catch{}displayDrawer('setup')}else if(!bindingAction&&!replayVisible){if(!started&&fresh>=0){started=true;$('welcome').classList.add('hidden');$('hud').classList.remove('hidden');$('slowControls').classList.remove('hidden')}else {if(pressed(bindings.hop))jump();if(pressed(bindings.align)){if(bindings.align===10)pendingStickAlign=now+180;else activateAirAssist()};let stickChord=buttons[10]&&buttons[11],wasStickChord=prevButtons[10]&&prevButtons[11];if(stickChord&&!wasStickChord){pendingStickAlign=0;pendingStickCamera=0;trick('buttercupKickBri')}else if(!stickChord){if(pressed(11))pendingStickCamera=now+180;if(pendingStickAlign&&now>=pendingStickAlign){pendingStickAlign=0;activateAirAssist()}if(pendingStickCamera&&now>=pendingStickCamera){pendingStickCamera=0;cameraOrbit=0;cameraPitch=.49}}let superChord=buttons[bindings.tailwhip]&&buttons[bindings.barspin]&&buttons[bindings.turn],wasSuper=prevButtons[bindings.tailwhip]&&prevButtons[bindings.barspin]&&prevButtons[bindings.turn];let allChord=superChord&&buttons[bindings.bry],wasAll=wasSuper&&prevButtons[bindings.bry];let chord=buttons[bindings.bry]&&buttons[bindings.tailwhip],wasChord=prevButtons[bindings.bry]&&prevButtons[bindings.tailwhip];if(allChord&&!wasAll)freeWilly();else if(!allChord&&superChord&&!wasSuper)superman();else if(!allChord&&!superChord&&chord&&!wasChord)buttercup();let scootPress=!air&&scootPromptNpc&&!scootMatch&&pressed(bindings.flip);if(scootPress)scootChallenge();for(let kind of Object.keys(trickNames))if(!(scootPress&&kind==='flip')&&!(bmxDrift&&(bindings[kind]===6||bindings[kind]===7||kind==='tailwhip'||kind==='barspin'))&&!(allChord&&['bry','tailwhip','barspin','turn'].includes(kind))&&!(superChord&&['tailwhip','barspin','turn'].includes(kind))&&!(chord&&(kind==='bry'||kind==='tailwhip'))&&pressed(bindings[kind]))trick(kind);if(minusTapped()&&!Object.values(bindings).includes(8)&&!drawer){let ids=Object.keys(rideModes);setRideMode(ids[(ids.indexOf(rideMode)+1)%ids.length]);reset();showToast(rideModes[rideMode].name)}plusTick(!!buttons[bindings.reset]);}}prevButtons=buttons;
 if(started&&!drawer&&!replayVisible&&$('help').classList.contains('hidden')){
 if(!destination&&!specialCourse&&Math.abs(pos.x)<4&&Math.abs(pos.z+68)<3&&pos.y<4)startWaterfall();
 if(air)airClock+=dt;
 if(crashTimer>0){crashTimer=Math.max(0,crashTimer-dt);crashTumble(dt);}
 else {
 let cameraX=gp&&Math.abs(gp.axes[2]||0)>.16?gp.axes[2]:0;let cameraY=gp&&Math.abs(gp.axes[3]||0)>.16?gp.axes[3]:0;cameraOrbit+=((keys.KeyL?1:0)-(keys.KeyJ?1:0)+cameraX*cameraSettings.horizontal)*dt*1.9;cameraPitch=THREE.MathUtils.clamp(cameraPitch+((keys.KeyK?1:0)-(keys.KeyI?1:0)+cameraY*cameraSettings.vertical)*dt*1.3,.12,1.08);if(air){let predictedX=pos.x,predictedZ=pos.z;for(let t=.05;t<=2;t+=.05){let x=THREE.MathUtils.clamp(pos.x+(Math.sin(heading)*vel+driftX)*t,spaceTrampoline?2901:-200,spaceTrampoline?3099:200),z=THREE.MathUtils.clamp(pos.z+(Math.cos(heading)*vel+driftZ)*t,spaceTrampoline?-99:-200,spaceTrampoline?99:200),y=pos.y+vy*t-physicsGravity()*.5*t*t;predictedX=x;predictedZ=z;if(y<=ground(x,z))break}let targetPitch=surfacePitch(predictedX,predictedZ,heading);airPitch=THREE.MathUtils.lerp(airPitch,targetPitch,1-Math.exp(-9*dt))}let push=keys.KeyW||keys.ArrowUp||vert<-.25, brake=keys.KeyS||keys.ArrowDown||vert>.25;if(push||Math.abs(vel)>.5){let follow=followCamera(heading,cameraOrbit,dt);heading=follow.heading;cameraOrbit=follow.orbit}let steer=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+axis;
 let travelSign=fakie?-1:1;if(push&&!bmxDrift&&vel*travelSign<(setups[setup].speed*rideModes[rideMode].speed*scooterBoost('speed')))vel+=travelSign*pushAccel(vel*travelSign,setups[setup].speed*rideModes[rideMode].speed*scooterBoost('speed'))*dt;if(brake)vel-=travelSign*11*dt;vel=rollFriction(vel,dt);let speedLimit=(setups[setup].speed*rideModes[rideMode].speed*scooterBoost('speed'))*1.7;vel=THREE.MathUtils.clamp(vel,-speedLimit,speedLimit);driftSteer=steer;if(bmxDrift){/* Rear-wheel skid: momentum keeps carrying you along your line while the bike swings sideways and scrubs off speed. */if(Math.abs(steer)>.2)driftDir=Math.sign(steer);heading-=steer*dt*.55*(vel<-.5?-1:1);let yawTarget=-driftDir*(.55+.5*Math.min(1,Math.abs(steer)));driftYaw=THREE.MathUtils.lerp(driftYaw,yawTarget,1-Math.exp(-5*dt));vel*=Math.exp(-(.55+.5*Math.abs(driftYaw))*dt)}else{heading-=steer*dt*Math.min(.9+Math.min(Math.abs(vel)/16,1),air?1.9:Math.max(.75,26/Math.max(Math.abs(vel),1)))*(vel<-.5?-1:1);/* Coming out of the skid you ride off in the direction the bike was pointing. */if(driftYaw!==0){let give=driftYaw*(1-Math.exp(-6*dt));heading+=give*.75;driftYaw-=give;if(Math.abs(driftYaw)<.003)driftYaw=0}}
 if(!destination&&!specialCourse&&!spaceTrampoline&&!parkLoop&&!air&&!grind&&now>loopCooldownUntil&&Math.abs(pos.x-PARK_LOOP_X)<7&&Math.abs(pos.z-PARK_LOOP_Z)<2.5&&pos.y<1){let forward=Math.cos(heading)*vel+driftZ;if(Math.abs(forward)>5&&Math.abs(Math.sin(heading))<.7)beginParkLoop(Math.sign(forward))}
 if(specialCourse){updateWaterfall(dt)}else if(parkLoop){updateParkLoop(dt)}else if(grind){
   const rail=grind.rail;if(grind.v==null)grind.v=Math.abs(vel);vel=Math.max(0,Math.min(vel,grind.v)-1.1*dt);grind.v=vel;let point=railPoint(rail,grind.along);grind.along+=Math.abs(vel)*grind.direction*dt/point.scale;point=railPoint(rail,grind.along);const tx=point.tx,tz=point.tz;pos.x=point.x;pos.z=point.z;pos.y=.79;vy=0;air=false;
   const signedFacing=grind.direction*(vel<0?-1:1);heading=Math.atan2(tx*signedFacing,tz*signedFacing);
   if(Math.abs(grind.along)>rail.len/2||Math.abs(vel)<2){grind=null;air=true;clearCombo();spinTotal=0;airPitch=0;tiltUsed=false;autoAlign=false;vy=1.8;showToast('RAIL EXIT ↗')}
 }else{
 let oldX=pos.x,oldZ=pos.z,oldY=ground(pos.x,pos.z),oldPosY=pos.y;
 if(!air){
   const sample=.35,gx=THREE.MathUtils.clamp((ground(pos.x+sample,pos.z)-ground(pos.x-sample,pos.z))/(2*sample),-1.2,1.2),gz=THREE.MathUtils.clamp((ground(pos.x,pos.z+sample)-ground(pos.x,pos.z-sample))/(2*sample),-1.2,1.2);
   vel+=slopeAcceleration(gx,gz,heading)*(currentGravity()/9.81)*dt;
   const rightX=Math.cos(heading),rightZ=-Math.sin(heading),lateral=-currentGravity()*(gx*rightX+gz*rightZ);driftX=(driftX+rightX*lateral*dt)*Math.exp(-2*dt);driftZ=(driftZ+rightZ*lateral*dt)*Math.exp(-2*dt);
 }
 pos.x=THREE.MathUtils.clamp(pos.x+(Math.sin(heading)*vel+driftX)*dt,spaceTrampoline?2901:-200,spaceTrampoline?3099:200);pos.z=THREE.MathUtils.clamp(pos.z+(Math.cos(heading)*vel+driftZ)*dt,spaceTrampoline?-99:-200,spaceTrampoline?99:200);
 if(!air||pos.y<-.3)bowlWallBounce(oldX,oldZ);
 let floor=ground(pos.x,pos.z), rise=floor-oldY,railHit=null;
 if(air&&vy<=0&&!(railBlock>0)){let after=oldPosY+vy*dt-currentGravity()*.5*dt*dt;for(let rail of (destination?cosmosRails:rails)){let hit=railLanding(rail,pos.x,pos.z,oldPosY,after,Math.sin(heading)*vel+driftX,Math.cos(heading)*vel+driftZ);if(hit){railHit={rail,...hit};break}}}
 if(railHit){let progress=trickAnim?Math.min(1,trickAnim.time/trickAnim.duration):null;let quality=(spinTotal||tiltUsed)?landingQuality(progress,0):'clean';if(quality==='crash'){crash()}else{if(trickAnim){if((trickAnim.kind==='turn'||(rideMode==='scooter'&&trickAnim.kind==='dpadRight'))){let rotated=rotateHalfTurn(heading,vel);heading=rotated.heading;vel=rotated.velocity;fakie=!fakie}trickAnim=null;performer.rotation.set(0,0,0);person.rotation.x=0;bryPivot.position.set(0,2.6,1);bryPivot.rotation.x=0;deckPivot.rotation.y=0;bars.rotation.y=0;resetVehiclePose()}grind=railHit;vel=Math.max(5,Math.abs(vel));fakie=false;grind.v=vel;driftX=0;driftZ=0;let point=railPoint(grind.rail,grind.along);pos.x=point.x;pos.z=point.z;pos.y=.79;vy=0;air=false;if(quality==='sketchy')react('sketchy');else if(spinTotal)react('happy');if(spinTotal)scootPlayerLanded();let landedTricks=spinTotal,landedCombo=comboCount;spinTotal=0;tiltUsed=false;autoAlign=false;clearCombo();showToast(quality==='sketchy'?'SKETCHY GRIND!':'GRIND!  ·  HOP TO EXIT');if(landedTricks)awardTrickPoints(quality,landedTricks,landedCombo)}}
 else{
 let midFloor=ground((oldX+pos.x)/2,(oldZ+pos.z)/2);let blocked=rise>1&&floor>oldPosY+1&&Math.max(midFloor-oldY,floor-midFloor)>1;
 for(let o of (destination?[]:obstacles)){if(crossesBox(oldX,oldZ,pos.x,pos.z,o)&&oldPosY<o.h-.1&&!(o.isRail&&oldPosY+.47>=1.2))blocked=true}
 if(blocked){pos.x=oldX;pos.z=oldZ;pos.y=oldPosY;crash()}
 else {
 if(!air&&slopeVelocity>2.5&&rise/dt<slopeVelocity*.3&&Math.abs(vel)>5&&!keepBowlAt(pos.x,pos.z)){air=true;clearCombo();spinTotal=0;airPitch=rider.rotation.x;tiltUsed=false;autoAlign=false;let launchCap=Math.abs(pos.x)<13&&pos.z>35&&pos.z<47?19:15;vy=Math.min(launchCap,Math.max(10,slopeVelocity*1.6))}else if(!air&&oldY-floor>1&&!keepBowlAt(oldX,oldZ)){air=true;clearCombo();spinTotal=0;airPitch=rider.rotation.x;tiltUsed=false;autoAlign=false;vy=Math.max(0,slopeVelocity*.8)}
 if(air){let wingFlight=wardrobe.wings&&keys.Space&&!specialCourse&&!parkLoop&&crashTimer<=0;if(wingFlight){let target=9;vy=THREE.MathUtils.lerp(vy,target,1-Math.exp(-5*dt))}else{vy-=physicsGravity()*dt;if(destination&&currentGravity()===0&&brake)vy=Math.max(-9,vy-12*dt)}pos.y+=vy*dt;if(pos.y<floor&&vy>0&&floor-pos.y<2.5&&!spaceTrampoline)pos.y=floor;if(pos.y<=floor&&vy<=0){let impact=landingImpact(vy);pos.y=floor;vy=0;air=false;slopeVelocity=0;let progress=trickAnim?Math.min(1,trickAnim.time/trickAnim.duration):null;let pitchError=Math.max(0,(impact-HARD_LANDING)/15);let quality=(spinTotal||tiltUsed||pitchError>.32)?landingQuality(progress,pitchError):'clean';landSquatV=Math.max(landSquatV,Math.min(8,impact*.2));if(quality==='crash'&&pitchError>.82)hardCrash=true;if(quality==='crash'){crash()}else{if(trickAnim){if((trickAnim.kind==='turn'||(rideMode==='scooter'&&trickAnim.kind==='dpadRight'))){let rotated=rotateHalfTurn(heading,vel);heading=rotated.heading;vel=rotated.velocity;fakie=!fakie}trickAnim=null;performer.rotation.set(0,0,0);person.rotation.x=0;bryPivot.position.set(0,2.6,1);bryPivot.rotation.x=0;deckPivot.rotation.y=0;bars.rotation.y=0;resetVehiclePose()}if(spinTotal||tiltUsed||quality!=='clean'){if(quality==='sketchy'){react('sketchy');showToast(pitchError>.32?'HARD LANDING! · OOF':'SKETCHY LANDING!')}else{if(spinTotal)react('happy');showToast(comboCount>=3?comboCount+'-TRICK COMBO · CLEAN!':spinTotal?'HOORAY! · CLEAN LANDING ✳':'CLEAN LANDING ✳')}}if(spinTotal){scootPlayerLanded();awardTrickPoints(quality,spinTotal,comboCount)}spinTotal=0;tiltUsed=false;autoAlign=false;clearCombo()}}}
 else {pos.y=floor;slopeVelocity=Math.max(0,rise/dt);vel=THREE.MathUtils.clamp(vel,-speedLimit,speedLimit)}
 if(spaceTrampoline&&!air&&!grind&&crashTimer<=0){air=true;vy=32;airPitch=0;tiltUsed=false;autoAlign=false;showToast('SUPER BOUNCE! ↗')}
 }
 }
 }

 }
 if(trickAnim&&((trickAnim.kind==='flip'&&rideMode!=='skateboard')||(trickAnim.kind==='freeWilly'&&rideMode!=='skateboard')||(trickAnim.kind==='dpadRight'&&rideMode!=='skateboard'))&&air){let t=visualTrickProgress(Math.min((trickAnim.time+dt)/trickAnim.duration,1)),a=t*Math.PI*2;let headY=pos.y+3.15*Math.cos(a),forward=3.15*Math.sin(a),headX=pos.x+Math.sin(heading)*forward,headZ=pos.z+Math.cos(heading)*forward;if(headY<ground(headX,headZ)+.35)crash()}
 if(trickAnim){trickAnim.time+=dt;let progress=Math.min(trickAnim.time/trickAnim.duration,1),t=visualTrickProgress(progress),angle=Math.sin(Math.PI*t);if(trickAnim.kind==='dpadDown'){if(rideMode==='scooter'){bryPivot.position.set(0,2.6,1);performer.position.set(angle*2.0,angle*.9,-angle*.3);leftArm.rotation.x=-.8-angle*.3;rightArm.rotation.x=-.8-angle*.3;bryPivot.rotation.x=THREE.MathUtils.clamp((t-.16)/.68,0,1)*Math.PI*2}else{let throwDistance=Math.min(8,3+Math.abs(vel)*.16),drop=Math.min(4,Math.max(1,pos.y-ground(pos.x,pos.z))*.35);bryPivot.position.z=1+angle*throwDistance;bryPivot.position.y=2.6-angle*drop;performer.rotation.x=t*Math.PI*4;performer.rotation.z=Math.sin(t*Math.PI*6)*.45;leftArm.rotation.z=.9+angle*.9;rightArm.rotation.z=-.9-angle*.7}}else if(trickAnim.kind==='dpadLeft'){if(rideMode==='scooter')deckPivot.rotation.y=t*Math.PI*6;else if(rideMode==='bmx')bikeFrame.rotation.y=t*Math.PI*4;else{boardDeck.rotation.y=t*Math.PI*3;boardDeck.rotation.z=t*Math.PI*2;frontFoot.position.y=-2+angle*.32;rearFoot.position.y=-2+angle*.32}}else if(trickAnim.kind==='dpadRight'){if(rideMode==='skateboard'){boardDeck.rotation.y=-t*Math.PI*2;boardDeck.rotation.z=-t*Math.PI*4;frontFoot.position.y=-2+angle*.32;rearFoot.position.y=-2+angle*.32}else{rider.rotation.x=t*Math.PI*2;if(rideMode==='scooter')deckPivot.rotation.y=t*Math.PI*4;else bikeBars.rotation.y=t*Math.PI*4}}else if(trickAnim.kind==='quintKickless'){if(rideMode==='scooter'){let lift=Math.sin(Math.PI*t);bryPivot.position.y=2.6+.42*lift;person.position.y=2.65+.5*lift;deckPivot.rotation.y=THREE.MathUtils.clamp((t-.32)/.48,0,1)*Math.PI*2;}else if(rideMode==='bmx')bikeFrame.rotation.y=t*Math.PI*4;else{boardDeck.rotation.y=-t*Math.PI*2;boardDeck.rotation.z=-t*Math.PI*2;frontFoot.position.y=-2+angle*.32;rearFoot.position.y=-2+angle*.32}}else if(trickAnim.kind==='buttercupKickBri'&&rideMode==='bmx'){bikeFrame.rotation.y=t*Math.PI*2;bikeBars.rotation.y=t*Math.PI*2}else if(trickAnim.kind==='buttercupKickBri'&&rideMode==='skateboard'){boardDeck.rotation.y=t*Math.PI*2;boardDeck.rotation.z=t*Math.PI*4;frontFoot.position.y=-2+angle*.32;rearFoot.position.y=-2+angle*.32}else if(trickAnim.kind==='buttercupKickBri'){let phase=(a,b)=>THREE.MathUtils.clamp((t-a)/(b-a),0,1);let whip=(phase(0,.18)+phase(.32,.49))*Math.PI*2;let kick=-Math.sin(Math.PI*phase(.49,.69))*Math.PI*.85;let bri=(phase(.12,.35)+phase(.67,1))*Math.PI*2;bryPivot.position.set(0,2.6,1);performer.position.x=angle*2.35;performer.position.y=angle*.9;performer.position.z=-angle*.3;leftArm.rotation.x=-.8-angle*.3;rightArm.rotation.x=-.8-angle*.3;bryPivot.rotation.x=bri;if(rideMode==='scooter')deckPivot.rotation.y=whip+kick;else if(rideMode==='bmx')bikeFrame.rotation.y=whip+kick;else boardDeck.rotation.y=whip+kick}else if(rideMode==='skateboard'&&['tailwhip','barspin','kickless','bry','buttercup','superman','freeWilly','flip'].includes(trickAnim.kind)){let k=trickAnim.kind;frontFoot.position.y=-2+angle*.32;rearFoot.position.y=-2+angle*.32;if(k==='tailwhip'||k==='flip'){boardDeck.rotation.z=t*Math.PI*2;if(k==='flip')boardDeck.rotation.y=-t*Math.PI*2;}else if(k==='kickless')boardDeck.rotation.z=-t*Math.PI*2;else if(k==='barspin')boardDeck.rotation.y=t*Math.PI;else if(k==='bry'||k==='buttercup'||k==='superman'||k==='freeWilly'){boardDeck.rotation.y=t*Math.PI*(k==='bry'?1:k==='buttercup'?2:k==='superman'?-1:-2);boardDeck.rotation.z=t*Math.PI*2}}else if(rideMode==='bmx'&&['tailwhip','barspin','kickless','bry','buttercup'].includes(trickAnim.kind)){let k=trickAnim.kind;if(k==='tailwhip'||k==='buttercup')bikeFrame.rotation.y=t*Math.PI*2;if(k==='barspin'||k==='buttercup')bikeBars.rotation.y=t*Math.PI*2;if(k==='kickless')bike.rotation.z=angle*.7;if(k==='bry'){leftArm.rotation.z=angle*1.1;rightArm.rotation.z=-angle*1.1}}else if(trickAnim.kind==='freeWilly'){performer.rotation.x=t*Math.PI*2;bryPivot.rotation.x=-t*Math.PI*2;bryPivot.position.z=1+Math.sin(Math.PI*t)*2;bryPivot.position.y=2.6+Math.sin(Math.PI*t)*.5}else if(trickAnim.kind==='superman')person.rotation.x=Math.sin(Math.PI*t)*1.3;else if(trickAnim.kind==='bry'||trickAnim.kind==='buttercup'){bryPivot.position.set(0,2.6,1);performer.position.x=angle*(trickAnim.kind==='bry'?1.25:2.4);performer.position.y=angle*.9;performer.position.z=-angle*(trickAnim.kind==='bry'?.7:.3);leftArm.rotation.x=-.8-angle*.3;rightArm.rotation.x=-.8-angle*.3;bryPivot.rotation.x=-THREE.MathUtils.clamp((t-.16)/.68,0,1)*Math.PI*2;if(trickAnim.kind==='buttercup')deckPivot.rotation.y=THREE.MathUtils.clamp((t-.24)/.55,0,1)*Math.PI*2}else if(trickAnim.kind==='tailwhip')deckPivot.rotation.y=t*Math.PI*2;else if(trickAnim.kind==='kickless')deckPivot.rotation.y=-Math.sin(Math.PI*t)*Math.PI*.85;else if(trickAnim.kind==='barspin')bars.rotation.y=t*Math.PI*2;else if(trickAnim.kind==='flip')rider.rotation.x=t*Math.PI*2;else if(trickAnim.kind==='turn'||trickAnim.kind==='spin360')rider.rotation.z=angle*.12;if(progress>=1){if((trickAnim.kind==='turn'||(rideMode==='scooter'&&trickAnim.kind==='dpadRight'))){let rotated=rotateHalfTurn(heading,vel);heading=rotated.heading;vel=rotated.velocity;fakie=!fakie;showToast((trickAnim.kind==='turn'?'180':'FLAIR')+(fakie?' · FAKIE':' · FORWARD'))}performer.rotation.set(0,0,0);person.rotation.x=0;bryPivot.position.set(0,2.6,1);bryPivot.rotation.x=0;scooter.rotation.set(0,0,0);deckPivot.rotation.y=0;bars.rotation.y=0;resetVehiclePose();leftArm.rotation.z=rideMode==='skateboard'?.9:0;rider.rotation.x=0;rider.rotation.z=0;trickAnim=null;recordTrick();if(air&&trickQueue.length)startTrick(trickQueue.shift())}}rider.position.copy(pos);if(!(trickAnim&&['flip','dpadRight'].includes(trickAnim.kind)&&rideMode!=='skateboard')){let pitch=parkLoop?parkLoop.pitch:specialCourse&&specialCourse.stage!=='air'?(specialCourse.pitch||0):(air?airPitch:0);if(!parkLoop&&!specialCourse&&!air&&!grind&&crashTimer<=0)pitch=surfacePitch(pos.x,pos.z,heading);rider.rotation.x=THREE.MathUtils.lerp(rider.rotation.x,pitch,1-Math.exp(-10*dt));if(!air&&!grind&&!parkLoop&&!specialCourse&&!trickAnim&&crashTimer<=0&&Math.abs(pitch)<.025){rider.rotation.x=0;rider.rotation.z=0;if(rideMode==='scooter'){scooter.rotation.set(0,0,0);bryPivot.rotation.x=0;deckPivot.rotation.y=0}}}let rotation=(trickAnim?.kind==='turn'||(rideMode==='scooter'&&trickAnim?.kind==='dpadRight'))?Math.PI:(trickAnim?.kind==='spin360'||(rideMode!=='skateboard'&&trickAnim?.kind==='dpadLeft')||(rideMode==='skateboard'&&trickAnim?.kind==='flip')||(rideMode==='bmx'&&trickAnim?.kind==='buttercupKickBri'))?Math.PI*2:0;rider.rotation.y=heading+(trickAnim?visualTrickProgress(Math.min(trickAnim.time/trickAnim.duration,1))*rotation:0);rideFeel(dt);{/* BMX skid look: the back wheel swings out around the front wheel, the bike leans into the turn, and the rider stays over the bike. */driftLean=THREE.MathUtils.lerp(driftLean,driftYaw*.42,1-Math.exp(-9*dt));if(rideMode==='bmx'&&!trickAnim&&crashTimer<=0&&!air&&(driftYaw!==0||Math.abs(driftLean)>.004)){let h=heading,y=heading+driftYaw;rider.rotation.y+=driftYaw;rider.position.x+=1.55*(Math.sin(h)-Math.sin(y));rider.position.z+=1.55*(Math.cos(h)-Math.cos(y));rider.rotation.z=driftLean;person.rotation.z=-driftLean*.35;person.rotation.x=-Math.abs(driftLean)*.25}else if(driftLean!==0||person.rotation.z!==0){driftLean=0;person.rotation.z=0;person.rotation.x=0;if(!trickAnim&&rideMode==='bmx')rider.rotation.z=0}updateSkidEffects(dt)} updateGripArms();updateSpeedDisplay();$('stance').textContent=fakie?'FAKIE':'FORWARD'}
 if(reactionTimer>0){reactionTimer=Math.max(0,reactionTimer-dt);rightArm.rotation.z=THREE.MathUtils.lerp(rightArm.rotation.z,reactionKind==='happy'&&reactionTimer>1.25?2.65:(rideMode==='skateboard'?-.9:0),1-Math.exp(-15*dt));if(reactionTimer===0){face.material.map=faces.normal;face.material.needsUpdate=true;bubble.visible=false;reactionKind='normal'}}else if(!(rideMode==='bmx'&&trickAnim?.kind==='bry'))rightArm.rotation.z=THREE.MathUtils.lerp(rightArm.rotation.z,rideMode==='skateboard'?-.9:0,1-Math.exp(-9*dt));
 let wingFlying=started&&air&&wardrobe.wings&&keys.Space&&!drawer&&!specialCourse&&!parkLoop&&crashTimer<=0;for(let {panel,side} of wingFlaps){let flap=wingFlying?Math.sin(now*.012)*.42:0;panel.rotation.y=side*flap;panel.rotation.z=side*(wingFlying?Math.sin(now*.012)*.1:0)}updateGrinders(now,dt);let cameraHeading=heading+(fakie?Math.PI:0)+cameraOrbit;let speedFeel=started&&!drawer?THREE.MathUtils.clamp(Math.abs(vel)/48,0,1):0;let targetFov=53+speedFeel*13;let nextFov=THREE.MathUtils.lerp(camera.fov,targetFov,1-Math.exp(-3*dt));if(Math.abs(nextFov-camera.fov)>.01){camera.fov=nextFov;camera.updateProjectionMatrix()}drawSpeedEffects(dt);let distance=14+speedFeel*1.5;let behind=drawer==='setup'?new THREE.Vector3(4.8,3.4,6.5).applyAxisAngle(new THREE.Vector3(0,1,0),heading).add(pos):new THREE.Vector3(-Math.sin(cameraHeading)*Math.cos(cameraPitch)*distance,2+Math.sin(cameraPitch)*distance,-Math.cos(cameraHeading)*Math.cos(cameraPitch)*distance).add(pos);if(specialCourse?.stage==='drop')behind.y=Math.max(behind.y,pos.y+24);camera.position.lerp(behind,1-Math.exp(-4*dt));let target=pos.clone().add(new THREE.Vector3(0,drawer==='setup'?1.9:2,0));camera.lookAt(target);if(toastTime>0){toastTime-=dt;if(toastTime<=0)$('trick').textContent=''}sun.position.set(pos.x-55,pos.y+85,pos.z-35);sun.target.position.set(pos.x,0,pos.z);sun.target.updateMatrixWorld();renderer.render(scene,camera);if(activeClip?.recorder.state==='recording')activeClip.captureContext.drawImage(renderer.domElement,0,0,activeClip.captureCanvas.width,activeClip.captureCanvas.height);if(photoRequested)captureAirPhoto()}requestAnimationFrame(frame);
refreshShopButton();applyEquippedScooter();

const TBX={extra:{},peers:()=>[],key:()=>null,net:()=>null,fb:null,flush:()=>{},place:null,name:'',color:''};
// ================= Online riders: see other real players in the same park =================
// On the website this uses the same Firebase server as Squish Sprint (presence/<id>, tagged tb:1 so Squish Sprint ignores it).
// On claude.ai it uses the page's room. Nobody can bump or crash anyone; you just see each other ride and trick.
(function(){
 const SEND_MS=140,IDLE_MS=2500;
 let net=null,myKey=null,lastSend=0,lastSig='',trickId=0,trickText='',trickWas=null;
 const ghosts=new Map();
 const myName=(()=>{try{return (localStorage.getItem('ss-name')||'').slice(0,14)}catch(e){return ''}})()||'Rider';
 const myColor=(()=>{try{let c=localStorage.getItem('ss-color')||'';return /^#[0-9a-f]{6}$/i.test(c)?c:'#ff5d8f'}catch(e){return '#ff5d8f'}})();
 const place=()=>destination?'d:'+destination:specialCourse?'wf':spaceTrampoline?'tr':'p:'+park;
 const r2=v=>Math.round(v*100)/100;
 // little pill under the gravity line
 const pill=document.createElement('small');pill.id='onlineInfo';pill.hidden=true;
 (document.querySelector('.location')||document.body).appendChild(pill);pill.onclick=()=>{if(net&&net.locked&&net.locked()){if(TBX.askPassword)TBX.askPassword()}else if(TBX.showRiders)TBX.showRiders();else if(TBX.joinAway)TBX.joinAway()};
 function setPill(n){if(!net){pill.hidden=true;return}pill.hidden=false;if(net.locked&&net.locked()){pill.textContent='🔒 ONLINE: TAP HERE FOR THE SQUISH SPRINT PASSWORD';pill.classList.add('locked');return}pill.classList.remove('locked');const here=place(),away=net.list().filter(x=>x.p&&x.p.pl!==here).length,ss=TBX.ssCount?TBX.ssCount():0,bits=[];
  if(n)bits.push(n+(n===1?' RIDER':' RIDERS')+' HERE');if(away)bits.push(away+' IN ANOTHER PARK');if(ss)bits.push(ss+' IN SQUISH SPRINT');
  pill.textContent=bits.length?'🌐 ONLINE · '+bits.join(' · ')+' · TAP TO SEE WHO':'🌐 ONLINE · NOBODY ELSE ON YET'}

 // ---- connection ----
 async function connectFirebase(){
  const cfg=window.SQUISH_FIREBASE;if(!cfg||!window.firebase)return null;
  if(!firebase.apps.length)firebase.initializeApp(cfg);
  const auth=firebase.auth();await new Promise(res=>{const un=auth.onAuthStateChanged(()=>{un();res()})});
  if(!auth.currentUser)await auth.signInAnonymously();
  const db=firebase.database(),ref=db.ref('presence').push();myKey=ref.key;let conn=false,last=null;
  db.ref('.info/connected').on('value',s=>{conn=!!s.val();if(conn){ref.onDisconnect().remove();if(last)ref.set(last).catch(()=>{})}});
  addEventListener('pagehide',()=>{try{ref.remove()}catch(e){}});
  const peers=new Map();let cb=()=>{};
  const put=s=>{const v=s.val();if(s.key===myKey||!v||typeof v.p!=='string')return;let p;try{p=JSON.parse(v.p)}catch(e){return}if(!p||p.tb!==1){peers.delete(s.key);if(v.by!==(auth.currentUser&&auth.currentUser.uid)){others.add(s.key);ssNames.set(s.key,String((p&&(p.n||p.name))||'').slice(0,14));ssMeta.set(s.key,{g:!!(p&&p.g===1),h:+v.h})}cb();return}others.delete(s.key);ssNames.delete(s.key);ssMeta.delete(s.key);peers.set(s.key,{id:s.key,by:v.by,p,h:v.h,at:Date.now()});cb()};const ssNames=new Map(),ssMeta=new Map();/* same "still here?" rule as Squish Sprint: a player in a race who hasn't written for 45 s is gone */const ssLive=k=>{const m=ssMeta.get(k);return !m||!m.g||!Number.isFinite(m.h)||Math.floor(Date.now()/5000)-m.h<9};TBX.ssNames=()=>[...ssNames].filter(([k])=>ssLive(k)).map(([,n])=>n);
  let locked=false;const fail=()=>{locked=true;peers.clear();others.clear();cb()};const others=new Set();const pres=db.ref('presence');
  const listen=()=>{pres.off();pres.on('child_added',put,fail);pres.on('child_changed',put,fail);pres.on('child_removed',s=>{peers.delete(s.key);others.delete(s.key);ssNames.delete(s.key);ssMeta.delete(s.key);cb()},fail)};listen();
  TBX.fb={db,uid:()=>auth.currentUser&&auth.currentUser.uid};TBX.ssCount=()=>[...others].filter(ssLive).length;
  return {send(o){last={by:auth.currentUser.uid,p:JSON.stringify(o),h:Math.floor(Date.now()/5000)};if(conn&&!locked)ref.set(last).catch(()=>{})},locked:()=>locked,async unlock(pw){await db.ref('members/'+auth.currentUser.uid).set(pw);locked=false;listen();if(last&&conn)ref.set(last).catch(()=>{});cb()},
   list:()=>[...peers.values()].filter(x=>!Number.isFinite(+x.h)||Math.floor(Date.now()/5000)-x.h<9),onChange(f){cb=f}};
 }
 function connectTest(){
  if(location.hostname!=='localhost'||!/tbtest/.test(location.hash)||!window.BroadcastChannel)return null;
  const bc=new BroadcastChannel('tbtest'),id='t'+Math.random().toString(36).slice(2,8);myKey=id;const peers=new Map();let cb=()=>{};
  bc.onmessage=e=>{const m=e.data;if(!m||!m.id)return;if(m.gone)peers.delete(m.id);else peers.set(m.id,{id:m.id,by:m.id,p:m.p,at:Date.now()});cb()};
  setInterval(()=>{for(const [k,v] of peers)if(Date.now()-v.at>6000)peers.delete(k)},1000);addEventListener('pagehide',()=>bc.postMessage({id,gone:1}));
  return {send(o){bc.postMessage({id,p:JSON.parse(JSON.stringify(o))})},list:()=>[...peers.values()],onChange(f){cb=f}};
 }
 async function connectRoom(){
  if(!window.claude||!claude.use)return null;const room=await claude.use('room');if(!room)return null;
  let cb=()=>{},list=[];
  room.onPeers(({peers})=>{list=(peers||[]).filter(p=>!p.isMe&&!p.sameTab&&p.presence&&p.presence.tb===1).map(p=>({id:p.peer,by:p.by,p:p.presence}));cb()});
  return {send(o){try{room.presence(o)}catch(e){}},list:()=>list,onChange(f){cb=f}};
 }
 (async()=>{try{net=connectTest()||await connectFirebase()||await connectRoom()}catch(e){console.warn('Trickbound online play unavailable:',e);net=null}
  if(net){net.onChange(()=>{});setPill(0)}})();

 // ---- other riders ----
 function hex(c){return /^#[0-9a-f]{6}$/i.test(c||'')?parseInt(c.slice(1),16):0xff5d8f}
 function tag(text,color){let c=document.createElement('canvas');c.width=256;c.height=64;let g=c.getContext('2d');g.fillStyle='rgba(12,37,37,.82)';g.beginPath();g.roundRect(8,10,240,44,22);g.fill();g.fillStyle='#'+color.toString(16).padStart(6,'0');g.beginPath();g.arc(36,32,9,0,Math.PI*2);g.fill();g.font='700 24px "Space Grotesk",system-ui,sans-serif';g.fillStyle='#f7f6e9';g.textAlign='center';g.textBaseline='middle';g.fillText(text,140,33);let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;let s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,transparent:true}));s.scale.set(2.8,.7,1);return {s,c,g,t}}
 function trickTag(){let c=document.createElement('canvas');c.width=512;c.height=80;let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;let s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,depthTest:false,transparent:true}));s.scale.set(5,.78,1);s.visible=false;
  return {s,set(text){let g=c.getContext('2d');g.clearRect(0,0,512,80);g.font='800 40px "Space Grotesk",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=8;g.strokeStyle='rgba(18,40,40,.9)';g.strokeText(text,256,42);g.fillStyle='#d4f66a';g.fillText(text,256,42);t.needsUpdate=true;s.visible=true}}}
 // Each online rider is a copy of the real rider model; their body, arms, legs and ride move like theirs (see "pose" below).
 function makeGhost(p){
  const actor=TBX.cloneRider?TBX.cloneRider(p.lk):null;if(!actor)return null;scene.add(actor);
  const color=hex(p.c),nt=tag(String(p.n||'Rider').slice(0,14),color);nt.s.position.y=5.3;actor.add(nt.s);
  const tt=trickTag();tt.s.position.y=6.2;actor.add(tt.s);
  const g={actor,nodes:TBX.poseNodes(actor),posed:false,tt,tags:[nt,tt],name:p.n,color:p.c,lk:JSON.stringify(p.lk||{}),x:p.x,y:p.y,z:p.z,rx:p.rx||0,ry:p.ry||0,rz:p.rz||0,tgt:p,vx:0,vy:0,vz:0,at:performance.now(),ti:p.ti,trickUntil:0};
  actor.position.set(p.x,p.y,p.z);actor.rotation.set(g.rx,g.ry,g.rz);return g;
 }
 function dropGhost(g){scene.remove(g.actor);for(const m of g.actor.userData.mats||[])m.dispose();for(const t of g.tags){if(t.s.material.map)t.s.material.map.dispose();t.s.material.dispose()}}
 const angLerp=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
 function syncGhosts(){
  const here=place(),seen=new Set();
  for(const {id,p} of net.list()){
   if(p.pl!==here||!Number.isFinite(p.x)||!Number.isFinite(p.z))continue;seen.add(id);let g=ghosts.get(id);
   if(g&&(g.name!==p.n||g.color!==p.c||g.lk!==JSON.stringify(p.lk||{}))){dropGhost(g);ghosts.delete(id);g=null}
   if(!g){g=makeGhost(p);if(!g)continue;ghosts.set(id,g)}
   if(g.tgt!==p){const now=performance.now(),dt=Math.max(.05,(now-g.at)/1000);if(g.tgt){g.vx=(p.x-g.tgt.x)/dt;g.vy=(p.y-g.tgt.y)/dt;g.vz=(p.z-g.tgt.z)/dt;if(Math.hypot(g.vx,g.vz)>80){g.vx=g.vz=g.vy=0}}g.tgt=p;g.at=now;
    if(p.ti&&p.ti!==g.ti&&p.t){g.tt.set(String(p.t).slice(0,22));g.trickUntil=now+1400}g.ti=p.ti}
  }
  for(const [id,g] of ghosts)if(!seen.has(id)){dropGhost(g);ghosts.delete(id)}
  setPill(ghosts.size);
 }
 let lastT=performance.now(),syncAt=0;
 function tick(now){requestAnimationFrame(tick);const dt=Math.min(.05,(now-lastT)/1000);lastT=now;if(!net)return;
  // send my rider: where it is, its pose (body, legs, arms, ride) and the trick name
  if(started){const cur=TBX.curTrick?TBX.curTrick():trickAnim,t=cur?String((TBX.trickLabel?TBX.trickLabel(cur):trickName(cur.kind))||'').toUpperCase():'';
   if(cur&&(cur!==trickWas||t!==trickText)){trickId++;trickText=t}trickWas=cur;
   const o={tb:1,n:myName,c:myColor,m:rideMode,pl:place(),x:r2(rider.position.x),y:r2(rider.position.y),z:r2(rider.position.z),rx:r2(rider.rotation.x),ry:r2(rider.rotation.y),rz:r2(rider.rotation.z),t:trickText,ti:trickId,
    q:TBX.poseOut?TBX.poseOut():null,lk:TBX.look?TBX.look():null};Object.assign(o,TBX.extra);
   const sig=[o.pl,o.x,o.y,o.z,o.rx,o.ry,o.rz,o.m,o.ti,JSON.stringify(o.q),JSON.stringify(TBX.extra)].join(),moving=sig!==lastSig,busy=!!cur||air;
   if(now-lastSend>(moving?(busy?80:SEND_MS):IDLE_MS)){net.send(o);lastSend=now;lastSig=sig}}
  if(now>syncAt){syncAt=now+100;syncGhosts()}
  // move the ghosts smoothly toward where they are now
  const k=1-Math.exp(-12*dt),kp=1-Math.exp(-20*dt);
  for(const g of ghosts.values()){const p=g.tgt,ahead=Math.min(.25,(now-g.at)/1000);
   const tx=p.x+g.vx*ahead,ty=p.y+g.vy*ahead,tz=p.z+g.vz*ahead;
   if(Math.hypot(tx-g.x,tz-g.z)>25){g.x=tx;g.y=ty;g.z=tz}else{g.x+=(tx-g.x)*k;g.y+=(ty-g.y)*k;g.z+=(tz-g.z)*k}
   g.rx=angLerp(g.rx,p.rx||0,kp);g.ry=angLerp(g.ry,p.ry||0,kp);g.rz=angLerp(g.rz,p.rz||0,kp);
   g.actor.position.set(g.x,g.y,g.z);g.actor.rotation.set(g.rx,g.ry,g.rz);
   if(!(Array.isArray(p.q)&&TBX.poseApply&&TBX.poseApply(g,p.q,kp))&&TBX.rideVis)TBX.rideVis(g.actor,p.m);
   if(g.tt.s.visible&&now>g.trickUntil)g.tt.s.visible=false;}
 }
 requestAnimationFrame(tick);
 TBX.net=()=>net;TBX.ghosts=()=>ghosts;TBX.key=()=>myKey;TBX.peers=()=>net?net.list():[];TBX.place=place;TBX.name=myName;TBX.color=myColor;TBX.flush=()=>{lastSend=0};
})();

// ================= More realistic riding, tricks and landings =================
// Tricks take about as long as real ones (a tailwhip is about half a second, a backflip about one second).
function trickTime(kind){const sk=rideMode==='skateboard';return ({tailwhip:sk?.42:.48,barspin:.42,turn:.55,spin360:.8,flip:sk?.7:.95,kickless:.5})[kind]||.45}
// Landing: how fast you hit the ground across the surface. Rolling down a ramp is soft; dropping onto flat is hard.
const HARD_LANDING=21;let landSquat=0,landSquatV=0,leanZ=0,prevHeadingTB=null,crashSlide=null,hardCrash=false;
function landingImpact(vyNow){
 if(spaceTrampoline||specialCourse||(destination&&!['bowl','past','future'].includes(destination)))return 0;
 const fx=Math.sin(heading),fz=Math.cos(heading),s=THREE.MathUtils.clamp((ground(pos.x+fx*.6,pos.z+fz*.6)-ground(pos.x-fx*.6,pos.z-fz*.6))/1.2,-3,3);
 return Math.max(0,(s*vel-vyNow)/Math.hypot(1,s));
}
// Pushing is strong when slow and weak near top speed; rolling and air slow you down a little at a time.
function pushAccel(v,top){if(v<0)return 20;return 22*Math.max(.18,1-Math.pow(Math.min(v/top,1),1.6))}
function rollFriction(v,dt){const sp=Math.abs(v);if(!sp)return 0;const dec=(.3+.003*sp*sp)*dt;return sp>dec?v-Math.sign(v)*dec:0}
// Wipeouts: you slide and tumble with your speed, then get back up.
function crashTumble(dt){
 if(crashSlide){let sp=Math.hypot(crashSlide.x,crashSlide.z);if(sp>14){crashSlide.x*=14/sp;crashSlide.z*=14/sp;sp=14}
  if(sp>.05){let nx=THREE.MathUtils.clamp(pos.x+crashSlide.x*dt,-200,200),nz=THREE.MathUtils.clamp(pos.z+crashSlide.z*dt,-200,200);
   let hit=(destination?[]:obstacles).some(o=>crossesBox(pos.x,pos.z,nx,nz,o)&&pos.y<o.h-.1)||ground(nx,nz)-ground(pos.x,pos.z)>.6;
   if(hit)crashSlide=null;else{pos.x=nx;pos.z=nz;pos.y=ground(nx,nz);const k=Math.max(0,1-9*dt/sp);crashSlide.x*=k;crashSlide.z*=k}}else crashSlide=null}
 const up=crashTimer<.45;rider.rotation.z=THREE.MathUtils.lerp(rider.rotation.z,up?0:1.35,1-Math.exp(-(up?9:14)*dt));
 if(crashTimer<=0){rider.rotation.z=0;crashSlide=null}
}
// Body: sink into landings like knees bending, and lean into turns.
function rideFeel(dt){
 quarterPipe(dt);
 applyExtra();
 landSquatV+=(-70*landSquat-11*landSquatV)*dt;landSquat+=landSquatV*dt;if(Math.abs(landSquat)<1e-4&&Math.abs(landSquatV)<1e-3){landSquat=0;landSquatV=0}
 rider.position.y-=THREE.MathUtils.clamp(landSquat,-.15,.45);
 const yaw=prevHeadingTB===null?0:Math.atan2(Math.sin(heading-prevHeadingTB),Math.cos(heading-prevHeadingTB))/Math.max(dt,1e-3);prevHeadingTB=heading;
 const ok=!air&&!grind&&!trickAnim&&crashTimer<=0&&!parkLoop&&!specialCourse;
 leanZ=THREE.MathUtils.lerp(leanZ,ok?THREE.MathUtils.clamp(-yaw*vel/9.81*.55,-.42,.42):0,1-Math.exp(-8*dt));
 if(crashTimer<=0&&!trickAnim&&!parkLoop&&!specialCourse)rider.rotation.z=Math.abs(leanZ)<.002?0:leanZ;
}
// ================= Combine tricks: press up to three together (within 0.17 s of each other) =================
// One spin (180 or 360), a backflip and part tricks (tailwhip, barspin, kickless) mix into one move:
// tailwhip + backflip + 180 = 180 BACKFLIP TAILWHIP. Named combos (Superman, Free Willy, Buttercup) still win.
const TB_BODY=['turn','spin360','flip'],TB_PART=['tailwhip','barspin','kickless'],TB_SPIN=['turn','spin360'];
const TB_RANK={turn:0,spin360:0,flip:1,tailwhip:2,barspin:3,kickless:4};
let comboPress=null;
const singleTrick=trick,singleStart=startTrick;
function canMix(list,k){if(list.includes(k)||!(k in TB_RANK)||!list.every(x=>x in TB_RANK))return false;const all=[...list,k];
 if(all.length>3||all.filter(x=>TB_SPIN.includes(x)).length>1)return false;return !(all.includes('tailwhip')&&all.includes('kickless'))}
function canPair(a,b){return canMix([a],b)}
function mixOrder(list){return [...list].sort((x,y)=>TB_RANK[x]-TB_RANK[y])}
function comboOf(a,b){const [p,e]=mixOrder([a,b]);return {p,e}}
function comboName(list){return mixOrder(list).map(k=>trickName(k)).join(' ').toUpperCase()}
function upgradeCombo(anim,list){const o=mixOrder(list);anim.kind=o[0];anim.extras=o.slice(1);anim.extra=o[1];anim.extraFor=o[0];anim.duration=Math.max(...o.map(trickTime))*(o.length>2?1.3:1.15);
 deckPivot.rotation.y=0;bars.rotation.y=0;showToast(comboName(o)+' ↻')}
trick=function(kind){const now=performance.now();
 // BMX on the ground: ZL / ZR are the drift, not tricks (even if one is pressed a moment before the other)
 if(rideMode==='bmx'&&!air&&(kind==='tailwhip'||kind==='barspin')){let gp=null;try{gp=[...(navigator.getGamepads?.()||[])].find(Boolean)}catch(e){}const t=i=>!!(gp&&gp.buttons[i]&&(gp.buttons[i].pressed||gp.buttons[i].value>.3));if(t(6)||t(7)||t(bindings.tailwhip)||t(bindings.barspin))return}
 const cp=comboPress;
 if(cp&&now-cp.at<170&&started&&air&&!drawer&&crashTimer<=0&&canMix(cp.list,kind)){const list=[...cp.list,kind];
  if(cp.queued){const i=trickQueue.lastIndexOf(cp.qkey);if(i>=0){const key='combo:'+list.join('+');trickQueue[i]=key;comboPress={list,at:now,queued:true,qkey:key};showToast(comboName(list)+' QUEUED');return}}
  else if(trickAnim&&trickAnim===cp.anim&&trickAnim.kind===mixOrder(cp.list)[0]){upgradeCombo(trickAnim,list);comboPress={list,at:now,queued:false,anim:trickAnim};return}}
 const busy=!!trickAnim;singleTrick(kind);comboPress={list:[kind],at:now,queued:busy,qkey:kind,anim:busy?null:trickAnim};
};
startTrick=function(kind){if(typeof kind==='string'&&kind.startsWith('combo:')){const list=kind.slice(6).split('+');singleStart(list[0]);if(trickAnim)upgradeCombo(trickAnim,list);return}singleStart(kind)};
// the other tricks of a combo move their own parts while the main one plays
function applyExtra(){const a=trickAnim;if(!a||!a.extra||a.extraFor!==a.kind)return;const t=visualTrickProgress(Math.min(a.time/a.duration,1)),ang=Math.sin(Math.PI*t),m=rideMode;
 for(const x of (a.extras||[a.extra])){
  if(x==='tailwhip'){if(m==='scooter')deckPivot.rotation.y=t*Math.PI*2;else if(m==='bmx')bikeFrame.rotation.y=t*Math.PI*2;else boardDeck.rotation.z=t*Math.PI*2}
  else if(x==='barspin'){if(m==='scooter')bars.rotation.y=t*Math.PI*2;else if(m==='bmx')bikeBars.rotation.y=t*Math.PI*2;else boardDeck.rotation.y=t*Math.PI}
  else if(x==='kickless'){if(m==='scooter')deckPivot.rotation.y=-ang*Math.PI*.85;else if(m==='bmx')bike.rotation.z=ang*.7;else boardDeck.rotation.z=-t*Math.PI*2}
  else if(x==='flip')rider.rotation.x=t*Math.PI*2}}
// ================= Vert wall works like a half pipe =================
// Ride up to the coping fast enough and you go straight up, turn around in the air, and drop back in down the ramp.
let qpAir=null,qpPrevAir=false,qpVy=0;
function quarterPipe(dt){
 if(!started||destination||specialCourse||parkLoop||grind||crashTimer>0){qpAir=null;qpPrevAir=air;return}
 const towardWall=-(Math.cos(heading)*vel+driftZ);
 if(!qpAir&&(!air||!qpPrevAir)&&towardWall>3){
  for(const w of vertWalls){
   if(Math.abs(pos.x-w.x)>w.w/2-.3||pos.z>w.lip+1.6||pos.z<w.lip-1.2||pos.y<w.h-2.5)continue;
   // launch: straight up, a little back over the ramp so you come down on it
   if(!air){clearCombo();spinTotal=0;tiltUsed=false;autoAlign=false;airPitch=rider.rotation.x}
   air=true;vy=Math.min(24,Math.max(7,towardWall*.95));vel=0;driftX=0;driftZ=1.1;pos.z=Math.max(pos.z,w.lip+.35);pos.y=Math.max(pos.y,ground(pos.x,pos.z));
   const steer=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
   qpAir={left:Math.PI,dir:steer<0?1:-1,rate:Math.PI/Math.max(.35,.75*2*vy/physicsGravity())};
   showToast('AIR! ↑');break;
  }
 }
 if(qpAir){
  if(air){qpVy=vy;const step=Math.min(qpAir.left,qpAir.rate*dt);heading+=qpAir.dir*step;qpAir.left-=step}
  else{heading+=qpAir.dir*qpAir.left;const speed=Math.abs(qpVy)*.8;if(crashTimer<=0)vel=speed*(Math.cos(heading)>=0?1:-1);qpAir=null}
 }
 qpPrevAir=air;
}

// ================= Goals, lines, manuals, hop height, best-line board, trick battles, Squish Sprint link, update notice =================
const tbLS={get(k,d){try{const v=localStorage.getItem(k);if(v==null)return d;const j=JSON.parse(v);return j==null?d:j}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let tbProfile=Object.assign({earned:0,missions:{},lines:{}},tbLS.get('tb-profile',{}));
if(!tbProfile.missions||typeof tbProfile.missions!=='object')tbProfile.missions={};if(!tbProfile.lines||typeof tbProfile.lines!=='object')tbProfile.lines={};
const saveProfile=()=>tbLS.set('tb-profile',tbProfile);
const tbPlace=()=>TBX.place?TBX.place():'p:'+park;
const tbPlaceKey=()=>tbPlace().replace(/[^a-z0-9]/gi,'').slice(0,20);
const fmtN=n=>Math.round(n).toLocaleString('en-US');
function firstPad(){try{return [...(navigator.getGamepads?.()||[])].find(Boolean)||null}catch(e){return null}}
function padHeld(i){const gp=firstPad();return !!(gp&&gp.buttons[i]&&(gp.buttons[i].pressed||gp.buttons[i].value>.5))}
function padY(){const gp=firstPad(),v=gp?gp.axes[1]||0:0;return Math.abs(v)>.3?v:0}
const animKey=a=>a.pro?'pro:'+a.pro.id:[a.kind,...(a.extras||(a.extra?[a.extra]:[]))].sort().join('+');
const animName=a=>a.pro?a.pro.name:a.kind==="camplant"?"CAN PLANT":(a.extras||a.extra)?comboName([a.kind,...(a.extras||[a.extra])]):String(trickName(a.kind)||a.kind).toUpperCase();
const animCount=a=>a.pro?3:1+(a.extras?a.extras.length:a.extra?1:0);

// ---- screen pieces ----
const hudEl=$('hud');
const lineEl=document.createElement('div');lineEl.id='tbLine';lineEl.className='tb-line hidden';hudEl.appendChild(lineEl);
const battleEl=document.createElement('div');battleEl.id='battleHud';battleEl.className='battle-hud hidden';hudEl.appendChild(battleEl);
const meterEl=document.createElement('div');meterEl.className='manual-meter hidden';meterEl.innerHTML='<i></i>';hudEl.appendChild(meterEl);
const goalChip=document.createElement('small');goalChip.id='goalChip';(document.querySelector('.location')||hudEl).appendChild(goalChip);
{const gb=document.createElement('button');gb.id='goalsBtn';gb.innerHTML='◆ <span>GOALS</span>';gb.onclick=()=>displayDrawer('goals');document.querySelector('#hud .actions')?.prepend(gb)}

// ---- hops: tap for a small hop, hold for the full jump. Hopping on a ramp keeps the ramp's upward speed. ----
let hopCut=null;
const _jumpTB=jump;
jump=function(){const was=air;_jumpTB();if(was||!air||spaceTrampoline||wardrobe.wings)return;
 const fx=Math.sin(heading),fz=Math.cos(heading),s=THREE.MathUtils.clamp((ground(pos.x+fx*.6,pos.z+fz*.6)-ground(pos.x-fx*.6,pos.z-fz*.6))/1.2,-3,3);
 vy+=Math.max(0,s*vel);
 hopCut={t:0,cut:setups[setup].jump*rideModes[rideMode].jump*scooterBoost('jump')*.4};if(manual)manualEnd('')};

// ---- lines: chain moves without stopping; every new move adds 1 to the multiplier; bail and it's gone ----
let line=null,lineShowAt=0,lineFlashUntil=0;
function lineAdd(pts,label,mult){if(!started||specialCourse)return;if(!line)line={pts:0,mult:0,idle:0,last:''};line.pts+=pts;line.mult=Math.min(15,line.mult+(mult||0));line.idle=0;if(label)line.last=label}
function lineDraw(){if(!line){if(performance.now()>lineFlashUntil)lineEl.classList.add('hidden');return}lineEl.className='tb-line';lineEl.textContent='';
 const b=document.createElement('b');b.textContent=fmtN(line.pts);const em=document.createElement('em');em.textContent='× '+Math.max(1,line.mult);const sp=document.createElement('span');sp.textContent=line.last;
 const bar=document.createElement('i');bar.style.width=Math.max(0,100-line.idle/2.2*100)+'%';lineEl.append(b,em,sp,bar)}
function lineFlash(cls,big,small){lineEl.className='tb-line '+cls;lineEl.textContent='';const b=document.createElement('b');b.textContent=big;const sp=document.createElement('span');sp.textContent=small;lineEl.append(b,sp);lineFlashUntil=performance.now()+2200}
function lineBank(){const total=Math.min(3599999,Math.round(line.pts*Math.max(1,line.mult)));line=null;if(total<150){lineEl.classList.add('hidden');return}
 const k=tbPlaceKey(),best=total>(tbProfile.lines[k]||0);if(best){tbProfile.lines[k]=total;saveProfile();boardSubmit()}
 const tp=Math.min(80,Math.floor(total/400));if(tp){scootData().points+=tp;saveScoot()}
 lineFlash('bank','+'+fmtN(total),'LINE BANKED'+(best?' · NEW BEST HERE!':'')+(tp?' · +'+tp+' TP':''));missionEvent({k:'line',n:total})}
function lineLose(){if(line&&line.pts>=100)lineFlash('lost','LINE LOST','YOU BAILED');line=null}

// ---- manuals: on the ground press V (or the kickless button), balance with W / S or the stick ----
let manual=null;
function manualStart(){if(!started||air||grind||crashTimer>0||parkLoop||specialCourse||spaceTrampoline||drawer)return;
 if(Math.abs(vel)<2){showToast('ROLL A LITTLE FASTER TO MANUAL');return}manual={t:0,b:.12,v:0,m:0};showToast('MANUAL! · W / S TO BALANCE');meterEl.classList.remove('hidden')}
function manualEnd(msg){if(!manual)return;manual=null;performer.rotation.x=0;performer.position.set(0,0,0);if(!trickAnim){bryPivot.position.set(0,2.6,1);bryPivot.rotation.x=0}meterEl.classList.add('hidden');if(msg)showToast(msg)}
const _trickM=trick;
trick=function(kind){if(kind==='kickless'&&started&&!air&&!grind&&!drawer&&crashTimer<=0&&!spaceTrampoline&&!specialCourse){manual?manualEnd('MANUAL DONE ✓'):manualStart();return}return _trickM(kind)};

// ---- bails and resets end lines and manuals ----
const _crashTB=crash;crash=function(){const was=crashTimer>0;_crashTB();if(!was&&crashTimer>0){lineLose();manualEnd('');airAnims=[]}};

// ---- which tricks were landed ----
let tbAnim=null,airAnims=[],tbWasAir=false,airT=0,landedFlag=false;
const _awardTB=awardTrickPoints;
awardTrickPoints=function(quality,tricks,combo){_awardTB(quality,tricks,combo);try{tbLanded(quality,tricks,combo)}catch(e){console.warn(e)}};
function tbLanded(quality,tricks,combo){if(tbAnim&&!airAnims.includes(tbAnim)&&tbAnim.time>=tbAnim.duration*.8)airAnims.push(tbAnim);const anims=airAnims;airAnims=[];landedFlag=true;
 const n=Math.max(tricks,anims.reduce((s,a)=>s+animCount(a),0));
 lineAdd(n*(quality==='sketchy'?50:100)+(combo>=3?combo*50:0)+(airT>.8?Math.round(airT*80):0),anims.length?anims.map(animName).join(' + '):'TRICK',1);
 missionEvent({k:'land',anims,combo:Math.max(combo,anims.length)});battleLanded(anims)}

// ---- goals: 3 in each park and in the Big Bowl ----
const TB_GOALS={'p:0':[{k:'trick',t:['spin360','tailwhip'],r:100},{k:'qp',r:150},{k:'line',n:5000,r:200}],
 'p:1':[{k:'grind',s:3,r:100},{k:'manual',s:3,r:150},{k:'combo',n:3,r:200}],
 'p:2':[{k:'air',s:1.5,r:100},{k:'drift',s:2,r:150},{k:'line',n:15000,r:250}],
 'd:bowl':[{k:'trick',t:['flip'],r:100},{k:'trick',t:['turn','flip','tailwhip'],r:250},{k:'line',n:10000,r:250}]};
function goalsHere(){const g=TB_GOALS[tbPlace()];if(!g)return null;return g.map(x=>x.k==='qp'&&!vertWalls.length?{k:'air',s:1.2,r:x.r}:x)}
function goalText(g){return g.k==='trick'?'LAND A '+comboName(g.t):g.k==='qp'?'GET AIR OFF THE VERT WALL':g.k==='line'?'BANK A '+fmtN(g.n)+'-POINT LINE':g.k==='grind'?'GRIND FOR '+g.s+' SECONDS':
 g.k==='manual'?'MANUAL FOR '+g.s+' SECONDS (V / KICKLESS BUTTON ON THE GROUND)':g.k==='combo'?'LAND '+g.n+' TRICKS IN ONE JUMP':g.k==='air'?'STAY IN THE AIR '+g.s+' SECONDS AND LAND':'DRIFT THE BMX FOR '+g.s+' SECONDS (ZL + ZR)'}
function missionEvent(e){const pl=tbPlace(),gs=goalsHere();if(!gs)return;let done=tbProfile.missions[pl];if(!Array.isArray(done)||done.length!==gs.length)done=tbProfile.missions[pl]=gs.map((_,i)=>done&&done[i]?1:0);
 gs.forEach((g,i)=>{if(done[i])return;let hit=false;
  if(g.k==='trick')hit=e.k==='land'&&e.anims.some(a=>animKey(a)===[...g.t].sort().join('+'));
  else if(g.k==='combo')hit=e.k==='land'&&e.combo>=g.n;else if(g.k==='qp')hit=e.k==='qp';else if(g.k==='line')hit=e.k==='line'&&e.n>=g.n;
  else hit=e.k===g.k&&e.s>=g.s;
  if(!hit)return;done[i]=1;scootData().points+=g.r;saveScoot();saveProfile();
  setTimeout(()=>{showToast('◆ GOAL DONE: '+goalText(g)+' · +'+g.r+' TP');toastTime=3.5;if(done.every(Boolean))setTimeout(()=>{showToast('◆ ALL GOALS HERE DONE! ✓');toastTime=3},3600)},600)})}

// ---- Squish Sprint link: the same browser keeps both games' saves ----
const ssStats=()=>tbLS.get('ss-stats',{});
const SS_SKINS=[{id:'jelly',name:'SQUISH JELLY',desc:'Pink jelly glow, from Squish Sprint',price:0,shirt:0xff5d8f,helmet:0xffd6e7,pants:0xb83a6b,glow:true,ss:['wins',1,'WIN A SQUISH SPRINT RACE']},
 {id:'starhunter',name:'STAR HUNTER',desc:'Night sky and gold, from Squish Sprint',price:0,shirt:0x2a2470,helmet:0xffc93c,pants:0x141238,ss:['starWorlds',3,'FIND 3 SECRET STARS IN SQUISH SPRINT']},
 {id:'goldjelly',name:'GOLDEN SQUISH',desc:'Solid gold jelly, from Squish Sprint',price:0,shirt:0xffc93c,helmet:0xfff1a8,pants:0xc98a00,gold:true,ss:['secretCoins',25,'FIND 25 HIDDEN COINS IN SQUISH SPRINT']}];
SHOP_SKINS.push(...SS_SKINS);
function ssUnlocks(){const st=ssStats(),d=scootData(),fresh=[];for(const k of SS_SKINS)if((+st[k.ss[0]]||0)>=k.ss[1]&&!d.skinsOwned.includes(k.id)){d.skinsOwned.push(k.id);fresh.push(k)}if(fresh.length)saveScoot();return fresh}
let ssFresh=[];
{const raw=tbLS.get('trickboundScoot',{}),known=raw&&Array.isArray(raw.skinsOwned)?raw.skinsOwned:[];ssFresh=ssUnlocks().filter(k=>!known.includes(k.id));const d=scootData();
 // the save loads before these skins exist, so put back the one you were wearing
 if(raw&&SS_SKINS.some(k=>k.id===raw.skin)&&d.skinsOwned.includes(raw.skin)){d.skin=raw.skin;saveScoot();applyLook();applyWardrobe()}}
function decorateShop(){const d=scootData();for(const b of $('drawerContent').querySelectorAll('.shop-item')){const k=SS_SKINS.find(s=>s.name===b.querySelector('strong')?.textContent);if(!k||d.skinsOwned.includes(k.id))continue;
 b.classList.add('locked');b.querySelector('em').textContent='🫧 '+k.ss[2];b.onclick=()=>showToast('🫧 '+k.ss[2]+' TO UNLOCK')}}

// ---- best lines board (website): stored next to Squish Sprint's best times, as "tb:<place>" ----
let boardRows={},boardOn=false,boardSynced=false;
function boardInit(){const fb=TBX.fb;if(boardOn||!fb)return;boardOn=true;
 fb.db.ref('db/tt').on('value',s=>{const rows={},me=fb.uid();s.forEach(ch=>{const v=ch.val();if(!v||typeof v.n!=='string'||!v.b||typeof v.b!=='object')return;
   for(const [k,t] of Object.entries(v.b))if(k.startsWith('tb:')&&Number.isFinite(t)&&t>0)(rows[k.slice(3)]=rows[k.slice(3)]||[]).push({n:v.n.slice(0,14),s:t,c:v.c,me:ch.key===me})});
  for(const k in rows)rows[k].sort((a,b)=>b.s-a.s);boardRows=rows;if(drawer==='goals')displayDrawer('goals')},()=>{boardOn=false});
 if(!boardSynced&&Object.keys(tbProfile.lines).length){boardSynced=true;boardSubmit()}}
async function boardSubmit(){const fb=TBX.fb,uid=fb&&fb.uid();if(!uid||location.hostname==="localhost")return; // never from a test copy
try{const ref=fb.db.ref('db/tt/'+uid),cur=(await ref.get()).val()||{},b=Object.assign({},cur.b&&typeof cur.b==='object'?cur.b:{});
  for(const [k,v] of Object.entries(tbProfile.lines)){const s=Math.min(3599999,Math.floor(+v||0));if(s>0&&/^[a-z0-9]{1,20}$/i.test(k))b['tb:'+k]=Math.max(s,+b['tb:'+k]||0)}
  const n=(typeof cur.n==='string'&&cur.n?cur.n:TBX.name||'Rider').slice(0,14),c=(typeof cur.c==='string'?cur.c:TBX.color||'#ff5d8f').slice(0,12);
  await ref.set(Object.assign({},cur,{n,c,b}))}catch(e){console.warn('Best line upload failed:',e)}}

// ---- the Squish Sprint password, typed here ----
function askPassword(){if($('tbPw'))return;const box=document.createElement('div');box.id='tbPw';box.className='modal';
 box.innerHTML='<form class="help-card pw-card"><div class="eyebrow">ONLINE PLAY</div><h2>Squish Sprint password</h2><p>To see other riders online, type the Squish Sprint password. Ask the person who shared the game with you. You only need to do this once on each computer or tablet.</p><input type="password" autocomplete="off" placeholder="Password" aria-label="Password"><p class="pw-msg" aria-live="polite"></p><button type="submit" class="primary">ENTER <span>↗</span></button><button type="button" class="pw-cancel">NOT NOW</button></form>';
 document.body.appendChild(box);const f=box.querySelector('form'),inp=box.querySelector('input'),m=box.querySelector('.pw-msg');setTimeout(()=>inp.focus(),50);
 f.onsubmit=async e=>{e.preventDefault();const pw=inp.value;if(!pw)return;m.textContent='CHECKING…';try{await TBX.net().unlock(pw);box.remove();showToast('🌐 YOU\'RE ONLINE!')}catch(err){m.textContent='WRONG PASSWORD. TRY AGAIN.';inp.select()}};
 box.querySelector('.pw-cancel').onclick=()=>box.remove()}
TBX.askPassword=askPassword;
const netLocked=()=>{const n=TBX.net();return !!(n&&n.locked&&n.locked())};

// ---- trick battles (like HORSE): one rider sets a trick, everyone else copies it; miss = a letter; T-R-I-C-K = out ----
// The rider who starts the battle keeps the score; everyone sends their part through their online status.
let bt=null,btOff=0,btLastT=0,btPubAt=0;const BT_WORD='TRICK';
const btSend=v=>{if(v)TBX.extra.bt=v;else delete TBX.extra.bt;TBX.flush()};
const btPeers=()=>{const here=tbPlace();return TBX.peers().filter(x=>x.p&&x.p.pl===here)};
function btName(key){if(key===TBX.key())return 'YOU';const x=TBX.peers().find(q=>q.id===key);return x?String(x.p.n||'RIDER').slice(0,14).toUpperCase():'RIDER'}
function btPub(){if(!bt)return btSend(null);btPubAt=performance.now();
 if(bt.role==='host')btSend({id:bt.id,h:1,ph:bt.ph,u:bt.until,t:Date.now(),P:bt.P,L:bt.L,r:bt.r,s:bt.s,k:bt.k,kn:bt.kn,w:bt.w});else btSend({id:bt.id,j:1,sk:bt.sk||null,ok:bt.okr})}
function btStart(){if(!TBX.net()||netLocked()||!TBX.key()){showToast('TRICK BATTLES NEED ONLINE PLAY');return}if(bt)return;if(!btPeers().length){showToast('NOBODY ELSE IS RIDING HERE YET');return}
 bt={role:'host',id:Math.random().toString(36).slice(2,8),ph:'lobby',until:Date.now()+12000,P:[TBX.key()],L:{},r:0,s:null,k:null,kn:'',ok:{},w:null};btPub();closeDrawer();showToast('⚔ BATTLE STARTED · WAITING FOR RIDERS')}
function btInvite(){if(bt)return null;return btPeers().find(x=>x.p.bt&&x.p.bt.h&&x.p.bt.ph==='lobby')||null}
function btJoin(){const h=btInvite();if(!h)return;bt={role:'join',id:h.p.bt.id,host:h.id,okr:-1,sk:null,hs:h.p.bt};btPub();showToast('⚔ YOU JOINED THE BATTLE!')}
function btEnd(msg){bt=null;btSend(null);battleEl.classList.add('hidden');if(msg)showToast(msg)}
function btNext(){const alive=bt.P.filter(k=>(bt.L[k]||0)<5);if(alive.length<=1){bt.ph='end';bt.w=alive[0]||null;bt.until=Date.now()+8000;btPub();return}
 const i=bt.P.indexOf(bt.s);let s=null;for(let j=1;j<=bt.P.length;j++){const c=bt.P[(i+j)%bt.P.length];if((bt.L[c]||0)<5){s=c;break}}
 bt.r++;bt.s=s;bt.ph='set';bt.k=null;bt.kn='';bt.ok={};bt.until=Date.now()+20000;btPub()}
function btHostTick(){const now=Date.now(),me=TBX.key(),peers=btPeers(),pp=new Map(peers.map(x=>[x.id,x.p.bt]));
 if(bt.ph==='lobby'){const P=[me,...peers.filter(x=>x.p.bt&&x.p.bt.id===bt.id&&x.p.bt.j).map(x=>x.id).sort()];if(P.join()!==bt.P.join()){bt.P=P;btPub()}
  if(now>=bt.until){if(bt.P.length<2){btEnd('NOBODY JOINED · BATTLE OFF');return}bt.r=0;bt.s=bt.P[0];bt.ph='set';bt.until=now+20000;btPub()}return}
 if(bt.ph==='end'){if(now>=bt.until)btEnd('');return}
 for(const k of bt.P)if(k!==me&&!(pp.get(k)&&pp.get(k).id===bt.id)&&(bt.L[k]||0)<5){bt.L[k]=5;btPub()}
 const alive=bt.P.filter(k=>(bt.L[k]||0)<5);if(alive.length<=1){btNext();return}
 if(bt.ph==='set'){let sk=null;if(bt.s===me)sk=bt.mySk&&bt.mySk.r===bt.r?bt.mySk:null;else{const b=pp.get(bt.s);if(b&&b.sk&&b.sk.r===bt.r&&typeof b.sk.k==='string')sk=b.sk}
  if(sk){bt.k=sk.k.slice(0,200);bt.kn=String(sk.n||'').slice(0,80);bt.ph='copy';bt.ok={};bt.until=now+20000;btPub();return}
  if(now>=bt.until||!alive.includes(bt.s))btNext();return}
 if(bt.ph==='copy'){const copiers=alive.filter(k=>k!==bt.s);for(const k of copiers){if(k===me){if(bt.myOk===bt.r)bt.ok[k]=1}else{const b=pp.get(k);if(b&&b.ok===bt.r)bt.ok[k]=1}}
  if(copiers.every(k=>bt.ok[k])||now>=bt.until){for(const k of copiers)if(!bt.ok[k])bt.L[k]=(bt.L[k]||0)+1;btNext()}}}
function btJoinTick(){const h=btPeers().find(x=>x.id===bt.host),hs=h&&h.p.bt;
 if(!hs||hs.id!==bt.id){const was=bt.hs&&bt.hs.ph;btEnd(was==='end'?'':'BATTLE ENDED · THE HOST LEFT');return}
 if(hs.t!==btLastT){btLastT=hs.t;btOff=hs.t-Date.now()}bt.hs=hs}
function battleLanded(anims){if(!bt||!anims.length)return;const key=anims.map(animKey).join(','),name=anims.map(animName).join(' + '),me=TBX.key(),st=bt.role==='host'?bt:bt.hs;if(!st)return;
 if(st.ph==='set'&&st.s===me){if(bt.role==='host')bt.mySk={r:bt.r,k:key,n:name};else{bt.sk={r:st.r,k:key,n:name};btPub()}setTimeout(()=>showToast('⚔ YOU SET: '+name),500)}
 else if(st.ph==='copy'&&st.s!==me&&key===st.k&&((st.L||{})[me]||0)<5){if(bt.role==='host')bt.myOk=bt.r;else{bt.okr=st.r;btPub()}setTimeout(()=>showToast('⚔ COPIED! ✓'),500)}}
function btDraw(){const inv=btInvite();battleEl.textContent='';
 if(!bt&&!inv){battleEl.classList.add('hidden');return}battleEl.classList.remove('hidden');const add=(tag,txt,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;battleEl.appendChild(e);return e};
 add('b','⚔ TRICK BATTLE');
 if(!bt){const s=Math.max(0,Math.ceil((inv.p.bt.u-Date.now())/1000));add('div',btName(inv.id)+' STARTED ONE HERE · '+s+'s');const j=add('button','JOIN (U)');j.type='button';j.onclick=btJoin;return}
 const st=bt.role==='host'?bt:bt.hs,me=TBX.key();if(!st)return;const left=Math.max(0,Math.ceil(((st.u??st.until)-(bt.role==='host'?Date.now():Date.now()+btOff))/1000));
 if(st.ph==='lobby')add('div','WAITING FOR RIDERS TO JOIN · '+left+'s');
 else if(st.ph==='set')add('div',st.s===me?'YOUR TURN: LAND ANY TRICK TO SET IT · '+left+'s':btName(st.s)+' IS SETTING A TRICK · '+left+'s');
 else if(st.ph==='copy'){const L=(st.L||{})[me]||0,done=bt.role==='host'?bt.ok[me]:bt.okr===st.r;
  add('div',st.s===me?'THEY\'RE COPYING YOUR '+st.kn+' · '+left+'s':L>=5?'YOU\'RE OUT · WATCHING':done?'COPIED ✓ · WAITING · '+left+'s':'COPY: '+st.kn+' · '+left+'s')}
 else if(st.ph==='end'){add('div',st.w===me?'🏆 YOU WIN THE BATTLE! +60 TP':st.w?btName(st.w)+' WINS THE BATTLE!':'NOBODY WINS');if(st.w===me&&!bt.paid){bt.paid=1;scootData().points+=60;saveScoot()}}
 for(const k of (st.P||[])){const n=(st.L||{})[k]||0,row=add('div',null,'bt-row'+(n>=5?' out':''));const a=document.createElement('span');a.textContent=btName(k);const l=document.createElement('span');l.textContent=BT_WORD.slice(0,n).split('').join('-')||'—';row.append(a,l)}
 if(st.ph!=='end'){const q=add('button','LEAVE');q.type='button';q.onclick=()=>btEnd('YOU LEFT THE BATTLE')}}
addEventListener('keydown',e=>{if(e.code==='KeyU'&&!(e.target instanceof HTMLInputElement))btJoin()});

// ---- goals drawer ----
const _ddTB=displayDrawer;
displayDrawer=function(which){if(which!=='goals'){_ddTB(which);if(which==='shop')decorateShop();return}
 const saved=drawer==='goals'?$('drawer').scrollTop:0;drawer='goals';$('drawer').classList.remove('hidden');$('drawerTitle').textContent='Goals & battles';$('drawerEyebrow').textContent='MISSIONS · LINES · BATTLES';
 const c=$('drawerContent');c.innerHTML='';renderGoals(c);$('drawer').scrollTop=saved};
function renderGoals(c){const add=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;c.appendChild(e);return e};
 const pl=tbPlace(),gs=goalsHere(),done=tbProfile.missions[pl]||[];
 add('div','section-label','GOALS · '+($('parkName').textContent||''));
 if(!gs)add('p','binding-note','No goals here. Try THE BIG PARK, PINE RIDGE, SUNSET PLAZA or THE BIG BOWL (Travel menu).');
 else gs.forEach((g,i)=>{const b=add('div','option goal'+(done[i]?' active':''));const s=document.createElement('strong');s.textContent=(done[i]?'✓ ':'')+goalText(g);const t=document.createElement('span');t.textContent=done[i]?'DONE':'+'+g.r+' TP';b.append(s,t)});
 add('div','section-label','BEST LINES HERE');
 add('p','chart-intro','Chain tricks, grinds, manuals, drifts and big air without stopping for 2 seconds. Each new move adds 1 to the multiplier. Bail and you lose the line.');
 add('p','binding-note','YOUR BEST HERE: '+fmtN(tbProfile.lines[tbPlaceKey()]||0));
 const rows=(boardRows[tbPlaceKey()]||[]).slice(0,5);
 if(!TBX.fb)add('p','binding-note','The online board works on the website version.');else if(!rows.length)add('p','binding-note','No lines on the board here yet. Bank one!');
 rows.forEach((r,i)=>{const b=add('div','option goal'+(r.me?' active':''));const s=document.createElement('strong');s.textContent=(i+1)+'. '+r.n;const t=document.createElement('span');t.textContent=fmtN(r.s);b.append(s,t)});
 add('div','section-label','TRICK BATTLE');
 add('p','chart-intro','One rider lands a trick and everyone else has to copy it. Miss and you get a letter. Spell T-R-I-C-K and you\'re out. The last rider in wins 60 TP.');
 const n=TBX.net(),others=n&&!netLocked()?btPeers().length:0;
 if(netLocked()){const b=add('button','binding','🔒 ENTER THE SQUISH SPRINT PASSWORD');b.onclick=askPassword}
 else if(!n||!TBX.key())add('p','binding-note','Battles need online play (the website version).');
 else if(bt)add('p','binding-note','A battle is going on. Check the box at the top right.');
 else if(btInvite()){const b=add('button','binding','⚔ JOIN THE BATTLE');b.onclick=()=>{btJoin();closeDrawer()}}
 else{const b=add('button','binding',others?'⚔ START A TRICK BATTLE ('+others+(others===1?' RIDER':' RIDERS')+' HERE)':'⚔ START A TRICK BATTLE (NOBODY ELSE HERE YET)');b.onclick=btStart}
 add('div','section-label','🫧 SQUISH SPRINT');const st=ssStats(),un=tbLS.get('ss-unlocks',{}),tro=Object.keys(un||{}).filter(k=>k.startsWith('_tr_')).length;
 add('p','binding-note',(TBX.name||'RIDER').toUpperCase()+' · '+(st.wins||0)+' WINS · '+tro+' TROPHIES · '+(st.starWorlds||0)+'/8 STARS · '+(st.secretCoins||0)+'/25 HIDDEN COINS');
 const d=scootData();for(const k of SS_SKINS)add('p','binding-note',(d.skinsOwned.includes(k.id)?'✓ ':'🔒 ')+k.name+' SKIN'+(d.skinsOwned.includes(k.id)?' · IN THE SHOP':' · '+k.ss[2]));
 add('p','binding-note','Finish 3 goals here to unlock the Trick Helmet in Squish Sprint.');
 add('div','section-label','NEW MOVES');
 add('p','binding-note','GRINDS: land on a rail holding nothing for a FEEBLE, up for a 50-50, down for a SMITH, or left or right for a CROOKED. Steer left and right to keep the balance bar in the middle. S.K.A.T.E.: tap the S.K.A.T.E. button to play against a bot. DAILY GOALS are in GOALS. The SHOP can swap TP for Squish Sprint coins (2 TP = 1 coin). Tap SOUND to make it quiet or mute it. INJURIES: fall from too high and you might break something. You ride slower until you heal with medkits (40 TP each): tap ✚ HEAL, press H, or hold − and press D-pad down. CAN PLANT ON THE LIP: ride up a ramp and press B (or the can plant button) at the top to plant on the deck and drop back in.');add('p','binding-note','PRO TRICKS: tap + (Plus) or the PRO button to switch every trick button to its pro version and jump higher, tap + again for basic tricks (hold + to reset). Or hold − (Minus) and press Y double backflip · R double flair · X 1080 · ZL backflip triple whip · ZR 720 double barspin · A front flip · L cash roll · B double front flip. Keyboard: 1-8. LINKING: hop again within a second of landing a trick and land the next one for LINKED ×2, ×3... HOP: tap for a small hop, hold for a big one. CAN PLANT: press the left stick in (or M). On the ground you plant a foot and pop up. On top of a ramp, roll-in or bowl edge you drop in. In the air you kick a foot out. COMBOS: press up to 3 tricks together, like tailwhip + backflip + 180. MANUAL: on the ground press V (keyboard) or your kickless button (controller), then balance with W / S or the stick.')}

// ---- every frame ----
let tbAcc=0,prevPts=scootData().points,gT=0,gM=0,dT=0,dM=0,prevQp=null;
function tbFrame(dt){
 if(trickAnim!==tbAnim){if(tbAnim&&tbAnim.time>=tbAnim.duration*.97&&!airAnims.includes(tbAnim))airAnims.push(tbAnim);tbAnim=trickAnim}
 if(!started)return;
 if(ssFresh.length){const k=ssFresh.shift();setTimeout(()=>{showToast('🫧 SQUISH SPRINT UNLOCK: '+k.name+' SKIN');toastTime=4},1500)}
 if(air&&!tbWasAir){airAnims=[];airT=0}
 if(air)airT+=dt;
 if(!air&&tbWasAir){if(crashTimer<=0){missionEvent({k:'air',s:airT});if(!landedFlag&&airT>.8)lineAdd(Math.round(airT*80),'BIG AIR',0)}landedFlag=false}
 tbWasAir=air;
 // tap = small hop: let go of hop early and the jump is cut short
 if(hopCut){hopCut.t+=dt;const held=keys.Space||padHeld(bindings.hop);if(!air||vy<=0||hopCut.t>.32)hopCut=null;else if(!held&&hopCut.t>.03){vy=Math.max(vy*.35,vy-hopCut.cut);hopCut=null}}
 // manual balance
 if(manual){if(air||grind||crashTimer>0||trickAnim||parkLoop||specialCourse||Math.abs(vel)<1.2)manualEnd(Math.abs(vel)<1.2&&!air&&crashTimer<=0?'MANUAL · TOO SLOW':'');
  else{manual.t+=dt;const fwd=keys.KeyW||keys.ArrowUp||padY()<-.3,back=keys.KeyS||keys.ArrowDown||padY()>.3;
   manual.v+=(manual.b*2+(Math.random()-.5)*1.4+((back?1:0)-(fwd?1:0))*2.4)*dt;manual.v*=Math.max(0,1-1.6*dt);manual.b+=manual.v*dt;
   if(back)vel+=Math.sign(vel)*11*dt;
   lineAdd(80*dt,'MANUAL',0);if(manual.t>=1&&!manual.m){manual.m=1;lineAdd(0,'MANUAL',1)}missionEvent({k:'manual',s:manual.t});
   if(manual.b>1){vel*=.6;manualEnd('LOOPED OUT! · TOO FAR BACK')}else if(manual.b<-1){vel*=.7;manualEnd('NOSE DOWN! · TOO FAR FORWARD')}
   else{const th=.3+manual.b*.16,rz=rideMode==='bmx'?-2.35:rideMode==='skateboard'?-.92:-1.35;performer.rotation.x=-th;performer.position.y=-rz*Math.sin(th);performer.position.z=rz*(1-Math.cos(th));
    {/* the scooter / bike / board tips up on its back wheel too, not just the rider */const a=-th,vy=2.6,vz=1-rz;bryPivot.rotation.x=a;bryPivot.position.set(0,vy*Math.cos(a)-vz*Math.sin(a),rz+vy*Math.sin(a)+vz*Math.cos(a))}meterEl.firstChild.style.top=(50-manual.b*45)+'%'}}}
 // grinds and drifts keep a line going
 if(grind){gT+=dt;lineAdd(60*dt,'GRIND',0);if(gT>=1&&!gM){gM=1;lineAdd(0,'GRIND',1)}missionEvent({k:'grind',s:gT})}else{gT=0;gM=0}
 if(bmxDrift&&!air){dT+=dt;lineAdd(50*dt,'DRIFT',0);if(dT>=1&&!dM){dM=1;lineAdd(0,'DRIFT',1)}missionEvent({k:'drift',s:dT})}else{dT=0;dM=0}
 if(qpAir&&!prevQp){lineAdd(150,'VERT AIR',1);missionEvent({k:'qp'})}prevQp=qpAir;
 if(line){if(air||grind||manual||(bmxDrift&&!air)||trickAnim||crashTimer>0)line.idle=0;else{line.idle+=dt;if(line.idle>2.2)lineBank()}}
 tbAcc+=dt;if(tbAcc<.1)return;tbAcc=0;
 lineDraw();
 const pts=scootData().points;if(pts>prevPts){tbProfile.earned=(tbProfile.earned||0)+pts-prevPts;saveProfile()}prevPts=pts;
 const gs=goalsHere(),dn=tbProfile.missions[tbPlace()]||[];let chip='';if(gs){const i=gs.findIndex((_,j)=>!dn[j]);chip=i<0?'◆ ALL GOALS HERE DONE ✓':'◆ GOAL '+(i+1)+'/'+gs.length+': '+goalText(gs[i])+' · +'+gs[i].r+' TP'}if(goalChip.textContent!==chip)goalChip.textContent=chip;
 if(TBX.fb&&!boardOn)boardInit();
 if(bt){if(bt.role==='host'){btHostTick();if(bt&&performance.now()-btPubAt>1000)btPub()}else btJoinTick()}
 btDraw()}
const _rideFeelTB=rideFeel;rideFeel=function(dt){_rideFeelTB(dt);try{tbFrame(dt)}catch(e){console.warn(e)}};

// ---- "new version" notice (website): checks every 2 minutes ----
(function(){const me=((document.querySelector('script[src*="game.js"]')?.getAttribute('src')||'').match(/v=([\w.-]+)/)||[])[1];
 if(!me||!(location.hostname.endsWith('github.io')||location.hostname==='localhost'))return;let shown=false;
 const check=()=>fetch('index.html?check=1',{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>{const v=(t.match(/game\.js\?v=([\w.-]+)/)||[])[1];if(!v||v===me||shown)return;shown=true;
  const b=document.createElement('button');b.className='tb-update';b.type='button';b.textContent='✨ NEW VERSION OF TRICKBOUND · TAP TO RELOAD';b.onclick=()=>location.replace(location.pathname+'?v='+v+location.hash);document.body.appendChild(b)}).catch(()=>{});
 setInterval(check,120000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});setTimeout(check,15000)})();

// ================= Cam plant: press the left stick in (or M) =================
// On the ground: the rider steps the front foot off, plants it on the ground beside the ride (knee bent),
// leans over it, then pushes off and pops into the air, and the foot goes back on. In the air: the foot kicks out and back.
// Either way it counts as a trick. The left stick no longer auto-aligns (landings line up on their own).
let plant=null,plantAnim=null,plantAt=-1e9,padL=false,plantTok=null;
const plantParts={thigh:new THREE.Mesh(new THREE.CylinderGeometry(.14,.125,1,10),pantsMat),knee:new THREE.Mesh(new THREE.SphereGeometry(.135,10,8),pantsMat),
 shin:new THREE.Mesh(new THREE.CylinderGeometry(.125,.105,1,10),pantsMat),shoe:new THREE.Mesh(new THREE.SphereGeometry(.21,12,8),shoeMat),
 rthigh:new THREE.Mesh(new THREE.CylinderGeometry(.14,.125,1,10),pantsMat),rknee:new THREE.Mesh(new THREE.SphereGeometry(.135,10,8),pantsMat),
 rshin:new THREE.Mesh(new THREE.CylinderGeometry(.125,.105,1,10),pantsMat),rshoe:new THREE.Mesh(new THREE.SphereGeometry(.21,12,8),shoeMat)};
plantParts.shoe.scale.set(1,.55,1.75);plantParts.rshoe.scale.set(1,.55,1.75);
for(const [k,m] of Object.entries(plantParts)){m.castShadow=true;m.visible=false;m.name='tbp_plant_'+k;person.add(m)}
// the normal front leg (hidden while that foot is off the ride)
const frontLegParts=person.children.filter(c=>c.isMesh&&c!==frontFoot&&Math.abs(c.position.x+.12)<.03&&c.position.y<-.9&&c.position.y>-1.9);
const rearLegParts=person.children.filter(c=>c.isMesh&&c!==rearFoot&&Math.abs(c.position.x-.12)<.03&&c.position.y<-.9&&c.position.y>-1.9);
[...frontLegParts,...rearLegParts].forEach((m,i)=>m.name='tbp_fl'+i);
const rearHip=(rearLegParts.find(m=>m.geometry.type==='SphereGeometry')||{position:new THREE.Vector3(.12,-1.01,-.52)}).position.clone();
const REAR_DECK=new THREE.Vector3(.12,.65,-.56),REAR_UP=new THREE.Vector3(.4,1.35,-.2);
const plantHip=(frontLegParts.find(m=>m.geometry.type==='SphereGeometry')||{position:new THREE.Vector3(-.12,-1.01,-.37)}).position.clone();
const LEG_A=.69,LEG_B=.69,PERSON_BASE=new THREE.Vector3(0,2.65,.2);
const DECK_FOOT=new THREE.Vector3(-.12,.65,.46);   // where the front foot normally is, in the rider's own space
function legIK(H,T,a,b,pole){const v=T.clone().sub(H);let d=v.length();const dir=d>1e-6?v.divideScalar(d):new THREE.Vector3(0,-1,0);d=Math.min(Math.max(d,Math.abs(a-b)+.01),(a+b)*.999);
 const al=(a*a-b*b+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-al*al)),pv=pole.clone().sub(H);pv.addScaledVector(dir,-pv.dot(dir));if(pv.lengthSq()<1e-6)pv.set(0,0,1);pv.normalize();
 return {K:H.clone().addScaledVector(dir,al).addScaledVector(pv,h),T:H.clone().addScaledVector(dir,d)}}
const riderToWorld=v=>rider.localToWorld(v.clone());
let CP_YAW=-.55;   // the ride turns sideways, across the rider, like a real can plant
function plantPoseAt(footWorld,lean,drop,side,lift=0,rearUp=0){
 performer.rotation.z=lean;person.position.set(PERSON_BASE.x-side,PERSON_BASE.y-drop,PERSON_BASE.z);
 // the ride comes up off the ground and swings out the other way, hands still on the bars
 bryPivot.position.set(-.3*lift,2.6+.45*lift,1+.15*lift);bryPivot.rotation.z=1.35*lift;bryPivot.rotation.x=-.2*lift;bryPivot.rotation.y=CP_YAW*lift;rider.updateMatrixWorld(true);
 const T=person.worldToLocal(footWorld.clone()),H=plantHip,pole=H.clone().add(new THREE.Vector3(-.45,0,1));const {K,T:F}=legIK(H,T,LEG_A,LEG_B,pole);
 positionArmSegment(plantParts.thigh,H,K);positionArmSegment(plantParts.shin,K,F);plantParts.knee.position.copy(K);plantParts.shoe.position.copy(F).add(new THREE.Vector3(0,.04,.12));plantParts.shoe.rotation.set(0,-.35,0);
 for(const k of ['thigh','knee','shin','shoe'])plantParts[k].visible=true;for(const m of frontLegParts)m.visible=false;frontFoot.visible=false;
 // the back foot comes off the deck, knee up
 const rUp=rearUp>.02;for(const k of ['rthigh','rknee','rshin','rshoe'])plantParts[k].visible=rUp;for(const m of rearLegParts)m.visible=!rUp;rearFoot.visible=!rUp;
 if(rUp){const RT=person.worldToLocal(riderToWorld(REAR_DECK.clone().lerp(REAR_UP,rearUp))),RH=rearHip,rp=RH.clone().add(new THREE.Vector3(.45,0,1));const r=legIK(RH,RT,LEG_A,LEG_B,rp);
  positionArmSegment(plantParts.rthigh,RH,r.K);positionArmSegment(plantParts.rshin,r.K,r.T);plantParts.rknee.position.copy(r.K);plantParts.rshoe.position.copy(r.T).add(new THREE.Vector3(0,.04,.12));plantParts.rshoe.rotation.set(0,.3,0)}}
function plantEnd(){plant=null;plantTok=null;for(const m of Object.values(plantParts))m.visible=false;for(const m of [...frontLegParts,...rearLegParts])m.visible=true;frontFoot.visible=true;rearFoot.visible=true;
 person.position.copy(PERSON_BASE);bryPivot.rotation.y=0;if(!trickAnim){performer.rotation.z=0;bryPivot.position.set(0,2.6,1);bryPivot.rotation.z=0;bryPivot.rotation.x=0}}
function plantGroundSpot(){const w=riderToWorld(new THREE.Vector3(-1.12,0,.4));w.y=ground(w.x,w.z)+.07;return w}
function camPlant(){if(!started||air||grind||crashTimer>0||drawer||parkLoop||specialCourse||spaceTrampoline||plant||trickAnim)return;if(manual)manualEnd('');plant={t:0,ph:'reach'};plantTok={kind:'camplant'};plantAt=performance.now()}
function airPlant(){if(!started||!air||drawer||crashTimer>0||plant||trickAnim||spaceTrampoline||specialCourse||parkLoop)return;plant={t:0,ph:'air'};plantTok={kind:'camplant'};
 spinTotal+=1;airAnims.push({kind:'camplant',time:1,duration:1});try{recordTrick()}catch(e){}showToast('CAN PLANT! ✳')}
const _alignTB=activateAirAssist;activateAirAssist=function(){if(performance.now()-plantAt<700||padHeld(10))return;_alignTB()};
addEventListener('keydown',e=>{if(e.code==='KeyM'&&!e.repeat&&!(e.target instanceof HTMLInputElement)){plantAt=performance.now();air?airPlant():camPlant()}});
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function plantTick(dt){
 const gp=firstPad(),l=!!(gp&&gp.buttons[10]&&gp.buttons[10].pressed),r=!!(gp&&gp.buttons[11]&&gp.buttons[11].pressed);
 if(l&&!padL&&!r){plantAt=performance.now();air?airPlant():camPlant()}padL=l;if(l)plantAt=performance.now();
 if(!plant)return;if(crashTimer>0||trickAnim){plantEnd();return}plant.t+=dt;const deck=()=>riderToWorld(DECK_FOOT);
 // 1. reach: the front foot goes down to the ground beside the ride
 if(plant.ph==='reach'){if(air){plantEnd();return}const s=smooth(plant.t/.14),spot=plantGroundSpot();plantPoseAt(deck().lerp(spot,s),.1*s,.18*s,.2*s);
  if(plant.t>=.14){plant={t:0,ph:'plant',foot:spot}}}
 // 2. plant: stand on that foot, pull the ride up and swing it out, back foot off the deck
 else if(plant.ph==='plant'){if(air){plantEnd();return}vel*=Math.max(0,1-1.6*dt);const s=smooth(plant.t/.3),u=smooth(plant.t/.22);
  plantPoseAt(plant.foot,.1+.08*s,.18-.25*s,.2+.1*s,u,u);
  if(plant.t>=.36){const foot=plant.foot,drop=findDropIn();
   if(drop){plant={t:0,ph:'drop',foot,dir:drop.dir,lip:drop.lip,h0:heading,start:pos.clone(),T:.32+drop.dist/7};return}
   jump();if(!air){plantEnd();return}hopCut=null;vy*=.8;spinTotal=1;plantAnim={kind:'camplant',time:1,duration:1};plant={t:0,ph:'return',foot};showToast('CAN PLANT! ↗')}}
 // 3. hop back on: the ride swings back under, both feet return to the deck
 else if(plant.ph==='return'){const s=smooth(plant.t/.3),f=smooth((plant.t-.06)/.24);plantPoseAt(plant.foot.clone().lerp(deck(),f),.18*(1-s),-.07*(1-s),.3*(1-s),1-s,1-f);if(plant.t>=.3||!air)plantEnd()}
 // 3b. drop in: turn to face down the ramp, step back on at the lip and roll in
 else if(plant.ph==='drop'){const s=smooth(plant.t/.32),f=smooth((plant.t-.05)/.25),m=smooth(plant.t/plant.T);vel=0;vy=0;heading=plant.h0+Math.atan2(Math.sin(plant.dir-plant.h0),Math.cos(plant.dir-plant.h0))*s;
  pos.x=plant.start.x+(plant.lip.x-plant.start.x)*m;pos.z=plant.start.z+(plant.lip.z-plant.start.z)*m;pos.y=ground(pos.x,pos.z);rider.position.copy(pos);
  plantPoseAt(plant.foot.clone().lerp(deck(),f),.18*(1-s),-.07*(1-s),.3*(1-s),1-s,1-f);
  if(plant.t>=plant.T){heading=plant.dir;fakie=false;pos.set(plant.lip.x,ground(plant.lip.x,plant.lip.z),plant.lip.z);vel=6;vy=0;air=false;plantEnd();
   airAnims=[{kind:'camplant',time:1,duration:1}];awardTrickPoints('clean',1,1);showToast('CAN PLANT DROP-IN! ↘');toastTime=2.5}}
 // in the air: kick the foot out and swing the ride a little
 else if(plant.ph==='air'){if(!air||plant.t>=.5){plantEnd();return}const k=Math.sin(Math.PI*Math.min(1,plant.t/.5));
  plantPoseAt(deck().lerp(riderToWorld(new THREE.Vector3(-1.05,.3,.3)),k),.14*k,.12*k,.18*k,.45*k,0)}}
const _tbFrameP=tbFrame;tbFrame=function(dt){const wasAir=tbWasAir;_tbFrameP(dt);if(air&&!wasAir&&plantAnim){airAnims=[plantAnim];plantAnim=null}try{plantTick(dt)}catch(e){console.warn(e)}};

// ================= Blue Bowl Park: a big kidney bowl with a bump, a street plaza, snake paths and a shade roof =================
const _trickNameTB=trickName;trickName=function(k,m){return k==='camplant'?'CAN PLANT':_trickNameTB(k,m)};
parks.push({name:'BLUE BOWL PARK',desc:'Big kidney bowl with a bump · street plaza · flat banks · quarter pipe'});
TB_GOALS['p:3']=[{k:'trick',t:['camplant'],r:100},{k:'grind',s:2,r:150},{k:'line',n:8000,r:250}];
const bbWhite=mat(0xeef2f0),bbBlue=mat(0x8ccbd8),bbDeep=mat(0x2f6f8c),bbTan=new THREE.MeshStandardMaterial({color:0xd8c39a,map:groundTexture,roughness:.95}),
 bbGrass=new THREE.MeshStandardMaterial({color:0x7da56a,map:grassTexture,roughness:1}),bbLeaf=mat(0x4f8a4a),bbTrunk=mat(0x6b5038),bbBldg=mat(0xe3e6e8),bbLedgeMat=mat(0x5f93a8);
// The kidney bowl: lobes with flat floors, a bump on the floor, blue floor and white walls.
function blueBowl(lobes,humps){
 const lobe=(c,px,pz)=>{let d=Math.hypot(px-c.x,pz-c.z);if(d>=c.r)return 0;let flat=c.floor??c.r*.35;if(d<=flat)return -c.depth;let t=(d-flat)/(c.r-flat);return -c.depth*(1-t*t)};
 const hump=(px,pz)=>{let h=0;for(let u of humps){let d=Math.hypot(px-u.x,pz-u.z);if(d<u.r)h=Math.max(h,u.h*(.5+.5*Math.cos(Math.PI*d/u.r)))}return h};
 const heightAt=(px,pz)=>{let h=0;for(let c of lobes)h=Math.min(h,lobe(c,px,pz));return h<0?Math.min(0,h+hump(px,pz)):0};
 parkPits.push(heightAt);
 let x0=Math.min(...lobes.map(c=>c.x-c.r))-1,x1=Math.max(...lobes.map(c=>c.x+c.r))+1,z0=Math.min(...lobes.map(c=>c.z-c.r))-1,z1=Math.max(...lobes.map(c=>c.z+c.r))+1;
 parkHoles.push({x0,x1,z0,z1});
 const before=world.children.length;worldUVGrid(range(x0,x1,.5),range(z0,z1,.5),heightAt,concrete);
 const m=world.children[before];if(m&&m.geometry){const p=m.geometry.getAttribute('position'),col=[],deep=Math.max(...lobes.map(c=>c.depth)),blue=new THREE.Color(0x8ccbd8),wall=new THREE.Color(0xf3f6f4),tan=new THREE.Color(0xd8c39a);
  for(let i=0;i<p.count;i++){const y=p.getY(i)-.075,x=p.getX(i),z=p.getZ(i),inside=lobes.some(c=>Math.hypot(x-c.x,z-c.z)<c.r);const k=Math.max(Math.min(1,Math.max(0,(-y/deep-.4)/.25)),Math.min(1,hump(x,z)*3)),c=!inside?tan:wall.clone().lerp(blue,k);col.push(c.r,c.g,c.b)}
  m.geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));m.material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85});m.receiveShadow=true}
 for(let c of lobes){let n=128,ok=[];for(let i=0;i<n;i++){let a=i/n*Math.PI*2,px=c.x+Math.cos(a)*c.r,pz=c.z+Math.sin(a)*c.r;ok.push(!lobes.some(o=>o!==c&&Math.hypot(px-o.x,pz-o.z)<o.r-.2))}
  let start=ok.indexOf(false);if(start<0)start=0;let run=[];const flush=()=>{if(run.length>2){let pts=run.map(a=>new THREE.Vector3(c.x+Math.cos(a)*c.r,.2,c.z+Math.sin(a)*c.r));let tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,ok.every(Boolean)),pts.length*2,.18,6,ok.every(Boolean)),bbDeep);tube.castShadow=true;world.add(tube)}run=[]};
  for(let k=0;k<=n;k++){let i=(start+k)%n;if(ok[i])run.push(i/n*Math.PI*2+(start+k>=n&&!ok.every(Boolean)?Math.PI*2:0));else flush()}flush()}}
function bbRecolor(from,m){for(let i=from;i<world.children.length;i++){const o=world.children[i];if(o.isMesh&&o.material===concrete)o.material=m}}
function bbLedge(x,z,len,rot=0){rail(x,z,len,rot);box(rot?len:.9,1,rot?.9:len,x,.5,z,bbLedgeMat)}
function bbTree(x,z,s=1){obstacles.push({x,z,w:.9*s,d:.9*s,h:5*s});cyl(.3*s,4*s,x,2*s,z,bbTrunk);for(const [dx,dy,dz,r] of [[0,5,0,2.2],[1.1,4.3,.4,1.6],[-1,4.5,-.5,1.7]]){const l=new THREE.Mesh(new THREE.SphereGeometry(r*s,12,10),bbLeaf);l.position.set(x+dx*s,dy*s,z+dz*s);l.castShadow=true;world.add(l)}}
// a flat ribbon on the ground (the blue snake paths)
function bbPath(pts,w,m){for(let i=0;i<pts.length-1;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],len=Math.hypot(bx-ax,bz-az)+w*.5;const s=box(w,.04,len,(ax+bx)/2,.1,(az+bz)/2,m);s.rotation.y=Math.atan2(bx-ax,bz-az);s.castShadow=false}}
function buildBlueBowl(){world.clear();surfaces=[];obstacles=[];rails=[];specialCourse=null;parkLoop=null;parkPits=[];parkHoles=[];parkKeepPits=[];vertWalls.length=0;
 // the big kidney bowl (front) with a bump on its floor
 blueBowl([{x:-14,z:34,r:16,depth:6,floor:7},{x:10,z:28,r:13,depth:5,floor:5},{x:26,z:42,r:10,depth:4,floor:3}],[{x:-15,z:36,r:4.5,h:1.8},{x:12,z:26,r:3,h:1}]);
 slabWithHoles(460,-.25,.4,bbGrass,11);slabWithHoles(170,0,.15,bbTan,8.5);
 // white concrete plaza for the street section
 box(130,.04,58,0,.1,-28,bbWhite).receiveShadow=true;
 // roll-in deck at the back: start here
 let c0=world.children.length;platform(0,-62,24,12,7,bbWhite);curvedDrop(0,-44,24,24,7);bbRecolor(c0,bbBlue);coping(0,7.16,-56,24);
 for(let x of [-12.2,12.2]){box(.35,1,12,x,7.5,-62,bbDeep);obstacles.push({x,z:-62,w:.5,d:12,h:8})}
 // street: funbox with flat banks, a stair set with a deck, ledges and rails
 c0=world.children.length;ramp(-42,-4,12,8,2.2);platform(-42,-14,12,12,2.2,bbWhite);ramp(-42,-24,12,8,2.2,true);bbRecolor(c0,bbBlue);
 c0=world.children.length;ramp(28,-42,14,10,1.8,true);platform(28,-32,14,10,1.8,bbWhite);platform(28,-25.5,14,3,1.2,bbWhite);platform(28,-22.5,14,3,.6,bbWhite);bbRecolor(c0,bbBlue);
 bbLedge(-20,-20,12);bbLedge(-20,-38,10,Math.PI/2);bbLedge(42,-8,12);rail(10,-14,14);rail(-62,-8,12);
 // flat-bank hip and the blue "wave" sculpture on the left
 c0=world.children.length;ramp(-66,-30,12,9,2.5,true);ramp(-66,-48,12,9,2.5);platform(-66,-39,12,9,2.5,bbWhite);bbRecolor(c0,bbBlue);
 c0=world.children.length;dome(-62,18,7,3.2);dome(52,24,5,2);bbRecolor(c0,bbBlue);
 {const fin=new THREE.Mesh(new THREE.ConeGeometry(2.6,7,4),bbDeep);fin.position.set(-62,6.6,18);fin.rotation.y=.6;fin.castShadow=true;world.add(fin);obstacles.push({x:-62,z:18,w:2.6,d:2.6,h:9})}
 // quarter pipe on the right edge (get air off it!)
 c0=world.children.length;vertWall(66,-6,16,6);bbRecolor(c0,bbBlue);
 // a little spine at the far left
 c0=world.children.length;curvedDrop(-40,22,14,12,3,true);curvedDrop(-40,34,14,12,3);bbRecolor(c0,bbBlue);coping(-40,3.15,28,14);
 // bench ledge beside the bowl
 bbLedge(40,30,12);
 // shade roof with blue arches
 for(const [x,z] of [[44,-46],[60,-46],[44,-34],[60,-34]]){cyl(.3,6,x,3,z,bbDeep);obstacles.push({x,z,w:.7,d:.7,h:6})}
 {const roof=box(20,.4,16,52,6.2,-40,bbDeep);roof.rotation.z=.08}
 // snake paths
 bbPath([[-80,10],[-70,-2],[-56,-6],[-46,4],[-34,2],[-26,-6]],2.4,bbBlue);bbPath([[30,10],[44,6],[56,12],[70,8],[84,14]],2.4,bbBlue);bbPath([[-30,60],[-10,58],[6,64],[24,58],[40,62]],2.2,bbBlue);
 // grass islands, trees and buildings far away
 for(const [x,z,w,d] of [[-30,-4,10,4],[18,-4,8,3],[-80,40,14,10]]){const g=box(w,.06,d,x,.11,z,bbGrass);g.castShadow=false}
 for(const [x,z,s] of [[-90,-60,1.3],[-96,0,1.1],[-88,60,1.2],[90,-70,1.2],[96,-10,1],[92,60,1.3],[-40,80,1],[30,84,1.2],[0,-90,1.3],[-50,-80,1],[50,-84,1.1]])bbTree(x,z,s);
 for(const [x,z,w,h] of [[-60,-150,30,14],[-20,-160,24,20],[30,-155,34,12],[80,-150,20,18]])box(w,h,14,x,h/2,z,bbBldg);
 buildParkLoop();
 buildWaterfallPortal();buildWaterfallCourse();buildTrampolineArena();
 npcRiders=[];for(let [i,r] of rails.filter(r=>Math.abs(r.x)<90&&Math.abs(r.z)<100).slice(0,3).entries())createGrinder(world,r,i*1.7,i%2?0xe88a9c:0x65bfdb);applySky(3)}
const _buildParkTB=buildPark;buildPark=function(type){vertWalls.length=0;if(type===3)return buildBlueBowl();return _buildParkTB(type)};
const _applySkyTB=applySky;applySky=function(t){_applySkyTB(t===3?0:t);if(t===3){scene.fog.color.setHex(0xcfe3ee)}};
const _resetTB=reset;reset=function(){const r=_resetTB.apply(this,arguments);if(park===3&&!destination&&!specialCourse&&!spaceTrampoline){pos.set(0,7,-62);rider.position.copy(pos);camera.position.set(0,15,-76);camera.lookAt(pos)}return r};
$('resetBtn').onclick=()=>reset();

// ================= Online needs the Squish Sprint password: ask once when you start riding =================
{let asked=false;try{asked=sessionStorage.getItem('tbPwAsked')==='1'}catch(e){}
 const t=setInterval(()=>{if(!started||asked)return;if(!TBX.net())return;if(netLocked()){asked=true;try{sessionStorage.setItem('tbPwAsked','1')}catch(e){}askPassword()}else if(TBX.fb)clearInterval(t)},1000)}

// ================= Online riders look like real riders: a copy of the rider model, posed like theirs =================
// Each update sends the position and turn of the moving parts (body, arms, legs, ride, bars, deck),
// so a tailwhip, backflip or can plant on their screen is the same tailwhip, backflip or can plant on yours.
const POSE_SPEC=(()=>{const L=[],add=(key,obj,o={})=>{if(!obj)return;obj.name='tbp_'+key;L.push({name:obj.name,s:!!o.s,v:!!o.v})};
 add('performer',performer);add('person',person);add('bryPivot',bryPivot);add('deckPivot',deckPivot);add('bars',bars);
 add('scooter',scooter,{v:1});add('bike',bike,{v:1});add('bikeFrame',bikeFrame);add('bikeBars',bikeBars);add('board',board,{v:1});add('boardDeck',boardDeck);
 add('frontFoot',frontFoot,{v:1});add('rearFoot',rearFoot,{v:1});add('leftArm',leftArm,{v:1});add('rightArm',rightArm,{v:1});add('gripArms',gripArms,{v:1});
 gripArmParts.forEach((p,i)=>{add('gu'+i,p.upper,{s:1});add('gl'+i,p.lower,{s:1});add('gp'+i,p.palm)});
 for(const [k,m] of Object.entries(plantParts))add('plant_'+k,m,{s:1,v:1});[...frontLegParts,...rearLegParts].forEach((m,i)=>add('fl'+i,m,{v:1}));
 return L})();
if(typeof bubble!=='undefined'&&bubble)bubble.name='tbp_bubble';
const POSE_LEN=POSE_SPEC.reduce((n,s)=>n+6+(s.s?3:0)+(s.v?1:0),0);
const poseNodesOf=root=>POSE_SPEC.map(s=>root.getObjectByName(s.name)||null);
const LOCAL_POSE=poseNodesOf(rider),pr=v=>Math.round(v*100)/100,aLerp=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
TBX.poseNodes=poseNodesOf;
TBX.poseOut=()=>{const out=[];POSE_SPEC.forEach((s,i)=>{const o=LOCAL_POSE[i];
  if(!o){out.push(0,0,0,0,0,0);if(s.s)out.push(1,1,1);if(s.v)out.push(0);return}
  out.push(pr(o.position.x),pr(o.position.y),pr(o.position.z),pr(o.rotation.x),pr(o.rotation.y),pr(o.rotation.z));if(s.s)out.push(pr(o.scale.x),pr(o.scale.y),pr(o.scale.z));if(s.v)out.push(o.visible?1:0)});return out};
TBX.poseApply=(g,q,k)=>{if(q.length!==POSE_LEN||!q.every(Number.isFinite))return false;const first=!g.posed;g.posed=true;let j=0;
 POSE_SPEC.forEach((s,i)=>{const o=g.nodes[i],v=q.slice(j,j+6);j+=6;let sc=null,vis=null;if(s.s){sc=q.slice(j,j+3);j+=3}if(s.v){vis=q[j];j+=1}if(!o)return;
  if(first){o.position.set(v[0],v[1],v[2]);o.rotation.set(v[3],v[4],v[5]);if(sc)o.scale.set(sc[0],sc[1],sc[2])}
  else{o.position.x+=(v[0]-o.position.x)*k;o.position.y+=(v[1]-o.position.y)*k;o.position.z+=(v[2]-o.position.z)*k;
   o.rotation.set(aLerp(o.rotation.x,v[3],k),aLerp(o.rotation.y,v[4],k),aLerp(o.rotation.z,v[5],k));
   if(sc){o.scale.x+=(sc[0]-o.scale.x)*k;o.scale.y+=(sc[1]-o.scale.y)*k;o.scale.z+=(sc[2]-o.scale.z)*k}}
  if(vis!==null)o.visible=!!vis});return true};
// older versions of the game don't send a pose: just show the right ride
TBX.rideVis=(a,m)=>{const s=a.getObjectByName('tbp_scooter'),b=a.getObjectByName('tbp_bike'),d=a.getObjectByName('tbp_board');if(s)s.visible=m!=='bmx'&&m!=='skateboard';if(b)b.visible=m==='bmx';if(d)d.visible=m==='skateboard'};
TBX.look=()=>({sh:shirtMat.color.getHex(),pa:pantsMat.color.getHex(),he:helmetMat.color.getHex(),de:deckMat.color.getHex(),sk:skinMat.color.getHex()});
TBX.cloneRider=lk=>{const a=rider.clone(true),mats=new Map();
 a.traverse(o=>{if(o.material&&!Array.isArray(o.material)){let m=mats.get(o.material);if(!m){m=o.material.clone();mats.set(o.material,m)}o.material=m}});
 a.userData.mats=[...mats.values()];const b=a.getObjectByName('tbp_bubble');if(b)b.visible=false;
 if(lk)for(const [orig,c] of [[shirtMat,lk.sh],[pantsMat,lk.pa],[helmetMat,lk.he],[deckMat,lk.de],[skinMat,lk.sk]]){const m=mats.get(orig);if(m&&Number.isFinite(c)){m.color.setHex(c);if(orig!==skinMat)m.map=null;if(m.emissive)m.emissive.setHex(0);m.needsUpdate=true}}
 return a};
TBX.curTrick=()=>trickAnim||(plant&&plantTok)||null;
TBX.trickLabel=c=>c===plantTok?'CAN PLANT':animName(c);
// During a can plant both hands stay on the bars (scooter and BMX), using the reaching arms
const _gripTB=updateGripArms;updateGripArms=function(){_gripTB();if(!plant||trickAnim||(rideMode!=='scooter'&&rideMode!=='bmx'))return;
 gripArms.visible=true;leftArm.visible=false;rightArm.visible=false;rider.updateMatrixWorld(true);
 const width=look.barStyle===1?1.85:look.barStyle===2?1.55:look.barStyle===3?1.65:look.barStyle===4?1.7:1.35,gripY=look.barStyle===2?.45:0;
 for(const part of gripArmParts){const shoulder=rider.worldToLocal(person.localToWorld(new THREE.Vector3(part.side*.42,0,-.3)));
  const target=rider.worldToLocal(rideMode==='bmx'?bikeBars.localToWorld(new THREE.Vector3(part.side*.7,.7,-.2)):handlebar.localToWorld(new THREE.Vector3(part.side*(width/2-.1),gripY,0)));
  const elbow=shoulder.clone().lerp(target,.52);elbow.y-=.2;elbow.x+=part.side*.1;positionArmSegment(part.upper,shoulder,elbow);positionArmSegment(part.lower,elbow,target);part.palm.position.copy(target)}};

// ================= Can plant drop-ins =================
// Is there a ramp to drop into right here? Looks all around for a smooth slope going down at least 1 m within 4 m
// (a roll-in, the deck of a quarter pipe, a bowl's edge). Stairs, box edges and plain ledges don't count.
function findDropIn(){if(destination||specialCourse||spaceTrampoline||parkLoop)return null;const g0=ground(pos.x,pos.z);let best=null;
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,dx=Math.sin(a),dz=Math.cos(a);let lipD=-1;
  for(let d=.25;d<=(g0>=1?14:2.5);d+=.25){if(ground(pos.x+dx*d,pos.z+dz*d)<g0-.15){lipD=d-.25;break}if(ground(pos.x+dx*d,pos.z+dz*d)>g0+.3)break}
  if(lipD<0)continue;let prev=ground(pos.x+dx*lipD,pos.z+dz*lipD),ok=true,falls=0;
  for(let k=1;k<=8&&ok;k++){const gg=ground(pos.x+dx*(lipD+k*.5),pos.z+dz*(lipD+k*.5));if(prev-gg>.9||gg>prev+.05)ok=false;else if(prev-gg>.05)falls++;prev=gg}
  const total=g0-ground(pos.x+dx*(lipD+4),pos.z+dz*(lipD+4));if(!ok||falls<6||total<1)continue;
  const turn=Math.abs(Math.atan2(Math.sin(a-heading),Math.cos(a-heading))),score=total-turn*.3;
  if(!best||score>best.score)best={score,dir:a,dist:lipD,lip:new THREE.Vector3(pos.x+dx*(lipD+.35),0,pos.z+dz*(lipD+.35))}}
 return best}

// ================= Pro tricks: hold − (Minus) and press a trick button, or press 1-8 on the keyboard =================
// The hard stuff from contest runs. Tapping Minus on its own still changes your ride.
const PRO={dflip:{name:'DOUBLE BACKFLIP',base:'flip',dur:1.35,rx:2},dflair:{name:'DOUBLE FLAIR',base:'turn',dur:1.55,rx:2,yaw:Math.PI},
 s1080:{name:'1080',base:'spin360',dur:1.35,yaw:Math.PI*6},bftw:{name:'BACKFLIP TRIPLE WHIP',base:'flip',dur:1.25,rx:1,whip:3},
 s720db:{name:'720 DOUBLE BARSPIN',base:'spin360',dur:1.2,yaw:Math.PI*4,bars:2},front:{name:'FRONT FLIP',base:'flip',dur:1,rx:-1},
 cash:{name:'CASH ROLL',base:'flip',dur:1,rz:1},dfront:{name:'DOUBLE FRONT FLIP',base:'flip',dur:1.45,rx:-2}};
for(const [id,p] of Object.entries(PRO))p.id=id;
const PRO_KEYS=['dflip','dflair','s1080','bftw','s720db','front','cash','dfront'];
const PRO_PAD={flip:'dflip',turn:'dflair',spin360:'s1080',tailwhip:'bftw',barspin:'s720db',kickless:'front',bry:'cash'};
function proTrick(id){if(PRO[id])trick('pro:'+id)}
const _startPro=startTrick;
startTrick=function(kind){if(typeof kind==='string'&&kind.startsWith('pro:')){const P=PRO[kind.slice(4)];if(!P)return;_startPro(P.base);
  if(trickAnim){trickAnim.pro=P;trickAnim.duration=P.dur;trickAnim.extras=null;trickAnim.extra=null;spinTotal+=2}showToast(P.name+' ↻');return}_startPro(kind)};
// hold Minus: trick buttons do the pro version
const _trickPro=trick;
trick=function(kind){const pm=padHeld(8);if((pm||proMode)&&PRO_PAD[kind]&&air){if(pm)minusUsed=true;return _trickPro('pro:'+PRO_PAD[kind])}return _trickPro(kind)};
let minusDown=false,minusUsed=false,padBPro=false;
function minusTapped(){const gp=firstPad(),held=!!(gp&&gp.buttons[8]&&gp.buttons[8].pressed);let fire=false;
 if(held){if(!minusDown){minusDown=true;minusUsed=false}else if(gp.buttons.some((b,i)=>i!==8&&b&&b.pressed))minusUsed=true}
 else if(minusDown){minusDown=false;fire=!minusUsed}return fire}
addEventListener('keydown',e=>{if(e.repeat||e.target instanceof HTMLInputElement)return;const m=/^Digit([1-8])$/.exec(e.code);if(m)proTrick(PRO_KEYS[+m[1]-1])});
// draw the pro tricks (runs right after the normal trick animation each frame)
function proPose(){const a=trickAnim;if(!a||!a.pro)return;const P=a.pro,t=visualTrickProgress(Math.min(a.time/a.duration,1)),m=rideMode,T=Math.PI*2;
 rider.rotation.x=(P.rx||0)*t*T;rider.rotation.y=heading+(P.yaw||0)*t;rider.rotation.z=(P.rz||0)*t*T;
 if(P.whip){const w=P.whip*t*T;if(m==='scooter')deckPivot.rotation.y=w;else if(m==='bmx')bikeFrame.rotation.y=w;else boardDeck.rotation.z=w}
 if(P.bars){const b=P.bars*t*T;if(m==='scooter')bars.rotation.y=b;else if(m==='bmx')bikeBars.rotation.y=b;else boardDeck.rotation.y=b}}
// linking: hop again within a second of landing a trick and land the next one
let lastLandAt=-9,linkArmed=false,linkChain=0,linkWasAir=false,linkClock=0;
const _tbLandedPro=tbLanded;
tbLanded=function(q,tr,c){_tbLandedPro(q,tr,c);const now=linkClock;
 if(linkArmed&&q!=='crash'){linkChain++;lineAdd(150*linkChain,'LINKED ×'+(linkChain+1),1);const n=linkChain+1;setTimeout(()=>{showToast('LINKED ×'+n+'! · KEEP IT GOING');toastTime=2},700)}
 lastLandAt=now;linkArmed=false};
const _tbFramePro=tbFrame;
tbFrame=function(dt){_tbFramePro(dt);linkClock+=dt;try{proPose();
  if(air&&!linkWasAir){linkArmed=linkClock-lastLandAt<1;if(!linkArmed)linkChain=0}linkWasAir=air;if(crashTimer>0){linkChain=0;linkArmed=false}
  const gp=firstPad(),b=!!(gp&&gp.buttons[bindings.hop]&&gp.buttons[bindings.hop].pressed);if(b&&!padBPro&&padHeld(8)&&air){if(padHeld(8))minusUsed=true;proTrick('dfront')}padBPro=b}catch(e){console.warn(e)}};
const _resetPro=reset;reset=function(){lastLandAt=-9;linkChain=0;linkArmed=false;return _resetPro.apply(this,arguments)};

// ================= Pro mode: tap + (Plus) to switch all trick buttons to pro tricks, tap again for basic. Hold + to reset. =================
let proMode=false;try{proMode=localStorage.getItem('tbProMode')==='1'}catch(e){}
const proBadge=document.createElement('div');proBadge.className='pro-badge';proBadge.textContent='★ PRO TRICKS';proBadge.hidden=!proMode;$('hud').appendChild(proBadge);
function setProMode(on){proMode=on;proBadge.hidden=!on;proBtnLabel();try{localStorage.setItem('tbProMode',on?'1':'0')}catch(e){}if(started){showToast(on?'★ PRO TRICKS ON · TAP + FOR BASIC':'BASIC TRICKS · TAP + FOR PRO');toastTime=2.5}}
let plusAt=-1,plusDidReset=false;
function plusTick(down){const now=performance.now();
 if(down){if(plusAt<0){plusAt=now;plusDidReset=false}else if(!plusDidReset&&now-plusAt>800){plusDidReset=true;reset();showToast('RESET ↺')}}
 else if(plusAt>=0){if(!plusDidReset&&!drawer)setProMode(!proMode);plusAt=-1}}
addEventListener('keydown',e=>{if(e.code==='Digit0'&&!e.repeat&&!(e.target instanceof HTMLInputElement))setProMode(!proMode)});
// on-screen button to switch pro tricks on and off
const proBtn=document.createElement('button');proBtn.id='proBtn';proBtn.type='button';
function proBtnLabel(){proBtn.innerHTML=proMode?'★ <span>PRO: ON</span>':'☆ <span>PRO: OFF</span>';proBtn.classList.toggle('on',proMode);proBtn.setAttribute('aria-pressed',String(proMode))}
proBtn.onclick=()=>{setProMode(!proMode);proBtn.blur()};proBtnLabel();
{const acts=document.querySelector('#hud .actions'),gb=$('goalsBtn');if(acts){if(gb)gb.after(proBtn);else acts.prepend(proBtn)}}
// Pro mode: bigger jumps (about 70% higher), so the big tricks have room
const _jumpProBig=jump;jump=function(){const was=air;_jumpProBig();if(proMode&&!was&&air&&!spaceTrampoline&&!wardrobe.wings){vy*=1.3;if(hopCut)hopCut.cut*=1.3}};

// ================= Can plant on the lip: ride up a ramp, press B (or the can plant button) at the top =================
// The front foot goes onto the deck, you stand there with the ride swung out, then turn and drop back in.
function upRamp(){const s=vel<0?-1:1,fx=Math.sin(heading)*s,fz=Math.cos(heading)*s,g=ground(pos.x,pos.z);return ground(pos.x+fx*.6,pos.z+fz*.6)-g>.25}
function lipSpot(onGround=false){if(!started||(!air&&!onGround)||trickAnim||plant||crashTimer>0||drawer||grind||parkLoop||specialCourse||spaceTrampoline||destination)return null;
 let best=null;
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,dx=Math.sin(a),dz=Math.cos(a);
  for(let d=0;d<=2.6;d+=.2){const x=pos.x+dx*d,z=pos.z+dz*d,g=ground(x,z),up=pos.y-g;
   if(g<1||up<(onGround?-1.7:-.5)||up>2.8||(onGround&&up>-.05))continue;
   if(Math.abs(ground(x+dx*.5,z+dz*.5)-g)>.12||Math.abs(ground(x+dz*.4,z-dx*.4)-g)>.12||Math.abs(ground(x-dz*.4,z+dx*.4)-g)>.12)continue;
   const sc=d+Math.abs(up)*.5;if(!best||sc<best.sc)best={sc,x:x+dx*.3,z:z+dz*.3,g:ground(x+dx*.3,z+dz*.3)};break}}
 if(!best)return null;
 // only where there is a ramp to drop back into
 const keep=pos.clone();pos.set(best.x,best.g,best.z);let drop=null;try{drop=findDropIn()}catch(e){}pos.copy(keep);
 return drop?best:null}
function lipPlant(s){if(manual)manualEnd('');airAnims=[];spinTotal=0;tiltUsed=false;autoAlign=false;hopCut=null;
 plant={t:0,ph:'lip',from:pos.clone(),to:new THREE.Vector3(s.x,s.g,s.z)};plantTok={kind:'camplant'};plantAt=performance.now();showToast('CAN PLANT ON THE LIP!')}
const _airPlantLip=airPlant;airPlant=function(){const s=lipSpot();if(s)lipPlant(s);else _airPlantLip()};
function lipTick(dt){if(!plant||plant.ph!=='lip')return;
 const s=smooth(plant.t/.24);vel=0;vy=0;air=false;
 pos.lerpVectors(plant.from,plant.to,s);pos.y=THREE.MathUtils.lerp(plant.from.y,plant.to.y,s)+Math.sin(Math.PI*s)*.35;rider.position.copy(pos);rider.rotation.x=0;
 const foot=riderToWorld(new THREE.Vector3(-1.12,0,.4));foot.y=plant.to.y+.07;
 plantPoseAt(riderToWorld(DECK_FOOT).lerp(foot,s),.1*s,.18*s,.2*s,.3*s,0);
 if(plant.t>=.24){pos.copy(plant.to);pos.y=ground(pos.x,pos.z);rider.position.copy(pos);rider.updateMatrixWorld(true);plant={t:0,ph:'plant',foot:plantGroundSpot()}}}
let lipB=false;
function lipButtons(wasAir){const gp=firstPad(),b=!!(gp&&gp.buttons[bindings.hop]&&gp.buttons[bindings.hop].pressed);
 if(b&&!lipB&&!padHeld(8)&&!trickAnim){if(air&&wasAir){const s=lipSpot();if(s)lipPlant(s)}
  else if(!wasAir&&upRamp()){const keepAir=air,keepVy=vy;air=false;const s=lipSpot(true);if(s){vy=0;hopCut=null;lipPlant(s)}else{air=keepAir;vy=keepVy}}}lipB=b}
const _camPlantLip=camPlant;camPlant=function(){if(!air&&upRamp()){const s=lipSpot(true);if(s){lipPlant(s);return}}_camPlantLip()};
addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&air&&!(e.target instanceof HTMLInputElement)&&!(typeof wardrobe!=='undefined'&&wardrobe.wings)){const s=lipSpot();if(s)lipPlant(s)}});

// ================= Injuries and medkits =================
// Fall from too high and you might break something. Injuries slow you down until you heal them with medkits,
// which you buy with TP (trick points).
const MEDKIT_TP=40;
const INJ={ankle:{n:'SPRAINED ANKLE',kits:1,speed:.9,jump:.8,trick:1,cast:'leg',fx:'lower hops'},
 wrist:{n:'BROKEN WRIST',kits:2,speed:.95,jump:.95,trick:1.2,cast:'arm',fx:'slower tricks'},
 collar:{n:'BROKEN COLLARBONE',kits:2,speed:.9,jump:.9,trick:1.15,cast:'sling',fx:'slower tricks and riding'},
 arm:{n:'BROKEN ARM',kits:3,speed:.9,jump:.9,trick:1.3,cast:'arm',fx:'much slower tricks'},
 leg:{n:'BROKEN LEG',kits:4,speed:.65,jump:.6,trick:1.1,cast:'leg',fx:'slow riding and small hops'}};
let health={inj:[],kits:0,done:{}};
try{const h=JSON.parse(localStorage.getItem('tbHealth')||'{}');if(Array.isArray(h.inj))health.inj=h.inj.filter(k=>INJ[k]).slice(0,3);if(Number.isFinite(h.kits)&&h.kits>=0)health.kits=Math.floor(h.kits);if(h.done&&typeof h.done==='object')for(const k of health.inj)health.done[k]=Math.max(0,Math.floor(+h.done[k]||0))}catch(e){}
function saveHealth(){try{localStorage.setItem('tbHealth',JSON.stringify(health))}catch(e){}healthHud()}
function injMult(stat){let m=1;for(const k of health.inj)m*=INJ[k][stat]||1;return m}
const _boostInj=scooterBoost;scooterBoost=function(stat){return _boostInj(stat)*(stat==='speed'||stat==='jump'?injMult(stat):1)};
const _startInj=startTrick;startTrick=function(kind){_startInj(kind);const m=injMult('trick');if(m>1&&trickAnim&&!trickAnim.injSlow){trickAnim.duration*=m;trickAnim.injSlow=true}};
// casts you can see on the rider
const castMat=new THREE.MeshStandardMaterial({color:0xf3f1ea,roughness:.9});
function castOn(mesh,len=.62){if(!mesh||!mesh.geometry)return null;mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox,sz=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
 const r=Math.max(sz.x,sz.z)/2*1.32,cast=new THREE.Mesh(new THREE.CylinderGeometry(r,r,sz.y*len,12),castMat);cast.position.set(c.x,c.y-sz.y*.12,c.z);cast.name='tbcast';cast.visible=false;cast.castShadow=true;mesh.add(cast);return cast}
const limbMeshes=g=>{const L=[];g&&g.traverse(o=>{if(o.isMesh&&o.name!=='tbcast')L.push(o)});return L};
const legShin=frontLegParts.filter(m=>m.geometry&&m.geometry.type!=='SphereGeometry').sort((a,b)=>a.position.y-b.position.y)[0];
const CASTS={leg:[castOn(legShin),castOn(plantParts.shin,.7)],arm:[castOn((gripArmParts.find(p=>p.side===1)||gripArmParts[0]).lower,.7),castOn(limbMeshes(rightArm)[0])],sling:[]};
{const sling=new THREE.Mesh(new THREE.TorusGeometry(.32,.05,6,16,Math.PI*1.2),castMat);sling.name='tbcast';sling.position.set(.05,-.35,.22);sling.rotation.set(.2,0,-.9);sling.visible=false;person.add(sling);CASTS.sling.push(sling)}
function showCasts(){const want=new Set(health.inj.map(k=>INJ[k].cast));for(const [k,list] of Object.entries(CASTS))for(const m of list)if(m)m.visible=want.has(k)}
if(TBX.cloneRider){const _cl=TBX.cloneRider;TBX.cloneRider=lk=>{const a=_cl(lk);a.traverse(o=>{if(o.name==='tbcast')o.visible=false});return a}}
// HUD: what's hurt, and a HEAL button
const injBadge=document.createElement('div');injBadge.className='inj-badge';injBadge.hidden=true;$('hud').appendChild(injBadge);
const healBtn=document.createElement('button');healBtn.id='healBtn';healBtn.type='button';healBtn.innerHTML='✚ <span>HEAL</span>';healBtn.hidden=true;healBtn.onclick=()=>{displayDrawer('health');healBtn.blur()};
{const acts=document.querySelector('#hud .actions');if(acts){const pb=$('proBtn');if(pb)pb.after(healBtn);else acts.prepend(healBtn)}}
function kitsNeeded(){return health.inj.reduce((n,k)=>n+Math.max(0,INJ[k].kits-(health.done[k]||0)),0)}
function healthHud(){const hurt=health.inj.length>0;injBadge.hidden=!hurt;healBtn.hidden=!hurt;
 injBadge.textContent=hurt?'✚ '+health.inj.map(k=>INJ[k].n).join(' · ')+' · '+kitsNeeded()+' MEDKIT'+(kitsNeeded()===1?'':'S')+' TO HEAL':'';showCasts();
 if(drawer==='health')renderHealth()}
function buyKit(){const d=scootData();if(d.points<MEDKIT_TP){showToast('NOT ENOUGH TP · NEED '+MEDKIT_TP);return false}d.points-=MEDKIT_TP;saveScoot();health.kits++;saveHealth();showToast('✚ MEDKIT BOUGHT · −'+MEDKIT_TP+' TP');return true}
function useKit(){if(!health.inj.length){showToast('NOTHING TO HEAL');return false}if(health.kits<1){showToast('NO MEDKITS · BUY ONE FOR '+MEDKIT_TP+' TP');return false}
 const k=health.inj[0];health.kits--;health.done[k]=(health.done[k]||0)+1;
 if(health.done[k]>=INJ[k].kits){health.inj.shift();delete health.done[k];showToast('✚ '+INJ[k].n+' HEALED!')}else showToast('✚ MEDKIT USED · '+(INJ[k].kits-health.done[k])+' MORE FOR YOUR '+INJ[k].n.replace(/^\w+ /,''));
 toastTime=2.5;saveHealth();return true}
function healOnce(){if(!health.inj.length)return;if(health.kits<1&&!buyKit())return;useKit()}
function renderHealth(){const c=$('drawerContent'),saved=$('drawer').scrollTop;c.innerHTML='';const add=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;c.appendChild(e);return e};
 add('div','section-label','YOUR BODY');
 if(!health.inj.length)add('p','binding-note','No injuries. Ride on! Big falls from high up can break something, so land your tricks.');
 for(const k of health.inj){const i=INJ[k],b=add('div','option goal');const s=document.createElement('strong');s.textContent=i.n;const t=document.createElement('span');t.textContent=i.fx+' · needs '+(i.kits-(health.done[k]||0))+' more medkit'+((i.kits-(health.done[k]||0))===1?'':'s');b.append(s,t)}
 add('div','section-label','MEDKITS');
 add('p','binding-note','You have '+health.kits+' medkit'+(health.kits===1?'':'s')+' and '+fmtN(scootData().points)+' TP. A medkit costs '+MEDKIT_TP+' TP.');
 const opt=(title,sub,fn,off)=>{const b=add('button','option');b.type='button';const s=document.createElement('strong');s.textContent=title;const t=document.createElement('span');t.textContent=sub;b.append(s,t);b.disabled=!!off;if(off)b.style.opacity=.45;b.onclick=fn;return b};
 if(health.inj.length){const need=kitsNeeded(),buy=Math.max(0,need-health.kits);
  opt('✚ USE A MEDKIT',health.kits?'Heals '+INJ[health.inj[0]].n.toLowerCase():'Buy one first',useKit,health.kits<1);
  opt('✚ HEAL EVERYTHING','Uses '+need+' medkit'+(need===1?'':'s')+(buy?' · buys '+buy+' for '+buy*MEDKIT_TP+' TP':''),()=>{while(health.inj.length&&(health.kits>0||scootData().points>=MEDKIT_TP))healOnce();if(health.inj.length)showToast('NOT ENOUGH TP TO HEAL EVERYTHING')},health.kits+Math.floor(scootData().points/MEDKIT_TP)<1)}
 opt('BUY A MEDKIT · '+MEDKIT_TP+' TP','Keep one in your bag for next time',buyKit,scootData().points<MEDKIT_TP);
 add('p','binding-note','CONTROLLER: A heals (buys a medkit if you need one) · B closes · hold − and press D-pad down to open this. KEYBOARD: H.');
 $('drawer').scrollTop=saved}
const _ddHealth=displayDrawer;displayDrawer=function(which){if(which!=='health'){_ddHealth(which);if(which==='shop')shopKits();return}
 drawer='health';$('drawer').classList.remove('hidden');$('drawerTitle').textContent='Heal up';$('drawerEyebrow').textContent='INJURIES · MEDKITS';renderHealth()};
function shopKits(){const c=$('drawerContent');if(!c||c.querySelector('.kit-shop'))return;const box=document.createElement('div');box.className='kit-shop';
 const l=document.createElement('div');l.className='section-label';l.textContent='MEDKITS · '+MEDKIT_TP+' TP EACH';const b=document.createElement('button');b.type='button';b.className='option';
 b.innerHTML='<strong>✚ BUY A MEDKIT</strong><span></span>';b.querySelector('span').textContent='You have '+health.kits+'. Heals injuries from big falls.';b.onclick=()=>{if(buyKit())displayDrawer('shop')};box.append(l,b);c.prepend(box)}
addEventListener('keydown',e=>{if(e.code==='KeyH'&&!e.repeat&&!(e.target instanceof HTMLInputElement)){if(drawer==='health')closeDrawer();else displayDrawer('health')}});
// falling: how hard did you hit? (the same speed as falling from this many metres on Earth)
// controller: open the heal screen (hold − and press D-pad down), A heals, B closes (menus pause the game, so this runs on its own)
function healPadTick(){const gp=firstPad();const btn=i=>!!(gp&&gp.buttons[i]&&gp.buttons[i].pressed);
 const a=btn(1),b=btn(0),dd=btn(13);
 if(drawer==='health'){if(a&&!healPad.a)healOnce();if(b&&!healPad.b)closeDrawer()}
 else if(started&&dd&&!healPad.dd&&padHeld(8)&&!drawer&&!air){minusUsed=true;displayDrawer('health')}
 healPad={a,b,dd}}
setInterval(()=>{try{healPadTick()}catch(e){}},50);
let injAir=false,injFallV=0,injPending=0,healPad={a:false,b:false,dd:false};
function pickInjury(h){const pool=h<10?['ankle','ankle','ankle','wrist']:h<15?['ankle','ankle','wrist','wrist','collar','arm']:['ankle','wrist','collar','arm','leg'];
 const fresh=pool.filter(k=>!health.inj.includes(k));return fresh.length?fresh[Math.floor(Math.random()*fresh.length)]:null}
const _crashInj=crash;crash=function(){const was=crashTimer>0,hard=hardCrash,fromAir=injAir,v=injFallV;_crashInj();
 if(was||!fromAir||spaceTrampoline||specialCourse||health.inj.length>=3)return;
 const h=v*v/(2*8.5),chance=Math.min(.35,Math.max(0,(h-6)/25))+(hard&&h>6?.05:0);
 shake(Math.min(1,.25+h/14));
 if(Math.random()<chance){const k=pickInjury(h);if(!k)return;health.inj.push(k);health.done[k]=0;saveHealth();
  showToast('OUCH! '+INJ[k].n+' ✚ HEAL WITH MEDKITS');toastTime=3.5;injPending=.35}};
const _resetInj=reset;reset=function(){_resetInj();injAir=false;injFallV=0};
// ================= More realistic riding =================
// Flat landings from high up take your speed away (land on a down ramp to keep it), the camera jolts on big hits,
// and you can hear your wheels, grinds and landings.
let shakeAmt=0;function shake(a){shakeAmt=Math.max(shakeAmt,a)}
{const _render=renderer.render.bind(renderer);renderer.render=function(s,c){if(shakeAmt>.01&&c===camera){const t=performance.now()/1000,o=c.position.clone();
  c.position.x+=Math.sin(t*61)*shakeAmt*.22;c.position.y+=Math.sin(t*47+1)*shakeAmt*.26;_render(s,c);c.position.copy(o)}else _render(s,c)}}
let sfx=null;
function sfxStart(){if(sfx)return;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;const ctx=new A(),len=ctx.sampleRate*2,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
  let b=0;for(let i=0;i<len;i++){b=.97*b+.03*(Math.random()*2-1);d[i]=b*4+(Math.random()*2-1)*.15}
  const mk=(f,q)=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;const fl=ctx.createBiquadFilter();fl.type='bandpass';fl.frequency.value=f;fl.Q.value=q;const g=ctx.createGain();g.gain.value=0;s.connect(fl).connect(g).connect(sfxOut(ctx));s.start();return {fl,g}};
  sfx={ctx,buf,roll:mk(380,.8),grind:mk(2600,3)}}catch(e){sfx=null}}
addEventListener('pointerdown',sfxStart);addEventListener('keydown',sfxStart);
document.addEventListener('visibilitychange',()=>{if(!sfx)return;if(document.hidden)sfx.ctx.suspend().catch(()=>{});else sfx.ctx.resume().catch(()=>{})});
function thud(a){if(!sfx||a<.05)return;try{const c=sfx.ctx,s=c.createBufferSource();s.buffer=sfx.buf;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=180+a*220;const g=c.createGain(),t=c.currentTime;
 g.gain.setValueAtTime(Math.min(.9,a*.8),t);g.gain.exponentialRampToValueAtTime(.001,t+.25+a*.2);s.connect(f).connect(g).connect(sfxOut(c));s.start(t,Math.random());s.stop(t+.6)}catch(e){}}
function sfxTick(){if(!sfx)return;const c=sfx.ctx,t=c.currentTime,sp=Math.abs(vel);
 const rolling=started&&!drawer&&!air&&!grind&&crashTimer<=0&&!(plant&&plant.ph==='drop');
 sfx.roll.g.gain.setTargetAtTime(rolling?Math.min(.16,sp*.007):0,t,.06);sfx.roll.fl.frequency.setTargetAtTime(260+sp*22,t,.1);
 sfx.grind.g.gain.setTargetAtTime(started&&grind&&crashTimer<=0?Math.min(.09,.03+sp*.004):0,t,.05)}
const _tbFrameInj=tbFrame;tbFrame=function(dt){const wasAir=injAir,fallV=injFallV;_tbFrameInj(dt);
 try{lipButtons(wasAir);lipTick(dt)}catch(e){console.warn(e)}
 if(air){injFallV=Math.max(0,-vy)}
 else if(wasAir&&crashTimer<=0&&!plant){// just landed
  let imp=fallV;try{imp=landingImpact(-fallV)}catch(e){}
  if(imp>7&&!spaceTrampoline&&!specialCourse){vel*=1-Math.min(.4,(imp-7)*.03);shake(Math.min(.6,(imp-7)*.04))}
  thud(Math.min(1,imp/16));injFallV=0}
 if(!air&&wasAir&&crashTimer>0)thud(1);
 injAir=air;shakeAmt*=Math.exp(-7*dt);
 if(injPending>0&&crashTimer<=0){injPending-=dt;if(injPending<=0){injPending=0;if(!drawer)displayDrawer('health')}}
 try{sfxTick()}catch(e){}};
healthHud();

// ================= Grinds: four kinds, and you have to keep your balance =================
// Hold a direction as you land on a rail to pick the grind:
//   nothing (or the way you're going) = FEEBLE, up = 50-50, down = SMITH, left or right = CROOKED.
// You only ever grind forwards: the rail slowly scrubs your speed and you can't push on it.
// A balance bar wobbles while you grind. Steer left and right to keep the marker in the middle, or you slip off.
const GRINDS={
 feeble:{n:'FEEBLE',yaw:.62,roll:-.1,lean:.14,pts:15,hard:1},
 fifty:{n:'50-50',yaw:0,roll:0,lean:0,pts:10,hard:.75},
 smith:{n:'SMITH',yaw:-.55,roll:.14,lean:-.12,pts:20,hard:1.2},
 crooked:{n:'CROOKED',yaw:.5,roll:-.06,lean:.1,pts:20,hard:1.3,front:1}};
let railBlock=0,gr=null,grLast=null,grPrevHeading=0,grK=0,grShown=null;
const grMeter=document.createElement('div');grMeter.className='grind-meter hidden';grMeter.innerHTML='<i></i><b></b>';hudEl.appendChild(grMeter);
function grStick(){const gp=firstPad(),ax=gp?gp.axes[0]||0:0,ay=gp?gp.axes[1]||0:0;
 return {x:(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+(Math.abs(ax)>.5?Math.sign(ax):0),y:(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+(Math.abs(ay)>.5?Math.sign(ay):0),ax:Math.abs(ax)>.15?ax:0}}
function grPick(){const s=grStick();if(s.y<0)return 'fifty';if(s.y>0)return 'smith';if(s.x)return 'crooked';return 'feeble'}
function grSlip(){if(!grind||!gr)return;const p=railPoint(grind.rail,grind.along),side=gr.b>0?1:-1,px=p.tz*side,pz=-p.tx*side;
 gr.slipped=true;railBlock=.7;grind=null;air=true;vy=2.2;pos.x+=px*1.1;pos.z+=pz*1.1;driftX=px*3;driftZ=pz*3;heading=Math.atan2(Math.sin(heading)+px*.7,Math.cos(heading)+pz*.7);clearCombo();spinTotal=0;airPitch=0;tiltUsed=false;autoAlign=false;
 showToast('SLIPPED OFF THE RAIL! · STEER TO STAY BALANCED')}
function grTick(dt){if(railBlock>0)railBlock-=dt;
 if(grind&&grind!==grLast){const d=Math.atan2(Math.sin(grPrevHeading-heading),Math.cos(grPrevHeading-heading));
  const kind=grPick(),side=Math.abs(d)<.05?(Math.random()<.5?-1:1):(d>=0?1:-1);
  gr={kind,g:GRINDS[kind],side,b:(Math.random()-.5)*.1,v:0,t:0,slipped:false};
  showToast(gr.g.n+' GRIND!  ·  STEER TO BALANCE');dailyEvent('grind',{kind});skateGrind(kind)}
 if(!grind&&grLast&&gr){if(!gr.slipped&&crashTimer<=0&&gr.t>.4){const tp=Math.max(1,Math.round(gr.g.pts*Math.min(3,gr.t)/3));scootData().points+=tp;saveScoot();
   showToast(gr.g.n+' GRIND · '+gr.t.toFixed(1)+'s · +'+tp+' TP')}
  dailyEvent('grindT',{s:gr.t});gr.done=true}
 grLast=grind;if(!grind)grPrevHeading=heading;
 if(grind&&gr&&crashTimer<=0){gr.t+=dt;const s=grStick(),inp=s.ax||s.x;const h=gr.g.hard*(1+Math.min(1,Math.abs(vel)/20)*.4);
  gr.v+=(gr.b*3.2*h+(Math.random()-.5)*3.6*h+inp*4.5)*dt;gr.v*=Math.exp(-1.9*dt);gr.b+=gr.v*dt;
  grMeter.classList.remove('hidden');grMeter.firstChild.style.left=(50+Math.max(-1,Math.min(1,gr.b))*46)+'%';
  if(Math.abs(gr.b)>1){grMeter.classList.add('hidden');grSlip()}}
 else grMeter.classList.add('hidden');
 const want=grind&&gr&&crashTimer<=0?1:0;grK+=(want-grK)*(1-Math.exp(-14*dt));if(grK<.002){grK=0;return}
 if(!gr)return;const k=grK,g=gr.g,y=gr.side*g.yaw*k,h=rider.rotation.y;
 rider.rotation.y+=y;rider.rotation.z=(-gr.side*g.roll+(gr.b||0)*.12)*k;
 if(g.front){rider.position.x+=1.55*(Math.sin(h)-Math.sin(h+y));rider.position.z+=1.55*(Math.cos(h)-Math.cos(h+y))}
 if(!trickAnim&&!plant)performer.rotation.z=(gr.side*g.lean+(gr.b||0)*.3)*k}

// ================= Game of S.K.A.T.E. against a bot =================
// The bot sets a trick and you copy it, then you set one and the bot tries it. Miss and you get a letter. 5 letters (S.K.A.T.E.) loses.
const SK_WORD='SKATE';let sk=null,skTimer=0;
const skEl=document.createElement('div');skEl.className='skate-panel hidden';document.body.appendChild(skEl);
function skPool(){return rideMode==='scooter'?['tailwhip','barspin','turn','spin360','flip','bry']:['tailwhip','barspin','turn','spin360','flip']}
function skName(k){return String(trickName(k)||k).toUpperCase()}
function skDraw(){if(!sk){skEl.classList.add('hidden');return}skEl.classList.remove('hidden');
 const L=n=>SK_WORD.split('').map((c,i)=>i<n?'<b>'+c+'</b>':'<i>'+c+'</i>').join('');
 skEl.innerHTML='<div class="sk-row"><span>YOU</span>'+L(sk.me)+'</div><div class="sk-row"><span>BOT</span>'+L(sk.bot)+'</div><div class="sk-msg"></div><button type="button" class="sk-quit">QUIT</button>';
 skEl.querySelector('.sk-msg').textContent=sk.msg;skEl.querySelector('.sk-quit').onclick=()=>{sk=null;clearTimeout(skTimer);skDraw();showToast('S.K.A.T.E. ENDED')}}
function skSay(m){if(!sk)return;sk.msg=m;skDraw()}
function skStart(){if(!started||(typeof bt!=='undefined'&&bt)){showToast('FINISH YOUR BATTLE FIRST');return}if(drawer)closeDrawer();
 sk={me:0,bot:0,wait:null,set:null,msg:''};skBotSets()}
function skBotSets(){if(!sk)return;sk.wait=null;skSay('BOT IS SETTING A TRICK…');clearTimeout(skTimer);skTimer=setTimeout(()=>{if(!sk)return;const p=skPool(),k=p[Math.floor(Math.random()*p.length)];
 sk.set={keys:[k],name:skName(k)};sk.wait='copy';skSay('BOT LANDED A '+sk.set.name+'. YOUR TURN: LAND A '+sk.set.name)},1400)}
function skLetter(who){sk[who]++;if(sk[who]>=5){const won=who==='bot';sk.wait=null;
  if(won){scootData().points+=120;saveScoot();dailyEvent('skate',{})}
  skSay(won?'YOU WIN S.K.A.T.E.! +120 TP':'BOT WINS S.K.A.T.E. · TRY AGAIN!');showToast(won?'YOU WIN S.K.A.T.E.! 🏆':'S.K.A.T.E. · BOT WINS');clearTimeout(skTimer);skTimer=setTimeout(()=>{sk=null;skDraw()},5000);return true}return false}
function skLanded(anims){if(!sk||!anims.length)return;
 if(sk.wait==='copy'){const ok=anims.some(a=>sk.set.keys.includes(animKey(a)));sk.wait=null;
  if(ok){skSay('YOU LANDED IT! NOW YOU SET A TRICK.');setTimeout(()=>{if(sk&&!sk.wait){sk.wait='set';skSay('YOUR TURN TO SET: LAND ANY TRICK')}},1500)}
  else{if(!skLetter('me')){skSay('THAT WAS A '+anims.map(animName).join(' + ')+', NOT A '+sk.set.name+'. YOU GET A LETTER.');clearTimeout(skTimer);skTimer=setTimeout(()=>{if(sk){sk.wait='set';skSay('YOUR TURN TO SET: LAND ANY TRICK')}},2200)}}}
 else if(sk.wait==='set'){const name=anims.map(animName).join(' + '),n=anims.reduce((s,a)=>s+animCount(a),0),pro=anims.some(a=>a.pro);sk.wait=null;
  skSay('YOU SET A '+name+'. BOT IS TRYING IT…');const chance=Math.max(.15,.85-.13*(n-1)-(pro?.25:0)-(anims.some(a=>/dpad|quint|buttercup/.test(a.kind))?.2:0));
  clearTimeout(skTimer);skTimer=setTimeout(()=>{if(!sk)return;if(Math.random()<chance){skSay('BOT LANDED YOUR '+name+'. BOT SETS NEXT.');skTimer=setTimeout(skBotSets,1800)}
   else if(!skLetter('bot')){skSay('BOT MISSED YOUR '+name+'! BOT GETS A LETTER.');skTimer=setTimeout(skBotSets,2200)}},1800)}}
function skCrashed(){if(!sk)return;if(sk.wait==='copy'){sk.wait=null;if(!skLetter('me')){skSay('YOU FELL. YOU GET A LETTER.');clearTimeout(skTimer);skTimer=setTimeout(()=>{if(sk){sk.wait='set';skSay('YOUR TURN TO SET: LAND ANY TRICK')}},2200)}}
 else if(sk.wait==='set'){sk.wait=null;skSay('YOU FELL ON YOUR SET. NO LETTER. BOT SETS NEXT.');clearTimeout(skTimer);skTimer=setTimeout(skBotSets,2000)}}
function skateGrind(kind){}
{const b=document.createElement('button');b.id='skateBtn';b.type='button';b.innerHTML='🛹 <span>S.K.A.T.E.</span>';b.onclick=()=>{b.blur();sk?showToast('YOU ARE ALREADY PLAYING S.K.A.T.E.'):skStart()};
 const acts=document.querySelector('#hud .actions'),gb=$('goalsBtn');if(acts){if(gb)gb.after(b);else acts.prepend(b)}}

// ================= Riding tips: crash the same way twice and a tip tells you why =================
const tipEl=document.createElement('div');tipEl.className='tb-tip hidden';document.body.appendChild(tipEl);let tipHide=0;
const TIPS={early:'TIP: The trick wasn’t finished when you landed. Go faster off the ramp for more air, or start the trick as soon as you leave the ramp.',
 tilt:'TIP: You landed tipped too far. Let go of the tilt before you land so your wheels match the ground or the ramp.',
 wall:'TIP: You rode into something. Hop over it, or slow down and turn earlier.',
 flip:'TIP: Your head hit the ground in the flip. Flips need more height: try them off bigger ramps.'};
const tipLog={},tipShownAt={};
function showTip(t){tipEl.textContent=t;tipEl.classList.remove('hidden');clearTimeout(tipHide);tipHide=setTimeout(()=>tipEl.classList.add('hidden'),7000)}
function crashReason(){if(trickAnim){const p=trickAnim.time/trickAnim.duration;if(p<.86)return /flip|dpadRight|dpadDown/.test(trickAnim.kind)&&air?'flip':'early'}
 try{if(Math.abs(rider.rotation.x-surfacePitch(pos.x,pos.z,heading))>.55)return 'tilt'}catch(e){}
 if(!air&&Math.abs(vel)>2)return 'wall';return null}
const _crashTip=crash;crash=function(){const was=crashTimer>0,why=was?null:crashReason(),wasAir=air||!!trickAnim;_crashTip();if(was)return;
 try{if(wasAir)skCrashed()}catch(e){}
 if(!why)return;const now=performance.now();const L=(tipLog[why]||[]).filter(t=>now-t<120000);L.push(now);tipLog[why]=L;
 if(L.length>=2&&now-(tipShownAt[why]||-1e9)>180000){tipShownAt[why]=now;setTimeout(()=>showTip(TIPS[why]),900)}};

// ================= Daily goals: 3 new ones every day, 50 TP each =================
const DAILY_POOL=[{k:'tricks',n:15,t:'Land 15 tricks'},{k:'grindT',n:10,t:'Grind for 10 seconds in total'},{k:'grind',kind:'smith',n:1,t:'Do a smith grind (hold down as you land on a rail)'},
 {k:'grind',kind:'fifty',n:1,t:'Do a 50-50 grind (hold up as you land on a rail)'},{k:'grind',kind:'crooked',n:1,t:'Do a crooked grind (hold left or right as you land on a rail)'},
 {k:'skate',n:1,t:'Win a game of S.K.A.T.E.'},{k:'plant',n:3,t:'Do 3 can plants'},{k:'air',n:5,t:'Get 5 big airs (1 second or more in the air)'},{k:'combo',n:2,t:'Land 2 jumps with 2 or more tricks'}];
let tbDaily=null;try{tbDaily=JSON.parse(localStorage.getItem('tbDaily')||'null')}catch(e){}
function dayKey(){const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
function dailyToday(){const k=dayKey();if(!tbDaily||tbDaily.d!==k){let h=0;for(const c of k)h=(h*31+c.charCodeAt(0))>>>0;const idx=DAILY_POOL.map((_,i)=>i);
  for(let i=idx.length-1;i>0;i--){h=(h*1103515245+12345)>>>0;const j=h%(i+1);[idx[i],idx[j]]=[idx[j],idx[i]]}
  tbDaily={d:k,picks:idx.slice(0,3),p:[0,0,0],done:[0,0,0]};saveDaily()}return tbDaily}
function saveDaily(){try{localStorage.setItem('tbDaily',JSON.stringify(tbDaily))}catch(e){}}
function dailyEvent(k,e){try{const d=dailyToday();d.picks.forEach((pi,i)=>{if(d.done[i])return;const g=DAILY_POOL[pi];if(g.k!==k)return;
  if(k==='grind'&&g.kind!==e.kind)return;d.p[i]+=k==='grindT'?e.s:k==='tricks'?e.n:1;
  if(d.p[i]>=g.n){d.done[i]=1;scootData().points+=50;saveScoot();setTimeout(()=>{showToast('DAILY GOAL DONE! '+g.t.toUpperCase()+' · +50 TP');toastTime=3.5},600)}});saveDaily()}catch(err){console.warn(err)}}
const _blMore=battleLanded;battleLanded=function(anims){_blMore(anims);
 try{const n=anims.reduce((s,x)=>s+animCount(x),0);if(n){dailyEvent('tricks',{n});if(n>=2)dailyEvent('combo',{})}skLanded(anims)}catch(e){console.warn(e)}};
{const _dd=displayDrawer;displayDrawer=function(which){_dd(which);skEl.style.visibility="hidden";if(which==='goals')renderDaily();if(which==='shop')renderSwap()}}
function renderDaily(){const c=$('drawerContent');if(!c||c.querySelector('.daily-box'))return;const d=dailyToday(),box=document.createElement('div');box.className='daily-box';
 const h=document.createElement('div');h.className='section-label';h.textContent='DAILY GOALS · NEW ONES TOMORROW · +50 TP EACH';box.appendChild(h);
 d.picks.forEach((pi,i)=>{const g=DAILY_POOL[pi],r=document.createElement('div');r.className='daily-row'+(d.done[i]?' done':'');
  r.textContent=(d.done[i]?'✓ ':'◇ ')+g.t+(d.done[i]?'':' · '+(g.k==='grindT'?d.p[i].toFixed(1):Math.floor(d.p[i]))+'/'+g.n);box.appendChild(r)});
 const s=document.createElement('button');s.type='button';s.className='daily-skate';s.textContent='🛹 PLAY S.K.A.T.E. AGAINST A BOT';s.onclick=()=>{closeDrawer();skStart()};box.appendChild(s);
 c.prepend(box)}


// ================= Swap with Squish Sprint: 2 TP = 1 Squish Sprint coin, both ways =================
function ssCoins(){try{return Math.max(0,parseInt(localStorage.getItem('ss-coins')||'0',10)||0)}catch(e){return 0}}
function renderSwap(){const c=$('drawerContent');if(!c||c.querySelector('.swap-box'))return;const box=document.createElement('div');box.className='swap-box';c.appendChild(box);
 const draw=()=>{box.innerHTML='';const h=document.createElement('div');h.className='section-label';h.textContent='SWAP WITH SQUISH SPRINT · 2 TP = 1 COIN';box.appendChild(h);
  const p=document.createElement('p');p.className='swap-have';p.textContent='You have '+scootData().points+' TP and '+ssCoins()+' Squish Sprint coins.';box.appendChild(p);
  const row=document.createElement('div');row.className='swap-row';box.appendChild(row);
  const mk=(txt,ok,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=txt;b.disabled=!ok;b.onclick=()=>{fn();draw();refreshShopButton()};row.appendChild(b)};
  mk('100 TP → 50 COINS',scootData().points>=100,()=>{scootData().points-=100;saveScoot();try{localStorage.setItem('ss-coins',String(ssCoins()+50))}catch(e){}showToast('SWAPPED 100 TP FOR 50 SQUISH SPRINT COINS')});
  mk('50 COINS → 100 TP',ssCoins()>=50,()=>{try{localStorage.setItem('ss-coins',String(ssCoins()-50))}catch(e){return}scootData().points+=100;saveScoot();showToast('SWAPPED 50 SQUISH SPRINT COINS FOR 100 TP')})};
 draw()}

// ================= Sound volume: tap 🔊 to switch between loud, quiet and off =================
let tbVol=1;try{const v=parseFloat(localStorage.getItem('tbVol'));if(Number.isFinite(v))tbVol=v}catch(e){}
function sfxOut(ctx){if(!ctx.__out){ctx.__out=ctx.createGain();ctx.__out.gain.value=tbVol;ctx.__out.connect(ctx.destination)}return ctx.__out}
function applyVol(){try{if(sfx&&sfx.ctx.__out)sfx.ctx.__out.gain.value=tbVol}catch(e){}try{tumbleScream.volume=Math.min(1,tbVol)}catch(e){}
 const b=$('volBtn');if(b)b.innerHTML=(tbVol>=1?'🔊 <span>SOUND</span>':tbVol>0?'🔉 <span>QUIET</span>':'🔇 <span>MUTED</span>')}
{const b=document.createElement('button');b.id='volBtn';b.type='button';b.onclick=()=>{tbVol=tbVol>=1?.4:tbVol>0?0:1;try{localStorage.setItem('tbVol',String(tbVol))}catch(e){}applyVol();b.blur()};
 document.querySelector('#hud .actions')?.appendChild(b);applyVol()}

// ================= hook it all into the frame =================
let mPrevPlant=null,mAirT=0,mWasAir=false;
const _tbFrameMore=tbFrame;tbFrame=function(dt){_tbFrameMore(dt);try{grTick(dt);
 skEl.style.visibility=drawer?"hidden":"";if(plant&&!mPrevPlant&&plantTok)dailyEvent('plant',{});mPrevPlant=plant;
 if(air)mAirT+=dt;else{if(mWasAir&&crashTimer<=0&&mAirT>=1)dailyEvent('air',{});mAirT=0}mWasAir=air;
}catch(e){console.warn(e)}};

// ================= S.K.A.T.E.: you can see the bot =================
// When the bot sets a trick, you stop, the camera pans over to the bot riding past you, and you watch it pop and land the trick.
// Then the camera comes back and you copy it. When you set a trick, the bot tries it where you can see it, and falls if it misses.
const SKB_LOOK={sh:0xf2c14e,pa:0x2b3a55,he:0xe2483d,de:0x3d9be9,sk:0xc68b64};
const SKB_CAN=['tailwhip','barspin','turn','spin360','flip','kickless','bry'];
let skBot=null,skBotTag=null,skShow=null,skCam=null;
function skBotModel(){
 if(skBot&&skBot.userData.mode===rideMode)return skBot;
 if(skBot&&skBot.parent)skBot.parent.remove(skBot);
 skBot=TBX.cloneRider(SKB_LOOK);TBX.rideVis(skBot,rideMode);skBot.userData.mode=rideMode;skBot.visible=false;scene.add(skBot);
 const n={};for(const k of ['performer','person','bryPivot','deckPivot','bars','bike','bikeFrame','bikeBars','boardDeck','frontFoot','rearFoot','leftArm','rightArm'])n[k]=skBot.getObjectByName('tbp_'+k)||null;
 skBot.userData.n=n;
 if(!skBotTag){const c=document.createElement('canvas');c.width=128;c.height=56;const x=c.getContext('2d');x.fillStyle='rgba(226,72,61,.92)';
  x.beginPath();x.roundRect?x.roundRect(4,4,120,48,14):x.rect(4,4,120,48);x.fill();x.fillStyle='#fff';x.font='bold 32px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('BOT',64,30);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;skBotTag=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true}));
  skBotTag.scale.set(2.2,.96,1);skBotTag.renderOrder=9;skBotTag.visible=false;scene.add(skBotTag)}
 return skBot}
function skBotRest(){const n=skBot.userData.n,sb=rideMode==='skateboard';
 if(n.performer){n.performer.position.set(0,0,0);n.performer.rotation.set(0,0,0)}
 if(n.person){n.person.position.copy(PERSON_BASE);n.person.rotation.set(0,0,0)}
 if(n.bryPivot){n.bryPivot.position.set(0,2.6,1);n.bryPivot.rotation.set(0,0,0)}
 for(const k of ['deckPivot','bars','bike','bikeFrame','bikeBars','boardDeck'])if(n[k])n[k].rotation.set(0,0,0);
 if(n.frontFoot){n.frontFoot.position.y=-2;n.frontFoot.visible=true}if(n.rearFoot)n.rearFoot.position.y=-2;
 if(n.leftArm){n.leftArm.rotation.x=sb?0:-.8;n.leftArm.rotation.z=sb?.9:0}if(n.rightArm){n.rightArm.rotation.x=sb?0:-.8;n.rightArm.rotation.z=sb?-.9:0}
 skBot.traverse(o=>{if(/^tbp_plant_/.test(o.name))o.visible=false;else if(/^tbp_fl\d/.test(o.name))o.visible=true})}
// the parts of a trick the bot can do (null if it can't)
function skBotParts(a){if(!a||a.pro)return null;const parts=[a.kind,...(a.extras||(a.extra?[a.extra]:[]))];
 if(!parts.every(k=>SKB_CAN.includes(k)))return null;if(parts.includes('bry')&&(parts.length>1||rideMode!=='scooter'))return null;return parts}
function skBotDur(parts){return parts.includes('bry')?.9:Math.max(...parts.map(trickTime))*(parts.length>2?1.3:parts.length>1?1.15:1)}
// pose the bot partway (t: 0..1, already eased) through a trick; returns the body's extra pitch / yaw / roll
function skBotPose(parts,t){const n=skBot.userData.n,m=rideMode,ang=Math.sin(Math.PI*t),o={pitch:0,yaw:0,roll:0};
 for(const k of parts){
  if(k==='turn'){o.yaw=t*Math.PI;o.roll=ang*.12}
  else if(k==='spin360'){o.yaw=t*Math.PI*2;o.roll=ang*.12}
  else if(m==='skateboard'){if(n.frontFoot)n.frontFoot.position.y=-2+ang*.32;if(n.rearFoot)n.rearFoot.position.y=-2+ang*.32;const d=n.boardDeck;if(!d)continue;
   if(k==='tailwhip')d.rotation.z=t*Math.PI*2;else if(k==='kickless')d.rotation.z=-t*Math.PI*2;else if(k==='barspin')d.rotation.y=t*Math.PI;
   else if(k==='flip'){d.rotation.z=t*Math.PI*2;d.rotation.y=-t*Math.PI*2;o.yaw=t*Math.PI*2}}
  else if(k==='flip')o.pitch=t*Math.PI*2;
  else if(m==='bmx'){if(k==='tailwhip'&&n.bikeFrame)n.bikeFrame.rotation.y=t*Math.PI*2;else if(k==='barspin'&&n.bikeBars)n.bikeBars.rotation.y=t*Math.PI*2;else if(k==='kickless'&&n.bike)n.bike.rotation.z=ang*.7}
  else{if(k==='tailwhip'&&n.deckPivot)n.deckPivot.rotation.y=t*Math.PI*2;else if(k==='barspin'&&n.bars)n.bars.rotation.y=t*Math.PI*2;else if(k==='kickless'&&n.deckPivot)n.deckPivot.rotation.y=-ang*Math.PI*.85;
   else if(k==='bry'){if(n.performer)n.performer.position.set(ang*1.25,ang*.9,-ang*.7);if(n.leftArm)n.leftArm.rotation.x=-.8-ang*.3;if(n.rightArm)n.rightArm.rotation.x=-.8-ang*.3;
    if(n.bryPivot)n.bryPivot.rotation.x=-THREE.MathUtils.clamp((t-.16)/.68,0,1)*Math.PI*2}}}
 return o}
// pick a flat strip beside you for the bot to ride along
function skBotPlan(){const dir=new THREE.Vector3(Math.sin(heading),0,Math.cos(heading)),perp=new THREE.Vector3(Math.cos(heading),0,-Math.sin(heading));let best=null;
 for(const side of [1,-1])for(const off of [7,11])for(const back of [1,-1]){const d=dir.clone().multiplyScalar(back),S=pos.clone().addScaledVector(perp,side*off).addScaledVector(d,-12);
  const g0=ground(S.x,S.z);let bad=0;for(let i=0;i<=12;i++){const p=S.clone().addScaledVector(d,i*4);bad=Math.max(bad,Math.abs(ground(p.x,p.z)-g0))}
  bad+=(back<0?.3:0)+(off>7?.2:0);if(!best||bad<best.bad)best={bad,S,d,side,perp}}
 return best}
function skShowStart(req){skBotModel();const plan=skBotPlan(),g=physicsGravity(),dur=skBotDur(req.parts);let vy=12.5;
 if(.1+dur+.08>2*vy/g)vy=g*(dur+.25)/2;const air=2*vy/g;
 skShow={...req,t:0,dist:0,v:12,S:plan.S,d:plan.d,side:plan.side,perp:plan.perp,yaw0:Math.atan2(plan.d.x,plan.d.z),g,vy,air,tIn:.9,
  dur:req.miss?air*1.3:dur,landT:null,landP:0};
 skBotRest();skBot.visible=true;skBotTag.visible=true;
 skCam={pos:camera.position.clone(),look:pos.clone().add(new THREE.Vector3(0,2,0))}}
function skShowEnd(){const s=skShow;skShow=null;skCam=null;if(skBot)skBot.visible=false;if(skBotTag)skBotTag.visible=false;if(s&&s.done&&sk)s.done()}
function skShowTick(dt){const s=skShow;s.t+=dt;skBotRest();
 if(s.landT!==null&&s.miss)s.v=Math.max(0,s.v-16*dt);s.dist+=s.v*dt;
 const P=s.S.clone().addScaledVector(s.d,s.dist),gy=ground(P.x,P.z);let y=gy,pitch=surfacePitch(P.x,P.z,s.yaw0),yaw=0,roll=0;
 const u=s.t-s.tIn;
 if(u>0&&s.landT===null){const h=s.vy*u-.5*s.g*u*u;
  if(h<=0&&u>.2){s.landT=s.t;s.landP=THREE.MathUtils.clamp((u-.1)/s.dur,0,1)}
  else{y=gy+Math.max(0,h);const p=THREE.MathUtils.clamp((u-.1)/s.dur,0,1),o=skBotPose(s.parts,visualTrickProgress(p));pitch=o.pitch;yaw=o.yaw;roll=o.roll}}
 if(s.landT!==null){const f=s.t-s.landT;
  if(s.miss){const o=skBotPose(s.parts,visualTrickProgress(s.landP));yaw=o.yaw;pitch=o.pitch*.0;roll=s.side*Math.min(1,f/.35)*1.35;y=gy+Math.min(1,f/.35)*.4;
   if(f<.05&&!s.said){s.said=1;try{showToast('BOT FELL! 💥')}catch(e){}}}
  else{const o=skBotPose(s.parts,1);yaw=s.parts.includes('turn')?Math.PI:0;if(f<.05&&!s.said){s.said=1;try{showToast('BOT LANDED IT ✳')}catch(e){}}}}
 skBot.position.set(P.x,y,P.z);skBot.rotation.set(pitch,s.yaw0+yaw,roll);
 skBotTag.position.set(P.x,y+7.4,P.z);
 // the camera films the bot from your side, a little behind it
 const camT=P.clone().addScaledVector(s.perp,-s.side*15).addScaledVector(s.d,-5);camT.y=Math.max(y,gy)+6;
 skCam.pos.lerp(camT,1-Math.exp(-3*dt));skCam.look.lerp(new THREE.Vector3(P.x,y+2.2,P.z),1-Math.exp(-6*dt));
 if(s.landT!==null&&s.t-s.landT>(s.miss?1.7:1.1))skShowEnd()}
function skCanShow(){return started&&!air&&!grind&&crashTimer<=0&&!drawer&&!specialCourse&&!parkLoop&&!spaceTrampoline&&!trickAnim&&!(typeof plant!=='undefined'&&plant)}
function skBotFrame(dt){
 if(!sk){if(skShow){skShow.done=null;skShowEnd()}return}
 const req=sk.pendingShow;
 if(req&&!skShow){if(skCanShow()){sk.pendingShow=null;skShowStart(req)}
  else if(performance.now()-req.since>7000){sk.pendingShow=null;req.done()}}
 if(skShow){if(!air){vel=0;slopeVelocity=0}skShowTick(dt)}}
// the bot sets a trick: you watch it first
skBotSets=function(){if(!sk)return;sk.wait=null;clearTimeout(skTimer);const p=skPool(),k=p[Math.floor(Math.random()*p.length)];
 sk.set={keys:[k],name:skName(k)};skSay('WATCH THE BOT SET A TRICK…');
 sk.pendingShow={parts:[k],miss:false,since:performance.now(),done:()=>{if(!sk)return;sk.wait='copy';skSay('BOT LANDED A '+sk.set.name+'. YOUR TURN: LAND A '+sk.set.name)}}};
// you set a trick: you watch the bot try it (tricks it can't show are still tried, just off camera)
const _skLandedBot=skLanded;skLanded=function(anims){
 if(sk&&sk.wait==='set'&&anims.length===1){const a=anims[0],parts=skBotParts(a);
  if(parts){const name=animName(a),n=animCount(a);sk.wait=null;clearTimeout(skTimer);skSay("YOU SET A "+name+"!");
   const chance=Math.max(.15,.85-.13*(n-1)-(/dpad|quint|buttercup/.test(a.kind)?.2:0)),miss=Math.random()>=chance;
   setTimeout(()=>{if(!sk)return;skSay('YOU SET A '+name+'. WATCH THE BOT TRY IT…');
    sk.pendingShow={parts,miss,since:performance.now(),done:()=>{if(!sk)return;
     if(!miss){skSay('BOT LANDED YOUR '+name+'. BOT SETS NEXT.');skTimer=setTimeout(skBotSets,1800)}
     else if(!skLetter('bot')){skSay('BOT MISSED YOUR '+name+'! BOT GETS A LETTER.');skTimer=setTimeout(skBotSets,2200)}}}},900);return}}
 _skLandedBot(anims)};
{const _jumpSk=jump;jump=function(){if(skShow)return;_jumpSk()}}
{const _tbFrameSk=tbFrame;tbFrame=function(dt){_tbFrameSk(dt);try{skBotFrame(dt)}catch(e){console.warn(e)}}}
{const _renderSk=renderer.render;renderer.render=function(s,c){if(skCam&&c===camera){camera.position.copy(skCam.pos);camera.lookAt(skCam.look)}return _renderSk.call(this,s,c)}}

// ================= S.K.A.T.E.: the bot copies exactly what you did =================
// Every jump, the game records your rider's pose in the air. When you set a trick, the bot replays that recording,
// so it does your exact move: hard tricks, pro tricks, combos and several tricks in one jump.
let skRecCur=null,skRecWasAir=false,skRecH0=0;
function skRecTick(dt){
 if(air&&!skRecWasAir){skRecCur={f:[],T:0};skRecH0=heading}
 if(air&&skRecCur&&skRecCur.f.length<900){skRecCur.T+=dt;
  skRecCur.f.push({t:skRecCur.T,p:TBX.poseOut(),rx:rider.rotation.x,ry:rider.rotation.y-skRecH0,rz:rider.rotation.z})}
 skRecWasAir=air}
function skRecAt(rec,u){const f=rec.f;let i=0;while(i<f.length-1&&f[i+1].t<=u)i++;return f[i]}
const skPoseG={nodes:null,posed:true};
function skPoseSet(q){if(!skBot)return;skPoseG.nodes=TBX.poseNodes(skBot);skPoseG.posed=true;TBX.poseApply(skPoseG,q,1);TBX.rideVis(skBot,rideMode)}
const _skShowStartRec=skShowStart;skShowStart=function(req){_skShowStartRec(req);const s=skShow;if(!s)return;
 s.rest=TBX.poseOut();
 if(req.rec){const T=req.rec.T;s.recT=T;s.hopT=req.miss?T*.78:T;s.hopH=THREE.MathUtils.clamp(T*3.2,2.5,9)}}
const _skShowTickProc=skShowTick;skShowTick=function(dt){const s=skShow;if(!s.rec){_skShowTickProc(dt);return}
 s.t+=dt;if(s.landT!==null&&s.miss)s.v=Math.max(0,s.v-16*dt);s.dist+=s.v*dt;
 const P=s.S.clone().addScaledVector(s.d,s.dist),gy=ground(P.x,P.z);let y=gy,rx=surfacePitch(P.x,P.z,s.yaw0),ry=0,rz=0;
 const u=s.t-s.tIn;
 if(u<=0||(s.landT!==null&&!s.miss)){skPoseSet(s.rest);skBotRest();if(s.landT!==null&&s.ry)ry=Math.round(s.ry/Math.PI)*Math.PI}
 else if(s.landT===null&&u<s.hopT){const k=u/s.hopT;y=gy+4*s.hopH*k*(1-k);const fr=skRecAt(s.rec,u);skPoseSet(fr.p);rx=fr.rx;ry=fr.ry;rz=fr.rz}
 else{if(s.landT===null){s.landT=s.t;const fr=skRecAt(s.rec,s.hopT);s.landFr=fr;s.ry=fr.ry;
   try{showToast(s.miss?'BOT FELL! 💥':'BOT LANDED IT ✳')}catch(e){}}
  if(s.miss){const f=s.t-s.landT,fr=s.landFr;skPoseSet(fr.p);ry=fr.ry;rx=0;rz=s.side*Math.min(1,f/.35)*1.35;y=gy+Math.min(1,f/.35)*.4}
  else{skPoseSet(s.rest);skBotRest();ry=Math.round(s.ry/Math.PI)*Math.PI}}
 skBot.position.set(P.x,y,P.z);skBot.rotation.set(rx,s.yaw0+ry,rz);skBotTag.position.set(P.x,y+7.4,P.z);
 const camT=P.clone().addScaledVector(s.perp,-s.side*15).addScaledVector(s.d,-5);camT.y=Math.max(y,gy)+6;
 skCam.pos.lerp(camT,1-Math.exp(-3*dt));skCam.look.lerp(new THREE.Vector3(P.x,y+2.2,P.z),1-Math.exp(-6*dt));
 if(s.landT!==null&&s.t-s.landT>(s.miss?1.7:1.1))skShowEnd()};
// you set a trick: the bot tries your exact recorded jump
const _skLandedRec=skLanded;skLanded=function(anims){
 const rec=skRecCur;
 if(sk&&sk.wait==='set'&&anims.length&&rec&&rec.f.length>=8){
  const name=anims.map(animName).join(' + '),n=anims.reduce((s,a)=>s+animCount(a),0),pro=anims.some(a=>a.pro);sk.wait=null;clearTimeout(skTimer);skSay('YOU SET A '+name+'!');
  const chance=Math.max(.15,.85-.13*(n-1)-(pro?.25:0)-(anims.some(a=>/dpad|quint|buttercup/.test(a.kind))?.2:0)),miss=Math.random()>=chance;
  skRecCur=null;
  setTimeout(()=>{if(!sk)return;skSay('YOU SET A '+name+'. WATCH THE BOT TRY IT…');
   sk.pendingShow={parts:['turn'],rec,miss,since:performance.now(),done:()=>{if(!sk)return;
    if(!miss){skSay('BOT LANDED YOUR '+name+'. BOT SETS NEXT.');skTimer=setTimeout(skBotSets,1800)}
    else if(!skLetter('bot')){skSay('BOT MISSED YOUR '+name+'! BOT GETS A LETTER.');skTimer=setTimeout(skBotSets,2200)}}}},900);return}
 _skLandedRec(anims)};
{const _tbFrameRec=tbFrame;tbFrame=function(dt){_tbFrameRec(dt);try{skRecTick(dt)}catch(e){console.warn(e)}}}

// ================= S.K.A.T.E.: pick your bot, and the bot sets harder tricks as the game goes on =================
// EASY bot: single tricks, then two-trick combos. NORMAL: ramps up to three-trick combos and big tricks (Buttercup, Superman, Free Willy).
// PRO: starts with combos and lands your tricks more often.
SKB_CAN.push('buttercup','superman','freeWilly');
const SKB_LEVELS={easy:{name:'EASY',start:1,max:2,copy:-.15},normal:{name:'NORMAL',start:1,max:3,copy:0},pro:{name:'PRO',start:2,max:3,copy:.12}};
const SKB_SPECIAL_T={bry:.9,buttercup:1.05,superman:.65,freeWilly:.8};
skBotParts=function(a){if(!a||a.pro)return null;const parts=[a.kind,...(a.extras||(a.extra?[a.extra]:[]))];
 if(!parts.every(k=>SKB_CAN.includes(k)))return null;if(parts.some(k=>k in SKB_SPECIAL_T)&&parts.length>1)return null;
 if(parts.includes('bry')&&rideMode==='bmx')return null;return parts};
skBotDur=function(parts){if(parts.length===1&&parts[0] in SKB_SPECIAL_T)return SKB_SPECIAL_T[parts[0]];return Math.max(...parts.map(trickTime))*(parts.length>2?1.3:parts.length>1?1.15:1)};
const _skBotPoseBase=skBotPose;skBotPose=function(parts,t){const k=parts[0];if(parts.length!==1||!['buttercup','superman','freeWilly','bry'].includes(k))return _skBotPoseBase(parts,t);
 const n=skBot.userData.n,m=rideMode,ang=Math.sin(Math.PI*t),o={pitch:0,yaw:0,roll:0};
 if(m==='skateboard'){if(n.frontFoot)n.frontFoot.position.y=-2+ang*.32;if(n.rearFoot)n.rearFoot.position.y=-2+ang*.32;
  if(n.boardDeck){n.boardDeck.rotation.y=t*Math.PI*({bry:1,buttercup:2,superman:-1,freeWilly:-2}[k]);n.boardDeck.rotation.z=t*Math.PI*2}return o}
 if(k==='bry')return _skBotPoseBase(parts,t);
 if(k==='superman'){if(n.person)n.person.rotation.x=ang*1.3;return o}
 if(k==='freeWilly'){if(n.performer)n.performer.rotation.x=t*Math.PI*2;if(n.bryPivot){n.bryPivot.rotation.x=-t*Math.PI*2;n.bryPivot.position.z=1+ang*2;n.bryPivot.position.y=2.6+ang*.5}return o}
 // buttercup
 if(m==='bmx'){if(n.bikeFrame)n.bikeFrame.rotation.y=t*Math.PI*2;if(n.bikeBars)n.bikeBars.rotation.y=t*Math.PI*2;return o}
 if(n.performer)n.performer.position.set(ang*2.4,ang*.9,-ang*.3);if(n.leftArm)n.leftArm.rotation.x=-.8-ang*.3;if(n.rightArm)n.rightArm.rotation.x=-.8-ang*.3;
 if(n.bryPivot)n.bryPivot.rotation.x=-THREE.MathUtils.clamp((t-.16)/.68,0,1)*Math.PI*2;if(n.deckPivot)n.deckPivot.rotation.y=THREE.MathUtils.clamp((t-.24)/.55,0,1)*Math.PI*2;return o};
// every combo the bot can set, by how hard it is
function skBotSetList(level){const singles=skPool().map(k=>[k]),out=[];
 if(level<=1)return singles;
 const P=['turn','spin360','flip','tailwhip','barspin','kickless'];
 for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++)if(canMix([P[i]],P[j]))out.push([P[i],P[j]]);
 if(level===2)return [...out,...out,...singles.filter(s=>s[0]!=='turn')];
 const three=[];for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++)for(let k=j+1;k<P.length;k++){const L=[P[i],P[j],P[k]];
  if(canMix([P[i],P[j]],P[k])&&!(L.includes('tailwhip')&&L.includes('barspin')&&L.includes('turn')))three.push(L)}
 const specials=['superman','freeWilly'].concat(rideMode==='skateboard'?['buttercup','bry']:['buttercup']).map(k=>[k]);
 return [...three,...specials,...specials,...out]}
function skSetName(parts){return parts.length>1?comboName(parts):skName(parts[0])}
function skSetKey(parts){return parts.length>1?[...parts].sort().join('+'):parts[0]}
const _skDrawLvl=skDraw;skDraw=function(){if(!sk||sk.lvl){_skDrawLvl();if(sk&&sk.lvl){const t=document.createElement('div');t.className='sk-lvl';t.textContent=SKB_LEVELS[sk.lvl].name+' BOT · ROUND '+Math.max(1,sk.round||0);skEl.insertBefore(t,skEl.firstChild)}return}
 skEl.classList.remove('hidden');skEl.innerHTML='<div class="sk-msg">PICK YOUR BOT</div><div class="sk-pick"></div><button type="button" class="sk-quit">QUIT</button>';
 const box=skEl.querySelector('.sk-pick');for(const [id,L] of Object.entries(SKB_LEVELS)){const b=document.createElement('button');b.type='button';b.textContent=L.name;
  b.onclick=()=>{b.blur();if(!sk)return;sk.lvl=id;sk.round=0;skBotSets()};box.appendChild(b)}
 skEl.querySelector('.sk-quit').onclick=()=>{sk=null;clearTimeout(skTimer);skDraw();showToast('S.K.A.T.E. ENDED')}};
skStart=function(){if(!started||(typeof bt!=='undefined'&&bt)){showToast('FINISH YOUR BATTLE FIRST');return}if(drawer)closeDrawer();
 sk={me:0,bot:0,wait:null,set:null,msg:'',lvl:null,round:0};skDraw()};
skBotSets=function(){if(!sk)return;if(!sk.lvl){skDraw();return}sk.wait=null;clearTimeout(skTimer);sk.round=(sk.round||0)+1;
 const L=SKB_LEVELS[sk.lvl],level=Math.min(L.max,L.start+Math.floor((sk.round-1)/2)),list=skBotSetList(level),parts=list[Math.floor(Math.random()*list.length)];
 const name=skSetName(parts),how=parts.length>1?' (PRESS THE BUTTONS TOGETHER)':'';
 sk.set={keys:[skSetKey(parts)],name};skSay('WATCH THE BOT SET A TRICK…');
 sk.pendingShow={parts,miss:false,since:performance.now(),done:()=>{if(!sk)return;sk.wait='copy';skSay('BOT LANDED A '+name+'. YOUR TURN: LAND A '+name+how)}}};
// how good the bot is at copying you
{const _rnd=Math.random;const _skLandedLvl=skLanded;skLanded=function(anims){if(!sk||sk.wait!=='set'||!sk.lvl){_skLandedLvl(anims);return}
 const adj=SKB_LEVELS[sk.lvl].copy;Math.random=()=>THREE.MathUtils.clamp(_rnd()-adj,0,.9999);try{_skLandedLvl(anims)}finally{Math.random=_rnd}}}

// ================= Trick Book: every different trick you land goes in your book. Every 10 new tricks: +100 TP =================
let tbBook={};try{tbBook=JSON.parse(localStorage.getItem('tbBook')||'{}')||{}}catch(e){tbBook={}}
function bookOf(m){return tbBook[m]||(tbBook[m]={})}
function bookTotal(){return Object.values(tbBook).reduce((s,b)=>s+Object.keys(b).length,0)}
function bookAdd(anims){let added=0;const b=bookOf(rideMode);
 for(const a of anims){const k=animKey(a);if(!k||b[k])continue;b[k]=animName(a);added++}
 if(!added)return;try{localStorage.setItem('tbBook',JSON.stringify(tbBook))}catch(e){}
 const tot=bookTotal(),before=tot-added;
 if(Math.floor(tot/10)>Math.floor(before/10)){scootData().points+=100;saveScoot();showToast('📖 '+tot+' TRICKS IN YOUR TRICK BOOK! +100 TP')}
 else setTimeout(()=>{try{showToast('📖 NEW IN YOUR TRICK BOOK: '+anims.map(animName).join(' + ')+' ('+tot+')')}catch(e){}},1300)}
{const _blBook=battleLanded;battleLanded=function(anims){_blBook(anims);try{if(anims&&anims.length)bookAdd(anims)}catch(e){console.warn(e)}}}
function renderBook(){const c=$('drawerContent');if(!c||c.querySelector('.book-box'))return;const b=bookOf(rideMode),names=Object.values(b).sort(),tot=bookTotal();
 const box=document.createElement('div');box.className='book-box';
 const h=document.createElement('div');h.className='section-label';h.textContent='📖 TRICK BOOK · '+rideModes[rideMode].name+' · '+names.length+' TRICKS · NEXT +100 TP AT '+(Math.floor(tot/10)+1)*10+' (ALL RIDES: '+tot+')';box.appendChild(h);
 const list=document.createElement('div');list.className='book-list';
 if(!names.length){const e=document.createElement('div');e.className='book-empty';e.textContent='Land a trick to start your book. Try combos and pro tricks to fill it up!';list.appendChild(e)}
 for(const n of names){const s=document.createElement('span');s.className='book-chip';s.textContent=n;list.appendChild(s)}
 box.appendChild(list);const daily=c.querySelector('.daily-box');if(daily)daily.after(box);else c.prepend(box)}
{const _ddBook=displayDrawer;displayDrawer=function(which){_ddBook(which);if(which==='goals')try{renderBook()}catch(e){console.warn(e)}}}

// ================= Sparks on rails and dust when you land =================
function makeFx(n,size,color){const g=new THREE.BufferGeometry(),p=new Float32Array(n*3).fill(-1e4);g.setAttribute('position',new THREE.BufferAttribute(p,3));
 const pts=new THREE.Points(g,new THREE.PointsMaterial({size,color,transparent:true,opacity:.9,depthWrite:false,sizeAttenuation:true}));pts.frustumCulled=false;scene.add(pts);
 return {pts,p,v:new Float32Array(n*3),life:new Float32Array(n),n,i:0}}
const fxSpark=makeFx(160,.28,0xffc04a),fxDust=makeFx(120,.75,0xcbbfa6);fxDust.pts.material.opacity=.55;
function fxEmit(f,x,y,z,vx,vy,vz,life){const i=f.i;f.i=(f.i+1)%f.n;f.p[i*3]=x;f.p[i*3+1]=y;f.p[i*3+2]=z;f.v[i*3]=vx;f.v[i*3+1]=vy;f.v[i*3+2]=vz;f.life[i]=life}
function fxStep(f,dt,g,drag){const p=f.p,v=f.v;for(let i=0;i<f.n;i++){if(f.life[i]<=0)continue;f.life[i]-=dt;if(f.life[i]<=0){p[i*3+1]=-1e4;continue}
  const k=Math.exp(-drag*dt);v[i*3]*=k;v[i*3+2]*=k;v[i*3+1]-=g*dt;p[i*3]+=v[i*3]*dt;p[i*3+1]+=v[i*3+1]*dt;p[i*3+2]+=v[i*3+2]*dt}
 f.pts.geometry.attributes.position.needsUpdate=true}
let fxWasAir=false,fxVy=0,fxAcc=0;
function fxTick(dt){
 if(grind&&crashTimer<=0){fxAcc+=dt*Math.min(70,20+Math.abs(vel)*1.6);const sx=Math.sin(heading),sz=Math.cos(heading);
  while(fxAcc>=1){fxAcc--;const a=Math.random()*Math.PI*2,s=1+Math.random()*3;
   fxEmit(fxSpark,pos.x+(Math.random()-.5)*.4,pos.y+.05,pos.z+(Math.random()-.5)*.4,-sx*Math.abs(vel)*.25+Math.cos(a)*s,2+Math.random()*4,-sz*Math.abs(vel)*.25+Math.sin(a)*s,.25+Math.random()*.35)}}
 else fxAcc=0;
 if(fxWasAir&&!air&&!grind&&crashTimer<=0){const hard=Math.min(1,Math.abs(fxVy)/25),n=8+Math.round(hard*20),y=ground(pos.x,pos.z)+.15;
  for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=2+Math.random()*4*(.5+hard);fxEmit(fxDust,pos.x+Math.cos(a)*.6,y,pos.z+Math.sin(a)*.6,Math.cos(a)*s,.6+Math.random()*1.6,Math.sin(a)*s,.45+Math.random()*.45)}}
 if(air)fxVy=vy;fxWasAir=air;
 fxStep(fxSpark,dt,22,1.5);fxStep(fxDust,dt,2.5,3.5)}
{const _tbFrameFx=tbFrame;tbFrame=function(dt){_tbFrameFx(dt);try{fxTick(dt)}catch(e){console.warn(e)}}}

// ================= Find online riders =================
// Arrows at the edge of the screen point to online riders you can't see, with their name and how far away they are.
// Far-away riders get a tall colored beam over them, and name tags stay big enough to read.
// Tap an arrow to ride over to that rider. If they're in another park, tap the ONLINE line to join them.
const rfEl=document.createElement('div');rfEl.className='rider-finder';document.body.appendChild(rfEl);
const rfChips=new Map(),rfBeams=new Map();
function rfColor(c){return /^#[0-9a-f]{6}$/i.test(c||'')?c:'#ff5d8f'}
function rfChip(id){let c=rfChips.get(id);if(c)return c;
 c=document.createElement('button');c.type='button';c.className='rf-chip';c.innerHTML='<i>➤</i><b></b><span></span>';
 c.onclick=e=>{e.stopPropagation();c.blur();rideToRider(id)};rfEl.appendChild(c);rfChips.set(id,c);return c}
function rfBeam(id,color){let b=rfBeams.get(id);if(b)return b;
 b=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,70,12,1,true),new THREE.MeshBasicMaterial({color:new THREE.Color(rfColor(color)),transparent:true,opacity:.28,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
 b.frustumCulled=false;scene.add(b);rfBeams.set(id,b);return b}
function rideToRider(id){const gs=TBX.ghosts&&TBX.ghosts(),g=gs&&gs.get(id);if(!g)return;
 if(!started||air||grind||crashTimer>0||drawer||specialCourse||parkLoop||spaceTrampoline){showToast(air||grind?'LAND FIRST, THEN TAP AGAIN':'CAN\'T RIDE OVER RIGHT NOW');return}
 if(typeof skShow!=='undefined'&&skShow)return;
 const h=g.ry||0,sx=Math.sin(h),cz=Math.cos(h),gy=ground(g.x,g.z);let x=g.x-sx*4+cz*7,z=g.z-cz*4-sx*7,best=1e9;
 // pick a spot next to them on the same level, where the camera behind you isn't inside a wall
 for(const [back,side] of [[10,0],[16,0],[4,7],[4,-7],[0,9],[0,-9],[-9,0]]){const px=g.x-sx*back+cz*side,pz=g.z-cz*back-sx*side,py=ground(px,pz),
   camx=px-sx*14,camz=pz-cz*14,bad=Math.abs(py-gy)+(ground(camx,camz)>py+5?50:0)+(ground(px-sx*6,pz-cz*6)>py+3?20:0)+(typeof obstacles!=="undefined"&&obstacles.some(o=>Math.abs(px-o.x)<o.w/2+1.2&&Math.abs(pz-o.z)<o.d/2+1.2)?30:0)+side*side*.01;if(bad<best){best=bad;x=px;z=pz}}
 pos.set(x,ground(x,z),z);heading=h;vel=0;vy=0;driftX=driftZ=0;rider.position.copy(pos);rider.rotation.set(0,h,0);
 camera.position.set(x-Math.sin(h)*14,pos.y+8,z-Math.cos(h)*14);camera.lookAt(pos);
 showToast('RIDING WITH '+String(g.name||'RIDER').toUpperCase()+' 👋')}
TBX.joinAway=function(){const here=TBX.place(),away=TBX.peers().filter(x=>x.p&&x.p.pl&&x.p.pl!==here);if(!away.length)return;
 if(!started){showToast('PRESS LET\'S RIDE FIRST');return}if(drawer)closeDrawer();
 const count={};for(const a of away)count[a.p.pl]=(count[a.p.pl]||0)+1;const pl=Object.keys(count).sort((a,b)=>count[b]-count[a])[0],who=away.find(a=>a.p.pl===pl);
 try{if(pl.startsWith('p:')){const i=+pl.slice(2);if(!parks[i])return;if(destination||specialCourse||spaceTrampoline)reset();park=i;buildPark(park);reset()}
  else if(pl==='tr')startSpaceTrampoline();else if(pl==='wf')startWaterfall();else if(pl.startsWith('d:'))travelTo(pl.slice(2));else return}catch(e){console.warn(e);return}
 showToast('GOING TO '+String(who.p.n||'RIDER').toUpperCase()+'…');if(pl.startsWith('p:'))setTimeout(()=>rideToRider(who.id),600)};
const rfV=new THREE.Vector3();
function rfTick(){const gs=TBX.ghosts?TBX.ghosts():null,W=innerWidth,H=innerHeight,seen=new Set();
 if(gs&&started&&!drawer)for(const [id,g] of gs){seen.add(id);const d=Math.hypot(g.x-rider.position.x,g.z-rider.position.z),chip=rfChip(id),beam=rfBeam(id,g.color);
  // the beam: easy to spot from far away
  beam.visible=d>30;if(beam.visible){beam.position.set(g.x,g.y+35,g.z);beam.material.opacity=Math.min(.32,.1+d/400)}
  // the name tag grows with distance so you can still read it
  const nt=g.tags&&g.tags[0]&&g.tags[0].s;if(nt){nt.visible=camera.position.distanceTo(g.actor.position)>9;const f=THREE.MathUtils.clamp(d/24,1,4);nt.scale.set(2.8*f,.7*f,1);nt.position.y=5.3+(f-1)*.5;nt.material.depthTest=false;nt.renderOrder=8}
  // the arrow chip
  rfV.set(g.x,g.y+3,g.z).project(camera);const behind=rfV.z>1;let sx=rfV.x,sy=rfV.y;if(behind){sx=-sx;sy=-sy}
  const onScreen=!behind&&Math.abs(sx)<.9&&Math.abs(sy)<.85;
  if(onScreen&&d<35){chip.hidden=true;continue}
  chip.hidden=false;chip.style.setProperty('--c',rfColor(g.color));chip.querySelector('b').textContent=String(g.name||'Rider').slice(0,14);chip.querySelector('span').textContent=Math.round(d*.45)+' m';
  const left=70,right=W-70,top=130,bottom=Math.max(top+40,Math.min(H-190,H*.58));let px,py,ang;
  if(onScreen){px=(sx+1)/2*W;py=(1-sy)/2*H-26;ang=90}
  else{const cx=W/2,cy=(top+bottom)/2,dx=sx,dy=-sy,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
   const tx=ux>0?(right-cx)/ux:ux<0?(left-cx)/ux:1e9,ty=uy>0?(bottom-cy)/uy:uy<0?(top-cy)/uy:1e9,t=Math.min(tx,ty);px=cx+ux*t;py=cy+uy*t;ang=Math.atan2(uy,ux)*180/Math.PI}
  px=THREE.MathUtils.clamp(px,left,right);py=THREE.MathUtils.clamp(py,top,bottom);
  chip.style.transform='translate('+Math.round(px)+'px,'+Math.round(py)+'px) translate(-50%,-50%)';chip.querySelector('i').style.transform='rotate('+Math.round(ang)+'deg)'}
 for(const [id,c] of rfChips)if(!seen.has(id)){if(!gs||!gs.has(id)){c.remove();rfChips.delete(id)}else c.hidden=true}
 for(const [id,b] of rfBeams)if(!seen.has(id)){if(!gs||!gs.has(id)){scene.remove(b);b.geometry.dispose();b.material.dispose();rfBeams.delete(id)}else b.visible=false}}
{const _renderRf=renderer.render;renderer.render=function(s,c){if(c===camera)try{rfTick()}catch(e){console.warn(e)}return _renderRf.call(this,s,c)}}

// ================= Who's online: tap the ONLINE line for a list of every rider, where they are, and a button to go to them =================
const rlEl=document.createElement('div');rlEl.className='riders-panel hidden';document.body.appendChild(rlEl);let rlTimer=0;
function rlPlaceName(pl){if(!pl)return '?';if(pl.startsWith('p:'))return (parks[+pl.slice(2)]||{}).name||'A PARK';if(pl==='tr')return 'SPACE TRAMPOLINE';if(pl==='wf')return 'SPACE WATERFALL';
 if(pl.startsWith('d:')){const d=destinations[pl.slice(2)];return d?d.name:pl.slice(2).toUpperCase()}return pl}
function goToPlace(pl){if(pl.startsWith('p:')){const i=+pl.slice(2);if(!parks[i])return false;if(destination||specialCourse||spaceTrampoline)reset();park=i;buildPark(park);reset();return true}
 if(pl==='tr'){startSpaceTrampoline();return true}if(pl==='wf'){startWaterfall();return true}if(pl.startsWith('d:')){travelTo(pl.slice(2));return true}return false}
function goToRider(id){const who=TBX.peers().find(x=>x.id===id);if(!who||!who.p)return;closeRiders();if(drawer)closeDrawer();
 if(who.p.pl===TBX.place()){rideToRider(id);return}
 if(!goToPlace(who.p.pl))return;showToast('GOING TO '+String(who.p.n||'RIDER').toUpperCase()+'…');if(who.p.pl.startsWith('p:'))setTimeout(()=>rideToRider(id),700)}
TBX.joinAway=function(){const here=TBX.place(),a=TBX.peers().find(x=>x.p&&x.p.pl&&x.p.pl!==here);if(a)goToRider(a.id)};
function closeRiders(){rlEl.classList.add('hidden');clearInterval(rlTimer)}
function drawRiders(){const here=TBX.place(),list=TBX.peers().filter(x=>x.p),ss=TBX.ssNames?TBX.ssNames():[],gs=TBX.ghosts?TBX.ghosts():new Map();
 rlEl.innerHTML='<div class="rl-head">WHO\'S ONLINE</div><button type="button" class="rl-close">✕</button><div class="rl-list"></div><div class="rl-note"></div>';
 rlEl.querySelector('.rl-close').onclick=closeRiders;const box=rlEl.querySelector('.rl-list');
 const row=(name,color,where,btn,fn)=>{const r=document.createElement('div');r.className='rl-row';const dot=document.createElement('i');dot.style.background=color||'#ff5d8f';
  const t=document.createElement('div');const b1=document.createElement('b');b1.textContent=name;const s=document.createElement('span');s.textContent=where;t.append(b1,s);r.append(dot,t);
  if(btn){const b=document.createElement('button');b.type='button';b.textContent=btn;b.onclick=fn;r.appendChild(b)}box.appendChild(r)};
 for(const x of list){const p=x.p,same=p.pl===here,g=gs.get(x.id),old=x.h?Date.now()-x.h*5000>30000:false;
  let where=same?'HERE'+(g?' · '+Math.round(Math.hypot(g.x-rider.position.x,g.z-rider.position.z)*.45)+' m AWAY':''):'IN '+rlPlaceName(p.pl);if(old)where+=' · NOT MOVING';
  row(String(p.n||'Rider').slice(0,14),p.c,where,same?'RIDE TO':'JOIN',()=>goToRider(x.id))}
 for(const n of ss)row(n||'Player',null,'PLAYING SQUISH SPRINT',null,null);
 if(!list.length&&!ss.length)row('Nobody else','#9aa','Nobody else is online right now',null,null);
 rlEl.querySelector('.rl-note').textContent='Can\'t find someone? You both need the same version: the website and the Claude copy are separate.'}
TBX.showRiders=function(){if(!rlEl.classList.contains('hidden')){closeRiders();return}rlEl.classList.remove('hidden');drawRiders();clearInterval(rlTimer);rlTimer=setInterval(()=>{if(rlEl.classList.contains('hidden'))clearInterval(rlTimer);else drawRiders()},1000)};

// ================= More real: knees that bend, crouch / pop / absorb, concrete you can see, shiny metal, a soft shadow under you =================
// All of this is only how things look. It is applied just before each picture is drawn and put back right after, so riding and tricks work exactly as before.
const RL={c:0,cv:0,wasAir:false,lastVy:0,legs:[],g23:null,on:true};
{const mk=()=>{const thigh=new THREE.Mesh(new THREE.CylinderGeometry(.14,.12,1,12),pantsMat),knee=new THREE.Mesh(new THREE.SphereGeometry(.13,12,8),pantsMat),shin=new THREE.Mesh(new THREE.CylinderGeometry(.12,.1,1,12),pantsMat);
  for(const m of [thigh,knee,shin]){m.castShadow=true;m.visible=false;m.name='tbreal_leg';person.add(m)}return {thigh,knee,shin}};
 RL.legs=[{...mk(),foot:frontFoot,hip:plantHip.clone(),parts:frontLegParts,side:-1},{...mk(),foot:rearFoot,hip:rearHip.clone(),parts:rearLegParts,side:1}];
 RL.g23=person.children.find(c=>c.isGroup&&c.children.length===2&&Math.abs(c.position.y+2.65)<.01)||null;}
const RL_A=.56,RL_B=.56;
// how low the rider is (0 = standing tall, 1 = deep squat), sprung so it moves like legs do
function realTick(dt){
 if(!started||crashTimer>0){RL.c=0;RL.cv=0;RL.wasAir=air;return}
 let target=.1+.12*Math.min(1,Math.abs(vel)/22);
 if(manual)target=.18;if(grind)target=.32;
 if(air){const t=trickAnim||airAnims.length;target=t?.5:(vy>2?.22:vy>-6?.34:.2)}// tuck in the air, open up to land
 if(air&&!RL.wasAir)RL.c=Math.min(RL.c,.02),RL.cv=-1.5;// pop: legs straighten hard as you leave the ground
 if(!air&&RL.wasAir){const hit=Math.max(0,-RL.lastVy);RL.c=Math.min(.95,RL.c+THREE.MathUtils.clamp(.18+hit*.028,.18,.62));RL.cv=2.2}// soak up the landing
 const k=140,d=2*Math.sqrt(k)*.8;RL.cv+=((target-RL.c)*k-RL.cv*d)*dt;RL.c=THREE.MathUtils.clamp(RL.c+RL.cv*dt,0,1);
 RL.wasAir=air;RL.lastVy=vy}
const _rlTick=tbFrame;tbFrame=function(dt){_rlTick(dt);try{realTick(Math.min(dt,.05))}catch(e){}};
const RL_FRONT_REST=new THREE.Vector3(-.12,-2,.06),RL_REAR_REST=new THREE.Vector3(.12,-2,-.76);
function realPose(){
 const planting=plantParts.thigh.visible||plantParts.rthigh.visible,save={pp:person.position.clone(),la:leftArm.position.clone(),ra:rightArm.position.clone(),lr:leftArm.rotation.x,rr:rightArm.rotation.x,f:[],g:[],hide:[]};
 if(!rider.visible||planting)return null;
 const holding=gripArms.visible,c=holding?0:RL.c,drop=c*.62,back=c*.16;
 // remember the feet where they are now (in the rider's space), then lower the body and put the feet back on the deck
 rider.updateMatrixWorld(true);const feet=RL.legs.map(L=>L.foot.getWorldPosition(new THREE.Vector3()));
 person.position.y-=drop;person.position.z-=back;leftArm.position.y-=drop;rightArm.position.y-=drop;leftArm.position.z-=back;rightArm.position.z-=back;
 // hands stay on the bars: the arms swing up as the shoulders go down
 if(rideMode!=='skateboard'&&drop>.005)for(const A of [leftArm,rightArm]){const r=A.rotation.x;if(r<-.3&&r>-1.4){const cc=Math.cos(-r)-drop/.95;A.rotation.x=-Math.acos(THREE.MathUtils.clamp(cc,-.2,1))}}
 person.updateMatrixWorld(true);
 RL.legs.forEach((L,i)=>{save.f.push(L.foot.position.clone());if(L.foot.visible)L.foot.position.copy(person.worldToLocal(feet[i]))});
 if(RL.g23){RL.g23.children.forEach((k,i)=>{save.g.push(k.position.clone());const f=RL.legs[i].foot;k.position.copy(f.position).sub(RL.g23.position)})}
 // bend the knees: hip to ankle with a two-bone leg, knee pointing forward and a little out
 for(const L of RL.legs){const show=L.foot.visible&&L.parts.every(m=>m.visible);
  if(!show){L.thigh.visible=L.knee.visible=L.shin.visible=false;continue}
  const mat=L.parts[0].material;L.thigh.material=L.knee.material=L.shin.material=mat;
  const ankle=L.foot.position.clone().add(new THREE.Vector3(0,.09,-.04)),pole=L.hip.clone().add(new THREE.Vector3(L.side*.25,-.2,1.4));
  const {K,T}=legIK(L.hip,ankle,RL_A,RL_B,pole);positionArmSegment(L.thigh,L.hip,K);positionArmSegment(L.shin,K,T);L.knee.position.copy(K);
  L.thigh.visible=L.knee.visible=L.shin.visible=true;for(const m of L.parts){m.visible=false;save.hide.push(m)}}
 return save}
function realUnpose(save){if(!save)return;person.position.copy(save.pp);leftArm.position.copy(save.la);rightArm.position.copy(save.ra);leftArm.rotation.x=save.lr;rightArm.rotation.x=save.rr;
 RL.legs.forEach((L,i)=>{if(save.f[i])L.foot.position.copy(save.f[i]);L.thigh.visible=L.knee.visible=L.shin.visible=false});
 if(RL.g23)RL.g23.children.forEach((k,i)=>{if(save.g[i])k.position.copy(save.g[i])});for(const m of save.hide)m.visible=true}

// ---- soft contact shadow right under the ride ----
const RL_blob=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d'),gr=g.createRadialGradient(64,64,4,64,64,62);gr.addColorStop(0,'rgba(0,0,0,.85)');gr.addColorStop(.45,'rgba(0,0,0,.45)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,color:0x000000,opacity:.5}));
 m.renderOrder=1;m.name='tbreal_blob';m.frustumCulled=false;scene.add(m);return m})();
function blobTick(){const b=RL_blob;if(!started||!rider.visible||spaceTrampoline){b.visible=false;return}
 let gy;try{gy=ground(pos.x,pos.z)}catch(e){gy=NaN}if(!Number.isFinite(gy)){b.visible=false;return}
 const h=Math.max(0,rider.position.y-gy);if(h>9){b.visible=false;return}
 const e=.6,nx=(ground(pos.x-e,pos.z)-ground(pos.x+e,pos.z))/(2*e),nz=(ground(pos.x,pos.z-e)-ground(pos.x,pos.z+e))/(2*e),n=new THREE.Vector3(nx,1,nz).normalize();
 if(!Number.isFinite(n.x)||n.y<.35){b.visible=false;return}
 b.visible=true;b.position.set(pos.x,gy+.04,pos.z);b.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);
 const yawQ=new THREE.Quaternion().setFromAxisAngle(n,heading);b.quaternion.premultiply(yawQ);
 const s=1+h*.12;b.scale.set((rideMode==='bmx'?2.2:1.8)*s,(rideMode==='bmx'?5.4:3.9)*s,1);b.material.opacity=.55*Math.max(0,1-h/9)}

// ---- concrete, painted wood and dirt get real surface detail (no textures needed, works on every ramp size) ----
const RL_riderMats=new Set();rider.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>RL_riderMats.add(m))});
const RL_NOISE=`varying vec3 vGrW;float grH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float grN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(grH(i),grH(i+vec3(1,0,0)),f.x),mix(grH(i+vec3(0,1,0)),grH(i+vec3(1,1,0)),f.x),f.y),mix(mix(grH(i+vec3(0,0,1)),grH(i+vec3(1,0,1)),f.x),mix(grH(i+vec3(0,1,1)),grH(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
function realSurface(m){if(m.__tbReal||!m.isMeshStandardMaterial||m.map||m.roughness<.7||m.transparent||RL_riderMats.has(m))return;m.__tbReal=true;
 const prev=m.onBeforeCompile;m.onBeforeCompile=function(sh,r){if(prev)prev.call(this,sh,r);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vGrW;').replace('#include <project_vertex>','#include <project_vertex>\nvGrW=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+RL_NOISE)
   .replace('#include <color_fragment>',`#include <color_fragment>
    float grBig=grN(vGrW*.11)*.6+grN(vGrW*.37)*.4,grFine=grN(vGrW*2.7)*.55+grN(vGrW*6.1)*.45,grSpk=step(.975,grH(floor(vGrW*11.)));
    diffuseColor.rgb*=mix(.84,1.07,grBig)*mix(.96,1.03,grFine)*(1.-grSpk*.12);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor*(.78+.3*grFine)-(1.-grBig)*.1,.38,1.);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {float grh=grN(vGrW*3.3);vec2 dH=vec2(dFdx(grh),dFdy(grh));vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),R1=cross(sY,normal),R2=cross(normal,sX);float fD=dot(sX,R1);
     float k=.2*clamp(1.-length(vViewPosition)/35.,0.,1.);vec3 grG=sign(fD)*(dH.x*R1+dH.y*R2);normal=normalize(abs(fD)*normal-grG*k);}`)};
 const pk=m.customProgramCacheKey?m.customProgramCacheKey.bind(m):null;m.customProgramCacheKey=()=>(pk?pk():'')+'tbreal1';m.needsUpdate=true}
let RL_scanAt=0;function realScan(now){if(now-RL_scanAt<1200)return;RL_scanAt=now;
 scene.traverse(o=>{if(!o.isMesh||!o.material)return;let p=o;while(p){if(p===rider||p.name==='tbreal_blob')return;p=p.parent}(Array.isArray(o.material)?o.material:[o.material]).forEach(realSurface)})}
// rails, coping and poles: real metal that reflects the sky
try{metal.metalness=.9;metal.roughness=.3;metal.color.multiplyScalar(1.25);metal.needsUpdate=true}catch(e){}

const _rlRender=renderer.render;renderer.render=function(s,c){if(c!==camera||!RL.on)return _rlRender.call(this,s,c);
 let save=null;try{realScan(performance.now());blobTick();save=realPose()}catch(e){save=null}
 try{return _rlRender.call(this,s,c)}finally{try{realUnpose(save)}catch(e){}}};
TBX.real=RL;
