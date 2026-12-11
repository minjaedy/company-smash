export const MAX_CHARACTERS=5;
const colors=['#35435d','#70414b','#c1b7a4'];
const image=value=>typeof value==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(value)&&value.length<1500000?value:null;
export function cleanCharacter(value){
 const name=String(value?.name||'').trim().slice(0,12);if(!name)throw new Error('이름을 입력해 주세요.');
 return {id:typeof value.id==='string'?value.id:crypto.randomUUID(),name,color:colors.includes(value.color)?value.color:colors[0],photo:image(value.photo),source:image(value.source),crop:value.crop?{zoom:Number(value.crop.zoom)||1,x:Number(value.crop.x)||0,y:Number(value.crop.y)||0,rotation:Number(value.crop.rotation)||0}:null};
}
export function saveCharacterToList(list,value){
 const item=cleanCharacter(value),index=list.findIndex(p=>p.id===item.id);
 if(index<0&&list.length>=MAX_CHARACTERS)throw new Error('캐릭터는 최대 5명까지 저장할 수 있어요.');
 const next=list.slice();if(index<0)next.push(item);else next[index]=item;return next;
}
export function removeCharacterFromList(list,id){return list.filter(p=>p.id!==id);}
export function openCharacterStore(indexedDB=globalThis.indexedDB){
 let opened;
 function db(){return opened??=new Promise((resolve,reject)=>{if(!indexedDB){reject(new Error('이 브라우저에서는 저장할 수 없어요.'));return;}const r=indexedDB.open('cityframe-characters-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('roster');r.onsuccess=()=>resolve(r.result);r.onerror=()=>{opened=null;reject(r.error);};});}
 async function change(update){const database=await db();return new Promise((resolve,reject)=>{
  const tx=database.transaction('roster',update?'readwrite':'readonly'),table=tx.objectStore('roster'),r=table.get('characters');let result=[],failure;
  r.onsuccess=()=>{try{const list=Array.isArray(r.result)?r.result:[];result=update?update(list):list;if(update)table.put(result,'characters');}catch(e){failure=e;tx.abort();}};
  tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(failure||tx.error||new Error('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'));
 });}
 return {list:()=>change(),save:value=>change(list=>saveCharacterToList(list,value)),remove:id=>change(list=>removeCharacterFromList(list,id))};
}
