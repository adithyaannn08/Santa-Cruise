export async function analyzeSong(file){
  const decoder=new OfflineAudioContext(1,1,11025);
  const audio=await decoder.decodeAudioData(await file.arrayBuffer());
  const hop=Math.round(audio.sampleRate/100);
  const step=hop/audio.sampleRate;
  const data=audio.getChannelData(0);
  const right=audio.numberOfChannels>1?audio.getChannelData(1):data;
  const onset=new Float32Array(Math.floor(data.length/hop));
  let bass=0, previousBass=0, previousTreble=0;
  for(let frame=0;frame<onset.length;frame++){
    let low=0, high=0;
    for(let i=frame*hop;i<(frame+1)*hop;i++){
      const sample=(data[i]+right[i])*.5;
      bass+=.09*(sample-bass);
      low+=bass*bass;
      high+=(sample-bass)**2;
    }
    low=Math.log1p(low*20);
    high=Math.log1p(high*20);
    onset[frame]=Math.max(0,low-previousBass)+.55*Math.max(0,high-previousTreble);
    previousBass=low;
    previousTreble=high;
    if(frame%4000===3999)await new Promise(resolve=>setTimeout(resolve,0));
  }

  const correlation=lag=>{
    let sum=0;
    for(let i=lag;i<onset.length;i++)sum+=onset[i]*onset[i-lag];
    return sum/Math.max(1,onset.length-lag);
  };
  let period=60, best=0;
  for(let lag=33;lag<=100&&lag*2<onset.length;lag++){
    const score=(correlation(lag)+.5*correlation(lag*2))*Math.exp(-.18*Math.log2(lag/57)**2);
    if(score>best){period=lag;best=score;}
  }
  if(!best)return {bpm:100,firstBeat:0};

  // Follow nearby attacks while preserving the pulse through softer passages.
  const pulse=position=>{
    const i=Math.round(position);
    return (onset[i]||0)+.6*((onset[i-1]||0)+(onset[i+1]||0));
  };
  let first=0, strength=-1;
  for(let phase=0;phase<period;phase++){
    let sum=0;
    for(let i=0;i<12&&phase+i*period<onset.length;i++)sum+=pulse(phase+i*period);
    if(sum>strength){first=phase;strength=sum;}
  }
  const beats=[first*step];
  let expected=first+period;
  const tolerance=Math.round(period*.16);
  while(expected<onset.length){
    let hit=expected, peak=pulse(expected);
    for(let delta=-tolerance;delta<=tolerance;delta++){
      const candidate=expected+delta;
      const score=pulse(candidate)*(1-.55*Math.abs(delta)/tolerance);
      if(score>peak){hit=candidate;peak=score;}
    }
    beats.push(hit*step);
    expected+=period+.55*(hit-expected);
  }
  return {bpm:60/(period*step),firstBeat:beats[0],beats};
}
