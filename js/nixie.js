import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function loadNixieDigits() {
  const gltf=await new GLTFLoader().loadAsync('models/nixie.glb');
  const root=gltf.scene, digits=Array.from({length:10},()=>[]);
  root.traverse(o=>{
    if(!o.isMesh)return;
    let n=o;
    while(n){
      const index=gltf.parser.associations.get(n)?.nodes;
      const name=index===undefined?'':gltf.parser.json.nodes[index]?.name||'';
      const match=name.match(/^([0-9])(?:\.001)?_\d+$/);
      if(match){digits[Number(match[1])].push(o);break;}
      n=n.parent;
    }
    const mats=Array.isArray(o.material)?o.material:[o.material];
    const changed=mats.map(m=>{
      const c=m.clone();
      if(/glass/i.test(c.name)){
        c.transparent=true;c.opacity=.22;c.depthWrite=false;c.roughness=.12;c.metalness=.12;
      }
      if(/grid/i.test(c.name)){
        c.color?.set(0x68523a);c.roughness=.72;c.metalness=.25;
      }
      if(/number|glow/i.test(c.name)){
        c.color?.set(0xffa12e);c.emissive?.set(0xff7112);c.emissiveIntensity=4.5;
      }
      return c;
    });
    o.material=Array.isArray(o.material)?changed:changed[0];
  });
  if(digits.some(a=>!a.length))throw new Error('Nixie digit meshes were not found');
  const scene=new T.Scene();
  scene.add(root,new T.HemisphereLight(0xffe0b4,0x718ab9,2.5));
  const light=new T.DirectionalLight(0xffe2ae,3);light.position.set(3,5,4);scene.add(light);
  const box=new T.Box3().setFromObject(root), center=box.getCenter(new T.Vector3()), size=box.getSize(new T.Vector3());
  const span=Math.max(size.y,size.x*1.7,size.z*1.7)*.59;
  const camera=new T.OrthographicCamera(-span*4/3,span*4/3,span,-span,.01,1000);
  camera.position.copy(center).add(new T.Vector3(0,0,Math.max(size.x,size.y,size.z)*4));
  camera.lookAt(center);
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(448,336);renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace=T.SRGBColorSpace;
  const images=[];
  try{
    for(let i=0;i<10;i++){
      digits.forEach((list,j)=>list.forEach(o=>o.visible=i===j));
      renderer.render(scene,camera);
      // The asset contains two adjacent tubes. Crop the left assembly into one HUD digit.
      const scratch=document.createElement('canvas');scratch.width=224;scratch.height=336;
      const ctx=scratch.getContext('2d');ctx.drawImage(renderer.domElement,0,0,224,336,0,0,224,336);
      const data=ctx.getImageData(0,0,224,336).data;
      let x0=224,y0=336,x1=0,y1=0;
      for(let y=0;y<336;y++)for(let x=0;x<224;x++){
        if(data[(y*224+x)*4+3]>20){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
      }
      const out=document.createElement('canvas');out.width=112;out.height=168;
      const w=x1-x0+1,h=y1-y0+1,scale=Math.min(100/w,156/h);
      if(w>0&&h>0){
        const dest=out.getContext('2d');
        dest.drawImage(scratch,x0,y0,w,h,(112-w*scale)/2,(168-h*scale)/2,w*scale,h*scale);
      }
      images.push(out.toDataURL('image/png'));
    }
  }finally{renderer.dispose();renderer.forceContextLoss();}
  return images;
}
