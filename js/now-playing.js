export function createNowPlaying(){
  const root=document.querySelector('#now-playing'),toggle=root.querySelector('button');
  const status=root.querySelector('.track-status'),title=root.querySelector('.track-title');
  const artist=root.querySelector('.track-artist'),count=root.querySelector('.track-count');
  let timer=null,pinned=false,hasTrack=false,visible=false;
  function expand(open){
    root.classList.toggle('expanded',open);toggle.setAttribute('aria-expanded',String(open));
  }
  toggle.addEventListener('click',()=>{
    pinned=!root.classList.contains('expanded');expand(pinned);
    clearTimeout(timer);
  });
  return {
    setVisible(value){visible=value;root.hidden=!(visible&&hasTrack);},
    show(track){
      hasTrack=true;root.hidden=!visible;
      status.textContent=track.phase==='up-next'?'Up next':'Now playing';
      title.textContent=track.title;artist.textContent=track.artist;
      count.textContent=String(track.index+1).padStart(2,'0')+' / '+String(track.total).padStart(2,'0');
      expand(true);clearTimeout(timer);
      if(!pinned)timer=setTimeout(()=>expand(false),track.phase==='up-next'?3500:5500);
    }
  };
}
