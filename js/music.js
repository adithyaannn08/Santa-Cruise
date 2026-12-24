export const TRACKS=[
  {file:'let-it-snow.mp3',title:'Let It Snow Christmas Music',artist:'MFCC'},
  {file:'merry-christmas-time-2.mp3',title:'Merry Christmas Time 2',artist:'Velvetkeys'},
  {file:'merry-christmas-time-10.mp3',title:'Merry Christmas Time 10',artist:'Velvetkeys'},
  {file:'christmas-preparations-logo.mp3',title:'Christmas Preparations · Logo',artist:'Bombinsound'},
  {file:'christmas-preparations-7.mp3',title:'Christmas Preparations · Version 7',artist:'Bombinsound'},
  {file:'snowglow.mp3',title:'Snowglow',artist:'Bombinsound'},
  {file:'jingle-bells.mp3',title:'Jingle Bells',artist:'Maksymmalko'}
];
const GAP_MS=3500;
export class MusicPlayer {
  constructor(ctx,output,onTrack){
    this.onTrack=onTrack;this.index=-1;this.active=false;this.timer=null;
    this.remaining=0;this.deadline=0;this.failures=0;this.phase='idle';
    this.media=document.createElement('audio');this.media.preload='auto';
    this.source=ctx.createMediaElementSource(this.media);this.source.connect(output);
    this.media.addEventListener('playing',()=>{
      if(!this.active)return;
      this.failures=0;
      if(this.phase!=='playing'){this.phase='playing';this.notify();}
    });
    this.media.addEventListener('ended',()=>{if(this.active)this.prepare(this.index+1);});
    this.media.addEventListener('error',()=>{
      if(!this.active)return;
      this.failures++;
      if(this.failures<TRACKS.length)this.prepare(this.index+1);
      else {this.active=false;console.warn('No music tracks could be played');}
    });
  }
  notify(){this.onTrack?.({...TRACKS[this.index],index:this.index,total:TRACKS.length,phase:this.phase});}
  prepare(index){
    clearTimeout(this.timer);this.timer=null;
    this.index=index%TRACKS.length;this.phase='up-next';this.remaining=GAP_MS;
    this.media.src=new URL('../audio/music/'+TRACKS[this.index].file,import.meta.url).href;
    this.notify();
    if(this.active)this.schedule();
  }
  schedule(){
    clearTimeout(this.timer);
    this.deadline=performance.now()+this.remaining;
    this.timer=setTimeout(()=>{
      this.timer=null;this.remaining=0;
      if(this.active)this.playMedia();
    },this.remaining);
  }
  playMedia(){
    this.media.play().catch(e=>{
      if(e.name!=='AbortError')console.warn('Music playback could not start',e);
    });
  }
  play(){
    this.active=true;
    if(this.index<0){this.prepare(0);return;}
    if(this.phase==='up-next'){this.schedule();return;}
    this.playMedia();
  }
  pause(){
    this.active=false;
    if(this.timer!==null){
      this.remaining=Math.max(0,this.deadline-performance.now());
      clearTimeout(this.timer);this.timer=null;
    }
    this.media.pause();
  }
}
