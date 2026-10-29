import {parseMusicXML} from './musicxml';
const elements=(e:Element,tag?:string)=>Array.from(e.children||e.childNodes).filter((n):n is Element=>n.nodeType===1&&(!tag||(n as Element).tagName===tag));
export function sortScoreFiles<T extends {name:string}>(files:readonly T[]):T[]{
 const collator=new Intl.Collator('ko',{numeric:true,sensitivity:'variant'});
 return files.map((file,index)=>({file,index})).sort((a,b)=>collator.compare(a.file.name,b.file.name)||a.index-b.index).map(x=>x.file);
}
export function mergeScorePages(pages:readonly string[],Parser:typeof DOMParser=DOMParser,Serializer:typeof XMLSerializer=XMLSerializer):string{
 if(!pages.length)throw Error('변환된 악보가 없습니다.');
 const parsed=pages.map(xml=>parseMusicXML(xml,Parser));
 if(parsed.reduce((sum,page)=>sum+page.bars,0)>512)throw Error('합친 악보는 512마디까지 지원합니다.');
 const docs=pages.map(xml=>new Parser().parseFromString(xml,'application/xml'));
 const base=docs[0],parts=elements(base.documentElement,'part');
 const layout=(part:Element)=>Number(part.getElementsByTagName('staves')[0]?.textContent||1);
 let nextNumber=0;
 for(let pageIndex=0;pageIndex<docs.length;pageIndex++){
  const pageParts=elements(docs[pageIndex].documentElement,'part');
  if(pageParts.length!==parts.length||pageParts.some((p,i)=>layout(p)!==layout(parts[i])))throw Error(`${pageIndex+1}번째 이미지의 파트·오선 구성이 앞 이미지와 다릅니다. 기존 악보는 유지됩니다.`);
  if(pageParts.some(p=>elements(p,'measure').length!==parsed[pageIndex].bars))throw Error(`${pageIndex+1}번째 이미지의 파트별 마디 수가 맞지 않습니다. 인식 결과를 확인해 주세요.`);
  pageParts.forEach((part,partIndex)=>{
   const measures=elements(part,'measure');
   measures.forEach((source,index)=>{
    const measure=pageIndex===0?source:base.importNode(source,true) as Element;
    measure.setAttribute('number',String(nextNumber+index+1));
    if(pageIndex>0&&index===0){
     let print=elements(measure,'print')[0];if(!print){print=base.createElement('print');measure.insertBefore(print,measure.firstChild)}print.setAttribute('new-page','yes');print.setAttribute('new-system','yes');
     // Each page was read independently: do not inherit divisions/key/time from the previous page.
     let attrs=elements(measure,'attributes')[0];if(!attrs){attrs=base.createElement('attributes');measure.insertBefore(attrs,print.nextSibling)}
     const add=(tag:string,value:string)=>{const node=base.createElement(tag);node.textContent=value;attrs.insertBefore(node,attrs.firstChild);return node};
     if(!measure.getElementsByTagName('divisions').length)add('divisions','1');
     if(!measure.getElementsByTagName('key').length){const key=base.createElement('key'),fifths=base.createElement('fifths');fifths.textContent='0';key.appendChild(fifths);attrs.appendChild(key)}
     if(!measure.getElementsByTagName('time').length){const time=base.createElement('time'),beats=base.createElement('beats'),type=base.createElement('beat-type');beats.textContent=String(parsed[pageIndex].measures[0].beats);type.textContent=String(parsed[pageIndex].measures[0].beatType);time.appendChild(beats);time.appendChild(type);attrs.appendChild(time)}
    }
    if(pageIndex>0){
     // Instrument references point to the retained first page's part-list.
     const baseScorePart=base.getElementsByTagName('score-part')[partIndex],instrumentId=baseScorePart?.getElementsByTagName('score-instrument')[0]?.getAttribute('id');
     for(const instrument of Array.from(measure.getElementsByTagName('instrument')))if(instrumentId)instrument.setAttribute('id',instrumentId);
     for(const node of [measure,...Array.from(measure.getElementsByTagName('*'))])if(node.hasAttribute('id')&&node.tagName!=='instrument')node.setAttribute('id',`page${pageIndex+1}-${node.getAttribute('id')}`);
     parts[partIndex].appendChild(measure);
    }
   });
  });
  nextNumber+=parsed[pageIndex].bars;
 }
 const result=new Serializer().serializeToString(base);parseMusicXML(result,Parser);return result;
}

