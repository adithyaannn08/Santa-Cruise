import {LANES} from './key-bindings.js';

export function bindInput({bindings,lane,refill,pause,restart,autoplay,blur,mode}) {
  addEventListener('keydown',e=>{
    if(e.repeat||e.isComposing||document.querySelector('#key-dialog')?.open||
      e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
    if((e.ctrlKey||e.metaKey||e.altKey)&&!['ControlLeft','ControlRight','MetaLeft','MetaRight','AltLeft','AltRight'].includes(e.code))return;
    const action=bindings.actionFor(e.code);
    if(mode()!=='playing'){
      if(mode()==='paused'&&action==='pause'&&!e.target?.closest?.('button')){e.preventDefault();pause();}
      return;
    }
    if(action){
      e.preventDefault();
      if(LANES.includes(action))lane(LANES.indexOf(action));
      else if(action==='refill')refill();
      else if(action==='pause')pause();
      else if(action==='restart')restart();
    }else if(e.code==='KeyP')autoplay();
  });
  document.querySelectorAll('[data-lane]').forEach(b=>b.addEventListener('pointerdown',e=>{
    e.preventDefault();lane(Number(b.dataset.lane));
  }));
  addEventListener('blur',blur);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
}
