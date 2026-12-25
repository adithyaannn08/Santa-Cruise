import {DEFAULT_KEYS,LANES,keyName} from './key-bindings.js';

const labels={red:'Red lane',blue:'Blue lane',green:'Green lane',gold:'Gold lane',
  refill:'Request refill',pause:'Pause / resume',restart:'Restart run'};

export function createKeySettings(bindings){
  const dialog=document.querySelector('#key-dialog'),list=dialog.querySelector('#key-list');
  const hint=dialog.querySelector('#key-hint'),cancel=dialog.querySelector('#cancel-capture');
  let capturing=null;
  const buttons=new Map();
  for(const action of Object.keys(DEFAULT_KEYS)){
    const row=document.createElement('div');row.className='key-row';
    const label=document.createElement('span');label.textContent=labels[action];
    const button=document.createElement('button');button.type='button';button.className='key-binding';
    button.setAttribute('aria-label','Change '+labels[action]+' key');
    button.addEventListener('click',()=>capture(action));
    button.addEventListener('contextmenu',e=>{e.preventDefault();capture(action);});
    row.append(label,button);list.append(row);buttons.set(action,button);
  }
  function refresh(){
    for(const [action,button] of buttons){
      button.textContent=capturing===action?'Press a key…':keyName(bindings.get(action));
      button.classList.toggle('capturing',capturing===action);
    }
    cancel.hidden=!capturing;
    LANES.forEach((action,i)=>{
      const code=bindings.get(action),button=document.querySelector('[data-lane="'+i+'"]');
      const label=document.querySelector('#lane-key-'+i);
      label.textContent=keyName(code);label.title=keyName(code);
      button.setAttribute('aria-label',labels[action]+' · '+keyName(code));
    });
  }
  function capture(action){
    capturing=action;hint.textContent='Press the new key now.';refresh();
  }
  function stop(message='Right-click a key, or click it, then press the new key.'){
    capturing=null;hint.textContent=message;refresh();
  }
  document.querySelector('#open-keys').addEventListener('click',()=>{stop();dialog.showModal();});
  dialog.querySelector('#close-keys').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>stop());
  cancel.addEventListener('click',()=>stop('Key change cancelled.'));
  dialog.querySelector('#reset-keys').addEventListener('click',()=>{bindings.reset();stop('Default keys restored.');});
  addEventListener('keydown',e=>{
    if(!dialog.open||!capturing)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat||e.isComposing||!e.code||e.code==='Unidentified')return;
    const action=capturing,conflict=bindings.set(action,e.code);
    stop(conflict?'Keys swapped with '+labels[conflict]+'.':labels[action]+' updated.');
    buttons.get(action).focus();
  },true);
  bindings.subscribe(refresh);refresh();
}
