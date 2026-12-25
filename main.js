import init,{Game} from './pkg/santa_cruise.js?v=15';
import {fallbackModels,loadModels} from './js/models.js?v=11';
import {createScene} from './js/scene.js?v=17';
import {createEffects} from './js/effects.js?v=6';
import {Audio} from './js/audio.js?v=14';
import {createNowPlaying} from './js/now-playing.js';
import {createHud} from './js/hud.js?v=9';
import {createTimingGuide} from './js/timing.js?v=17';
import {bindInput} from './js/input.js?v=11';
import {createKeyBindings} from './js/key-bindings.js';
import {analyzeSong} from './js/song-analysis.js';
import {createKeySettings} from './js/key-settings.js';

const $=s=>document.querySelector(s);
const menu=$('#menu'), primary=$('#primary'), restart=$('#restart');
const debug=new URLSearchParams(location.search).get('debug')==='1';
const audio=new Audio(), hud=createHud(), timingGuide=createTimingGuide();
const nowPlaying=createNowPlaying();
const bindings=createKeyBindings();
createKeySettings(bindings);
audio.onTrack=track=>nowPlaying.show(track);
document.querySelectorAll('[data-volume]').forEach(input=>{
  const key=input.dataset.volume,output=document.querySelector('#'+key+'-volume-value');
  input.value=audio.volumes[key];output.textContent=input.value+'%';
  input.addEventListener('input',()=>{
    output.textContent=input.value+'%';audio.setVolume(key,input.value);
  });
});
let game, view, fx, state='loading', auto=false, last=0, elapsed=0, fps=60;
let beatOrigin=0, flightDistance=0, distancePerBeat=1;
const housePositions=new Map();
const difficulty=$('#difficulty');
const songInput=$('#adaptive-song'), songStatus=$('#adaptive-status'), playlistButton=$('#default-playlist');
let analyzingSong=false;
songInput.addEventListener('change',async()=>{
  const file=songInput.files[0];
  if(!file)return;
  analyzingSong=true;
  songInput.disabled=true;
  playlistButton.disabled=true;
  primary.disabled=true;
  restart.disabled=true;
  songStatus.textContent='Analyzing the beat…';
  try{
    const grid=await analyzeSong(file);
    const title=file.name.replace(/\.[^.]+$/,'');
    audio.useSong({...grid,title,artist:'Adaptive mode',url:URL.createObjectURL(file)});
    songStatus.textContent=title;
    playlistButton.hidden=false;
  }catch(error){
    console.warn('Could not analyze the selected song',error);
    songStatus.textContent='Could not read that audio file. Choose another song.';
  }finally{
    analyzingSong=false;
    songInput.disabled=false;
    playlistButton.disabled=false;
    primary.disabled=false;
    restart.disabled=false;
    songInput.value='';
  }
});
playlistButton.addEventListener('click',()=>{
  audio.useSong(null);
  songStatus.textContent='';
  playlistButton.hidden=true;
});
const autoPlay=$('#auto-play'),autoIndicator=$('#auto-indicator');
function setAuto(enabled){
  auto=enabled;autoPlay.checked=enabled;autoIndicator.hidden=!enabled;
}
autoPlay.addEventListener('change',()=>setAuto(autoPlay.checked));
setAuto(false);
function menuState(mode){
  state=mode; menu.dataset.mode=mode; menu.hidden=mode==='playing';
  nowPlaying.setVisible(mode==='playing');
  $('#difficulty-option').hidden=mode!=='ready';
  $('.controls').hidden=mode!=='playing'; $('.timing-guide').hidden=mode!=='playing';
  if(mode==='paused'){
    $('#menu-title').textContent='Paused';
    $('#menu-copy').textContent='The sleigh is waiting. Resume when you are ready.';
    primary.textContent='Resume run';restart.hidden=false;$('#main-menu').hidden=false;
  } else if(mode==='ready'){
    $('#menu-title').textContent='Santa Cruise';
    $('#menu-copy').textContent='Fly over the snowy world. Press the matching lane when its colored tile crosses the glowing line.';
    primary.textContent='Start sleigh ride';restart.hidden=true;$('#main-menu').hidden=true;
  }
}
async function play(){
  if(state==='loading'||analyzingSong)return;
  if(state==='ready')game.set_difficulty(Number(difficulty.value));
  game.start();menuState('playing');last=0;
  try{await audio.start();}catch(e){console.warn('Audio unavailable',e);}
}
function pause(){
  if(state==='playing'){game.pause();audio.pause();menuState('paused');}
  else if(state==='paused')play();
}
function resetRun(){
  beatOrigin=Math.floor(audio.player?.beatPosition().beat ?? 0);
  game.reset();flightDistance=0;distancePerBeat=1;housePositions.clear();audio.seek(0);
}
function restartRun(){
  if(!game)return;
  resetRun();last=0;play();
}
function lane(n){
  if(state!=='playing')return;
  const before=game.combo;
  game.press_lane(n);
  const voiceInterval=auto?20:10;
  if(game.combo>before && game.combo%voiceInterval===0)audio.santaVoice();
}
function refill(){if(state==='playing')game.request_refill();}
function processEvents(){
  const ev=game.drain_events();
  for(let i=0;i<ev.length;i+=3){
    const [kind,id,l]=ev.slice(i,i+3);
    if(kind===0||kind===1){fx.hit(l,kind===0?'Perfect!':'Good!');audio.cue('hit');}
    else if(kind===2||kind===3||kind===4){
      audio.cue('miss');
      if(kind===2)fx.miss(l,['Hey! Come back!!','I left out cookies for THIS?!','Santa?! Hellooo?!']);
    } else if(kind===5){audio.cue('countdown');audio.refill();}
    else if(kind===6)audio.cue('arrival');
  }
}
bindInput({bindings,mode:()=>state,lane:n=>{if(!auto)lane(n);},refill,pause,restart:restartRun,blur:()=>{if(state==='playing')pause();},
  autoplay:()=>{if(debug&&state==='playing')setAuto(!auto);}});
