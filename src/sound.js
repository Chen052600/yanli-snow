// Quiet filtered wind with a pair of short snow-crunch transients per step.
export function ambience(){
  let audio,master,buffer,active=false,enabled=true,foot=0;
  function level(){
    if(!audio)return;
    master.gain.setTargetAtTime(active&&enabled?1:0,audio.currentTime,.13);
  }
  function open(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio||!enabled)return;
    if(!audio)try{
      audio=new Audio();
      master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
      buffer=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate);
      const samples=buffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      const breeze=audio.createBufferSource(),filter=audio.createBiquadFilter(),vol=audio.createGain();
      breeze.buffer=buffer;breeze.loop=true;
      filter.type='lowpass';filter.frequency.value=455;vol.gain.value=.125;
      const wave=audio.createOscillator(),range=audio.createGain();
      range.gain.value=140;wave.frequency.value=.087;
      wave.connect(range).connect(filter.frequency);wave.start();
      breeze.connect(filter).connect(vol).connect(master);breeze.start();
    }catch{return;}
    audio.resume().catch(()=>{});level();
  }
  return {
    set(v){enabled=v;if(v)open();level();},
    play(v){active=v;if(v)open();level();},
    step(a){
      const n=Math.floor(a.stride/Math.PI);
      if(n===foot)return;foot=n;
      if(!audio||!active||!enabled||!a.onGround||a.walk<.3)return;
      for(const j of [0,1]){
        const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),vol=audio.createGain();
        src.buffer=buffer;src.playbackRate.value=.88+Math.random()*.26;
        filter.type='bandpass';filter.frequency.value=(j?1800:210)*src.playbackRate.value;filter.Q.value=.79;
        const t=audio.currentTime+j*.039;
        vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(j?.088:.55,t+.019);
        vol.gain.exponentialRampToValueAtTime(.0001,t+.25);
        src.connect(filter).connect(vol).connect(master);src.start(t,Math.random()*3,.3);
      }
    }
  };
}
