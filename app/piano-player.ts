import {playbackNotes} from './musicxml';
import {toneDefinition,tonePreviewNotes,type PianoTone} from './piano-tones';
export type PlayNote={step:number;alt:number;beat:number;dur:number;hand:number;rest:boolean;tieStart?:boolean;tieStop?:boolean;part?:number;staff?:number;voice?:string};
export function noteFrequency(note:PlayNote):number{
 const midi=(Math.floor(note.step/7)+1)*12+[0,2,4,5,7,9,11][note.step%7]+note.alt;
 if(!Number.isInteger(note.step)||note.step<0||!Number.isFinite(midi)||midi<0||midi>127)throw Error('재생할 수 없는 음높이가 있습니다. 악보를 확인해 주세요.');
 return 440*2**((midi-69)/12);
}
export function schedulePianoNote(context:BaseAudioContext,destination:AudioNode,frequency:number,time:number,duration:number,onEnded:()=>void=()=>{},tone:PianoTone='classic'):()=>void{
 const profile=toneDefinition(tone),start=Math.max(context.currentTime+.005,time),length=Math.max(.03,duration),gain=context.createGain();gain.connect(destination);
 gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(profile.peak,start+profile.attack);gain.gain.exponentialRampToValueAtTime(profile.sustain,start+Math.max(profile.attack+.007,length*.75));gain.gain.exponentialRampToValueAtTime(.0001,start+length+profile.release);
 const oscillators=profile.partials.map((harmonic,index)=>{const oscillator=context.createOscillator(),mix=context.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency*harmonic,start);mix.gain.value=profile.weights[index];if(index>0&&profile.damping){mix.gain.setValueAtTime(profile.weights[index],start);mix.gain.exponentialRampToValueAtTime(Math.max(.0001,profile.weights[index]*.25),start+Math.max(profile.attack+.01,Math.min(length,profile.damping)))}oscillator.connect(mix);mix.connect(gain);oscillator.start(start);oscillator.stop(start+length+profile.release+.02);return{oscillator,mix}});
 let released=false;const release=()=>{if(released)return;released=true;for(const {oscillator,mix} of oscillators){try{oscillator.stop()}catch{}oscillator.disconnect();mix.disconnect()}gain.disconnect();onEnded()};oscillators[0].oscillator.onended=release;return release;
}
export type PracticeOptions={start?:number;end?:number;loop?:boolean;hand?:'both'|'right'|'left';metronome?:boolean;countIn?:number;countUnit?:number;clicks?:{beat:number;accent:boolean}[]};
export function practiceNotes(notes:readonly PlayNote[],start:number,end:number,hand:PracticeOptions['hand']='both'){
 return playbackNotes([...notes]).filter(n=>hand==='both'||n.hand===(hand==='right'?0:1)).filter(n=>n.beat<end&&n.beat+n.dur>start).map(n=>({...n,beat:Math.max(start,n.beat),dur:Math.min(end,n.beat+n.dur)-Math.max(start,n.beat)}));
}
type Callbacks={onBeat:(beat:number)=>void;onEnd:()=>void;onStatus:(message:string)=>void;onLevel:(level:number)=>void};
export class PianoPlayer{
 private context:AudioContext|null=null;private master:GainNode|null=null;private compressor:DynamicsCompressorNode|null=null;private analyser:AnalyserNode|null=null;
 private releases=new Set<()=>void>();private timer:ReturnType<typeof setInterval>|null=null;private generation=0;private volume=.8;private tone:PianoTone='classic';private disposed=false;isPlaying=false;
 constructor(private callbacks:Callbacks,private makeContext:()=>AudioContext=()=>{const Ctor=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!Ctor)throw Error('이 브라우저는 오디오 재생을 지원하지 않습니다.');return new Ctor({latencyHint:'interactive'})}){}
 setTone(value:PianoTone){this.tone=value}
 setVolume(value:number){this.volume=Math.max(0,Math.min(1,value));if(this.master&&this.context)this.master.gain.setTargetAtTime(this.volume,this.context.currentTime,.02)}
 private async unlock(){
  if(!this.context||this.context.state==='closed'){
   const context=this.makeContext();this.context=context;const compressor=context.createDynamicsCompressor(),master=context.createGain(),analyser=context.createAnalyser();analyser.fftSize=256;compressor.threshold.value=-16;compressor.ratio.value=5;compressor.connect(master);master.gain.value=this.volume;master.connect(analyser);analyser.connect(context.destination);this.compressor=compressor;this.master=master;this.analyser=analyser;
   context.onstatechange=()=>{if(!this.disposed&&this.isPlaying&&context.state!=='running')this.callbacks.onStatus('브라우저가 오디오를 일시 정지했습니다. 정지 후 재생을 다시 눌러 주세요.')};
  }
  const context=this.context;let timeout:ReturnType<typeof setTimeout>|undefined;
  try{await Promise.race([context.resume(),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(Error('소리 재생이 허용되지 않았습니다. 브라우저의 탭 음소거·사이트 소리 설정을 확인하고 재생을 다시 눌러 주세요.')),2000)})])}finally{clearTimeout(timeout)}
  if(context.state!=='running')throw Error('오디오 연결이 중단됐습니다. 브라우저의 소리 설정을 확인해 주세요.');return context;
 }
 async play(notes:readonly PlayNote[],bpm:number,options:PracticeOptions={}):Promise<boolean>{
  this.stop(false);const run=++this.generation;this.callbacks.onStatus('오디오 연결 중…');
  if(!(Number.isFinite(bpm)&&bpm>0&&bpm<=400))throw Error('템포가 올바르지 않습니다.');
  const source=notes.filter(n=>!n.rest);if(!source.length)throw Error('재생할 음표가 없습니다.');
  for(const n of notes){if(!Number.isFinite(n.beat)||n.beat<0||!Number.isFinite(n.dur)||n.dur<=0)throw Error('음표의 재생 위치 또는 길이가 올바르지 않습니다. 인식 결과를 확인해 주세요.');if(!n.rest)noteFrequency(n)}
  const from=options.start??0,to=options.end??Math.max(...notes.map(n=>n.beat+n.dur));
  if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to<=from)throw Error('반복 구간을 확인해 주세요.');
  const selected=practiceNotes(notes,from,to,options.hand??'both');if(!selected.length)throw Error('선택한 구간과 손에 재생할 음표가 없습니다.');
  const context=await this.unlock();if(run!==this.generation||this.disposed)return false;
  const selectedTone=this.tone;
  const seconds=60/bpm,countIn=options.countIn??0,countUnit=options.countUnit??1,start=context.currentTime+.08,countEnd=start+countIn*seconds,length=to-from;
  const events=[...selected.map(n=>({beat:n.beat-from,note:n as PlayNote|null,accent:false})),...(options.metronome?(options.clicks??[]).filter(c=>c.beat>=from&&c.beat<to).map(c=>({beat:c.beat-from,note:null,accent:c.accent})):[])].sort((a,b)=>a.beat-b.beat);
  let index=0,cycle=0,countIndex=0,lastUI=-Infinity;const samples=new Float32Array(256);this.isPlaying=true;this.callbacks.onBeat(countIn?-1:from);this.callbacks.onStatus(countIn?'시작 카운트 중…':'오디오 연결됨 · 재생 중');
  const click=(time:number,accent:boolean)=>{let release:()=>void;const clean=()=>{release();this.releases.delete(clean)};release=schedulePianoNote(context,this.compressor!,accent?1400:950,time,.035,()=>this.releases.delete(clean));this.releases.add(clean)};
  const tick=()=>{
   if(run!==this.generation||context.state!=='running')return;
   const now=context.currentTime,position=(now-countEnd)/seconds;
   while(countIndex*countUnit<countIn&&start+countIndex*countUnit*seconds<now+.7){click(start+countIndex*countUnit*seconds,countIndex===0);countIndex++}
   let scheduled=0;
   while(events.length&&scheduled++<10000){
    if(index>=events.length){if(!options.loop)break;index=0;cycle++}
    const event=events[index],time=countEnd+(cycle*length+event.beat)*seconds;if(time>=now+.7)break;index++;
    if(event.note){if(time+event.note.dur*seconds<now)continue;let release:()=>void;const clean=()=>{release();this.releases.delete(clean)};release=schedulePianoNote(context,this.compressor!,noteFrequency(event.note),time,event.note.dur*seconds,()=>this.releases.delete(clean),selectedTone);this.releases.add(clean)}
    else if(time>=now-.05)click(time,event.accent);
   }
   if(now-lastUI>=.08){this.callbacks.onBeat(position<0?-1:from+(options.loop?position%length:Math.min(length,position)));this.analyser?.getFloatTimeDomainData(samples);let peak=0;for(const sample of samples)peak=Math.max(peak,Math.abs(sample));this.callbacks.onLevel(Math.min(1,peak*3));lastUI=now;if(position>=0)this.callbacks.onStatus(this.volume===0?'음량이 0%입니다. 음량을 올려 주세요.':options.loop?'구간 반복 재생 중':'오디오 연결됨 · 재생 중')}
   if(!options.loop&&position>length+(selectedTone==='classic'?.4:(toneDefinition(selectedTone).release+.05)/seconds)){this.stop(false);this.callbacks.onLevel(0);this.callbacks.onStatus('재생 완료');this.callbacks.onEnd()}
  };
  tick();this.timer=setInterval(tick,25);return true;
 }
 async test(){const started=await this.play(tonePreviewNotes,112);if(started)this.callbacks.onStatus(toneDefinition(this.tone).name+' 음색 미리 듣기 중');return started}
 stop(notify=true){this.generation++;this.isPlaying=false;if(this.timer)clearInterval(this.timer);this.timer=null;for(const release of this.releases)release();this.releases.clear();if(notify&&!this.disposed){this.callbacks.onBeat(-1);this.callbacks.onLevel(0);this.callbacks.onStatus('재생 정지');this.callbacks.onEnd()}}
 dispose(){this.disposed=true;this.stop(false);if(this.context){this.context.onstatechange=null;void this.context.close().catch(()=>{})}this.context=null}
}