primary.addEventListener('click',()=>state==='ready'?play():state==='paused'?play():null);
restart.addEventListener('click',restartRun);
$('#main-menu').addEventListener('click',()=>{
  if(state!=='paused')return;
  resetRun();menuState('ready');
});
$('#pause').addEventListener('click',pause);$('#refill').addEventListener('click',refill);
function frame(now){
  const raw=last?(now-last)/1000:0, dt=Math.min(.05,raw);last=now;elapsed+=dt;
  if(raw>0)fps=fps*.94+(1/raw)*.06;
  if(state==='playing'){
    flightDistance+=dt*game.speed*(100/60);
    if(audio.player?.active){
      const {beat,rate}=audio.player.beatPosition(dt);
      game.update_synced(dt,beat-beatOrigin,rate);
    }else game.update(dt);
    if(auto){
      if(game.ammo<=45 && game.refill===0)game.request_refill();
      const h=game.houses();
      for(let i=0;i<h.length;i+=4){
        if(h[i+3]===0&&h[i+2]<=game.beat){lane(h[i+1]);break;}
      }
    }
    processEvents();
  }
  const houses=game.houses();
  // Only music tempo changes house spacing. Combo speed moves the terrain independently.
  const targetSpacing=audio.player?.active?(100/60)/game.beat_rate:1;
  distancePerBeat+=(targetSpacing-distancePerBeat)*(1-Math.exp(-dt*4));
  const activeHouses=new Set();
  for(let i=0;i<houses.length;i+=4){
    const id=houses[i];
    activeHouses.add(id);
    if(!housePositions.has(id)){
      housePositions.set(id,flightDistance+(houses[i+2]-game.beat)*distancePerBeat);
    }
  }
  for(const id of housePositions.keys())if(!activeHouses.has(id))housePositions.delete(id);
  view.sync(houses,game.beat,elapsed,housePositions,flightDistance);
  if(state==='playing')timingGuide(houses,housePositions,flightDistance);
  audio.updateRefill(game.refill);
  view.update(flightDistance,game.ammo,game.wobble,elapsed,game.refill);
  if(state==='playing')fx.update(dt);
  hud.update(game,fps,debug);
  requestAnimationFrame(frame);
}
try{
  let initTimer;
  try{
    await Promise.race([init(),new Promise((_,reject)=>{
      initTimer=setTimeout(()=>reject(new Error('Game engine download timed out')),15000);
    })]);
  }finally{clearTimeout(initTimer);}
  game=new Game(13);
  view=createScene($('#world'),fallbackModels());
  fx=createEffects(view.scene,view.camera,$('#overlay-effects'),()=>audio.boxDrop());
  const progress=$('#loading-progress'), status=$('#loading-status');
  let loaded=0, modelTimer;
  const reportModel=()=>{
    if (!$('#loading-retry').hidden) return;
    progress.value=++loaded;
    status.textContent='Loading models · '+loaded+' / '+progress.max;
  };
  progress.value=0;
  status.textContent='Loading models · 0 / '+progress.max;
  try{
    await Promise.race([
      Promise.all([
        loadModels((key,value)=>{view.setModels(key,value);reportModel();}),
        hud.loadDetails().then(reportModel)
      ]),
      new Promise((_,reject)=>{
        modelTimer=setTimeout(()=>reject(new Error('Model loading timed out')),60000);
      })
    ]);
  }catch(error){
    window.showLoadingError('The models could not finish loading. Try again.');
    throw error;
  }finally{clearTimeout(modelTimer);}
  primary.disabled=false;
  menuState('ready');
  frame(performance.now());
  $('#loading-screen').hidden=true;
  primary.focus({preventScroll:true});
}catch(e){
  console.error(e);
  if($('#loading-retry').hidden)window.showLoadingError();
}
