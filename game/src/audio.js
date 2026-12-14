export function createAudio() {
  let context=null,master=null,oscillator=null,muted=true;
  const ensure=()=>{
    if(context)return;
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(!AudioContextClass)return;
    context=new AudioContextClass();
    master=context.createGain();master.gain.value=muted?0:.12;master.connect(context.destination);
    oscillator=context.createOscillator();oscillator.type='sine';oscillator.frequency.value=55;
    const low=context.createBiquadFilter();low.type='lowpass';low.frequency.value=130;
    const drone=context.createGain();drone.gain.value=.18;
    oscillator.connect(low);low.connect(drone);drone.connect(master);oscillator.start();
    const overtone=context.createOscillator(),overtoneGain=context.createGain();
    overtone.type='triangle';overtone.frequency.value=82.4;overtoneGain.gain.value=.045;
    overtone.connect(overtoneGain);overtoneGain.connect(master);overtone.start();
  };
  return {
    start(){ensure();if(context?.state==='suspended')void context.resume();},
    setMuted(value){muted=value;if(context&&master)master.gain.setTargetAtTime(muted?0:.12,context.currentTime,.08);},
    get muted(){return muted;},
    play(name='strike'){
      if(muted)return;
      ensure();if(!context||!master)return;
      if(context.state==='suspended')void context.resume();
      const now=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
      const notes={move:[420,.08],strike:[150,.2],cast:[680,.28],turn:[260,.4]};
      const [frequency,duration]=notes[name]??notes.strike;
      osc.type=name==='strike'?'triangle':'sine';osc.frequency.setValueAtTime(frequency,now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(55,frequency*.48),now+duration);
      gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.24,now+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
      osc.connect(gain);gain.connect(master);osc.start(now);osc.stop(now+duration+.01);
    },
  };
}
