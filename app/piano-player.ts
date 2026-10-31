import {playbackNotes} from './musicxml';
export type PlayNote={step:number;alt:number;beat:number;dur:number;hand:number;rest:boolean;tieStart?:boolean;tieStop?:boolean;part?:number;staff?:number;voice?:string};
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
export type PracticeOptions={start?:number;end?:number;loop?:boolean;hand?:'both'|'right'|'left';metronome?:boolean;countIn?:number;countUnit?:number;clicks?:{beat:number;accent:boolean}[]};
export function practiceNotes(notes:readonly PlayNote[],start:number,end:number,hand:PracticeOptions['hand']='both'){
 return playbackNotes([...notes]).filter(n=>hand==='both'||n.hand===(hand==='right'?0:1)).filter(n=>n.beat<end&&n.beat+n.dur>start).map(n=>({...n,beat:Math.max(start,n.beat),dur:Math.min(end,n.beat+n.dur)-Math.max(start,n.beat)}));
}
type Callbacks={onBeat:(beat:number)=>void;onEnd:()=>void;onStatus:(message:string)=>void;onLevel:(level:number)=>void};
type OfflineFactory=(channels:number,length:number,sampleRate:number)=>OfflineAudioContext;
export async function renderPracticeAudio(notes:readonly PlayNote[],bpm:number,options:PracticeOptions,makeOffline:OfflineFactory=(c,l,r)=>new OfflineAudioContext(c,l,r),cancelled:()=>boolean=()=>false){
 const from=options.start??0,to=options.end??Math.max(...notes.map(n=>n.beat+n.dur)),seconds=60/bpm,countIn=options.countIn??0,unit=options.countUnit??1,duration=(to-from)*seconds,lead=countIn*seconds,sampleRate=22050;
 if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(lead)||lead<0||!Number.isFinite(unit)||unit<=0)throw Error('재생 구간 또는 카운트가 올바르지 않습니다.');
 if(duration+lead>1200)throw Error('한 번에 준비할 수 있는 재생 길이는 20분입니다. 구간 반복으로 연습 범위를 줄여 주세요.');
 const selected=practiceNotes(notes,from,to,options.hand??'both');if(!selected.length)throw Error('선택한 구간과 손에 재생할 음표가 없습니다.');
 const offline=makeOffline(1,Math.ceil((lead+duration+.25)*sampleRate),sampleRate);let scheduled=0;
 for(const n of selected){if(cancelled())throw Error('재생 준비 취소');schedulePianoNote(offline,offline.destination,noteFrequency(n),lead+(n.beat-from)*seconds,n.dur*seconds);if(++scheduled%128===0)await new Promise<void>(resolve=>setTimeout(resolve,0))}
 for(let beat=0;beat<countIn;beat+=unit)schedulePianoNote(offline,offline.destination,beat===0?1400:950,beat*seconds,.035);
 if(options.metronome)for(const c of options.clicks??[]){if(c.beat>=from&&c.beat<to)schedulePianoNote(offline,offline.destination,c.accent?1400:950,lead+(c.beat-from)*seconds,.035)}
 const buffer=await offline.startRendering();if(cancelled())throw Error('재생 준비 취소');
 // Fold release tails over the native loop boundary, so the repeated audio has no artificial gap.
 if(options.loop){const data=buffer.getChannelData(0),begin=Math.round(lead*sampleRate),finish=Math.round((lead+duration)*sampleRate),span=finish-begin;for(let i=finish;i<data.length;i++)data[begin+(i-finish)%span]+=data[i]}
 return{buffer,from,to,seconds,lead,duration};
}
export class PianoPlayer{
 private context:AudioContext|null=null;private master:GainNode|null=null;private analyser:AnalyserNode|null=null;private compressor:DynamicsCompressorNode|null=null;private source:AudioBufferSourceNode|null=null;
 private timer:ReturnType<typeof setInterval>|null=null;private generation=0;private volume=.8;private disposed=false;isPlaying=false;
 private cached:{key:string;audio:Awaited<ReturnType<typeof renderPracticeAudio>>}|null=null;
 constructor(private callbacks:Callbacks,private makeContext:()=>AudioContext=()=>{const Ctor=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!Ctor)throw Error('이 브라우저는 오디오 재생을 지원하지 않습니다.');return new Ctor({latencyHint:'interactive'})},private makeOffline:OfflineFactory=(c,l,r)=>new OfflineAudioContext(c,l,r)){}
 setVolume(value:number){this.volume=Math.max(0,Math.min(1,value));if(this.master&&this.context)this.master.gain.setTargetAtTime(this.volume,this.context.currentTime,.02)}
 private async unlock(){
  if(!this.context||this.context.state==='closed'){
   const context=this.makeContext();this.context=context;const compressor=context.createDynamicsCompressor(),master=context.createGain(),analyser=context.createAnalyser();analyser.fftSize=256;compressor.threshold.value=-16;compressor.ratio.value=5;compressor.connect(master);master.gain.value=this.volume;master.connect(analyser);analyser.connect(context.destination);this.compressor=compressor;this.master=master;this.analyser=analyser;
   context.onstatechange=()=>{if(!this.disposed&&this.isPlaying&&context.state!=='running'){this.stop(false);this.callbacks.onBeat(-1);this.callbacks.onLevel(0);this.callbacks.onEnd();this.callbacks.onStatus('브라우저가 오디오를 일시 정지했습니다. 재생을 다시 눌러 주세요.')}};
  }
  const context=this.context;let timeout:ReturnType<typeof setTimeout>|undefined;
  try{await Promise.race([context.resume(),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(Error('소리 재생이 허용되지 않았습니다. 브라우저의 탭 음소거·사이트 소리 설정을 확인해 주세요.')),2000)})])}finally{clearTimeout(timeout)}
  if(context.state!=='running')throw Error('오디오 연결이 중단됐습니다. 브라우저의 소리 설정을 확인해 주세요.');return context;
 }
 async play(notes:readonly PlayNote[],bpm:number,options:PracticeOptions={}):Promise<boolean>{
  this.stop(false);const run=++this.generation;if(!(Number.isFinite(bpm)&&bpm>0&&bpm<=400))throw Error('템포가 올바르지 않습니다.');
  for(const n of notes){if(!Number.isFinite(n.beat)||n.beat<0||!Number.isFinite(n.dur)||n.dur<=0)throw Error('음표의 재생 위치 또는 길이가 올바르지 않습니다.');if(!n.rest)noteFrequency(n)}
  const context=await this.unlock();if(run!==this.generation||this.disposed)return false;this.callbacks.onStatus('끊김 없는 재생을 위해 음원을 준비하고 있습니다…');
  const key=JSON.stringify([notes,bpm,options]);let audio:Awaited<ReturnType<typeof renderPracticeAudio>>;
  try{audio=this.cached?.key===key?this.cached.audio:await renderPracticeAudio(notes,bpm,options,this.makeOffline,()=>run!==this.generation||this.disposed)}catch(e){if(run!==this.generation||this.disposed)return false;throw e}
  if(run!==this.generation||this.disposed)return false;if(context.state!=='running')throw Error('음원 준비 중 오디오가 중단됐습니다. 재생을 다시 눌러 주세요.');this.cached={key,audio};
  const source=context.createBufferSource();source.buffer=audio.buffer;source.connect(this.compressor!);source.loop=!!options.loop;source.loopStart=audio.lead;source.loopEnd=audio.lead+audio.duration;const start=context.currentTime+.08;this.source=source;this.isPlaying=true;
  const finish=()=>{if(run!==this.generation)return;this.stop(false);this.callbacks.onLevel(0);this.callbacks.onStatus('재생 완료');this.callbacks.onEnd()};source.onended=finish;
  const samples=new Float32Array(256);let lastStatus='';
  const tick=()=>{if(run!==this.generation||context.state!=='running')return;const elapsed=context.currentTime-start-audio.lead,position=elapsed/audio.seconds,length=audio.to-audio.from;this.callbacks.onBeat(position<0?-1:audio.from+(options.loop?position%length:Math.min(length,position)));this.analyser?.getFloatTimeDomainData(samples);let peak=0;for(const x of samples)peak=Math.max(peak,Math.abs(x));this.callbacks.onLevel(Math.min(1,peak*3));const status=position<0?'시작 카운트 중…':this.volume===0?'음량이 0%입니다. 음량을 올려 주세요.':options.loop?'구간 반복 재생 중':'오디오 연결됨 · 재생 중';if(status!==lastStatus){this.callbacks.onStatus(status);lastStatus=status}if(!options.loop&&elapsed>audio.duration+.3)finish()};
  source.start(start);tick();this.timer=setInterval(tick,100);return true;
 }
 async test(){const started=await this.play([{step:33,alt:0,beat:0,dur:1,hand:0,rest:false}],120);if(started)this.callbacks.onStatus('소리 테스트 중 · 라 음이 들리는지 확인해 주세요.');return started}
 stop(notify=true){this.generation++;this.isPlaying=false;if(this.timer)clearInterval(this.timer);this.timer=null;if(this.source){this.source.onended=null;try{this.source.stop()}catch{}this.source.disconnect();this.source=null}if(notify&&!this.disposed){this.callbacks.onBeat(-1);this.callbacks.onLevel(0);this.callbacks.onStatus('재생 정지');this.callbacks.onEnd()}}
 dispose(){this.disposed=true;this.stop(false);this.cached=null;if(this.context){this.context.onstatechange=null;void this.context.close().catch(()=>{})}this.context=null}
}
