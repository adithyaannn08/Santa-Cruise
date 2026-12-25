import { REFILL_SECONDS, courierFlight } from './courier.js';
import { MusicPlayer } from './music.js';
export class Audio {
  constructor(){this.ctx=null;this.next=0;this.speed=1;this.bus=null;this.lastBeat=0;
    this.samples=null;this.ambience=null;this.elfSource=null;this.elfPan=null;
    this.elfToken=0;this.refillRemaining=0;this.santaSource=null;this.santaToken=0;
    this.musicBus=null;this.surroundBus=null;this.player=null;this.onTrack=null;this.ducked=false;
    this.volumes={main:70,music:55,surround:75};
    try{
      const saved=JSON.parse(localStorage.getItem('santa-cruise-volumes')||'{}');
      for(const key of Object.keys(this.volumes)){
        if(Number.isFinite(saved[key]))this.volumes[key]=Math.max(0,Math.min(100,saved[key]));
      }
    }catch{}
    try{this.musicMuted=localStorage.getItem('santa-cruise-music-muted')==='true';}
    catch{this.musicMuted=false;}
  }
  async start(){
    if(!this.ctx){
      const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
      this.ctx=new A();this.bus=this.ctx.createGain();this.bus.gain.value=this.volumes.main/100;
      this.bus.connect(this.ctx.destination);
      this.musicBus=this.ctx.createGain();
      this.musicBus.gain.value=this.musicMuted?0:this.volumes.music/100;
      this.musicBus.connect(this.bus);
      this.surroundBus=this.ctx.createGain();this.surroundBus.gain.value=this.volumes.surround/100;
      this.surroundBus.connect(this.bus);
      this.player=new MusicPlayer(this.ctx,this.musicBus,track=>this.onTrack?.(track));
    }
    const resume=this.ctx.resume();
    this.player.play();
    await resume;
    if(!this.samples)this.samples=this.loadSamples();
    this.samples.then(({bells})=>{
      if(bells&&!this.ambience&&this.ctx.state==='running')this.startAmbience(bells);
    });
  }
  pause(){this.player?.pause();if(this.ctx?.state==='running') this.ctx.suspend();}
  seek(beat=0){
    this.next=beat;this.lastBeat=beat;this.stopElf();this.stopSanta();
  }
  setMusicMuted(muted){
    this.musicMuted=Boolean(muted);
    try{localStorage.setItem('santa-cruise-music-muted',String(this.musicMuted));}catch{}
    this.updateMusicLevel();
  }
  setVolume(key,value){
    if(!(key in this.volumes))return;
    this.volumes[key]=Math.max(0,Math.min(100,Number(value)||0));
    try{localStorage.setItem('santa-cruise-volumes',JSON.stringify(this.volumes));}catch{}
    if(!this.ctx)return;
    const now=this.ctx.currentTime;
    if(key==='main')this.bus.gain.setTargetAtTime(this.volumes.main/100,now,.045);
    if(key==='surround')this.surroundBus.gain.setTargetAtTime(this.volumes.surround/100,now,.045);
    if(key==='music')this.updateMusicLevel();
  }
  updateMusicLevel(){
    if(!this.musicBus)return;
    const now=this.ctx.currentTime,g=this.musicBus.gain;
    g.cancelScheduledValues(now);g.setTargetAtTime(this.musicMuted ? 0 : this.volumes.music/100*(this.ducked ? .55 : 1),now,.045);
  }
  stopSanta(){
    this.santaToken++;
    if(this.santaSource){try{this.santaSource.stop();}catch{} this.santaSource=null;}
    this.ducked=false;this.updateMusicLevel();
  }
  async santaVoice(){
    if(!this.ctx||!this.samples)return;
    this.stopSanta();
    const token=this.santaToken,{santa}=await this.samples;
    if(!santa||token!==this.santaToken||this.ctx.state!=='running')return;
    const c=this.ctx,source=c.createBufferSource(),gain=c.createGain(),now=c.currentTime;
    source.buffer=santa;gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(.95,now+.025);
    gain.gain.setValueAtTime(.95,now+Math.max(.03,santa.duration-.06));
    gain.gain.exponentialRampToValueAtTime(.0001,now+santa.duration);
    source.connect(gain);gain.connect(this.surroundBus);this.santaSource=source;
    this.ducked=true;this.updateMusicLevel();
    source.onended=()=>{
      source.disconnect();gain.disconnect();
      if(this.santaSource===source){this.santaSource=null;this.ducked=false;this.updateMusicLevel();}
    };
    source.start(now);
  }
  async loadSamples(){
    const decode=async path=>{
      try {
        const response=await fetch(new URL(path,import.meta.url));
        if(!response.ok)throw new Error('Audio unavailable');
        return await this.ctx.decodeAudioData(await response.arrayBuffer());
      }catch(e){console.warn('Could not load audio',path,e);return null;}
    };
    const [elf,bells,santa,drop]=await Promise.all([
      decode('../audio/elf-singing.mp3'),decode('../audio/soft-jingle-bells.mp3'),
      decode('../audio/santa-ho-ho-ho.mp3'),decode('../audio/box-drop.mp3')
    ]);
    return {elf,bells:bells?this.smoothLoop(bells):null,santa,drop};
  }
  async boxDrop(){
    if(!this.ctx||!this.samples||this.ctx.state!=='running')return;
    const {drop}=await this.samples;
    if(!drop||this.ctx.state!=='running')return;
    const c=this.ctx,source=c.createBufferSource(),gain=c.createGain();
    if(this.dropGain===undefined){
      let peak=0;
      for(let ch=0;ch<drop.numberOfChannels;ch++){
        for(const sample of drop.getChannelData(ch))peak=Math.max(peak,Math.abs(sample));
      }
      this.dropGain=Math.min(.32,.22/Math.max(peak,.001));
    }
    source.buffer=drop;gain.gain.value=this.dropGain;
    source.connect(gain);gain.connect(this.surroundBus);
    source.onended=()=>{source.disconnect();gain.disconnect();};source.start();
  }
  smoothLoop(buffer){
    const c=this.ctx,fade=Math.min(Math.floor(c.sampleRate*.08),Math.floor(buffer.length/8));
    const result=c.createBuffer(buffer.numberOfChannels,buffer.length-fade,buffer.sampleRate);
    for(let ch=0;ch<buffer.numberOfChannels;ch++){
      const src=buffer.getChannelData(ch),dst=result.getChannelData(ch);
      dst.set(src.subarray(0,dst.length));
      for(let i=0;i<fade;i++){
        const t=i/fade;dst[i]=src[buffer.length-fade+i]*(1-t)+src[i]*t;
      }
    }
    return result;
  }
  startAmbience(buffer){
    const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();
    source.buffer=buffer;source.loop=true;
    gain.gain.setValueAtTime(.0001,this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.14,this.ctx.currentTime+.8);
    source.connect(gain);gain.connect(this.surroundBus);source.start();this.ambience=source;
  }
  stopElf(){
    this.elfToken++;this.refillRemaining=0;
    if(this.elfSource){try{this.elfSource.stop();}catch{} this.elfSource=null;}
    this.elfPan=null;
  }
  async refill(){
    this.stopElf();this.refillRemaining=REFILL_SECONDS;
    const token=this.elfToken;
    if(!this.samples)return;
    const {elf}=await this.samples;
    if(!elf||token!==this.elfToken||this.refillRemaining<=0)return;
    const c=this.ctx,source=c.createBufferSource(),gain=c.createGain();
    const pan=c.createStereoPanner?c.createStereoPanner():c.createGain();
    source.buffer=elf;source.playbackRate.value=elf.duration/REFILL_SECONDS;
    const elapsed=Math.max(0,REFILL_SECONDS-this.refillRemaining),now=c.currentTime;
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(.90,now+.045);
    gain.gain.setValueAtTime(.90,now+Math.max(.05,this.refillRemaining-.10));
    gain.gain.exponentialRampToValueAtTime(.0001,now+this.refillRemaining);
    source.connect(gain);gain.connect(pan);pan.connect(this.surroundBus);
    this.elfSource=source;this.elfPan=pan;
    source.onended=()=>{source.disconnect();gain.disconnect();pan.disconnect();
      if(this.elfSource===source){this.elfSource=null;this.elfPan=null;}};
    source.start(now,Math.min(elf.duration-.001,elapsed*source.playbackRate.value));
  }
  updateRefill(remaining){
    if(remaining<=0){if(this.refillRemaining>0)this.stopElf();return;}
    this.refillRemaining=remaining;
    if(this.elfPan?.pan){
      const flight=courierFlight(1-remaining/REFILL_SECONDS);
      this.elfPan.pan.setTargetAtTime(Math.max(-.9,Math.min(.9,flight.x/15)),this.ctx.currentTime,.08);
    }
  }
  cue(kind){
    if(!this.ctx||this.ctx.state!=='running')return;
    const t=this.ctx.currentTime+.005;
    // Non-pitched UI feedback uses a short filtered noise burst.
    const c=this.ctx, len=Math.floor(c.sampleRate*(kind==='miss'?.14:.08));
    const b=c.createBuffer(1,len,c.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
    const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    s.buffer=b;f.type='bandpass';f.frequency.value=kind==='miss'?250:kind==='arrival'?2400:1400;
    g.gain.value=.13;s.connect(f);f.connect(g);g.connect(this.surroundBus);s.start(t);
  }
}
