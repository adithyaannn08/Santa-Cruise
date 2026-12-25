const symbols=['●','◆','▲','★'];
export function createTimingGuide(){
  const lanes=[...document.querySelectorAll('.lanes [data-lane]')];
  const markers=lanes.map((button,i)=>{
    button.replaceChildren();
    const symbol=document.createElement('span');symbol.className='lane-symbol';symbol.textContent=symbols[i];
    button.append(symbol);
    return new Map();
  });
  return function updateGuide(houses,housePositions,flightDistance){
    const active=lanes.map(()=>new Set());
    for(let i=0;i<houses.length;i+=4){
      const [id,lane,target,status]=houses.slice(i,i+4);
      const distance=housePositions.get(id)-flightDistance;
      if(status!==0||distance>4.5||distance<-.55)continue;
      const map=markers[lane];let note=map.get(id);
      if(!note){
        note=document.createElement('span');note.className='timing-note';
        note.textContent=symbols[lane];lanes[lane].append(note);map.set(id,note);
      }
      // The target reaches the fixed strike line when the Rust clock reaches its beat.
      note.style.top=(77-distance*15.5)+'%';
      active[lane].add(id);
    }
    lanes.forEach((button,i)=>{
      for(const [id,note] of markers[i])if(!active[i].has(id)){note.remove();markers[i].delete(id);}
      button.classList.toggle('approaching',[...markers[i].values()].some(n=>Math.abs(parseFloat(n.style.top)-77)<3));
    });
  };
}
