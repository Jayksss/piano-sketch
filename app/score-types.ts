import type {Measure} from './musicxml';
export type ScoreNote={id:string;step:number;beat:number;dur:number;hand:number;alt:number;rest:boolean;finger?:string;tieStart?:boolean;tieStop?:boolean};
export type Score={id?:string;title:string;notes:ScoreNote[];bpm:number;meter:number;bars:number;xml?:string;measures?:Measure[];memos?:Record<string,string>};
export type ScoreAsset={name:string;blob:Blob;kind:'image'|'pdf'};
export type SavedScore={id:string;updatedAt:number;score:Score;assets:ScoreAsset[]};
