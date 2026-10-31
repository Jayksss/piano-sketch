import {parseMusicXML} from './musicxml';
import type {Score} from './score-types';
export const noteLengths=[{value:8,label:'겹온음표 · 8박'},{value:6,label:'점온음표 · 6박'},{value:4,label:'온음표 · 4박'},{value:3,label:'점2분음표 · 3박'},{value:2,label:'2분음표 · 2박'},{value:1.5,label:'점4분음표 · 1.5박'},{value:1,label:'4분음표 · 1박'},{value:.75,label:'점8분음표 · 0.75박'},{value:.5,label:'8분음표 · 0.5박'},{value:.25,label:'16분음표 · 0.25박'},{value:.125,label:'32분음표 · 0.125박'}];
export type NoteEdit={kind:'duration';value:number}|{kind:'rest';value:boolean}|{kind:'chord';step:number;alt:number}|{kind:'delete'}|{kind:'pitch';step:number;alt:number};
const children=(e:Element,tag:string)=>Array.from(e.children).filter(n=>n.tagName===tag);
function remove(e:Element,tag:string){for(const n of children(e,tag))n.remove()}
function pitch(doc:Document,note:Element,step:number,alt:number){remove(note,'rest');remove(note,'pitch');const node=doc.createElement('pitch');for(const [tag,value] of [['step',['C','D','E','F','G','A','B'][step%7]],['alter',String(alt)],['octave',String(Math.floor(step/7))]]){const e=doc.createElement(tag);e.textContent=value;node.appendChild(e)}const before=Array.from(note.children).find(n=>n.tagName!=='chord');note.insertBefore(node,before||null);remove(note,'accidental')}
function length(doc:Document,note:Element,dur:number,divisions:number){let d=children(note,'duration')[0];if(!d){d=doc.createElement('duration');note.appendChild(d)}d.textContent=String(Math.round(dur*divisions));for(const tag of ['type','dot','time-modification','beam'])remove(note,tag);const specs:Record<number,[string,boolean]>={8:['breve',false],6:['whole',true],4:['whole',false],3:['half',true],2:['half',false],1.5:['quarter',true],1:['quarter',false],.75:['eighth',true],.5:['eighth',false],.25:['16th',false],.125:['32nd',false]};const spec=specs[dur];if(spec){const type=doc.createElement('type');type.textContent=spec[0];const before=children(note,'staff')[0]||children(note,'notations')[0]||null;note.insertBefore(type,before);if(spec[1])note.insertBefore(doc.createElement('dot'),before)}}
function rest(doc:Document,base:Element,dur:number,divisions:number){const n=base.cloneNode(true) as Element;for(const tag of ['chord','pitch','accidental','notations','tie','stem','beam'])remove(n,tag);remove(n,'rest');n.insertBefore(doc.createElement('rest'),n.firstChild);length(doc,n,dur,divisions);return n}
function detachTies(doc:Document,index:number){const parsed=parseMusicXML(new XMLSerializer().serializeToString(doc)),n=parsed.notes.find(n=>n.sourceIndex===index);if(!n)return;const linked=parsed.notes.filter(v=>v.sourceIndex===index||v.part===n.part&&v.staff===n.staff&&v.voice===n.voice&&v.step===n.step&&v.alt===n.alt&&((n.tieStart&&v.tieStop&&Math.abs(v.beat-n.beat-n.dur)<.0001)||(n.tieStop&&v.tieStart&&Math.abs(v.beat+v.dur-n.beat)<.0001)));for(const v of linked){const node=doc.getElementsByTagName('note')[v.sourceIndex];for(const tag of ['tie','tied'])for(const t of Array.from(node.getElementsByTagName(tag))){if(v.sourceIndex!==index&&((v.beat<n.beat&&t.getAttribute('type')!=='start')||(v.beat>n.beat&&t.getAttribute('type')!=='stop')))continue;t.remove()}}}
export function editMusicXML(xml:string,index:number,edit:NoteEdit):string{
 const doc=new DOMParser().parseFromString(xml,'application/xml');let target=doc.getElementsByTagName('note')[index];if(!target||target.getElementsByTagName('grace').length)throw Error('편집할 음표를 찾지 못했습니다.');
 if(edit.kind==='duration'&&!noteLengths.some(n=>n.value===edit.value))throw Error('지원하는 음표 길이를 선택해 주세요.');
 if(edit.kind==='duration'||edit.kind==='rest'||edit.kind==='delete'||edit.kind==='pitch')detachTies(doc,index);
 const measure=target.parentElement!,part=measure.parentElement!;let divisions=1;for(const m of Array.from(part.children)){const d=m.getElementsByTagName('divisions')[0];if(d)divisions=Number(d.textContent);if(m===measure)break}
 // Preserve exact rational timings when adding short notes to low-resolution XML.
 if(edit.kind==='duration'&&!Number.isInteger(edit.value*divisions)){for(const tag of ['divisions','duration','offset'])for(const n of Array.from(doc.getElementsByTagName(tag)))n.textContent=String(Number(n.textContent)*8);for(const p of Array.from(doc.getElementsByTagName('part'))){const first=p.getElementsByTagName('measure')[0];if(!first.getElementsByTagName('divisions').length){let attrs=first.getElementsByTagName('attributes')[0];if(!attrs){attrs=doc.createElement('attributes');first.insertBefore(attrs,first.firstChild)}const d=doc.createElement('divisions');d.textContent='8';attrs.insertBefore(d,attrs.firstChild)}}divisions*=8}
 type Group={nodes:Element[];start:number;dur:number;voice:string;staff:string;removed?:boolean};type Event={group?:Group;node?:Element;start:number};
 const groups:Group[]=[],events:Event[]=[];let cursor=0,last:Group|undefined;
 for(const node of Array.from(measure.children)){
  if(node.tagName==='backup'||node.tagName==='forward'){cursor+=(node.tagName==='backup'?-1:1)*Number(node.getElementsByTagName('duration')[0]?.textContent||0)/divisions;continue}
  if(node.tagName!=='note'||node.getElementsByTagName('grace').length){events.push({node,start:cursor});continue}
  const dur=Number(node.getElementsByTagName('duration')[0]?.textContent||0)/divisions;
  if(children(node,'chord').length&&last){last.nodes.push(node);continue}
  last={nodes:[node],start:cursor,dur,voice:node.getElementsByTagName('voice')[0]?.textContent||'1',staff:node.getElementsByTagName('staff')[0]?.textContent||'1'};groups.push(last);events.push({group:last,start:cursor});cursor+=dur;
 }
 const group=groups.find(g=>g.nodes.includes(target));if(!group)throw Error('음표의 박자를 읽지 못했습니다.');
 if(edit.kind==='pitch'){if(children(target,'rest').length)throw Error('쉼표를 음표로 바꾼 후 음높이를 선택해 주세요.');pitch(doc,target,edit.step,edit.alt)}
 if(edit.kind==='chord'){if(children(target,'rest').length)throw Error('쉼표에는 화음을 추가할 수 없습니다.');const existing=group.nodes.map(n=>n.getElementsByTagName('pitch')[0]);if(existing.some(p=>p&&p.getElementsByTagName('step')[0]?.textContent===['C','D','E','F','G','A','B'][edit.step%7]&&Number(p.getElementsByTagName('octave')[0]?.textContent)===Math.floor(edit.step/7)&&Number(p.getElementsByTagName('alter')[0]?.textContent||0)===edit.alt))throw Error('이미 화음에 있는 음입니다.');const n=target.cloneNode(true) as Element;for(const tag of ['notations','tie','beam'])remove(n,tag);pitch(doc,n,edit.step,edit.alt);remove(n,'chord');n.insertBefore(doc.createElement('chord'),n.firstChild);group.nodes.push(n)}
 if(edit.kind==='rest'){if(edit.value){for(const n of group.nodes){const original=Array.from(doc.getElementsByTagName('note')).indexOf(n);if(original>=0)detachTies(doc,original)}group.nodes=[rest(doc,group.nodes[0],group.dur,divisions)]}else pitch(doc,target,group.staff==='2'?21:28,0)}
 if(edit.kind==='delete'){if(group.nodes.length>1){group.nodes=group.nodes.filter(n=>n!==target);remove(group.nodes[0],'chord')}else group.nodes=[rest(doc,target,group.dur,divisions)]}
 if(edit.kind==='duration'){
  for(const n of group.nodes){const i=Array.from(doc.getElementsByTagName('note')).indexOf(n);if(i>=0)detachTies(doc,i)}
  const parsed=parseMusicXML(xml),partIndex=Array.from(doc.getElementsByTagName('part')).indexOf(part),barIndex=Array.from(part.getElementsByTagName('measure')).indexOf(measure),end=group.start+edit.value,limit=parsed.measures[barIndex].length;
  if(end>limit+.0001)throw Error('마디를 넘는 길이입니다. 더 짧은 음표를 선택해 주세요.');
  for(const other of groups){if(other===group||other.voice!==group.voice||other.staff!==group.staff)continue;if(other.start<end-.0001&&other.start+other.dur>group.start+.0001){if(!other.nodes.every(n=>children(n,'rest').length))throw Error('뒤 음표와 겹칩니다. 뒤 음표를 쉼표로 바꾸거나 길이를 줄여 주세요.');const remaining=other.start+other.dur-end;if(remaining<=.0001)other.removed=true;else{other.start=end;other.dur=remaining;other.nodes=[rest(doc,other.nodes[0],remaining,divisions)]}}}
  const old=group.dur;group.dur=edit.value;for(const n of group.nodes)length(doc,n,edit.value,divisions);
  if(edit.value<old){const gap:Group={...group,start:group.start+edit.value,dur:old-edit.value,nodes:[rest(doc,group.nodes[0],old-edit.value,divisions)]};const at=events.findIndex(e=>e.group===group);events.splice(at+1,0,{group:gap,start:gap.start})}
 }
 const original=Array.from(measure.children);for(const n of original)n.remove();cursor=0;
 const move=(to:number)=>{const diff=to-cursor;if(Math.abs(diff)<.00001)return;const n=doc.createElement(diff>0?'forward':'backup'),d=doc.createElement('duration');d.textContent=String(Math.round(Math.abs(diff)*divisions));n.appendChild(d);measure.appendChild(n);cursor=to};
 for(const event of events){if(event.group){const g=event.group;if(g.removed)continue;move(g.start);g.nodes.forEach((n,i)=>{remove(n,'chord');if(i)n.insertBefore(doc.createElement('chord'),n.firstChild);measure.appendChild(n)});cursor=g.start+g.dur}else if(event.node){const node=event.node;if(!['attributes','print'].includes(node.tagName))move(event.start);measure.appendChild(node)}}
 const result=new XMLSerializer().serializeToString(doc);parseMusicXML(result);return result;
}
export function editScore(score:Score,id:string,edit:NoteEdit):Score{
 if(edit.kind==='duration'&&!noteLengths.some(v=>v.value===edit.value))throw Error('지원하는 음표 길이를 선택해 주세요.');
 if((edit.kind==='pitch'||edit.kind==='chord')&&(!Number.isInteger(edit.step)||edit.step<7||edit.step>70||![-1,0,1].includes(edit.alt)))throw Error('음높이가 올바르지 않습니다.');
 if(score.xml){const xml=editMusicXML(score.xml,Number(id.replace('xml-','')),edit),parsed=parseMusicXML(xml);return{...score,...parsed,title:score.title,bpm:score.bpm}}
 const target=score.notes.find(n=>n.id===id);if(!target)throw Error('음표를 찾지 못했습니다.');const notes=score.notes.map(n=>({...n})),group=notes.filter(n=>n.hand===target.hand&&n.beat===target.beat),selected=notes.find(n=>n.id===id)!;
 if(edit.kind==='duration'){if(target.beat%score.meter+edit.value>score.meter+.0001)throw Error('마디를 넘는 길이입니다.');if(notes.some(n=>!group.includes(n)&&n.hand===target.hand&&n.beat<target.beat+edit.value&&n.beat+n.dur>target.beat&&!n.rest))throw Error('다른 음표와 겹칩니다.');for(const n of group)n.dur=edit.value;for(const n of notes.filter(n=>!group.includes(n)&&n.hand===target.hand&&n.rest&&n.beat<target.beat+edit.value&&n.beat+n.dur>target.beat)){const end=n.beat+n.dur;n.beat=target.beat+edit.value;n.dur=end-n.beat}if(edit.value<target.dur)notes.push({...selected,id:crypto.randomUUID(),beat:target.beat+edit.value,dur:target.dur-edit.value,rest:true,finger:''})}
 if(edit.kind==='rest'){selected.rest=edit.value;if(edit.value){for(const n of group)if(n!==selected)n.dur=0;selected.finger=''}}
 if(edit.kind==='pitch'){selected.step=edit.step;selected.alt=edit.alt}
 if(edit.kind==='chord'){if(target.rest)throw Error('쉼표에는 화음을 추가할 수 없습니다.');if(group.some(n=>n.step===edit.step&&n.alt===edit.alt))throw Error('이미 화음에 있는 음입니다.');notes.push({...selected,id:crypto.randomUUID(),step:edit.step,alt:edit.alt,finger:''})}
 if(edit.kind==='delete'){if(group.length>1)selected.dur=0;else{selected.rest=true;selected.finger=''}}
 return{...score,notes:notes.filter(n=>n.dur>0)};
}
