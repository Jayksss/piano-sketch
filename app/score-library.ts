import type {SavedScore} from './score-types';
function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
 const request=indexedDB.open('piano-sketch-library',1);
 request.onupgradeneeded=()=>request.result.createObjectStore('scores',{keyPath:'id'});
 request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 request.onblocked=()=>reject(Error('다른 탭의 보관함을 닫고 다시 시도해 주세요.'));
})}
export async function libraryAction<T>(mode:IDBTransactionMode,action:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await database();try{return await new Promise<T>((resolve,reject)=>{const transaction=db.transaction('scores',mode);let result:T;const request=action(transaction.objectStore('scores'));request.onsuccess=()=>{result=request.result};transaction.oncomplete=()=>resolve(result);transaction.onabort=()=>reject(transaction.error||request.error||Error('보관함 저장 실패'));transaction.onerror=()=>{};})}finally{db.close()}
}
export const listScores=()=>libraryAction('readonly',store=>store.getAll() as IDBRequest<SavedScore[]>);
export const putScore=(score:SavedScore)=>libraryAction('readwrite',store=>store.put(score));
export const deleteScore=(id:string)=>libraryAction('readwrite',store=>store.delete(id));
