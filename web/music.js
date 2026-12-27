export function initMusicPlayer(root=document){
  const button=root.getElementById('musicPlay'),track=root.getElementById('musicTrack')
  const volume=root.getElementById('musicVolume'),status=root.getElementById('musicStatus')
  let audio=null,playing=false,request=0
  function render(){
    button.textContent=playing?'■ Stop':'▶ Play'
    button.setAttribute('aria-label',playing?'Stop music':'Play music')
    button.setAttribute('aria-pressed',String(playing))
  }
  function stop(){
    request++;playing=false
    if(audio){audio.pause();audio.currentTime=0}
    render()
  }
  function failed(){
    stop()
    status.textContent='Could not play this tune. Try Play again.'
    status.hidden=false
  }
  async function start(){
    const current=++request
    status.hidden=true
    try{
      if(!audio){
        audio=root.createElement('audio')
        audio.preload='none';audio.loop=true
        audio.src=track.value
        audio.onerror=failed
      }
      audio.volume=Number(volume.value)/100
      playing=true;render()
      await audio.play()
    }catch{
      // Stopping or changing a tune can reject an earlier play request.
      if(current===request)failed()
    }
  }
  button.onclick=()=>playing?stop():start()
  track.onchange=()=>{
    const resume=playing
    stop();status.hidden=true
    if(audio)audio.src=track.value
    if(resume)return start()
  }
  volume.oninput=()=>{
    volume.setAttribute('aria-valuetext',volume.value+' percent')
    if(audio)audio.volume=Number(volume.value)/100
  }
  render()
}
