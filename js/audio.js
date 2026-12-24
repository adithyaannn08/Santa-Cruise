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
  constructor(){this.ctx=null;this.next=0;this.speed=1;this.bus=null;this.filter=null;this.lastBeat=0;}
  async start(){
    if(!this.ctx){
      const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
      this.ctx=new A();this.bus=this.ctx.createGain();this.bus.gain.value=.23;
      this.filter=this.ctx.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=12000;
      this.bus.connect(this.filter);this.filter.connect(this.ctx.destination);
    }
    await this.ctx.resume();
  }
  pause(){if(this.ctx?.state==='running') this.ctx.suspend();}
  seek(beat=0){this.next=beat;this.lastBeat=beat;}
  tone(m,t,d,volume,type='sine',bell=false){
    if(!this.ctx)return;
    const c=this.ctx, f=440*Math.pow(2,(m-69)/12);
    const partials=bell?[[1,1],[2,.36],[3,.14],[4.12,.07]]:[[1,1]];
    for(const [ratio,amp] of partials){
      const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f*ratio;
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*amp),t+.009);
      g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(.04,d));
      o.connect(g);g.connect(this.bus);o.start(t);o.stop(t+d+.02);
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
