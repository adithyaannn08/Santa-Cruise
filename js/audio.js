import { REFILL_SECONDS, courierFlight } from './courier.js';
/* Melody from ANTIOCH, The Lutheran Hymnary (1913), no. 201.
   Public-domain tune, Lowell Mason. Quarter-note beat units. */
const phrase=[
  [72,1.5],[71,.5],[69,1],[67,1],[65,1],[64,1],[62,1],[60,1],
  [67,1],[69,1],[69,1],[71,1],[71,1],[72,2]
];
let pos=0;
const notes=phrase.map(([m,d])=>{const n={m,at:pos,d};pos+=d;return n;});
const length=pos;
export class Audio {
  constructor(){this.ctx=null;this.next=0;this.speed=1;this.bus=null;this.filter=null;this.lastBeat=0;
    this.samples=null;this.ambience=null;this.elfSource=null;this.elfPan=null;
    this.elfToken=0;this.refillRemaining=0;this.santaSource=null;this.santaToken=0;
    this.musicBus=null;this.ducked=false;
    try{this.musicMuted=localStorage.getItem('santa-cruise-music-muted')==='true';}
    catch{this.musicMuted=false;}
  }
  async start(){
    if(!this.ctx){
      const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
      this.ctx=new A();this.bus=this.ctx.createGain();this.bus.gain.value=.23;
      this.filter=this.ctx.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=12000;
      this.bus.connect(this.filter);this.filter.connect(this.ctx.destination);
      this.musicBus=this.ctx.createGain();
      this.musicBus.gain.value=this.musicMuted?0:1;this.musicBus.connect(this.bus);
    }
    await this.ctx.resume();
    if(!this.samples)this.samples=this.loadSamples();
    this.samples.then(({bells})=>{
      if(bells&&!this.ambience&&this.ctx.state==='running')this.startAmbience(bells);
    });
  }
  pause(){if(this.ctx?.state==='running') this.ctx.suspend();}
  seek(beat=0){
    this.next=beat;this.lastBeat=beat;this.stopElf();this.stopSanta();
  }
  setMusicMuted(muted){
    this.musicMuted=Boolean(muted);
    try{localStorage.setItem('santa-cruise-music-muted',String(this.musicMuted));}catch{}
    this.updateMusicLevel();
  }
  updateMusicLevel(){
    if(!this.musicBus)return;
    const now=this.ctx.currentTime,g=this.musicBus.gain;
    g.cancelScheduledValues(now);g.setTargetAtTime(this.musicMuted ? 0 : this.ducked ? .55 : 1,now,.045);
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
    source.connect(gain);gain.connect(this.bus);this.santaSource=source;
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
    const [elf,bells,santa]=await Promise.all([
      decode('../audio/elf-singing.mp3'),decode('../audio/soft-jingle-bells.mp3'),
      decode('../audio/santa-ho-ho-ho.mp3')
    ]);
    return {elf,bells:bells?this.smoothLoop(bells):null,santa};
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
    source.connect(gain);gain.connect(this.bus);source.start();this.ambience=source;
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
    source.connect(gain);gain.connect(pan);pan.connect(this.bus);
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
  tone(m,t,d,volume,type='sine',bell=false){
    if(!this.ctx)return;
    const c=this.ctx, f=440*Math.pow(2,(m-69)/12);
    const partials=bell?[[1,1],[2,.36],[3,.14],[4.12,.07]]:[[1,1]];
    for(const [ratio,amp] of partials){
      const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f*ratio;
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*amp),t+.009);
      g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(.04,d));
      o.connect(g);g.connect(this.musicBus);o.start(t);o.stop(t+d+.02);
    }
  }
  tick(beat,speed,dt){
    if(!this.ctx||this.ctx.state!=='running')return;
    this.speed+=(speed-this.speed)*Math.min(1,dt*4);
    const rate=100*this.speed/60, now=this.ctx.currentTime;
    if(beat<this.lastBeat||this.next<beat-.12)this.next=beat;
    this.lastBeat=beat;
    while(this.next<beat+rate*.09){
      const phase=((this.next%length)+length)%length;
      const n=notes.find(n=>Math.abs(n.at-phase)<.001);
      if(n){
        const t=now+Math.max(0,(this.next-beat)/rate);
        this.tone(n.m,t,Math.min(.8,n.d/rate*.87),.24,'sine',true);
        this.tone(n.m-12,t,Math.min(.9,n.d/rate*.9),.14,'triangle');
      }
      // Advance to the next score onset, including fractional beats.
      const base=this.next-phase;
      const following=notes.find(n=>n.at>phase+.0001);
      this.next=following?base+following.at:base+length;
      if(this.next<=beat-.2) this.next=beat;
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
    g.gain.value=.13;s.connect(f);f.connect(g);g.connect(this.bus);s.start(t);
    if(kind==='miss'){
      this.filter.frequency.cancelScheduledValues(t);this.filter.frequency.setValueAtTime(950,t);
      this.filter.frequency.exponentialRampToValueAtTime(12000,t+.55);
    }
  }
}
