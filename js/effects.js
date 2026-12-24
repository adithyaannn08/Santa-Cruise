import * as T from 'three';
import { CONFIG as C, surface } from './config.js';
import { makeGift } from './models.js';
export function createEffects(scene,camera,container) {
  const flights=[], bursts=[];
  const gifts=Array.from({length:12},()=>{const o=makeGift();scene.add(o);o.visible=false;return o;});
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
    if(gift){gift.visible=true;flights.push({gift,end,age:0});}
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
      f.gift.position.set(0,47.0,.5).lerp(f.end,t);f.gift.position.y+=Math.sin(t*Math.PI)*2.1;
      f.gift.rotation.set(t*5,t*7,0);
      if(t===1){
        f.gift.visible=false;flights.splice(i,1);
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
