"use client";
import {useEffect,useRef,useState} from 'react';
import type {OpenSheetMusicDisplay} from 'opensheetmusicdisplay';
export default function XMLScore({xml,beat}:{xml:string;beat:number}){
 const container=useRef<HTMLDivElement>(null),osmd=useRef<OpenSheetMusicDisplay|null>(null),[error,E]=useState('');
 useEffect(()=>{let cancelled=false;E('');let observer:ResizeObserver|undefined;let redraw:ReturnType<typeof setTimeout>;
  (async()=>{try{const module=await import('opensheetmusicdisplay');if(cancelled||!container.current)return;container.current.innerHTML='';const view=new module.OpenSheetMusicDisplay(container.current,{autoResize:false,backend:'svg',drawTitle:true,drawComposer:true,drawPartNames:false,autoBeam:true,autoBeamOptions:xml.includes('<beats>6</beats><beat-type>8</beat-type>')?{groups:[[3,8]]}:undefined,newSystemFromXML:true,newPageFromXML:false});await view.load(xml);if(cancelled)return;osmd.current=view;view.render();observer=new ResizeObserver(()=>{clearTimeout(redraw);redraw=setTimeout(()=>{if(!cancelled)view.render()},150)});observer.observe(container.current)}catch{if(!cancelled)E('악보 표시 중 오류가 발생했습니다. MusicXML 파일로 저장해 확인해 주세요.')}})();
  return()=>{cancelled=true;clearTimeout(redraw);observer?.disconnect();osmd.current=null};
 },[xml]);
 useEffect(()=>{const view=osmd.current;if(!view?.cursor)return;try{if(beat<0){view.cursor.hide();return}const cursor=view.cursor;cursor.reset();let steps=0;while(!cursor.Iterator.EndReached&&cursor.Iterator.CurrentSourceTimestamp.RealValue*4<beat&&steps++<10000)cursor.next();if(!cursor.Iterator.EndReached)cursor.show()}catch{}},[beat]);
 return <div className="xml-score">{error&&<p role="alert">{error}</p>}<div ref={container}/></div>
}
