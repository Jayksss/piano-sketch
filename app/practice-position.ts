export type PracticePosition={beat:number;page:number;speed:number;hand:'both'|'right'|'left';loop:boolean;rangeStart:number;rangeEnd:number;metronome:boolean;countIn:boolean;bpm:number};
export function normalizePosition(value:Partial<PracticePosition>|null,bars:number,end:number,bpm:number):PracticePosition{
 const number=(v:unknown,fallback:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
 const from=Math.floor(number(value?.rangeStart,1,1,bars)),to=Math.floor(number(value?.rangeEnd,bars,from,bars));
 return{beat:number(value?.beat,0,0,Math.max(0,end-.0001)),page:Math.floor(number(value?.page,0,0,511)),speed:number(value?.speed,100,25,150),hand:value?.hand==='right'||value?.hand==='left'?value.hand:'both',loop:value?.loop===true,rangeStart:from,rangeEnd:to,metronome:value?.metronome===true,countIn:value?.countIn!==false,bpm:number(value?.bpm,bpm,30,180)};
}
export function readPosition(id:string,bars:number,end:number,bpm:number){let value=null;try{value=JSON.parse(localStorage.getItem('piano-position:'+id)||'null')}catch{}return normalizePosition(value,bars,end,bpm)}
export function writePosition(id:string,value:PracticePosition){try{localStorage.setItem('piano-position:'+id,JSON.stringify(value));return true}catch{return false}}
