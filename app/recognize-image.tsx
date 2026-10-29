"use client";
import {useEffect,useRef,useState} from 'react';
import {parseMusicXML} from './musicxml';
export default function RecognizeImage({onImport,onClose,initialFile}:{onImport:(xml:string,title:string,file:File)=>void;onClose:()=>void;initialFile?:File}){
 const [url,U]=useState(''),[busy,B]=useState(false),[message,M]=useState('PNG·JPG·WebP 악보 이미지를 선택해 주세요.'),[file,F]=useState<File>(),[failed,Failed]=useState(false);
 const input=useRef<HTMLInputElement>(null),worker=useRef<Worker|null>(null),blob=useRef(''),active=useRef(true),initialHandled=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;worker.current?.terminate();if(blob.current)URL.revokeObjectURL(blob.current)}},[]);
 useEffect(()=>{if(initialFile&&!initialHandled.current){initialHandled.current=true;void choose(initialFile)}},[initialFile]);
 async function choose(f:File){
  if(!['image/png','image/jpeg','image/webp'].includes(f.type)){M('PNG·JPG·WebP 이미지를 선택해 주세요.');return}
  if(f.size>20*1024*1024){M('20MB 이하의 파일을 선택해 주세요.');return}
  F(f);Failed(false);if(blob.current)URL.revokeObjectURL(blob.current);blob.current=URL.createObjectURL(f);U(blob.current);
  if(!window.confirm('악보로 변환하시겠습니까?\n양손·박자·음표 길이를 인식합니다. 완료하면 현재 악보를 대체하며 실행 취소로 되돌릴 수 있습니다.\n처음에는 인식 모델 약 158MB와 실행 환경을 내려받아 시간이 걸릴 수 있습니다.')){M('변환을 취소했습니다. 기존 악보는 유지됩니다.');return}
  await recognize(f);
 }
 async function recognize(f:File){
  worker.current?.terminate();B(true);Failed(false);M('악보 이미지와 인식 엔진을 준비하고 있습니다…');
  try{
   const bitmap=await createImageBitmap(f);const scale=Math.min(1,3000/bitmap.width,4000/bitmap.height),canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
   const c=canvas.getContext('2d');if(!c)throw Error('이미지를 읽을 수 없습니다.');c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
   const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('이미지 변환 실패')),'image/png'));const bytes=await png.arrayBuffer();if(!active.current)return;
   const w=new Worker('/omr/omr-worker.js',{type:'module'});worker.current=w;
   const downloads=new Map<string,number>();
   w.onmessage=({data})=>{if(!active.current||worker.current!==w)return;
    if(data.type==='progress'){
     if(data.stage==='python')M('악보 인식 환경을 준비하고 있습니다. 첫 실행은 몇 분 걸릴 수 있습니다.');
     else if(data.stage==='download'){downloads.set(data.name,data.loaded);const total=[...downloads.values()].reduce((a,b)=>a+b,0);M(`인식 모델 준비 중 · ${Math.round(total/157482318*100)}% (${Math.round(total/1048576)} / 150MB)`)}
     else if(data.stage==='retry')M('모델 다운로드 연결을 재시도하고 있습니다…');
    }else if(data.type==='ready'){M('양손·음자리표·박자·음표 길이를 인식하고 있습니다. 잠시 기다려 주세요…');w.postMessage({type:'recognise',id:1,image:bytes},[bytes]);
    }else if(data.type==='result'){
     try{const parsed=parseMusicXML(data.xml);if(parsed.bars<1)throw Error('마디를 인식하지 못했습니다.');onImport(data.xml,f.name.replace(/\.[^.]+$/,''),f)}catch(e){Failed(true);M(e instanceof Error?e.message:'인식 결과를 읽지 못했습니다. 기존 악보를 유지합니다.')}finally{B(false);w.terminate();worker.current=null}
    }else if(data.type==='error'){B(false);Failed(true);M('변환 실패: '+data.msg+' 기존 악보는 변경하지 않았습니다.');w.terminate();worker.current=null}
   };
   w.onerror=()=>{if(!active.current)return;B(false);Failed(true);M('인식 엔진을 시작하지 못했습니다. 최신 Chrome/Edge에서 다시 시도해 주세요. 기존 악보는 유지됩니다.');w.terminate();worker.current=null};
   w.postMessage({type:'init'});
  }catch(e){if(active.current){B(false);Failed(true);M(e instanceof Error?e.message:'이미지를 읽지 못했습니다.')}}
 }
 function cancel(){worker.current?.terminate();worker.current=null;B(false);M('변환을 중단했습니다. 기존 악보는 유지됩니다.')}
 return <div className="import-backdrop"><section className="import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-heading"><div className="import-head"><div><label>FULL SCORE RECOGNITION · HOMR</label><h2 id="import-heading">이미지 악보 불러오기</h2></div><button aria-label="가져오기 닫기" onClick={()=>{cancel();onClose()}}>닫기 ×</button></div><p className="import-help">음자리표·양손·마디·음표 길이·화음을 읽어 MusicXML 악보로 가져옵니다. 인식 결과는 원본과 비교해 확인해 주세요. 인식에 실패하면 기존 악보를 유지합니다.</p><div className="import-controls"><button className="outline" disabled={busy} onClick={()=>input.current?.click()}>＋ 이미지 선택</button>{file&&!busy&&<button className="play" onClick={()=>recognize(file)}>{failed?'다시 변환':'선택한 이미지 변환'}</button>}{busy&&<button className="outline" onClick={cancel}>변환 중단</button>}</div><input hidden ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void choose(f);e.target.value=''}}/><p className="import-message" role="status" aria-live="polite">{message}</p>{url&&<div className="image-preview"><img src={url} alt="변환할 원본 악보"/></div>}<div className="import-footer"><small>이미지는 브라우저 안에서 처리되며 서버로 업로드하지 않습니다.<br/>첫 실행 시 인식 모델과 환경을 다운로드합니다. 최신 Chrome/Edge가 필요합니다.<br/>HOMR · Partsong (AGPL-3.0) · <a href="/source.zip" download>소스 코드</a> · <a href="/omr/LICENSE">라이선스</a></small></div></section></div>
}
