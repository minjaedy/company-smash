import {openCharacterStore,MAX_CHARACTERS} from './character-store.js';
import {toyPortrait} from './toy-character.js';
export function setupCharacterRoster({facePhoto,onSelect,onOpen,getCurrent,toast}){
 const $=id=>document.getElementById(id),store=openCharacterStore();let profiles=[],draftId=null,currentIds=[],busy=false,saving=false,generation=0,pendingDelete=null;
 const portraits=new Map();
 function error(e){$('rosterError').textContent=e?.message||'저장 공간에 접근하지 못했어요. 브라우저 설정을 확인해 주세요.';}
 async function render(){
  const version=++generation,host=$('rosterGrid');host.replaceChildren();$('rosterEmpty').hidden=profiles.length>0;$('playAllRoster').disabled=profiles.length<2||busy;$('rosterCount').textContent=profiles.length+'명';
  for(const p of profiles){const card=document.createElement('article');card.className='roster-character';card.dataset.characterId=p.id;const pick=document.createElement('button');pick.type='button';pick.className='roster-pick';pick.disabled=busy;pick.setAttribute('aria-label',p.name+' 선택');
   const bubble=document.createElement('span');bubble.className='pick-bubble';bubble.textContent='왜 나야!';const image=document.createElement('img');image.alt=p.name+' 캐릭터';image.width=220;image.height=280;const name=document.createElement('b');name.textContent=p.name;pick.append(bubble,image,name);pick.onclick=()=>choose([p.id]);
   const actions=document.createElement('div');actions.className='roster-card-actions';for(const [label,fn] of [['수정',()=>edit(p)],['삭제',()=>askDelete(p)]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=busy;b.setAttribute('aria-label',p.name+' '+label);b.onclick=fn;actions.append(b);}card.append(pick,actions);host.append(card);
   const key=JSON.stringify([p.color,p.photo]);if(portraits.has(key))image.src=portraits.get(key);else try{const src=await toyPortrait(p);if(version!==generation)return;portraits.set(key,src);image.src=src;}catch{image.hidden=true;}
  }
  if(version!==generation)return;
  const add=document.createElement('button');add.type='button';add.className='roster-add';add.disabled=profiles.length>=MAX_CHARACTERS||busy;add.setAttribute('aria-label','캐릭터 추가');const plus=document.createElement('strong');plus.textContent='+';const label=document.createElement('span');label.textContent=profiles.length>=MAX_CHARACTERS?'5명 저장됨':'캐릭터 추가';add.append(plus,label);add.onclick=()=>edit(null);host.append(add);
 }
 async function edit(profile){if(busy)return;draftId=profile?.id||null;$('rosterError').textContent='';$('welcomeError').textContent='';$('rosterList').hidden=true;$('welcomeForm').hidden=false;$('rosterFormTitle').textContent=profile?'캐릭터 수정':'새 캐릭터';$('welcomeName').value=profile?.name||'';$('welcomeColor').value=profile?.color||'#35435d';try{await facePhoto.load(profile);$('welcomeName').focus();}catch(e){error(e);}}
 function list(){if(busy)return;$('welcomeForm').hidden=true;$('rosterList').hidden=false;render();}
 async function choose(ids){
  if(busy)return;const selected=ids.map(id=>profiles.find(p=>p.id===id)).filter(Boolean);if(!selected.length)return;busy=true;$('rosterError').textContent='';
  for(const b of $('welcome').querySelectorAll('button'))b.disabled=true;for(const card of $('rosterGrid').children)if(ids.includes(card.dataset.characterId))card.classList.add('picked');
  try{await Promise.all([onSelect(selected),new Promise(resolve=>setTimeout(resolve,750))]);currentIds=ids;$('welcome').hidden=true;$('rosterClose').hidden=false;}
  catch(e){error(e);}finally{busy=false;for(const b of $('welcome').querySelectorAll('button'))b.disabled=false;$('playAllRoster').disabled=profiles.length<2;const add=$('rosterGrid').querySelector('.roster-add');if(add)add.disabled=profiles.length>=MAX_CHARACTERS;if(!$('welcome').hidden)render();}
 }
 $('welcomeForm').onsubmit=async e=>{e.preventDefault();if(busy||saving)return;saving=true;const submit=$('welcomeForm').querySelector('[type=submit]');submit.disabled=true;try{const name=$('welcomeName').value.trim();if(!name){$('welcomeError').textContent='이름을 입력해 주세요.';return;}const item={id:draftId||crypto.randomUUID(),name,color:$('welcomeColor').value,...facePhoto.data};profiles=await store.save(item);$('welcomeForm').hidden=true;$('rosterList').hidden=false;await render();await choose([item.id]);}catch(e){error(e);}finally{saving=false;submit.disabled=false;}};
 $('cancelCharacter').onclick=list;$('playAllRoster').onclick=()=>choose(profiles.map(p=>p.id));
 function askDelete(p){pendingDelete=p.id;$('deleteCharacterName').textContent=p.name;$('deleteCharacter').showModal();}
 $('cancelDeleteCharacter').onclick=()=>$('deleteCharacter').close();
 $('confirmDeleteCharacter').onclick=async()=>{try{profiles=await store.remove(pendingDelete);portraits.clear();$('deleteCharacter').close();currentIds=currentIds.filter(id=>id!==pendingDelete);pendingDelete=null;render();}catch(e){error(e);}};
 async function open(){if(busy)return;onOpen();$('welcome').hidden=false;$('welcomeForm').hidden=true;$('rosterList').hidden=false;$('rosterError').textContent='';try{profiles=await store.list();await render();}catch(e){error(e);}}
 $('openRoster').onclick=open;$('rosterClose').onclick=()=>{const valid=currentIds.filter(id=>profiles.some(p=>p.id===id));if(valid.length)choose(valid);else toast('캐릭터를 추가하거나 선택해 주세요.');};
 async function saveCurrent(extra={}){if(!$('welcome').hidden||!currentIds.length)return;const old=profiles.find(p=>p.id===currentIds[0]);if(!old)return;try{profiles=await store.save({...old,...getCurrent(),...extra});toast('캐릭터를 이 기기에 저장했어요');}catch(e){toast(e.message||'캐릭터를 저장하지 못했어요.');}}
 const ready=store.list().then(value=>{profiles=value;return render();}).catch(error);
 return {ready,open,saveCurrent,onPhotoChange(value){if($('welcome').hidden)saveCurrent(value||{photo:null,source:null,crop:null});}};
}
