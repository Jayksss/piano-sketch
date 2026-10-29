export function pageForBeat(starts:readonly number[],beat:number):number{
 if(!starts.length||!Number.isFinite(beat)||beat<starts[0])return 0;
 let low=0,high=starts.length;while(low<high){const middle=(low+high)>>>1;if(starts[middle]<=beat)low=middle+1;else high=middle}return Math.max(0,low-1);
}
export function cursorBeatForAudioBeat(measures:readonly {start:number}[],engravedStarts:readonly number[],beat:number):number{
 const index=pageForBeat(measures.map(m=>m.start),beat),base=engravedStarts[index]??measures[index]?.start??0;
 const target=base+Math.max(0,beat-(measures[index]?.start??0)),next=engravedStarts[index+1];
 return next===undefined?target:Math.min(target,Math.max(base,next-.0001));
}
