export function bindInput({lane,refill,pause,restart,autoplay,blur}) {
  const keys={KeyD:0,KeyF:1,KeyJ:2,KeyK:3};
  addEventListener('keydown',e=>{
    if(e.repeat||e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
    if(e.code==='Space'&&e.target?.closest?.('button'))return;
    if(e.code in keys){e.preventDefault();lane(keys[e.code]);}
    else if(e.code==='Space'){e.preventDefault();refill();}
    else if(e.code==='Escape'){e.preventDefault();pause();}
    else if(e.code==='KeyR')restart();
    else if(e.code==='KeyP')autoplay();
  });
  document.querySelectorAll('[data-lane]').forEach(b=>b.addEventListener('pointerdown',e=>{
    e.preventDefault();lane(Number(b.dataset.lane));
  }));
  addEventListener('blur',blur);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
}
