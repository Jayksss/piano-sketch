"use client";
import {useEffect,useRef,useState,useMemo} from 'react';
import type {OpenSheetMusicDisplay} from 'opensheetmusicdisplay';
import {zipSync} from 'fflate';
import {pageForBeat,cursorBeatForAudioBeat} from './page-follow';
import {parseMusicXML} from './musicxml';
import {compactScorePage} from './compact-score-page';
function saveFile(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
async function svgPng(svg:SVGSVGElement):Promise<Uint8Array>{
 const copy=svg.cloneNode(true) as SVGSVGElement;copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
 const width=svg.viewBox.baseVal.width||parseFloat(svg.getAttribute('width')||'0'),height=svg.viewBox.baseVal.height||parseFloat(svg.getAttribute('height')||'0');
 if(!(width>0&&height>0))throw Error('악보 이미지 크기를 읽지 못했습니다.');
 const targetWidth=1600,targetHeight=Math.ceil(height/width*targetWidth);if(targetHeight>8000)throw Error('한 페이지가 너무 깁니다. 악보 페이지 구성을 확인해 주세요.');
 copy.setAttribute('width',String(width));copy.setAttribute('height',String(height));
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml;charset=utf-8'}));
 try{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=targetWidth;canvas.height=targetHeight;const c=canvas.getContext('2d');if(!c)throw Error('이미지 저장을 지원하지 않는 브라우저입니다.');c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(image,0,0,canvas.width,canvas.height);const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG 변환 실패')),'image/png'));return new Uint8Array(await blob.arrayBuffer())}finally{URL.revokeObjectURL(url)}
}
export default function XMLScore({xml,beat,title,playing,initialPage=0,onPageChange}:{xml:string;beat:number;title:string;playing:boolean;initialPage?:number;onPageChange?:(page:number)=>void}){
 const wantedPage=useRef(initialPage);wantedPage.current=initialPage;
 const reportPage=useRef(onPageChange);reportPage.current=onPageChange;
 const container=useRef<HTMLDivElement>(null),osmd=useRef<OpenSheetMusicDisplay|null>(null),[error,E]=useState(''),[ready,Ready]=useState(false),[saving,Saving]=useState(false),[message,Message]=useState('');
 const engravedStarts=useRef<number[]>([]),peek=useRef<number|null>(null);
 const timeline=useMemo(()=>parseMusicXML(xml).measures,[xml]);
 const [page,Page]=useState(0),[total,Total]=useState(1),[following,Following]=useState(true),selected=useRef(0),pageRoots=useRef<HTMLElement[]>([]),pageStarts=useRef<number[]>([0]),followRef=useRef(true),lastBeat=useRef(-1);
 function showPage(index:number){const next=Math.max(0,Math.min(pageRoots.current.length-1,index));selected.current=next;pageRoots.current.forEach((root,i)=>{root.style.display=i===next?'block':'none';root.setAttribute('aria-hidden',i===next?'false':'true')});Page(next);reportPage.current?.(next)}
 function navigate(index:number){if(playing){followRef.current=false;Following(false)}showPage(index)}
 useEffect(()=>{let cancelled=false;E('');Ready(false);Message('');selected.current=initialPage;Page(initialPage);followRef.current=true;Following(true);lastBeat.current=-1;let observer:ResizeObserver|undefined;let redraw:ReturnType<typeof setTimeout>;let lastWidth=0;
  (async()=>{try{const module=await import('opensheetmusicdisplay');if(cancelled||!container.current)return;const host=container.current;host.innerHTML='';const view=new module.OpenSheetMusicDisplay(host,{autoResize:false,backend:'svg',pageFormat:'A4_P',drawTitle:true,drawComposer:true,drawFingerings:true,drawPartNames:false,autoBeam:true,autoBeamOptions:xml.includes('<beats>6</beats><beat-type>8</beat-type>')?{groups:[[3,8]]}:undefined,newSystemFromXML:true,newPageFromXML:true});await view.load(new DOMParser().parseFromString(xml,'application/xml'));if(cancelled)return;osmd.current=view;
   const render=()=>{view.render();engravedStarts.current=view.Sheet.SourceMeasures.map(m=>m.AbsoluteTimestamp.RealValue*4);peek.current=null;const roots=Array.from(host.querySelectorAll('svg')).map(svg=>{compactScorePage(svg);let root:Element=svg;while(root.parentElement&&root.parentElement!==host)root=root.parentElement;return root as HTMLElement});pageRoots.current=roots;const starts=view.GraphicSheet.MusicPages.map(p=>{const values=p.MusicSystems.flatMap(system=>system.GraphicalMeasures.flatMap(row=>row.map(m=>timeline[m.parentSourceMeasure.measureListIndex]?.start))).filter(Number.isFinite);return values.length?Math.min(...values):0});pageStarts.current=starts;Total(roots.length||1);lastBeat.current=-1;showPage(wantedPage.current);Ready(true)};
   render();lastWidth=host.clientWidth;observer=new ResizeObserver(entries=>{const width=entries[0]?.contentRect.width||host.clientWidth;if(Math.abs(width-lastWidth)<1)return;lastWidth=width;clearTimeout(redraw);redraw=setTimeout(()=>{if(!cancelled)try{render()}catch{E('악보 크기를 조정하지 못했습니다.')}},150)});observer.observe(host)
  }catch{if(!cancelled)E('악보 표시 중 오류가 발생했습니다. MusicXML 파일로 저장해 확인해 주세요.')}})();
  return()=>{cancelled=true;clearTimeout(redraw);observer?.disconnect();osmd.current=null;pageRoots.current=[]};
 },[xml]);
 useEffect(()=>{const view=osmd.current;if(!view?.cursor||!ready)return;try{const cursor=view.cursor;if(beat<0){cursor.hide();lastBeat.current=-1;return}const targetBeat=cursorBeatForAudioBeat(timeline,engravedStarts.current,beat);let moved=false;if(lastBeat.current<0||targetBeat<lastBeat.current){cursor.reset();peek.current=null;moved=true}let steps=0;
   while(!cursor.Iterator.EndReached&&steps++<10000){if(peek.current===null){const next=cursor.Iterator.clone();next.moveToNext();peek.current=next.EndReached?Infinity:next.CurrentSourceTimestamp.RealValue*4}if(peek.current>targetBeat+.0001)break;cursor.Iterator.moveToNext();peek.current=null;moved=true}
   if(!cursor.Iterator.EndReached){if(cursor.Hidden)cursor.show();else if(moved)cursor.update();}lastBeat.current=targetBeat;
   if(playing&&followRef.current){const target=pageForBeat(pageStarts.current,beat);if(target!==selected.current)showPage(target)}
  }catch{}},[beat,ready,playing,following]);
 async function exportImages(){
  Saving(true);Message('저장할 악보 페이지를 준비하고 있습니다…');const host=document.createElement('div');host.style.cssText='position:fixed;left:-100000px;top:0;width:1100px;background:white;pointer-events:none;';host.setAttribute('aria-hidden','true');document.body.appendChild(host);
  try{await document.fonts.ready;const {OpenSheetMusicDisplay}=await import('opensheetmusicdisplay');const view=new OpenSheetMusicDisplay(host,{autoResize:false,backend:'svg',pageFormat:'A4_P',drawTitle:true,drawComposer:true,drawFingerings:true,drawPartNames:false,autoBeam:true,autoBeamOptions:xml.includes('<beats>6</beats><beat-type>8</beat-type>')?{groups:[[3,8]]}:undefined,newSystemFromXML:true,newPageFromXML:true});await view.load(new DOMParser().parseFromString(xml,'application/xml'));view.render();view.cursor?.hide();const pages=Array.from(host.querySelectorAll('svg'));pages.forEach(page=>compactScorePage(page));if(!pages.length)throw Error('저장할 악보가 없습니다.');const name=(title||'piano-score').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').replace(/[. ]+$/,'').slice(0,100)||'piano-score';const files:Record<string,Uint8Array>={};
   for(let i=0;i<pages.length;i++){Message(`악보 이미지 만드는 중 · ${i+1} / ${pages.length}페이지`);files[`${name}-${String(i+1).padStart(2,'0')}.png`]=await svgPng(pages[i])}
   const names=Object.keys(files);if(names.length===1)saveFile(new Blob([files[names[0]] as BlobPart],{type:'image/png'}),`${name}-악보.png`);else saveFile(new Blob([zipSync(files,{level:0}) as BlobPart],{type:'application/zip'}),`${name}-악보이미지.zip`);Message(`${pages.length}페이지 악보 이미지를 저장했습니다.${pages.length>1?' ZIP 안에 파일명 순으로 PNG가 들어 있어요.':''}`);
  }catch(e){Message(e instanceof Error?e.message:'이미지를 저장하지 못했습니다.')}finally{host.remove();Saving(false)}
 }
 return <section><div className="xml-export-bar"><button className="outline" disabled={!ready||saving} onClick={exportImages}>{saving?'이미지 생성 중…':'↓ 악보 이미지로 저장'}</button><span role="status" aria-live="polite">{message||'PNG로 저장 · 여러 페이지는 ZIP으로 한 번에 저장'}</span></div><div className="page-controls"><button className="outline" disabled={!ready||page===0} onClick={()=>navigate(page-1)}>← 이전 페이지</button><label>페이지 <select aria-label="악보 페이지" disabled={!ready} value={page} onChange={e=>navigate(+e.target.value)}>{Array.from({length:total},(_,i)=><option key={i} value={i}>{i+1} / {total}</option>)}</select></label><button className="outline" disabled={!ready||page>=total-1} onClick={()=>navigate(page+1)}>다음 페이지 →</button><label className="follow-toggle"><input type="checkbox" checked={following} onChange={e=>{followRef.current=e.target.checked;Following(e.target.checked)}}/>재생 시 자동 넘김</label><span role="status">{page+1} / {total}페이지</span></div><div className="xml-score" aria-label="현재 악보 페이지">{error&&<p role="alert">{error}</p>}<div ref={container}/></div></section>
}

