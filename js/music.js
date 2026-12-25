// Beat grids measured from the supplied playlist. Times are in media seconds.
export const TRACKS=[
  {file:'let-it-snow.mp3',title:'Let It Snow Christmas Music',artist:'MFCC',bpm:95,firstBeat:0.022,lastBeat:36},
  {file:'merry-christmas-time-2.mp3',title:'Merry Christmas Time 2',artist:'Velvetkeys',bpm:94,firstBeat:0.472,lastBeat:28},
  {file:'merry-christmas-time-10.mp3',title:'Merry Christmas Time 10',artist:'Velvetkeys',bpm:95,firstBeat:0.14,lastBeat:22},
  {file:'christmas-preparations-logo.mp3',title:'Christmas Preparations · Logo',artist:'Bombinsound',bpm:77.5,firstBeat:0.022,lastBeat:18},
  {file:'christmas-preparations-7.mp3',title:'Christmas Preparations · Version 7',artist:'Bombinsound',bpm:77.5,firstBeat:0.412,lastBeat:25},
  {file:'snowglow.mp3',title:'Snowglow',artist:'Bombinsound',bpm:120,firstBeat:0.02,lastBeat:35},
  {file:'jingle-bells.mp3',title:'Jingle Bells',artist:'Maksymmalko',bpm:75,firstBeat:0.69,lastBeat:32}
];
const GAP_MS=3500;
export class MusicPlayer {
  constructor(ctx,output,onTrack){
    this.onTrack=onTrack;this.index=-1;this.active=false;this.timer=null;
    this.trackStartBeat=0;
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
  beatPosition(){
    const track=TRACKS[this.index];
    const rate=(track?.bpm ?? 100)/60;
    if(!track||this.phase!=='playing')return {beat:this.trackStartBeat,rate};
    const firstBeat=Math.floor(this.trackStartBeat)+1;
    const time=this.media.currentTime;
    if(time<track.firstBeat){
      const progress=time/track.firstBeat;
      return {beat:this.trackStartBeat+(firstBeat-this.trackStartBeat)*progress,rate};
    }
    const offset=Math.min(track.lastBeat+.45,(time-track.firstBeat)*rate);
    return {beat:firstBeat+offset,rate};
  }
  notify(){this.onTrack?.({...TRACKS[this.index],index:this.index,total:TRACKS.length,phase:this.phase});}
  prepare(index){
    this.trackStartBeat=this.beatPosition().beat;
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
