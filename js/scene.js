import * as T from 'three';
import { createClouds } from './clouds.js';
import { REFILL_SECONDS, courierFlight } from './courier.js';
import { CONFIG as C, surface } from './config.js';
import { chimneySmokeColor } from './chimney-color.js';
import { mesh, block, makeGift } from './models.js';
const sphere=new T.SphereGeometry(1,12,10), cone=new T.ConeGeometry(1,1,9);
const matCache=new Map();
function material(c,e=0) {
  const k=c+':'+e;
  if(!matCache.has(k)) matCache.set(k,new T.MeshStandardMaterial({color:c,emissive:e,roughness:.78}));
  return matCache.get(k);
}
function shape(geo,c,x,y,z,a,b,d,e=0) {
  const o=new T.Mesh(geo,material(c,e)); o.position.set(x,y,z); o.scale.set(a,b,d); return o;
}
function ball(c,x,y,z,a,b,d,e=0){return shape(sphere,c,x,y,z,a,b,d,e);}
function rod(a,b,r,c,em=0) {
  const v=new T.Vector3().subVectors(b,a);
  const o=shape(new T.CylinderGeometry(r*.65,r,1,6),c,0,0,0,1,v.length(),1,em);
  o.position.copy(a).addScaledVector(v,.5); o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()); return o;
}
const V=(x,y,z)=>new T.Vector3(x,y,z);
function santa() {
  const g=new T.Group(), red=0xb92330, white=0xffefdb, skin=0xf2b18b, dark=0x32223a;
  g.add(ball(red,0,.59,.13,.39,.48,.3),ball(dark,0,.34,.12,.4,.1,.31));
  g.add(ball(skin,0,1.13,.04,.26,.28,.24),ball(white,0,1.0,-.13,.27,.24,.2));
  g.add(ball(white,0,1.31,.04,.3,.09,.29));
  const hat=shape(cone,red,.04,1.49,.07,.27,.37,.27); hat.rotation.z=-.25; g.add(hat,ball(white,.09,1.66,.07,.09,.09,.09));
  for(const s of [-1,1]) {
    g.add(rod(V(s*.3,.82,.1),V(s*.46,.52,-.23),.12,red),ball(white,s*.46,.52,-.23,.11,.11,.11));
    g.add(rod(V(s*.19,.32,.1),V(s*.19,.23,-.4),.13,red),ball(dark,s*.19,.18,-.43,.13,.13,.22));
  }
  return g;
}
function deer() {
  const g=new T.Group(), brown=0x9e5937, cream=0xf1c88e, horn=0xc78d55;
  g.add(ball(brown,0,.85,0,.28,.34,.64),ball(cream,0,.91,.53,.17,.18,.22));
  g.add(rod(V(0,.95,-.39),V(0,1.35,-.55),.18,brown));
  g.add(ball(brown,0,1.39,-.64,.2,.24,.29),ball(cream,0,1.32,-.87,.15,.13,.2));
  for(const s of [-1,1]) {
    g.add(ball(brown,s*.24,1.47,-.58,.16,.08,.09));
    const p=V(s*.12,1.55,-.55), q=V(s*.3,1.91,-.48), r=V(s*.39,2.12,-.58);
    g.add(rod(p,q,.055,horn),rod(q,r,.04,horn),rod(q,V(s*.53,2.01,-.42),.035,horn));
    for(const z of [-.36,.37]) {
      const leg=new T.Group(); leg.position.set(s*.17,.7,z);
      leg.add(rod(V(0,0,0),V(0,-.42,.06),.07,brown),rod(V(0,-.42,.06),V(0,-.7,-.03),.045,brown),
        ball(0x382737,0,-.7,-.05,.065,.08,.1));
      leg.userData.leg=true; g.add(leg);
    }
  }
  return g;
}
function rng(seed) {return ()=>{seed=(seed*1664525+1013904223)>>>0; return seed/4294967296;};}
export function createScene(container,models) {
  const random=rng(3319), scene=new T.Scene(), camera=new T.PerspectiveCamera(53,1,.1,400);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,C.pixelRatio));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.10;
  container.appendChild(renderer.domElement);
  scene.add(new T.HemisphereLight(0xc6e5ff,0x6d78a4,1.4));
  const moonPosition=new T.Vector3(-25,48,-95);
  const moonLight=new T.DirectionalLight(0xbdd8ff,2.6);
  moonLight.position.copy(moonPosition);
  moonLight.target.position.set(0,40,-8);
  scene.add(moonLight,moonLight.target);
  moonLight.castShadow=true;
  // DirectionalLight supplies a DirectionalLightShadow by default.
  const moonShadow=moonLight.shadow;
  moonShadow.mapSize.set(2048,2048);
  Object.assign(moonShadow.camera,{left:-32,right:32,top:26,bottom:-26,near:1,far:210});
  moonShadow.camera.updateProjectionMatrix();
  moonShadow.normalBias=.045;moonShadow.bias=-.00015;moonShadow.radius=2;
  const warm=new T.DirectionalLight(0xffb96e,.65);warm.position.set(15,50,25);scene.add(warm);
  function shadowModel(root){
    root.traverse(o=>{
      if(!o.isMesh)return;
      const mats=Array.isArray(o.material)?o.material:[o.material];
      if(mats.some(m=>m.transparent))return;
      o.castShadow=true;o.receiveShadow=true;
    });
    return root;
  }
  const skyLoader=new T.TextureLoader();
  const curtainMap=skyLoader.load(new URL('../textures/aurora-curtain.png',import.meta.url).href);
  const variationMap=skyLoader.load(new URL('../textures/aurora-variation.png',import.meta.url).href);
  variationMap.wrapS=variationMap.wrapT=T.RepeatWrapping;
  const sky=new T.Mesh(new T.SphereGeometry(230,32,20),new T.ShaderMaterial({
    side:T.BackSide, uniforms:{time:{value:0},curtain:{value:curtainMap},variation:{value:variationMap}},
    vertexShader:'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`varying vec3 p; uniform float time; uniform sampler2D curtain; uniform sampler2D variation;
    float mirrorRepeat(float x){return 1.0-abs(mod(x,2.0)-1.0);}
    float auroraLight(vec3 c){return max(0.0,c.g-max(c.r,c.b)*.88-.045);}
    void main(){
      vec3 d=normalize(p); float h=d.y+.26;
      vec3 col=mix(vec3(.035,.095,.19),vec3(.006,.012,.047),smoothstep(-.12,.38,h));
      float az=atan(d.x,-d.z), elev=d.y+.09;
      float drift=sin(az*4.2+time*.19)*.07+sin(az*9.1-time*.13)*.025;
      float v=(elev+.085)*2.05+drift;
      float base=-.065+.028*sin(az*5.4+time*.19)+.014*sin(az*12.0-time*.12);
      float envelope=smoothstep(base,base+.075,elev)*(1.0-smoothstep(.37,.62,elev));
      float rays=.76+.17*sin(az*145.0+2.0*sin(az*24.0+time*.2))+.07*sin(az*310.0-time*.3);
      vec3 a=texture2D(curtain,vec2(mirrorRepeat(az*.88+time*.012+.42),clamp(v,0.0,1.0))).rgb;
      vec3 b=texture2D(curtain,vec2(mirrorRepeat(az*.65-time*.009+1.17),clamp(v*.83+.15,0.0,1.0))).rgb;
      vec3 grain=texture2D(variation,vec2(az*.23+time*.003,elev*.65+.4)).rgb;
      float primary=auroraLight(a)*envelope*rays;
      float secondary=auroraLight(b)*envelope*rays*smoothstep(.01,.26,elev);
      vec3 green=mix(vec3(.025,.64,.26),vec3(.035,.40,.62),grain.r);
      col+=green*primary*1.55;
      col+=mix(vec3(.19,.055,.47),vec3(.48,.10,.38),grain.g)*secondary*1.4;
      gl_FragColor=vec4(col,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  scene.add(sky);
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=64;
  const glowCtx=glowCanvas.getContext('2d'), grad=glowCtx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.25,'rgba(255,255,255,.85)');
  grad.addColorStop(1,'rgba(255,255,255,0)');glowCtx.fillStyle=grad;glowCtx.fillRect(0,0,64,64);
  const glowMap=new T.CanvasTexture(glowCanvas);
  const starsGeo=new T.BufferGeometry(), starPos=[];
  for(let i=0;i<2600;i++){
    const a=random()*Math.PI*2,y=random()*1.3-.25,r=180, k=Math.sqrt(Math.max(0,1-y*y));
    starPos.push(r*k*Math.cos(a),r*y,r*k*Math.sin(a));
  }
  starsGeo.setAttribute('position',new T.Float32BufferAttribute(starPos,3));
  const stars=new T.Points(starsGeo,new T.PointsMaterial({color:0xdceeff,size:.22,transparent:true,opacity:.9,sizeAttenuation:true,depthWrite:false}));
  scene.add(stars);
  // The supplied moon is a transparent billboard facing the camera.
  const moonMap=skyLoader.load(new URL('../textures/moon.png',import.meta.url).href);
  moonMap.colorSpace=T.SRGBColorSpace;
  const moon=new T.Sprite(new T.SpriteMaterial({map:moonMap,transparent:true,depthWrite:false,toneMapped:false}));
  moon.position.copy(moonPosition);moon.scale.set(11,11,1);scene.add(moon);
  const moonHalo=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0x99caff,transparent:true,
    opacity:.30,blending:T.AdditiveBlending,depthWrite:false}));
  moonHalo.position.copy(moon.position);moonHalo.scale.set(23,23,1);scene.add(moonHalo);
  const clouds=createClouds(scene,moonPosition,moonLight);
  const flatten=C.worldFlatten;
  const terrainFrame=new T.Group();terrainFrame.scale.y=flatten;
  terrainFrame.position.y=C.radius*(1-flatten);scene.add(terrainFrame);
  const world=new T.Group();terrainFrame.add(world);
  let groundGeo=new T.SphereGeometry(C.radius,192,112);
  const pos=groundGeo.attributes.position, colors=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const n=Math.sin(x*.36+z*.21)*Math.cos(z*.31-y*.19)*.10;
    const f=1+n/C.radius; pos.setXYZ(i,x*f,y*f,z*f);
    const c=new T.Color().setHSL(.59,.26,.78+.035*Math.sin(x*.7)*Math.cos(z*.7));
    colors.push(c.r,c.g,c.b);
  }
  groundGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3)); groundGeo.computeVertexNormals();
  // Cylindrical UVs around the flight axis keep snow detail even at the top
  // of the globe. Split the seam per triangle before tiling the maps.
  groundGeo=groundGeo.toNonIndexed();
  const snowPosAttr=groundGeo.attributes.position;
  const snowUV=new Float32Array(snowPosAttr.count*2);
  for(let i=0;i<snowPosAttr.count;i+=3){
    const angles=[0,1,2].map(j=>Math.atan2(-snowPosAttr.getZ(i+j),snowPosAttr.getY(i+j))/(Math.PI*2)+.5);
    for(let j=1;j<3;j++){
      if(angles[j]-angles[0]>.5)angles[j]-=1;
      if(angles[j]-angles[0]<-.5)angles[j]+=1;
    }
    for(let j=0;j<3;j++){
      snowUV[(i+j)*2]=snowPosAttr.getX(i+j)/(2*C.radius)+.5;
      snowUV[(i+j)*2+1]=angles[j];
    }
  }
  groundGeo.setAttribute('uv',new T.BufferAttribute(snowUV,2));
  // The supplied snow maps share UVs and tiling. Only the color map uses sRGB.
  const textureLoader=new T.TextureLoader();
  const snowGround=new T.MeshStandardMaterial({
    vertexColors:true,normalScale:new T.Vector2(.7,.7),roughness:1,
    aoMapIntensity:.65,displacementScale:.06,displacementBias:-.03
  });
  // Keep the vertex-colored snow visible while each optional map downloads.
  // An unloaded texture can otherwise make the entire planet render black.
  for(const [file,slot,srgb] of [
    ['snow-color.jpg','map',true],['snow-normal.jpg','normalMap',false],
    ['snow-roughness.jpg','roughnessMap',false],['snow-ao.jpg','aoMap',false],
    ['snow-height.png','displacementMap',false]
  ]){
    textureLoader.load(new URL('../textures/'+file,import.meta.url).href,tex=>{
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(10,32);
      tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      tex.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
      snowGround[slot]=tex;snowGround.needsUpdate=true;
    },undefined,()=>{});
  }
  const terrain=new T.Mesh(groundGeo,snowGround);terrain.receiveShadow=true;world.add(terrain);
  const up=V(0,1,0);
  function orient(obj,p,theta=0) {
    obj.position.copy(p); obj.quaternion.setFromUnitVectors(up,p.clone().normalize());
    obj.rotateY(theta);
  }
  const forest=new T.Group();world.add(forest);
  function plantTrees(treeModels){
  for(const child of [...forest.children]){forest.remove(child);child.dispose?.();}
  const dummy=new T.Object3D();
  if(treeModels.length){
    const sectors=new Map();
    for(let i=0;i<340;i++){
      const side=random()<.5?-1:1;
      const phi=side*(.44+random()*.93), theta=(random()-.5)*Math.PI*2;
      const p=new T.Vector3(...surface(phi,theta,C.radius-.04));
      const q=new T.Quaternion().setFromUnitVectors(up,p.clone().normalize());
      q.multiply(new T.Quaternion().setFromAxisAngle(up,random()*Math.PI*2));
      const type=Math.floor(random()*treeModels.length), sector=Math.floor((theta+Math.PI)/(Math.PI/6));
      const key=type+':'+sector;
      if(!sectors.has(key))sectors.set(key,{type,matrices:[]});
      dummy.position.copy(p);dummy.quaternion.copy(q);
      const scale=.55+random()*.72;
      dummy.scale.set(scale,scale/flatten,scale);dummy.updateMatrix();
      sectors.get(key).matrices.push(dummy.matrix.clone());
    }
    // Plant trees in the gaps between delivery lanes around the entire globe.
    // These instances share the terrain rotation, including behind the camera.
    for(const phi of [-.42,-.21,0,.21,.42])for(let i=0;i<40;i++){
      const theta=-Math.PI+(i+.15+random()*.55)*Math.PI*2/40;
      const p=new T.Vector3(...surface(phi+(random()-.5)*.025,theta,C.radius-.04));
      const type=Math.floor(random()*treeModels.length);
      const sector=Math.floor((theta+Math.PI)/(Math.PI/6));
      const key=type+':'+sector;
      if(!sectors.has(key))sectors.set(key,{type,matrices:[]});
      dummy.position.copy(p);
      dummy.quaternion.setFromUnitVectors(up,p.clone().normalize());
      dummy.rotateY(random()*Math.PI*2);
      const scale=.46+random()*.35;
      dummy.scale.set(scale,scale/flatten,scale);dummy.updateMatrix();
      sectors.get(key).matrices.push(dummy.matrix.clone());
    }
    for(const {type,matrices} of sectors.values()){
      treeModels[type].traverse(part=>{
        if(!part.isMesh)return;
        const inst=new T.InstancedMesh(part.geometry,part.material,matrices.length);
        matrices.forEach((m,i)=>inst.setMatrixAt(i,m));
        inst.castShadow=true;inst.receiveShadow=true;
        inst.computeBoundingSphere();forest.add(inst);
      });
    }
  } else {
    const trees=new T.InstancedMesh(cone,material(0x386e58),180);
    for(let i=0;i<180;i++){
      const phi=(random()<.5?-1:1)*(.44+random()*.9), theta=(random()-.5)*6;
      const p=new T.Vector3(...surface(phi,theta,C.radius));
      dummy.position.copy(p).addScaledVector(p.clone().normalize(),.8);
      dummy.quaternion.setFromUnitVectors(up,p.clone().normalize());dummy.scale.set(.65,1.8,.65);
      dummy.updateMatrix();trees.setMatrixAt(i,dummy.matrix);
    }
    trees.castShadow=true;trees.receiveShadow=true;forest.add(trees);
  }
  }
  plantTrees(models.trees);
  const cloudCanvas=document.createElement('canvas');cloudCanvas.width=cloudCanvas.height=128;
  const cloudCtx=cloudCanvas.getContext('2d'), pixels=cloudCtx.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const nx=(x-63.5)/63.5,ny=(y-63.5)/63.5,r=Math.hypot(nx,ny);
    const noise=.5+.19*Math.sin(x*.19+Math.sin(y*.13)*2)*Math.cos(y*.17)
      +.15*Math.sin(x*.37+y*.29)+.1*Math.cos(x*.71-y*.53);
    const a=Math.max(0,1-r*r)*Math.max(0,noise)*1.6;
    const i=(y*128+x)*4;pixels.data.set([255,255,255,Math.min(255,a*255)],i);
  }
  cloudCtx.putImageData(pixels,0,0);
  const cloudMap=new T.CanvasTexture(cloudCanvas);
  const deliveryLight=new T.PointLight(0xffffff,0,9,2);scene.add(deliveryLight);
  const pool=[];
  function houseEntry(lane) {
    const g=new T.Group();
    let houseModel=shadowModel(models.houses[lane].clone(true));
    g.add(houseModel);
    const smokeGeo=new T.BufferGeometry(), arr=new Float32Array(32*3);
    smokeGeo.setAttribute('position',new T.BufferAttribute(arr,3));
    const smoke=new T.Points(smokeGeo,new T.PointsMaterial({color:chimneySmokeColor(lane),map:cloudMap,size:1.0,transparent:true,opacity:.82,depthWrite:false}));
    smoke.renderOrder=30;g.add(smoke);
    const halo=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:C.colors[lane],
      transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false}));
    halo.position.fromArray(C.house.chimneyOffset);halo.scale.set(2.3,2.3,1);g.add(halo);
    const aura=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:C.colors[lane],
      transparent:true,opacity:.34,blending:T.AdditiveBlending,depthWrite:false}));
    aura.position.set(0,1.45,-1.4);aura.scale.set(6,5,1);g.add(aura);
    const poolLight=new T.Mesh(new T.PlaneGeometry(6,6),new T.MeshBasicMaterial({
      map:glowMap,color:C.colors[lane],transparent:true,opacity:.42,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
    poolLight.rotation.x=-Math.PI/2;poolLight.position.y=.07;g.add(poolLight);
    // Each pooled house owns its opacity so one receding house cannot fade another.
    const fadeMaterials=[], copies=new Map();
    function ownMaterial(mat){
      if(!copies.has(mat)){
        const copy=mat.clone();
        copies.set(mat,copy);
        fadeMaterials.push({mat:copy,opacity:mat.opacity,transparent:mat.transparent,depthWrite:mat.depthWrite});
      }
      return copies.get(mat);
    }
    g.traverse(o=>{
      if(!o.material)return;
      o.material=Array.isArray(o.material)?o.material.map(ownMaterial):ownMaterial(o.material);
    });
    function replaceHouse(source,alpha){
      const oldMaterials=new Set();
      houseModel.traverse(o=>{
        if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])oldMaterials.add(m);
      });
      g.remove(houseModel);
      for(let i=fadeMaterials.length-1;i>=0;i--){
        if(oldMaterials.has(fadeMaterials[i].mat))fadeMaterials.splice(i,1);
      }
      for(const [original,copy] of copies)if(oldMaterials.has(copy)){copies.delete(original);copy.dispose();}
      houseModel=shadowModel(source.clone(true));
      houseModel.traverse(o=>{
        if(o.material)o.material=Array.isArray(o.material)?o.material.map(ownMaterial):ownMaterial(o.material);
      });
      for(const f of fadeMaterials){
        f.mat.opacity=f.opacity*alpha;f.mat.transparent=f.transparent||alpha<1;
        f.mat.depthWrite=alpha===1?f.depthWrite:false;f.mat.needsUpdate=true;
      }
      g.add(houseModel);
    }
    scene.add(g);g.visible=false;
    return {g,smoke,lane,id:-1,fadeMaterials,replaceHouse,alpha:1,spawnTime:0};
  }
  for(let lane=0;lane<4;lane++) for(let i=0;i<5;i++) pool.push(houseEntry(lane));
  const strikeRings=C.lanes.map((phi,lane)=>{
    const p=new T.Vector3(...surface(phi,0));
    const normal=p.clone().normalize();normal.x*=flatten;normal.z*=flatten;normal.normalize();
    p.y=C.radius+(p.y-C.radius)*flatten;
    const ring=new T.Mesh(new T.RingGeometry(.72,.88,48),new T.MeshBasicMaterial({
      color:C.colors[lane],transparent:true,opacity:1,toneMapped:false,side:T.DoubleSide,depthWrite:false}));
    ring.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal);
    ring.position.copy(p).addScaledVector(normal,.13);scene.add(ring);
    return ring;
  });
  const sleigh=new T.Group(); scene.add(sleigh);
  let sleighModel=shadowModel(models.sleigh.clone(true)); sleigh.add(sleighModel);
  const s=shadowModel(santa()); s.position.set(0,1.1,-.28); sleigh.add(s); sleigh.scale.setScalar(.72);
  sleigh.position.set(0,46.2,1.1);
  const gifts=[];
  for(let i=0;i<12;i++){
    const gift=makeGift([0xe34140,0x2aa671,0x427cdb,0xb74cb0][i%4]);
    gift.position.set((i%3-1)*.35,.98+Math.floor(i/6)*.32,.35+(Math.floor(i/3)%2)*.34);
    sleigh.add(shadowModel(gift)); gifts.push(gift);
  }
  const team=[];
  for(let row=0;row<2;row++) for(const side of [-1,1]) {
    const d=deer(); d.scale.setScalar(.43); d.position.set(side*(1.05+row*.16),46.1-row*.2,-3.8-row*2.0);
    scene.add(shadowModel(d)); team.push(d);
    scene.add(rod(V(side*.20,46.5,.3),V(side*(1.05+row*.16),46.7,-3.8-row*2.0),.023,0xffc45c,0x70430d));
  }
  const courier=new T.Group();scene.add(courier);courier.visible=false;
  let elfVisual=new T.Group();courier.add(elfVisual);
  if(models.elf)elfVisual.add(models.elf.clone(true));
  else {
    elfVisual.add(ball(0x26824c,0,.64,0,.32,.45,.23),ball(0xf5b28c,0,1.13,.03,.25,.27,.23));
    elfVisual.add(shape(cone,0x28864c,0,1.43,0,.26,.37,.26),ball(0xffe0ab,0,1.63,0,.08,.08,.08));
    for(const side of [-1,1])elfVisual.add(rod(V(side*.13,.42,0),V(side*.15,.07,.04),.11,0x74452b));
  }
  // Jetpack and paired exhaust emitters travel with the courier.
  courier.add(block(0x71482d,0,.69,-.23,.43,.53,.23));
  const flames=[];
  for(const side of [-1,1]){
    const tank=shape(new T.CylinderGeometry(1,1,1,10),0xd49a42,side*.22,.63,-.27,.10,.46,.10);
    courier.add(tank);
    const flame=shape(cone,0xff68df,side*.22,.30,-.27,.075,.35,.075,0xff36b4);
    flame.rotation.z=Math.PI;courier.add(flame);flames.push(flame);
  }
  const jetGeo=new T.BufferGeometry(),jetPos=new Float32Array(80*3),jetColors=[];
  const jetSeeds=Array.from({length:80},(_,i)=>{
    const c=new T.Color([0x36f5ff,0xff48cb,0xffb94d][i%3]);jetColors.push(c.r,c.g,c.b);
    return [random(),random()-.5,random()-.5];
  });
  jetGeo.setAttribute('position',new T.BufferAttribute(jetPos,3));
  jetGeo.setAttribute('color',new T.Float32BufferAttribute(jetColors,3));
  const jet=new T.Points(jetGeo,new T.PointsMaterial({map:glowMap,vertexColors:true,
    size:.18,transparent:true,opacity:1,blending:T.AdditiveBlending,depthWrite:false}));
  courier.add(jet);
  // Small glowing notes mark the elf's singing throughout the delivery.
  const noteCanvas=document.createElement('canvas');noteCanvas.width=noteCanvas.height=64;
  const noteCtx=noteCanvas.getContext('2d');
  noteCtx.fillStyle='#fff2b4';noteCtx.font='bold 46px sans-serif';
  noteCtx.textAlign='center';noteCtx.textBaseline='middle';noteCtx.fillText('♪',32,34);
  const noteMap=new T.CanvasTexture(noteCanvas);noteMap.colorSpace=T.SRGBColorSpace;
  const songNotes=Array.from({length:8},()=>{
    const note=new T.Sprite(new T.SpriteMaterial({map:noteMap,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,toneMapped:false}));
    note.renderOrder=31;courier.add(note);return note;
  });
  const crate=new T.Group(); crate.add(block(0x9d632e,0,0,0,.8,.8,.8));
  const sign=document.createElement('canvas');sign.width=256;sign.height=128;
  const ctx=sign.getContext('2d');ctx.fillStyle='#eac580';ctx.fillRect(0,0,256,128);
  ctx.fillStyle='#4c3021';ctx.font='bold 29px sans-serif';ctx.textAlign='center';
  ctx.fillText('NORTH POLE',128,53);ctx.fillText('REFILL',128,91);
  const label=new T.CanvasTexture(sign);label.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(new T.PlaneGeometry(.65,.34),new T.MeshBasicMaterial({map:label}));
  face.position.z=.406;crate.add(face);
  crate.add(block(0xf0bb53,0,0,0,.83,.075,.83));
  crate.add(block(0xc08a43,-.45,.05,0,.37,.50,.5),block(0xc08a43,.45,.05,0,.37,.50,.5));
  shadowModel(courier);shadowModel(crate);
  const carryPosition=new T.Vector3(0,.88,.76),handoffPosition=new T.Vector3(0,47.25,.9);
  const releasePosition=new T.Vector3(),releaseRotation=new T.Quaternion(),handoffRotation=new T.Quaternion();
  courier.add(crate);crate.position.copy(carryPosition);crate.scale.setScalar(.60);crate.visible=false;
  const snowGeo2=new T.BufferGeometry(), snowPos=new Float32Array(900*3), snowBase=[];
  for(let i=0;i<900;i++){const p=[(random()-.5)*65,39+random()*22,18-random()*65]; snowBase.push(p); snowPos.set(p,i*3);}
  snowGeo2.setAttribute('position',new T.BufferAttribute(snowPos,3));
  const snow=new T.Points(snowGeo2,new T.PointsMaterial({color:0xe4f5ff,map:glowMap,size:.12,transparent:true,opacity:.85,depthWrite:false}));
  snow.renderOrder=30;scene.add(snow);
  const trailGeo=new T.BufferGeometry(), trailPos=new Float32Array(140*3);
  trailGeo.setAttribute('position',new T.BufferAttribute(trailPos,3));
  const trail=new T.Points(trailGeo,new T.PointsMaterial({color:0xffcd67,map:glowMap,size:.19,transparent:true,opacity:.88,depthWrite:false}));
  scene.add(trail);
  const trailSeeds=Array.from({length:140},()=>[random(),random(),random()]);
  let yaw=0,tilt=0,zoom=1,drag=null;
  const canvas=renderer.domElement;
  canvas.style.touchAction='none';
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag)return;
    yaw=Math.max(-1.55,Math.min(1.55,yaw+(e.clientX-drag.x)*.006));
    tilt=Math.max(-3,Math.min(4,tilt+(e.clientY-drag.y)*.025));
    drag={x:e.clientX,y:e.clientY};
  });
  const endDrag=()=>{drag=null;};
  canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();zoom=Math.max(.78,Math.min(1.45,zoom+e.deltaY*.001));
  },{passive:false});
  function positionCamera(){
    const z=13.5*zoom, x=0;
    camera.position.set(x*Math.cos(yaw)+z*Math.sin(yaw),50.5+tilt,z*Math.cos(yaw)-x*Math.sin(yaw));
    camera.lookAt(0,41.3,-7.5);
  }
  function resize(){
    const w=container.clientWidth,h=container.clientHeight; camera.aspect=w/h;
    camera.fov=camera.aspect<1.5?64:58; camera.updateProjectionMatrix(); renderer.setSize(w,h);
  }
  addEventListener('resize',resize); resize();
  function update(flightDistance,ammo,wobble,time,refill=0) {
    positionCamera();
    world.rotation.x=flightDistance*C.radiansPerBeat;
    courier.visible=refill>0;
    crate.visible=refill>0;
    if(courier.visible){
      const progress=1-refill/REFILL_SECONDS;
      const flight=courierFlight(progress);
      courier.position.set(flight.x,flight.y,flight.z);
      // Turn the complete elf assembly around from the previous orientation.
      const viewerYaw=Math.atan2(camera.position.x-flight.x,camera.position.z-flight.z);
      const turnT=Math.max(0,Math.min(1,(progress-.48)/.14));
      const turn=turnT*turnT*(3-2*turnT);
      const yawDelta=Math.atan2(Math.sin(flight.yaw-viewerYaw),Math.cos(flight.yaw-viewerYaw));
      courier.rotation.y=viewerYaw+yawDelta*turn+Math.PI;
      courier.rotation.z=Math.sin(time*7)*.035;
      // Keep the crate in the elf's local space until the handoff begins.
      if(progress<.40){
        if(crate.parent!==courier)courier.add(crate);
        crate.position.copy(carryPosition);crate.quaternion.identity();
      } else {
        if(crate.parent===courier){
          courier.updateMatrixWorld(true);
          scene.attach(crate);
          releasePosition.copy(crate.position);releaseRotation.copy(crate.quaternion);
        }
        const handoff=flight.drop;
        crate.position.copy(releasePosition).lerp(handoffPosition,handoff);
        crate.position.y+=Math.sin(Math.PI*handoff)*.35;
        crate.quaternion.copy(releaseRotation).slerp(handoffRotation,handoff);
      }
      songNotes.forEach((note,i)=>{
        const f=(time*.62+i/8)%1,side=i%2?1:-1;
        note.position.set(side*(.24+f*.38),1.12+f*.86,-.28+f*.53);
        note.scale.setScalar(.17+f*.11);
        note.material.opacity=Math.sin(Math.PI*f)*.9;
      });
      flames.forEach((f,i)=>{f.scale.y=.35*(.85+.2*Math.sin(time*35+i));});
      jetSeeds.forEach(([a,b,c],i)=>{
        const f=(a+time*1.9)%1,side=i%2?1:-1;
        jetPos.set([side*.22+b*f*.48,.2-f*.95,-.27-f*.72+c*f*.3],i*3);
      });
      jetGeo.attributes.position.needsUpdate=true;
    }
    sky.position.copy(camera.position); sky.material.uniforms.time.value=time;
    clouds.update(camera,time);
    stars.position.copy(camera.position);
    sleigh.position.y=46.2+Math.sin(time*2)*.065;
    sleigh.rotation.z=wobble?Math.sin(time*42)*wobble*.24:Math.sin(time*2)*.013;
    gifts.forEach((g,i)=>g.visible=i<Math.ceil(ammo/100*12));
    team.forEach((d,i)=>d.children.forEach(l=>{if(l.userData.leg) l.rotation.x=Math.sin(time*9+i*1.7)*.48;}));
    for(let i=0;i<900;i++){
      const p=snowBase[i]; snowPos[i*3]=p[0]+Math.sin(time*.55+i)*.55;
      snowPos[i*3+1]=39+((p[1]-39-time*(.45+(i%5)*.1))%22+22)%22;
    }
    snowGeo2.attributes.position.needsUpdate=true;
    trailSeeds.forEach(([a,b,c],i)=>{
      const f=(a+time*.45)%1, side=i%2?1:-1;
      trailPos.set([side*.5+(b-.5)*f*.65,46.25-f*.7+(c-.5)*.2,2.2+f*5],i*3);
    });
    trailGeo.attributes.position.needsUpdate=true;
    renderer.render(scene,camera);
  }
  function sync(flat,beat,time,housePositions,flightDistance) {
    const active=new Set(); let nearest=Infinity;
    strikeRings.forEach(r=>{r.material.opacity=.82;});
    for(let j=0;j<flat.length;j+=4){
      const [id,lane,target,status]=flat.slice(j,j+4);
      let e=pool.find(p=>p.id===id);
      if(!e) e=pool.find(p=>p.lane===lane&&!active.has(p)&&!flat.some((v,k)=>k%4===0&&v===p.id));
      if(!e) continue;
      if(e.id!==id){e.id=id;e.spawnTime=time;}
      active.add(e); e.g.visible=true;
      const distance=housePositions.get(id)-flightDistance;
      const theta=distance*C.radiansPerBeat, phi=C.lanes[lane];
      if(status===0){
        const ring=strikeRings[lane];
        ring.material.opacity=Math.max(ring.material.opacity,.82+.18*Math.exp(-Math.abs(target-beat)*2));
      }
      // Fade in from the horizon and fade out after passing the sleigh.
      const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
      const arrival=smooth((5.1-Math.max(distance,target-beat))/1.8)*smooth((time-e.spawnTime)/.7);
      const departure=1-smooth((Math.max(-distance,beat-target)-.65)/2.1);
      const alpha=arrival*departure;
      if(Math.abs(alpha-e.alpha)>.002 || (alpha===1 && e.alpha!==1)){
        for(const f of e.fadeMaterials){
          f.mat.opacity=f.opacity*alpha;
          const transparent=f.transparent||alpha<1;
          if(f.mat.transparent!==transparent){f.mat.transparent=transparent;f.mat.needsUpdate=true;}
          f.mat.depthWrite=alpha===1?f.depthWrite:false;
        }
        e.alpha=alpha;
      }
      e.g.visible=alpha>.005;
      const p=new T.Vector3(...surface(phi,theta));
      const normal=p.clone().normalize();normal.x*=flatten;normal.z*=flatten;normal.normalize();
      p.y=C.radius+(p.y-C.radius)*flatten;
      e.g.position.copy(p);e.g.quaternion.setFromUnitVectors(up,normal);
      if(status===0 && target-beat>=0 && target-beat<nearest){
        nearest=target-beat;deliveryLight.color.set(C.colors[lane]);deliveryLight.intensity=12*alpha;
        deliveryLight.position.copy(new T.Vector3(...C.house.chimneyOffset).applyQuaternion(e.g.quaternion).add(p));
      }
      const a=e.smoke.geometry.attributes.position;
      for(let n=0;n<32;n++){
        const f=(n/32+time*.15)%1, off=C.house.chimneyOffset;
        a.setXYZ(n,off[0]+f*f*1.15+Math.sin(n*4+time*1.3)*f*.48,off[1]+f*3.1,off[2]+Math.cos(n*3+time*.7)*f*.44);
      }
      a.needsUpdate=true;
    }
    if(nearest===Infinity)deliveryLight.intensity=0;
    for(const p of pool) if(!active.has(p)){p.g.visible=false;p.id=-1;}
  }
  positionCamera();
  function setModels(key,value){
    models[key]=value;
    if(key==='houses')for(const entry of pool)entry.replaceHouse(value[entry.lane],entry.alpha);
    else if(key==='trees')plantTrees(value);
    else if(key==='sleigh'){
      sleigh.remove(sleighModel);sleighModel=shadowModel(value.clone(true));sleigh.add(sleighModel);
    }else if(key==='elf'){
      courier.remove(elfVisual);elfVisual=shadowModel(value.clone(true));courier.add(elfVisual);
    }
  }
  return {scene,camera,renderer,update,sync,crate,setModels};
}



