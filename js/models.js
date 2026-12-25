import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG as C } from './config.js';
const box = new T.BoxGeometry(1,1,1);
function mesh(g,c,em=0) {
  return new T.Mesh(g,new T.MeshStandardMaterial({color:c,emissive:em,roughness:0.78}));
}
function block(c,x,y,z,dx,dy,dz,em=0) {
  const o=mesh(box,c,em); o.position.set(x,y,z); o.scale.set(dx,dy,dz); return o;
}
function normalize(root, spec) {
  const b=new T.Box3().setFromObject(root), size=b.getSize(new T.Vector3()), center=b.getCenter(new T.Vector3());
  const inner=new T.Group(); inner.add(root); inner.position.set(-center.x,-b.min.y,-center.z);
  const outer=new T.Group(); outer.add(inner); outer.scale.setScalar(spec.size/Math.max(size.x,size.y,size.z)*spec.scale);
  outer.rotation.y=spec.rotationOffset; outer.position.fromArray(spec.positionOffset); return outer;
}
function batchStatic(root) {
  root.updateMatrixWorld(true);
  const groups=new Map(), names=new Set();
  root.traverse(o=>{
    if(o.name)names.add(o.name);
    if(!o.isMesh || Array.isArray(o.material)) return;
    if(o.material.name)names.add(o.material.name);
    let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for(const key of Object.keys(g.attributes)) if(!['position','normal','uv'].includes(key))g.deleteAttribute(key);
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    const chimney=/chimney/i.test(o.name)||/chimney/i.test(o.material.name);
    const key=chimney?o.material.uuid+'-chimney':o.material.uuid;
    if(!groups.has(key))groups.set(key,{mat:o.material,chimney,geos:[]});
    groups.get(key).geos.push(g);
  });
  if(!groups.size)return root;
  const result=new T.Group();
  for(const {mat,geos,chimney} of groups.values()){
    const m=new T.Mesh(mergeGeometries(geos),mat);if(chimney)m.name='chimney';result.add(m);
  }
  result.userData.names=[...names]; return result;
}
function fallbackHouse() {
  const g=new T.Group();
  g.add(block(0xb55738,0,0.85,0,2.8,1.7,2.3));
  const roof=mesh(new T.ConeGeometry(2.45,1.6,4),0xe5f2ff);
  roof.rotation.y=Math.PI/4; roof.position.y=2.4; g.add(roof);
  g.add(block(0xa5533a,0.7,2.9,0,0.5,0.9,0.5));
  for(const x of [-0.85,0.85]) g.add(block(0xffcf75,x,1,1.16,0.55,0.65,0.04,0xff8c27));
  return g;
}
function fallbackSleigh() {
  const g=new T.Group(); g.add(block(0xa72428,0,0.65,0,1.7,0.75,2.5));
  for(const x of [-0.75,0.75]) g.add(block(0xffbb45,x,0.12,0,0.12,0.12,3));
  return g;
}
export async function loadModels() {
  const loader=new GLTFLoader();
  // Start the large downloads together. A slow or unavailable model must
  // never prevent the game from starting with its fallback geometry.
  const assets={};
  for(const name of ['house','trees','sleigh','elf']){
    const path='models/'+name+'.glb';
    let timer;
    assets[path]=Promise.race([
      loader.loadAsync(path),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Model load timed out: '+path)),12000);})
    ]).finally(()=>clearTimeout(timer));
    // Attach a rejection handler immediately while the other models load.
    assets[path].catch(()=>{});
  }
  async function load(path,spec,fallback) {
    try { return batchStatic(normalize((await assets[path]).scene,spec)); }
    catch(e) { console.warn('Model unavailable, using primitives',path,e); return normalize(fallback(),spec); }
  }
  let house, trees=[];
  try {
    const gltf=await assets['models/house.glb'];
    gltf.scene.updateMatrixWorld(true);
    house=batchStatic(normalize(gltf.scene,C.house));
  } catch(e) {
    console.warn('House model unavailable, using primitives',e);
    house=normalize(fallbackHouse(),C.house);
  }
  try {
    const pack=await assets['models/trees.glb'];pack.scene.updateMatrixWorld(true);
    for(const i of [1,2,8,9]){
      const node=pack.scene.getObjectByName('_'+i+'_tree');
      if(!node)continue;
      const copy=node.clone(true);copy.matrixAutoUpdate=false;copy.matrix.copy(node.matrixWorld);
      const group=new T.Group();group.add(copy);
      trees.push(batchStatic(normalize(group,{size:2.2,scale:1,rotationOffset:0,positionOffset:[0,0,0]})));
    }
  }catch(e){console.warn('Tree pack unavailable',e);}
  for(const tree of trees)tree.traverse(part=>{
    if(!part.isMesh)return;
    const mat=part.material.clone();
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>',
        '#include <common>\nvarying float vTreeUp;')
        .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvTreeUp=normal.y;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying float vTreeUp;')
        .replace('#include <color_fragment>','#include <color_fragment>\nfloat snowCover=smoothstep(.46,.82,vTreeUp)*.72; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.88,.96),snowCover);');
    };
    part.material=mat;
  });
  const sleigh=await load('models/sleigh.glb',C.sleigh,fallbackSleigh);
  let elf=null;
  try{elf=batchStatic(normalize((await assets['models/elf.glb']).scene,C.elf));}
  catch(e){console.warn('Elf model unavailable',e);}
  let found=false; const names=new Set();
  house.userData.names?.forEach(n=>names.add(n));
  house.traverse(o=>{
    if(o.name) names.add(o.name);
    if(o.isMesh) {
      const mats=Array.isArray(o.material)?o.material:[o.material];
      mats.forEach(m=>{if(m?.name) names.add(m.name);});
      if(/chimney/i.test(o.name)||mats.some(m=>/chimney/i.test(m?.name))) found=true;
    }
  });
  if(!found) console.info('House nodes and materials (no named chimney)', [...names]);
  const variants=C.colors.map(color=>{
    const copy=house.clone(true);
    if(found) {
      const clones=new Map();
      copy.traverse(o=>{
        if(!o.isMesh) return;
        const tint=m=>{
          if(!/chimney/i.test(o.name)&&!/chimney/i.test(m.name)) return m;
          if(!clones.has(m)) {const c=m.clone(); c.color?.set(color); c.emissive?.set(color); c.emissiveIntensity=1.2; clones.set(m,c);}
          return clones.get(m);
        };
        o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material);
      });
    } else {
      const rim=mesh(new T.TorusGeometry(0.18,0.04,6,20),color,color);
      rim.rotation.x=Math.PI/2; rim.position.fromArray(C.house.chimneyOffset); copy.add(rim);
    }
    return copy;
  });
  return {houses:variants,sleigh,trees,elf};
}
export function makeGift(color=0xe94b48) {
  const g=new T.Group();
  g.add(block(color,0,0,0,.31,.31,.31),block(0xffcf64,0,0,0,.065,.32,.32),
    block(0xffcf64,0,0,0,.32,.32,.05));
  return g;
}
export {mesh,block};
