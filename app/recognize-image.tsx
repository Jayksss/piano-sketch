"use client";
import {useEffect,useRef,useState} from 'react';
import {parseMusicXML} from './musicxml';
import {sortScoreFiles,mergeScorePages} from './score-pages';
type Page={file:File;url:string;status:string};
export default function RecognizeImage({onImport,onClose,initialFiles}:{onImport:(xml:string,title:string,files:File[])=>void;onClose:()=>void;initialFiles?:File[]}){
 const [pages,Pages]=useState<Page[]>([]),[busy,Busy]=useState(false),[message,Message]=useState('악보 이미지를 여러 장 선택할 수 있어요. 파일명 순서로 적용합니다.'),[failed,Failed]=useState(false);
 const input=useRef<HTMLInputElement>(null),worker=useRef<Worker|null>(null),urls=useRef<string[]>([]),active=useRef(true),initialHandled=useRef(false),generation=useRef(0);
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++;worker.current?.terminate();urls.current.forEach(url=>URL.revokeObjectURL(url))}},[]);
 useEffect(()=>{if(initialFiles?.length&&!initialHandled.current){initialHandled.current=true;void choose(initialFiles)}},[initialFiles]);
 async function choose(selected:File[]){
  if(!selected.length)return;
  if(selected.length>20){Message('한 번에 20장까지 선택해 주세요.');return}
  if(selected.some(f=>!['image/png','image/jpeg','image/webp'].includes(f.type))){Message('PNG·JPG·WebP 이미지만 선택해 주세요.');return}
  if(selected.some(f=>f.size>20*1024*1024)){Message('각 이미지의 크기는 20MB 이하여야 합니다.');return}
  const ordered=sortScoreFiles(selected);urls.current.forEach(url=>URL.revokeObjectURL(url));const next=ordered.map(file=>({file,url:URL.createObjectURL(file),status:'대기'}));urls.current=next.map(p=>p.url);Pages(next);Failed(false);
  if(!window.confirm(`악보로 변환하시겠습니까?\n이미지 ${ordered.length}장을 파일명 순서로 변환해 하나의 악보로 적용합니다.\n${ordered.map((f,i)=>`${i+1}. ${f.name}`).join('\n')}\n모든 이미지가 완료된 뒤 현재 악보를 대체합니다. 취소·실패 시 기존 악보는 유지됩니다.`)){Message('변환을 취소했습니다. 아래 파일명 순서를 확인한 뒤 다시 시작할 수 있어요.');return}
  await recognize(ordered);
 }
 async function recognize(files:File[]){
  worker.current?.terminate();const run=++generation.current;Busy(true);Failed(false);Pages(p=>p.map(v=>({...v,status:'대기'})));Message('인식 엔진을 준비하고 있습니다. 여러 장을 같은 엔진으로 이어서 처리합니다…');
  let current=0;const results:string[]=[],downloads=new Map<string,number>();const valid=()=>active.current&&generation.current===run;
  const status=(index:number,value:string)=>Pages(p=>p.map((v,i)=>i===index?{...v,status:value}:v));
  const fail=(reason:string)=>{if(!valid())return;status(current,'실패');Message(`${files[current]?.name||'이미지'} · ${reason}\n기존 악보는 변경하지 않았습니다. 전체 파일을 다시 시도할 수 있어요.`);Failed(true);Busy(false);worker.current?.terminate();worker.current=null;generation.current++};
  try{
   const w=new Worker('/omr/omr-worker.js',{type:'module'});worker.current=w;
   const sendPage=async()=>{
    if(!valid())return;const f=files[current];status(current,'변환 중');Message(`${current+1} / ${files.length}장 · ${f.name}\n양손·박자·음표 길이를 인식하고 있습니다…`);
    const bitmap=await createImageBitmap(f),scale=Math.min(1,3000/bitmap.width,4000/bitmap.height),canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
    const context=canvas.getContext('2d');if(!context){bitmap.close();throw Error('이미지를 읽지 못했습니다.')}
    context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('이미지 변환 실패')),'image/png')),bytes=await png.arrayBuffer();
    if(valid())w.postMessage({type:'recognise',id:current+1,image:bytes},[bytes]);
   };
   w.onmessage=async({data})=>{if(!valid())return;try{
    if(data.type==='progress'){
     if(data.stage==='python')Message('악보 인식 환경을 준비하고 있습니다. 첫 실행은 몇 분 걸릴 수 있습니다.');
     else if(data.stage==='download'){downloads.set(data.name,data.loaded);const total=[...downloads.values()].reduce((a,b)=>a+b,0);Message(`인식 모델 준비 중 · ${Math.round(total/157482318*100)}% (${Math.round(total/1048576)} / 150MB)`)}
     else if(data.stage==='retry')Message('모델 다운로드 연결을 재시도하고 있습니다…');
    }else if(data.type==='ready'){await sendPage();
    }else if(data.type==='result'){
     if(data.id!==current+1)return;if(!parseMusicXML(data.xml).notes.some(n=>!n.rest))throw Error('재생 가능한 음표를 인식하지 못했습니다. 기존 악보를 유지합니다.');results.push(data.xml);status(current,'완료');
     if(current+1<files.length){current++;await sendPage()}
     else{Message('파일명 순서로 악보를 연결하고 있습니다…');const combined=mergeScorePages(results);if(!valid())return;onImport(combined,files[0].name.replace(/\.[^.]+$/,''),files);Busy(false);w.terminate();worker.current=null}
    }else if(data.type==='error')fail('변환 실패: '+data.msg);
   }catch(e){fail(e instanceof Error?e.message:'악보를 연결하지 못했습니다.')}};
   w.onerror=()=>fail('인식 엔진을 시작하지 못했습니다. 최신 Chrome/Edge에서 다시 시도해 주세요.');w.postMessage({type:'init'});
  }catch(e){fail(e instanceof Error?e.message:'인식 엔진을 시작하지 못했습니다.')}
 }
 function cancel(){generation.current++;worker.current?.terminate();worker.current=null;Busy(false);Pages(p=>p.map(v=>v.status==='변환 중'?{...v,status:'중단'}:v));Message('변환을 중단했습니다. 기존 악보는 유지됩니다.')}
 return <div className="import-backdrop"><section className="import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-heading"><div className="import-head"><div><label>FULL SCORE RECOGNITION · HOMR</label><h2 id="import-heading">여러 장 악보 불러오기</h2></div><button aria-label="가져오기 닫기" onClick={()=>{cancel();onClose()}}>닫기 ×</button></div><p className="import-help">파일명 순서(1, 2, 10)로 변환해 하나의 악보로 연결합니다. 모델은 한 번 준비한 뒤 모든 페이지에 재사용합니다. 모든 이미지의 변환이 끝나야 적용하며, 실패·취소하면 기존 악보를 유지합니다.</p><div className="import-controls"><button className="outline" disabled={busy} onClick={()=>input.current?.click()}>＋ 이미지 여러 장 선택</button>{pages.length>0&&!busy&&<button className="play" onClick={()=>recognize(pages.map(p=>p.file))}>{failed?'전체 다시 변환':'파일명 순으로 변환'}</button>}{busy&&<button className="outline" onClick={cancel}>변환 중단</button>}</div><input hidden multiple ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const files=Array.from(e.target.files||[]);void choose(files);e.target.value=''}}/><p className="import-message" role="status" aria-live="polite">{message}</p>{pages.length>0&&<ol className="import-pages">{pages.map((p,i)=><li key={p.url}><div><strong>{i+1}. {p.file.name}</strong><span>{p.status}</span></div><img src={p.url} alt={`${i+1}번째 원본 악보: ${p.file.name}`} loading="lazy"/></li>)}</ol>}<div className="import-footer"><small>PNG·JPG·WebP · 최대 20장 · 각 20MB 이하 · 인식 결과는 원본과 비교해 확인해 주세요.<br/>이미지는 브라우저에서 처리합니다. 첫 실행 시 모델과 실행 환경을 다운로드하며 최신 Chrome/Edge가 필요합니다.<br/>HOMR · Partsong (AGPL-3.0) · <a href="/source.zip" download>소스 코드</a> · <a href="/omr/LICENSE">라이선스</a></small></div></section></div>
}
