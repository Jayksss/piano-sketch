import {playbackNotes} from './musicxml';
export type PlayNote={step:number;alt:number;beat:number;dur:number;hand:number;rest:boolean;tieStart?:boolean;tieStop?:boolean;part?:number;staff?:number};
export function noteFrequency(note:PlayNote):number{
 const midi=(Math.floor(note.step/7)+1)*12+[0,2,4,5,7,9,11][note.step%7]+note.alt;
 if(!Number.isInteger(note.step)||note.step<0||!Number.isFinite(midi)||midi<0||midi>127)throw Error('재생할 수 없는 음높이가 있습니다. 악보를 확인해 주세요.');
 return 440*2**((midi-69)/12);
}
export function schedulePianoNote(context:BaseAudioContext,destination:AudioNode,frequency:number,time:number,duration:number,onEnded:()=>void=()=>{}):()=>void{
 const start=Math.max(context.currentTime+.005,time),length=Math.max(.03,duration),gain=context.createGain();gain.connect(destination);
 gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.22,start+.008);gain.gain.exponentialRampToValueAtTime(.07,start+Math.max(.015,length*.75));gain.gain.exponentialRampToValueAtTime(.0001,start+length+.18);
 const oscillators=[1,2,3].map((harmonic,index)=>{const oscillator=context.createOscillator(),mix=context.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency*harmonic,start);mix.gain.value=[1,.23,.07][index];oscillator.connect(mix);mix.connect(gain);oscillator.start(start);oscillator.stop(start+length+.2);return{oscillator,mix}});
 let released=false;const release=()=>{if(released)return;released=true;for(const {oscillator,mix} of oscillators){try{oscillator.stop()}catch{}oscillator.disconnect();mix.disconnect()}gain.disconnect();onEnded()};oscillators[0].oscillator.onended=release;return release;
}
type Callbacks={onBeat:(beat:number)=>void;onEnd:()=>void;onStatus:(message:string)=>void;onLevel:(level:number)=>void};
export class PianoPlayer{
 private context:AudioContext|null=null;private master:GainNode|null=null;private compressor:DynamicsCompressorNode|null=null;private analyser:AnalyserNode|null=null;
 private releases=new Set<()=>void>();private timer:ReturnType<typeof setInterval>|null=null;private generation=0;private volume=.8;private disposed=false;isPlaying=false;
 constructor(private callbacks:Callbacks,private makeContext:()=>AudioContext=()=>{const Ctor=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!Ctor)throw Error('이 브라우저는 오디오 재생을 지원하지 않습니다.');return new Ctor({latencyHint:'interactive'})}){}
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
 async play(notes:readonly PlayNote[],bpm:number):Promise<boolean>{
  this.stop(false);const run=++this.generation;this.callbacks.onStatus('오디오 연결 중…');
  if(!(Number.isFinite(bpm)&&bpm>0&&bpm<=400))throw Error('템포가 올바르지 않습니다.');
  const source=notes.filter(n=>!n.rest);if(!source.length)throw Error('재생할 음표가 없습니다.');
  for(const n of notes){if(!Number.isFinite(n.beat)||n.beat<0||!Number.isFinite(n.dur)||n.dur<=0)throw Error('음표의 재생 위치 또는 길이가 올바르지 않습니다. 인식 결과를 확인해 주세요.');if(!n.rest)noteFrequency(n)}
  const sequence=playbackNotes([...notes]).sort((a,b)=>a.beat-b.beat),context=await this.unlock();if(run!==this.generation||this.disposed)return false;
  const seconds=60/bpm,start=context.currentTime+.08,end=Math.max(...notes.map(n=>n.beat+n.dur));let index=0,lastUI=-Infinity;const samples=new Float32Array(256);this.isPlaying=true;this.callbacks.onBeat(0);this.callbacks.onStatus(this.volume===0?'음량이 0%입니다. 음량을 올려 주세요.':'오디오 연결됨 · 재생 중');
  const tick=()=>{
   if(run!==this.generation)return;
   if(context.state!=='running')return;
   const now=context.currentTime,position=(now-start)/seconds;
   while(index<sequence.length&&start+sequence[index].beat*seconds<now+.7){const n=sequence[index++];if(start+(n.beat+n.dur)*seconds<now)continue;let release:()=>void;const clean=()=>{release();this.releases.delete(clean)};release=schedulePianoNote(context,this.compressor!,noteFrequency(n),start+n.beat*seconds,n.dur*seconds,()=>this.releases.delete(clean));this.releases.add(clean)}
   if(now-lastUI>=.08){this.callbacks.onBeat(Math.max(0,position));this.analyser?.getFloatTimeDomainData(samples);let peak=0;for(const sample of samples)peak=Math.max(peak,Math.abs(sample));this.callbacks.onLevel(Math.min(1,peak*3));lastUI=now}
   if(position>end+.4){this.stop(false);this.callbacks.onLevel(0);this.callbacks.onStatus('재생 완료');this.callbacks.onEnd()}
  };
  tick();this.timer=setInterval(tick,25);return true;
 }
 async test(){const started=await this.play([{step:33,alt:0,beat:0,dur:1,hand:0,rest:false}],120);if(started)this.callbacks.onStatus('소리 테스트 중 · 라 음이 들리는지 확인해 주세요.');return started}
 stop(notify=true){this.generation++;this.isPlaying=false;if(this.timer)clearInterval(this.timer);this.timer=null;for(const release of this.releases)release();this.releases.clear();if(notify&&!this.disposed){this.callbacks.onBeat(-1);this.callbacks.onLevel(0);this.callbacks.onStatus('재생 정지');this.callbacks.onEnd()}}
 dispose(){this.disposed=true;this.stop(false);if(this.context){this.context.onstatechange=null;void this.context.close().catch(()=>{})}this.context=null}
}
