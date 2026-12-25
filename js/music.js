// Beat grids measured from the supplied playlist. Times are in media seconds.
export const TRACKS=[
  {file:'let-it-snow.mp3',title:'Let It Snow Christmas Music',artist:'MFCC',bpm:95,firstBeat:0.022},
  {file:'merry-christmas-time-2.mp3',title:'Merry Christmas Time 2',artist:'Velvetkeys',bpm:94,firstBeat:0.472},
  {file:'merry-christmas-time-10.mp3',title:'Merry Christmas Time 10',artist:'Velvetkeys',bpm:95,firstBeat:0.14},
  {file:'christmas-preparations-logo.mp3',title:'Christmas Preparations · Logo',artist:'Bombinsound',bpm:77.5,firstBeat:0.022},
  {file:'christmas-preparations-7.mp3',title:'Christmas Preparations · Version 7',artist:'Bombinsound',bpm:77.5,firstBeat:0.412},
  {file:'snowglow.mp3',title:'Snowglow',artist:'Bombinsound',bpm:120,firstBeat:0.02},
  {file:'jingle-bells.mp3',title:'Jingle Bells',artist:'Maksymmalko',bpm:75,firstBeat:0.69}
];
const GAP_MS=3500;
export class MusicPlayer {
  constructor(ctx,output,onTrack){
    this.onTrack=onTrack;this.index=-1;this.active=false;this.timer=null;
    this.tracks=TRACKS;this.beat=0;this.rate=100/60;this.alignment=null;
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
      if(this.failures<this.tracks.length)this.prepare(this.index+1);
      else {this.phase='idle';console.warn('No music tracks could be played');}
    });
  }
  beatPosition(dt=0){
    const track=this.tracks[this.index];
    if(!track||this.phase!=='playing'){
      this.beat+=dt*this.rate;
      return {beat:this.beat,rate:this.rate};
    }
    const time=this.media.currentTime;
    const {phase,rate}=this.trackPhase(track,time);
    if(!this.alignment){
      const offset=Math.round(this.beat-phase);
      this.alignment={offset,phase,correction:this.beat-phase-offset};
    }
    const {offset,phase:initial,correction}=this.alignment;
    const remaining=Math.max(0,1-(phase-initial)/2);
    this.beat=Math.max(this.beat,offset+phase+correction*remaining);
    this.rate=rate;
    return {beat:this.beat,rate};
  }
  trackPhase(track,time){
    const rate=track.bpm/60;
    const beats=track.beats;
    if(!beats||beats.length<2)return {phase:(time-track.firstBeat)*rate,rate};
    let low=0,high=beats.length-1;
    while(high-low>1){
      const mid=(low+high)>>1;
      if(beats[mid]<=time)low=mid;
      else high=mid;
    }
    const localRate=1/(beats[high]-beats[low]);
    return {phase:low+(time-beats[low])*localRate,rate:localRate};
  }
  useSong(track){
    this.tracks=track?[track]:TRACKS;
    this.failures=0;
    this.prepare(0);
  }
  notify(){this.onTrack?.({...this.tracks[this.index],index:this.index,total:this.tracks.length,phase:this.phase});}
  prepare(index){
    clearTimeout(this.timer);this.timer=null;
    this.alignment=null;
    this.index=index%this.tracks.length;this.phase='up-next';this.remaining=GAP_MS;
    const track=this.tracks[this.index];
    this.media.src=track.url??new URL('../audio/music/'+track.file,import.meta.url).href;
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
    if(this.index<0||this.phase==='idle'){this.prepare(0);return;}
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
