import * as T from 'three';

// A small, tileable volume built from the supplied noise drives both the
// ray-marched sky and the light attenuation at the village.
export function createClouds(scene,moonPosition,moonLight) {
  const size=64, data=new Uint8Array(size**3);
  const volume=new T.Data3DTexture(data,size,size,size);
  volume.format=T.RedFormat;volume.type=T.UnsignedByteType;
  volume.minFilter=volume.magFilter=T.LinearFilter;
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping;
  volume.unpackAlignment=1;volume.needsUpdate=true;
  const dither=new T.TextureLoader().load(new URL('../textures/cloud-dither.png',import.meta.url).href);
  dither.wrapS=dither.wrapT=T.RepeatWrapping;
  dither.minFilter=dither.magFilter=T.NearestFilter;
  const uniforms={
    volume:{value:volume},dither:{value:dither},time:{value:0},
    moon:{value:moonPosition.clone()}
  };
  const material=new T.ShaderMaterial({
    uniforms,side:T.BackSide,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.0);
        ray=w.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`precision highp sampler3D;
      uniform sampler3D volume;
      uniform sampler2D dither;
      uniform float time;
      uniform vec3 moon;
      varying vec3 ray;
      float puff(vec3 p,vec3 c,vec3 r){
        float dx=mod(p.x-c.x+130.0,260.0)-130.0;
        return 1.0-smoothstep(.35,1.0,length(vec3(dx,p.y-c.y,p.z-c.z)/r));
      }
      float density(vec3 p){
        float edge=smoothstep(-130.0,-112.0,p.x)*(1.0-smoothstep(112.0,130.0,p.x))
          *smoothstep(-88.0,-78.0,p.z)*(1.0-smoothstep(-38.0,-30.0,p.z))
          *smoothstep(41.0,47.0,p.y)*(1.0-smoothstep(66.0,82.0,p.y));
        vec3 q=vec3(p.x*.72,p.y*1.65,p.z)+vec3(-time*.75,0.0,time*.12);
        float n=.60*texture(volume,q*.0016+vec3(.12,.33,.21)).r
          +.28*texture(volume,q*.0042+vec3(.37,.11,.58)).r
          +.12*texture(volume,q*.010+vec3(.62,.46,.19)).r;
        vec3 drifted=vec3(p.x-time*.75,p.y,p.z+2.0*sin(time*.06));
        float body=max(max(puff(drifted,vec3(-105.,55.,-54.),vec3(19.,4.,12.)),
                           puff(drifted,vec3(-65.,59.,-70.),vec3(22.,4.,12.))),
                       max(puff(drifted,vec3(-22.,49.,-61.),vec3(18.,4.5,12.)),
                           puff(drifted,vec3(24.,52.,-60.),vec3(24.,4.5,13.))));
        body=max(body,max(puff(drifted,vec3(75.,52.,-75.),vec3(21.,4.,11.)),
                          puff(drifted,vec3(115.,60.,-48.),vec3(18.,5.,12.))));
        body=max(body,max(puff(drifted,vec3(-39.,47.,-53.),vec3(15.,3.,9.)),
                          puff(drifted,vec3(38.,47.,-72.),vec3(19.,3.,10.))));
        body=max(body,max(puff(drifted,vec3(-26.,51.,-61.),vec3(7.,4.,8.)),
                          puff(drifted,vec3(-15.,50.,-62.),vec3(8.,3.8,9.))));
        body=smoothstep(.04,.82,body*(.55+n));
        return edge*(.10*smoothstep(.45,.69,n)+body*mix(.48,1.0,smoothstep(.32,.68,n)));
      }
      void main(){
        vec3 rd=normalize(ray), inv=1.0/(rd+vec3(.000001));
        vec3 a=(vec3(-130.0,41.0,-88.0)-cameraPosition)*inv;
        vec3 b=(vec3(130.0,82.0,-30.0)-cameraPosition)*inv;
        vec3 lo=min(a,b),hi=max(a,b);
        float start=max(0.0,max(lo.x,max(lo.y,lo.z)));
        float end=min(hi.x,min(hi.y,hi.z));
        if(end<=start)discard;
        float stepSize=(end-start)/22.0;
        float jitter=texture2D(dither,gl_FragCoord.xy/128.0).r;
        float t=start+stepSize*jitter, trans=1.0;
        vec3 sum=vec3(0.0), moonDir=normalize(moon-cameraPosition);
        float phase=pow(max(0.0,dot(rd,moonDir)),18.0);
        for(int i=0;i<22;i++){
          vec3 p=cameraPosition+rd*t;
          float d=density(p);
          if(d>.008){
            float lit=exp(-density(p+normalize(moon-p)*5.0)*1.8);
            vec3 scatter=vec3(.12,.16,.23)
              +vec3(.85,.97,1.18)*lit*(.42+.58*phase);
            float alpha=1.0-exp(-d*stepSize*.038);
            sum+=trans*alpha*scatter;
            trans*=1.0-alpha;
          }
          t+=stepSize;
          if(trans<.04)break;
        }
        float alpha=1.0-trans;
        if(alpha<.003)discard;
        gl_FragColor=vec4(sum/max(alpha,.0001),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const cloud=new T.Mesh(new T.SphereGeometry(190,32,20),material);
  cloud.renderOrder=20;cloud.frustumCulled=false;cloud.visible=false;scene.add(cloud);
  let ready=false,lastSample=-Infinity;
  fetch(new URL('../textures/cloud-volume.bin',import.meta.url))
    .then(r=>{if(!r.ok)throw new Error('Cloud volume unavailable');return r.arrayBuffer();})
    .then(buffer=>{
      if(buffer.byteLength!==data.length)throw new Error('Unexpected cloud volume size');
      data.set(new Uint8Array(buffer));volume.needsUpdate=true;ready=true;cloud.visible=true;
    }).catch(e=>console.warn('Cloud layer unavailable',e));
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  function noise(x,y,z) {
    x=x*size-.5;y=y*size-.5;z=z*size-.5;
    const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
    const fx=x-ix,fy=y-iy,fz=z-iz;
    let v=0;
    for(let k=0;k<2;k++)for(let j=0;j<2;j++)for(let i=0;i<2;i++){
      const index=(((iz+k)&63)*64+((iy+j)&63))*64+((ix+i)&63);
      v+=data[index]/255*(i?fx:1-fx)*(j?fy:1-fy)*(k?fz:1-fz);
    }
    return v;
  }
  function puff(x,y,z,cx,cy,cz,rx,ry,rz) {
    const dx=((x-cx+130)%260+260)%260-130;
    return 1-smooth(.35,1,Math.hypot(dx/rx,(y-cy)/ry,(z-cz)/rz));
  }
  function density(x,y,z,time) {
    const edge=smooth(-130,-112,x)*(1-smooth(112,130,x))*smooth(-88,-78,z)
      *(1-smooth(-38,-30,z))*smooth(41,47,y)*(1-smooth(66,82,y));
    const px=x-time*.75,py=y,pz=z+2*Math.sin(time*.06);
    x=x*.72-time*.75;y*=1.65;z+=time*.12;
    const n=.60*noise(x*.0016+.12,y*.0016+.33,z*.0016+.21)
      +.28*noise(x*.0042+.37,y*.0042+.11,z*.0042+.58)
      +.12*noise(x*.010+.62,y*.010+.46,z*.010+.19);
    let body=Math.max(
      puff(px,py,pz,-105,55,-54,19,4,12),puff(px,py,pz,-65,59,-70,22,4,12),
      puff(px,py,pz,-22,49,-61,18,4.5,12),puff(px,py,pz,24,52,-60,24,4.5,13),
      puff(px,py,pz,75,52,-75,21,4,11),puff(px,py,pz,115,60,-48,18,5,12));
    body=Math.max(body,puff(px,py,pz,-39,47,-53,15,3,9),puff(px,py,pz,38,47,-72,19,3,10),
      puff(px,py,pz,-26,51,-61,7,4,8),puff(px,py,pz,-15,50,-62,8,3.8,9));
    body=smooth(.04,.82,body*(.55+n));
    return edge*(.10*smooth(.45,.69,n)+body*(.48+.52*smooth(.32,.68,n)));
  }
  return {update(camera,time){
    cloud.position.copy(camera.position);uniforms.time.value=time;
    if(!ready||time-lastSample<.18)return;
    lastSample=time;
    // Sample the same density from the village toward the moon.
    let opticalDepth=0;
    const origin=moonLight.target.position,dx=moonPosition.x-origin.x,
      dy=moonPosition.y-origin.y,dz=moonPosition.z-origin.z;
    const length=Math.hypot(dx,dy,dz),steps=32;
    for(let i=0;i<steps;i++){
      const t=(i+.5)/steps;
      opticalDepth+=density(origin.x+dx*t,origin.y+dy*t,origin.z+dz*t,time)*length/steps*.038;
    }
    moonLight.intensity=2.6*(.80+.20*Math.exp(-opticalDepth));
  }};
}






