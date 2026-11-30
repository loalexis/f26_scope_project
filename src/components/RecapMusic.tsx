'use client';

import {useEffect,useRef,useState} from 'react';
import {Music2,Volume2,VolumeX} from 'lucide-react';

// An original, quiet four-chord music-box loop. All sound is made locally.
function createSoundtrack(volume:number){
 const context=new AudioContext();
 const master=context.createGain();master.gain.value=0;master.connect(context.destination);
 const delay=context.createDelay(2);delay.delayTime.value=.65;
 const echo=context.createGain();echo.gain.value=.2;
 delay.connect(echo);echo.connect(delay);echo.connect(master);
 const chords=[[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,67]];
 let next=context.currentTime+.08,bar=0,disposed=false;
 const voices=new Set<OscillatorNode>();
 function tone(midi:number,start:number,duration:number,level:number){
  const oscillator=context.createOscillator(),envelope=context.createGain();
  oscillator.type='sine';oscillator.frequency.value=440*2**((midi-69)/12);
  envelope.gain.setValueAtTime(0,start);
  envelope.gain.linearRampToValueAtTime(level,start+.04);
  envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
  oscillator.connect(envelope);envelope.connect(master);envelope.connect(delay);
  voices.add(oscillator);
  oscillator.onended=()=>{voices.delete(oscillator);oscillator.disconnect();envelope.disconnect();};
  oscillator.start(start);oscillator.stop(start+duration+.05);
 }
 function schedule(){
  if(disposed||context.state!=='running')return;
  while(next<context.currentTime+1){
   const chord=chords[bar%chords.length];
   // A soft low foundation, then an unhurried broken chord.
   tone(chord[0]-12,next,5.8,.14);
   [0,2,1,3,2,1].forEach((index,i)=>tone(chord[index]+12,next+i*.9,2.7,.11));
   next+=6.4;bar++;
  }
 }
 const timer=window.setInterval(schedule,250);
 return {
  async start(){await context.resume();if(disposed)return;master.gain.setTargetAtTime(volume*.5,context.currentTime,.2);schedule();},
  volume(value:number){if(!disposed)master.gain.setTargetAtTime(value*.5,context.currentTime,.12);},
  stop(){if(disposed)return;disposed=true;clearInterval(timer);master.gain.cancelScheduledValues(context.currentTime);master.gain.setTargetAtTime(0,context.currentTime,.04);window.setTimeout(()=>{for(const voice of voices){try{voice.stop();}catch{/* Voice may have already ended. */}}void context.close().catch(()=>{});},220);},
 };
}

export default function RecapMusic(){
 const [playing,setPlaying]=useState(false),[volume,setVolume]=useState(30),[error,setError]=useState(''),[starting,setStarting]=useState(false);
 const player=useRef<ReturnType<typeof createSoundtrack>|null>(null),mounted=useRef(true);
 function stop(){const current=player.current;player.current=null;current?.stop();setPlaying(false);setStarting(false);}
 useEffect(()=>{
  mounted.current=true;
  const hide=()=>{if(document.hidden)stop();};
  document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',hide);
  return ()=>{mounted.current=false;document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',hide);player.current?.stop();player.current=null;};
 },[]);
 async function toggle(){
  if(player.current){stop();return;}
  setError('');setStarting(true);
  let current:ReturnType<typeof createSoundtrack>|undefined;
  try{
   current=createSoundtrack(volume/100);player.current=current;
   await current.start();
   if(mounted.current&&player.current===current){setPlaying(true);setStarting(false);}
  }catch{
   current?.stop();if(player.current===current)player.current=null;
   if(mounted.current){setPlaying(false);setStarting(false);setError('Music couldn’t start. Try again in your browser.');}
  }
 }
 return <div className="recap-music-area">
  <div className="recap-music">
   <button type="button" className="recap-music-toggle" aria-pressed={playing} aria-label={playing?'Pause recap music':'Play recap music'} onClick={toggle} disabled={starting}>
    {playing?<Volume2 size={15}/>:<Music2 size={15}/>}<span>{starting?'Starting…':playing?'Moonlit notes · on':'Add a little music'}<small>{playing?'a soft music-box loop':'optional · sound is off'}</small></span>
   </button>
   {playing&&<label className="recap-volume"><VolumeX size={13} aria-hidden="true"/><span className="sr-only">Recap music volume</span><input type="range" min="0" max="100" step="1" value={volume} onChange={e=>{const value=Number(e.target.value);setVolume(value);player.current?.volume(value/100);}}/><span>{volume}%</span></label>}
  </div>
  {error&&<p role="status" className="recap-music-error">{error}</p>}
 </div>;
}
