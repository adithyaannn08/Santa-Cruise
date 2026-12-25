export const DEFAULT_KEYS={
  red:'KeyD',blue:'KeyF',green:'KeyJ',gold:'KeyK',
  refill:'Space',pause:'Escape',restart:'KeyR'
};
export const LANES=['red','blue','green','gold'];
const STORAGE='santa-cruise-key-bindings';
const names={
  Space:'Space',Escape:'Esc',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
  ShiftLeft:'L Shift',ShiftRight:'R Shift',ControlLeft:'L Ctrl',ControlRight:'R Ctrl',
  AltLeft:'L Alt',AltRight:'R Alt',MetaLeft:'L Meta',MetaRight:'R Meta',
  Backquote:'`',Minus:'−',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',
  Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Enter:'Enter',Backspace:'Backspace',Tab:'Tab'
};
export function keyName(code){
  return names[code]||code.replace(/^Key/,'').replace(/^Digit/,'').replace(/^Numpad/,'Num ');
}
export function createKeyBindings(){
  let keys={...DEFAULT_KEYS};
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE)||'null');
    if(saved){
      const values=Object.keys(keys).map(k=>saved[k]);
      if(values.every(v=>typeof v==='string'&&v.length>0&&v!=='Unidentified')&&new Set(values).size===values.length)
        keys=Object.fromEntries(Object.keys(keys).map(k=>[k,saved[k]]));
    }
  }catch{}
  const listeners=new Set();
  function changed(){
    try{localStorage.setItem(STORAGE,JSON.stringify(keys));}catch{}
    listeners.forEach(fn=>fn());
  }
  return {
    get:action=>keys[action],
    actionFor:code=>Object.keys(keys).find(action=>keys[action]===code),
    set(action,code){
      if(!(action in keys)||!code||code==='Unidentified')return;
      const previous=keys[action],conflict=Object.keys(keys).find(k=>k!==action&&keys[k]===code);
      if(conflict)keys[conflict]=previous;
      keys[action]=code;changed();return conflict;
    },
    reset(){keys={...DEFAULT_KEYS};changed();},
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
  };
}
