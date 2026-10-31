export type XmlNote={id:string;step:number;beat:number;dur:number;hand:number;alt:number;rest:boolean;sourceIndex:number;finger?:string;tieStart?:boolean;tieStop?:boolean;part:number;staff:number;voice:string};
export type Measure={start:number;length:number;beats:number;beatType:number;number:string;pageStart?:boolean};
export type ParsedScore={title:string;notes:XmlNote[];bpm:number;meter:number;bars:number;measures:Measure[];xml:string};
const child=(e:Element,name:string)=>Array.from(e.children||e.childNodes).find((v):v is Element=>v.nodeType===1&&(v as Element).tagName===name);
const text=(e:Element|undefined,name:string,fallback='')=>e?child(e,name)?.textContent||fallback:fallback;
const number=(e:Element|undefined,name:string,fallback:number)=>{const v=Number(text(e,name,String(fallback)));return Number.isFinite(v)?v:fallback};
const children=(e:Element,name?:string)=>Array.from(e.children||e.childNodes).filter((v):v is Element=>v.nodeType===1&&(!name||(v as Element).tagName===name));
export function parseMusicXML(xml:string,Parser:typeof DOMParser=DOMParser):ParsedScore{
 const doc=new Parser().parseFromString(xml,'application/xml');
 if(doc.getElementsByTagName('parsererror').length||doc.documentElement.tagName!=='score-partwise')throw Error('유효한 MusicXML 악보가 아닙니다.');
 const parts=children(doc.documentElement,'part');if(!parts.length)throw Error('악보 파트가 없습니다.');
 let sourceIndex=0,bpm=88;
 const partMeasures=parts.map((part,partIndex)=>{
  let divisions=1,beats=4,beatType=4;
  return children(part,'measure').map((measure)=>{
   let cursor=0,lastStart=0,end=0;const notes:XmlNote[]=[];let hasTime=false;
   for(const node of children(measure)){
    if(node.tagName==='attributes'){
     divisions=number(node,'divisions',divisions);if(divisions<=0)throw Error('음표 길이 단위가 올바르지 않습니다.');
     const time=child(node,'time');if(time){const groups=text(time,'beats',String(beats)).split('+').map(Number);beats=groups.reduce((a,b)=>a+b,0);beatType=number(time,'beat-type',beatType);hasTime=true;if(!(beats>0&&beats<=32&&beatType>0&&beatType<=64))throw Error('박자표를 읽지 못했습니다.')}
    }else if(node.tagName==='backup'){cursor-=number(node,'duration',0)/divisions;
    }else if(node.tagName==='forward'){cursor+=number(node,'duration',0)/divisions;end=Math.max(end,cursor);
    }else if(node.tagName==='direction'){
     const sound=child(node,'sound'),tempo=Number(sound?.getAttribute('tempo'));if(tempo>0)bpm=tempo;
    }else if(node.tagName==='note'){
     const index=sourceIndex++,grace=!!child(node,'grace'),chord=!!child(node,'chord');
     if(grace)continue; // Preserve grace engraving in XML; omit untimed grace playback.
     const dur=number(node,'duration',0)/divisions;if(!(dur>0))continue;
     const start=chord?lastStart:cursor;lastStart=start;if(!chord)cursor+=dur;end=Math.max(end,start+dur);
     const pitch=child(node,'pitch'),rest=!!child(node,'rest'),letter=text(pitch,'step','C'),octave=number(pitch,'octave',4),staff=number(node,'staff',1);
     if(!rest&&!pitch)continue;
     const step=octave*7+['C','D','E','F','G','A','B'].indexOf(letter);if(step<0||step>70)throw Error('음높이를 읽지 못했습니다.');
     const ties=children(node,'tie');
     notes.push({id:'xml-'+index,step,beat:start,dur,hand:staff>1?1:Math.min(1,partIndex),alt:number(pitch,'alter',0),rest,sourceIndex:index,finger:node.getElementsByTagName('fingering')[0]?.textContent||'',part:partIndex,staff,voice:text(node,'voice','1'),tieStart:ties.some(t=>t.getAttribute('type')==='start'),tieStop:ties.some(t=>t.getAttribute('type')==='stop')});
    }
   }
   return{notes,end,beats,beatType,hasTime,pageStart:children(measure,'print').some(p=>p.getAttribute('new-page')==='yes'),implicit:measure.getAttribute('implicit')==='yes',number:measure.getAttribute('number')||''};
  });
 });
 const count=Math.max(...partMeasures.map(p=>p.length));if(count>512)throw Error('512마디 이하 악보를 사용해 주세요.');
 const measures:Measure[]=[],notes:XmlNote[]=[];let start=0;
 for(let i=0;i<count;i++){
  const present=partMeasures.map(p=>p[i]).filter(Boolean),base=present.find(p=>p.hasTime)||present[0],nominal=base.beats*4/base.beatType,maxEnd=Math.max(...present.map(p=>p.end));
  const length=present.every(p=>p.implicit)&&maxEnd>0?maxEnd:Math.max(nominal,maxEnd);
  measures.push({start,length,beats:base.beats,beatType:base.beatType,number:base.number||String(i+1),pageStart:i===0||present.some(p=>p.pageStart)});
  for(const p of present)for(const n of p.notes)notes.push({...n,beat:n.beat+start});start+=length;
 }
 if(!notes.length)throw Error('음표나 쉼표가 없는 악보입니다.');
 return{title:doc.getElementsByTagName('work-title')[0]?.textContent||doc.getElementsByTagName('movement-title')[0]?.textContent||'가져온 악보',notes,bpm,meter:measures[0]?.length||4,bars:count,measures,xml};
}
export function playbackNotes<T extends {step:number;alt:number;beat:number;dur:number;hand:number;rest:boolean;tieStart?:boolean;tieStop?:boolean;part?:number;staff?:number;voice?:string}>(notes:T[]):T[]{
 const result:T[]=[],pending=new Map<string,T>();
 for(const n of [...notes].sort((a,b)=>a.beat-b.beat)){
  if(n.rest)continue;const key=[n.part??n.hand,n.staff??n.hand,n.voice??'1',n.step,n.alt].join(':');const previous=pending.get(key);
  if(n.tieStop&&previous&&Math.abs(previous.beat+previous.dur-n.beat)<.001){previous.dur+=n.dur;if(!n.tieStart)pending.delete(key);continue}
  const copy={...n};result.push(copy);if(n.tieStart)pending.set(key,copy);else pending.delete(key);
 }
 return result;
}
