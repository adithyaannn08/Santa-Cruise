import * as T from 'three';
import { CONFIG as C, surface } from './config.js';
import { makeGift } from './models.js';
import { chimneySmokeColor } from './chimney-color.js';
export function createEffects(scene,camera,container,onDrop) {
  const flights=[], bursts=[];
  const gifts=Array.from({length:12},()=>{const o=makeGift();scene.add(o);o.visible=false;return o;});
  const segments=18, trails=gifts.map(()=>{
    const geo=new T.BufferGeometry(),positions=new Float32Array((segments+1)*6);
    const colors=new Float32Array((segments+1)*6),indices=[];
    geo.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color',new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage));
    for(let i=0;i<segments;i++){const n=i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
    geo.setIndex(indices);
    const ribbon=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
      opacity:.95,side:T.DoubleSide,depthWrite:false,toneMapped:false}));
    ribbon.frustumCulled=false;ribbon.renderOrder=32;ribbon.visible=false;scene.add(ribbon);
    const beads=new T.InstancedMesh(new T.SphereGeometry(1,8,6),
      new T.MeshBasicMaterial({toneMapped:false}),segments);
    beads.frustumCulled=false;beads.renderOrder=33;beads.visible=false;scene.add(beads);
    return {ribbon,beads};
  });
  const start=new T.Vector3(0,47,.5),center=new T.Vector3(),ahead=new T.Vector3();
  const tangent=new T.Vector3(),view=new T.Vector3(),side=new T.Vector3(),color=new T.Color();
  const beadMatrix=new T.Matrix4();
  function pathPoint(out,end,t){
    out.copy(start).lerp(end,t);out.y+=Math.sin(t*Math.PI)*2.1;return out;
  }
  function updateTrail(f,t){
    const {ribbon,beads}=f.trail,geo=ribbon.geometry,pos=geo.attributes.position,col=geo.attributes.color;
    ribbon.visible=beads.visible=t>0;chimneySmokeColor(f.lane,color);
    for(let j=0;j<segments;j++){
      const u=(j+1)/segments,at=Math.max(0,t-.28*(1-u));
      pathPoint(center,f.end,at);
      const r=.075*u;
      beadMatrix.makeScale(r,r,r);beadMatrix.setPosition(center);
      beads.setMatrixAt(j,beadMatrix);beads.setColorAt(j,color);
    }
    beads.instanceMatrix.needsUpdate=true;beads.instanceColor.needsUpdate=true;
    for(let j=0;j<=segments;j++){
      const u=j/segments,at=Math.max(0,t-.28*(1-u));
      pathPoint(center,f.end,at);pathPoint(ahead,f.end,Math.min(1,at+.001));
      tangent.subVectors(ahead,center).normalize();view.subVectors(camera.position,center).normalize();
      side.crossVectors(tangent,view).normalize().multiplyScalar(.11*u);
      pos.setXYZ(j*2,center.x-side.x,center.y-side.y,center.z-side.z);
      pos.setXYZ(j*2+1,center.x+side.x,center.y+side.y,center.z+side.z);
      const strength=Math.sqrt(u);
      for(let k=0;k<2;k++)col.setXYZ(j*2+k,color.r*strength,color.g*strength,color.b*strength);
    }
    pos.needsUpdate=true;col.needsUpdate=true;
  }
  const sparks=Array.from({length:8},()=>{
    const geo=new T.BufferGeometry(), a=new Float32Array(32*3);
    geo.setAttribute('position',new T.BufferAttribute(a,3));
    const p=new T.Points(geo,new T.PointsMaterial({color:0xffda7a,size:.14,transparent:true,depthWrite:false}));
    scene.add(p);p.visible=false;
    return {p,a,vel:Array.from({length:32},()=>new T.Vector3(Math.random()-.5,Math.random(),Math.random()-.5).multiplyScalar(4))};
  });
  function target(lane) {
    const p=new T.Vector3(...surface(C.lanes[lane],0));
    const normal=p.clone().normalize();normal.x*=C.worldFlatten;normal.z*=C.worldFlatten;normal.normalize();
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal);
    p.y=C.radius+(p.y-C.radius)*C.worldFlatten;
    return p.add(new T.Vector3(...C.house.chimneyOffset).applyQuaternion(q));
  }
  function hit(lane,kind) {
    const end=target(lane), gift=gifts.find(g=>!g.visible);
    if(gift){gift.visible=true;flights.push({gift,trail:trails[gifts.indexOf(gift)],end,lane,age:0});}
    const label=document.createElement('div');label.className='hit-label';label.textContent=kind;
    container.appendChild(label);bursts.push({label,point:end,age:0});
  }
  function miss(lane,lines) {
    const b=document.createElement('div');b.className='miss-bubble '+(lane<2?'left':'right');
    b.textContent=lines[Math.floor(Math.random()*lines.length)];container.appendChild(b);
    setTimeout(()=>b.remove(),1200);
    const all=container.querySelectorAll('.miss-bubble'); if(all.length>2) all[0].remove();
  }
  function update(dt) {
    for(let i=flights.length-1;i>=0;i--){
      const f=flights[i];f.age+=dt;const t=Math.min(1,f.age/.35);
      pathPoint(f.gift.position,f.end,t);updateTrail(f,t);
      f.gift.rotation.set(t*5,t*7,0);
      if(t===1){
        f.gift.visible=false;f.trail.ribbon.visible=f.trail.beads.visible=false;flights.splice(i,1);onDrop?.(f.lane);
        const s=sparks.find(s=>!s.p.visible);
        if(s){s.p.visible=true;s.age=0;s.origin=f.end.clone();s.p.material.opacity=1;}
      }
    }
    for(const s of sparks) if(s.p.visible){
      s.age+=dt; if(s.age>.65){s.p.visible=false;continue;}
      for(let i=0;i<32;i++){
        const v=s.vel[i];s.a[i*3]=s.origin.x+v.x*s.age;s.a[i*3+1]=s.origin.y+v.y*s.age-2*s.age*s.age;s.a[i*3+2]=s.origin.z+v.z*s.age;
      }
      s.p.geometry.attributes.position.needsUpdate=true;s.p.material.opacity=1-s.age/.65;
    }
    for(let i=bursts.length-1;i>=0;i--){
      const b=bursts[i];b.age+=dt;
      if(b.age>.8){b.label.remove();bursts.splice(i,1);continue;}
      const p=b.point.clone().project(camera);
      b.label.style.left=(p.x*.5+.5)*100+'%';b.label.style.top=(-p.y*.5+.5)*100-b.age*5+'%';
      b.label.style.opacity=String(1-b.age/.8);
    }
  }
  return {hit,miss,update};
}
