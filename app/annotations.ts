export function setFingering(xml:string,index:number,value:string,Parser:typeof DOMParser=DOMParser,Serializer:typeof XMLSerializer=XMLSerializer){
 if(value&&!/^[1-5]$/.test(value))throw Error('손가락 번호는 1~5입니다.');
 const doc=new Parser().parseFromString(xml,'application/xml'),note=doc.getElementsByTagName('note')[index];if(!note)throw Error('음표를 찾지 못했습니다.');
 for(const node of Array.from(note.getElementsByTagName('fingering')))node.parentNode?.removeChild(node);
 if(value){let notations=note.getElementsByTagName('notations')[0];if(!notations){notations=doc.createElement('notations');note.appendChild(notations)}let technical=notations.getElementsByTagName('technical')[0];if(!technical){technical=doc.createElement('technical');notations.appendChild(technical)}const finger=doc.createElement('fingering');finger.textContent=value;technical.appendChild(finger)}
 return new Serializer().serializeToString(doc);
}
export function setMeasureMemo(xml:string,index:number,value:string,Parser:typeof DOMParser=DOMParser,Serializer:typeof XMLSerializer=XMLSerializer){
 const doc=new Parser().parseFromString(xml,'application/xml'),part=doc.getElementsByTagName('part')[0],measure=part?.getElementsByTagName('measure')[index];if(!measure)throw Error('마디를 찾지 못했습니다.');
 for(const node of Array.from(measure.getElementsByTagName('direction')))if(node.getAttribute('id')==='piano-sketch-memo'||node.getAttribute('id')?.startsWith('piano-sketch-memo-'))node.parentNode?.removeChild(node);
 if(value.trim()){const direction=doc.createElement('direction'),type=doc.createElement('direction-type'),words=doc.createElement('words');direction.setAttribute('id','piano-sketch-memo-'+index);direction.setAttribute('placement','above');words.textContent=value.trim().slice(0,200);type.appendChild(words);direction.appendChild(type);const first=Array.from(measure.childNodes).find(n=>n.nodeType===1&&!['attributes','print'].includes((n as Element).tagName));measure.insertBefore(direction,first||null)}
 return new Serializer().serializeToString(doc);
}
export function measureMemo(xml:string,index:number){const doc=new DOMParser().parseFromString(xml,'application/xml');const measure=doc.getElementsByTagName('part')[0]?.getElementsByTagName('measure')[index];return Array.from(measure?.getElementsByTagName('direction')||[]).find(n=>n.getAttribute('id')==='piano-sketch-memo'||n.getAttribute('id')?.startsWith('piano-sketch-memo-'))?.getElementsByTagName('words')[0]?.textContent||''}
