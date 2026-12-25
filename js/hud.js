import { loadNixieDigits } from './nixie.js';
export function createHud() {
  const combo=document.querySelector('#combo-digits'), ammo=document.querySelector('#ammo-digits');
  let images=null,detailsStarted=false;
  function loadDetails(){
    if(detailsStarted)return;
    detailsStarted=true;
    loadNixieDigits().then(result=>{
      images=result;combo.dataset.value='';ammo.dataset.value='';
    }).catch(e=>console.warn('Using CSS Nixie display',e));
  }
  function tubes(el,value,width){
    const s=String(value).padStart(width,'0');
    if(el.dataset.value===s)return;
    el.dataset.value=s;el.setAttribute('aria-label',s);
    el.replaceChildren(...Array.from(s,c=>{
      if(images){
        const digit=document.createElement('span');digit.className='model-digit';digit.setAttribute('aria-hidden','true');
        const img=document.createElement('img');img.className='model-tube';img.src=images[Number(c)];img.alt='';
        const neon=document.createElement('b');neon.className='neon-digit';neon.textContent=c;
        digit.append(img,neon);return digit;
      }
      const tube=document.createElement('span');tube.className='tube';
      const ghost=document.createElement('i');ghost.textContent='8';
      const lit=document.createElement('b');lit.textContent=c;tube.append(ghost,lit);return tube;
    }));
  }
  return {loadDetails,update(game,fps,debug){
    tubes(combo,game.combo,2);tubes(ammo,game.ammo,3);
    document.querySelector('#speed-fill').style.width=((game.speed-.7)/.9*100)+'%';
    const refill=document.querySelector('#refill-count');
    refill.hidden=game.refill<=0;
    refill.textContent=game.refill>0?'Elf delivery · '+Math.ceil(game.refill)+'s':'';
    const d=document.querySelector('#debug');
    if(debug){d.hidden=false;d.textContent='FPS '+fps.toFixed(0)+'  ·  Beat '+game.beat.toFixed(2)+'  ·  Speed '+game.speed.toFixed(2)+'  ·  Error '+game.timing_error.toFixed(0)+' ms';}
  }};
}
