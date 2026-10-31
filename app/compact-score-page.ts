/** Trim only unused space below the engraved content; keep its scale and coordinates. */
export function compactScorePage(svg:SVGSVGElement,padding=28):boolean{
 try{
  const values=(svg.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number);
  const width=Number(svg.getAttribute('width')),height=Number(svg.getAttribute('height'));
  const [x,y,w,h]=values.length===4?values:[0,0,width,height];
  if(![x,y,w,h,width,height].every(Number.isFinite)||w<=0||h<=0||height<=0)return false;
  const box=svg.getBBox();if(!Number.isFinite(box.y)||!Number.isFinite(box.height)||box.height<=0)return false;
  const full=Number(svg.getAttribute('data-score-full-height'))||h;
  const pixelHeight=Number(svg.getAttribute('data-score-full-pixel-height'))||height;
  const bottom=box.y+box.height;
  // Invalid/out-of-page geometry must not cause clipping or a collapsed page.
  if(bottom<=y||bottom>y+full)return false;
  const next=Math.min(full,Math.ceil(bottom-y+Math.max(12,padding)));
  if(Math.abs(h-next)<1)return false;
  svg.setAttribute('data-score-full-height',String(full));
  svg.setAttribute('data-score-full-pixel-height',String(pixelHeight));
  svg.setAttribute('viewBox',`${x} ${y} ${w} ${next}`);
  svg.setAttribute('height',String(pixelHeight*next/full));
  return true;
 }catch{return false}
}
