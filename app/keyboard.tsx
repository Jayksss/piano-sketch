"use client";
import {useEffect,useMemo,useRef} from 'react';
import {playbackNotes} from './musicxml';
import type {ScoreNote} from './score-types';
export function midiNumber(n:{step:number;alt:number}){return (Math.floor(n.step/7)+1)*12+[0,2,4,5,7,9,11][n.step%7]+n.alt}
export function activeKeys(notes:ScoreNote[],beat:number,hand:'both'|'right'|'left'){
 const result=new Map<number,Set<number>>();for(const n of notes){if(n.rest||beat<n.beat||beat>=n.beat+n.dur||(hand!=='both'&&n.hand!==(hand==='right'?0:1)))continue;const midi=midiNumber(n);if(!result.has(midi))result.set(midi,new Set());result.get(midi)!.add(n.hand)}return result;
}
export function keyTimeline(notes:ScoreNote[]){const ordered=[...notes].sort((a,b)=>a.beat-b.beat);let end=0;return{notes:ordered,ends:ordered.map(n=>end=Math.max(end,n.beat+n.dur))}}
export function activeTimeline(timeline:ReturnType<typeof keyTimeline>,beat:number,hand:'both'|'right'|'left'){let low=0,high=timeline.notes.length;while(low<high){const m=(low+high)>>>1;if(timeline.notes[m].beat<=beat)low=m+1;else high=m}let start=low;while(start>0&&timeline.ends[start-1]>beat)start--;return activeKeys(timeline.notes.slice(start,low),beat,hand)}
export default function Keyboard({notes,beat,hand,playing}:{notes:ScoreNote[];beat:number;hand:'both'|'right'|'left';playing:boolean}){
 const timeline=useMemo(()=>keyTimeline(playbackNotes(notes)),[notes]),active=activeTimeline(timeline,playing?beat:-1,hand),scroll=useRef<HTMLDivElement>(null),last=useRef(-1);
 const white=Array.from({length:88},(_,i)=>i+21).filter(n=>![1,3,6,8,10].includes(n%12)),label=(m:number)=>['도','도♯','레','레♯','미','파','파♯','솔','솔♯','라','라♯','시'][m%12]+(Math.floor(m/12)-1);
 useEffect(()=>{const target=active.size?Math.min(...active.keys()):60;if(target===last.current)return;last.current=target;const key=scroll.current?.querySelector(`[data-midi="${target}"]`) as HTMLElement|null;if(key&&scroll.current){const host=scroll.current;if(key.offsetLeft<host.scrollLeft||key.offsetLeft+key.offsetWidth>host.scrollLeft+host.clientWidth)host.scrollLeft=key.offsetLeft-host.clientWidth/2}},[beat,notes,playing,hand]);
 const color=(m:number)=>active.has(m)?active.get(m)!.size>1?'both':active.get(m)!.has(0)?'right':'left':'';
 return <section className="keyboard-panel" aria-label="재생 건반"><div className="panel-heading"><strong>지금 연주하는 건반</strong><small><i className="right-dot"/> 오른손 <i className="left-dot"/> 왼손 · 88건반 · 가로로 이동</small></div><div className="keyboard-scroll" ref={scroll}><div className="keyboard-keys" role="img" aria-label={active.size?Array.from(active.keys()).map(label).join(', ')+' 재생 중':'재생하면 해당 건반이 표시됩니다'}>{white.map((m,i)=><div key={m} data-midi={m} className={'piano-key white '+color(m)} style={{left:i*26}}><span>{m%12===0?label(m):''}</span></div>)}{Array.from({length:88},(_,i)=>i+21).filter(n=>[1,3,6,8,10].includes(n%12)).map(m=><div key={m} data-midi={m} className={'piano-key black '+color(m)} style={{left:white.filter(w=>w<m).length*26-8}}><span/></div>)}</div></div><p aria-live="off">{active.size?Array.from(active.keys()).map(label).join(' · '):'재생할 음을 기다리고 있어요.'}</p></section>
}
