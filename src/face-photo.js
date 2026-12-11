import {CROP_SIZE,FACE_GUIDE,normalizeCrop,zoomCrop,drawCrop,faceCropCanvas} from './image-crop.js';

export function setupFacePhoto({face,toast,viewport,onOpenChange=()=>{},onChange=()=>{},doc=document}){
 const $=id=>doc.getElementById(id),dialog=$('faceEditor'),file=$('facePhotoFile'),canvas=$('faceCropCanvas'),ctx=canvas.getContext('2d');
 let saved=null,serialized=null,draft=null,opener=null,loadId=0,loading=false;
 const pointers=new Map();let gesture=null;
 canvas.width=canvas.height=CROP_SIZE;
 function status(text){$('facePhotoStatus').textContent=text;}
 function updateButtons(){
  $('facePhotoChoose').disabled=loading;$('welcomePhoto').disabled=loading;$('facePhotoQuick').disabled=loading;
  $('facePhotoQuick').title=saved?'얼굴 사진 편집·변경':'얼굴 사진 추가';
  $('facePhotoEdit').hidden=$('facePhotoRemove').hidden=!saved;
  $('facePhotoChoose').textContent=saved?'사진 바꾸기':'사진 가져오기';
  $('welcomePhotoText').textContent=saved?'얼굴 사진 편집':'얼굴 사진 추가 · 선택';
  $('welcomePhotoThumb').hidden=!saved;
  viewport.dataset.facePhoto=String(!!saved);
 }
 function draw(){
  if(!draft)return;draft.crop=drawCrop(ctx,draft.image,draft.crop);
  const g=FACE_GUIDE;
  ctx.save();ctx.fillStyle='#07101cb8';ctx.beginPath();ctx.rect(0,0,CROP_SIZE,CROP_SIZE);ctx.ellipse(CROP_SIZE/2,CROP_SIZE/2,g.width/2,g.height/2,0,0,Math.PI*2);ctx.fill('evenodd');
  ctx.strokeStyle='#f5d0a9';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(CROP_SIZE/2,CROP_SIZE/2,g.width/2,g.height/2,0,0,Math.PI*2);ctx.stroke();
  ctx.setLineDash([7,8]);ctx.strokeStyle='#ffffff70';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(110,224);ctx.lineTo(402,224);ctx.moveTo(256,80);ctx.lineTo(256,432);ctx.stroke();ctx.restore();
  $('facePhotoZoom').value=draft.crop.zoom;$('facePhotoZoomValue').textContent=Math.round(draft.crop.zoom*100)+'%';
 }
 function open(source,trigger){
  opener=trigger||doc.activeElement;draft={image:source.image,crop:{...source.crop}};pointers.clear();gesture=null;
  $('facePhotoError').hidden=true;
  if(!dialog.open){dialog.showModal();onOpenChange(true);}draw();canvas.focus();
 }
 function close(){dialog.close();}
 dialog.addEventListener('close',()=>{++loadId;loading=false;updateButtons();draft=null;pointers.clear();gesture=null;onOpenChange(false);opener?.focus();});
 $('facePhotoClose').onclick=$('facePhotoCancel').onclick=close;
 function choose(){file.value='';file.click();}
 $('facePhotoChoose').onclick=$('facePhotoChange').onclick=choose;
 $('welcomePhoto').onclick=()=>saved?open(saved,$('welcomePhoto')):choose();
 $('facePhotoQuick').onclick=()=>saved?open(saved,$('facePhotoQuick')):choose();
 $('facePhotoEdit').onclick=()=>saved&&open(saved,$('facePhotoEdit'));
 $('facePhotoRemove').onclick=()=>{
  ++loadId;saved=null;serialized=null;face.clear();onChange(null);$('welcomePhotoThumb').removeAttribute('src');updateButtons();status('사진은 서버에 저장되지 않아요');toast('원래 얼굴로 되돌렸어요');
 };
 file.onchange=async()=>{
  const selected=file.files?.[0];if(!selected)return;const id=++loadId,trigger=dialog.open?opener:doc.activeElement;
  function showError(text){status(text);$('facePhotoError').textContent=text;$('facePhotoError').hidden=false;toast(text);}
  $('facePhotoError').hidden=true;
  if(selected.size>20*1024*1024){loading=false;updateButtons();$('facePhotoApply').disabled=!draft;showError('20MB 이하의 사진을 선택해 주세요');file.value='';return;}
  loading=true;updateButtons();status('사진을 불러오는 중…');$('facePhotoApply').disabled=true;
  const url=URL.createObjectURL(selected);
  try{
   const image=new Image();image.src=url;await image.decode();
   if(id!==loadId)return;
   if(!image.naturalWidth||!image.naturalHeight)throw new Error('Empty image');
   const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
   const reduced=doc.createElement('canvas');reduced.width=Math.max(1,Math.round(image.naturalWidth*scale));reduced.height=Math.max(1,Math.round(image.naturalHeight*scale));
   reduced.getContext('2d').drawImage(image,0,0,reduced.width,reduced.height);
   open({image:reduced,crop:normalizeCrop(reduced.width,reduced.height)},trigger);status(saved?'사진 적용 중 · 다시 편집할 수 있어요':'사진은 서버에 저장되지 않아요');
  }catch{if(id===loadId)showError('사진을 열지 못했어요. JPG·PNG·WebP로 다시 선택해 주세요');}
  finally{URL.revokeObjectURL(url);if(id===loadId){loading=false;updateButtons();$('facePhotoApply').disabled=!draft;}file.value='';}
 };
 $('facePhotoApply').onclick=()=>{
  if(!draft||loading)return;
  const output=faceCropCanvas(draft.image,draft.crop,doc);face.apply(output);
  saved={image:draft.image,crop:{...draft.crop}};const source=doc.createElement('canvas'),scale=Math.min(1,768/Math.max(draft.image.width,draft.image.height));source.width=Math.round(draft.image.width*scale);source.height=Math.round(draft.image.height*scale);source.getContext('2d').drawImage(draft.image,0,0,source.width,source.height);serialized={photo:output.toDataURL('image/webp',.85),source:source.toDataURL('image/jpeg',.78),crop:{...draft.crop}};$('welcomePhotoThumb').src=serialized.photo;
  updateButtons();status('캐릭터와 함께 이 기기에 저장돼요');close();onChange(serialized);toast('얼굴 사진을 붙였어요');
 };
 $('facePhotoReset').onclick=()=>{if(draft){draft.crop=normalizeCrop(draft.image.width,draft.image.height,{rotation:draft.crop.rotation});draw();}};
 $('facePhotoRotate').onclick=()=>{if(draft){draft.crop=normalizeCrop(draft.image.width,draft.image.height,{rotation:draft.crop.rotation+90});draw();}};
 function zoom(value,anchor){if(!draft)return;draft.crop=zoomCrop(draft.image.width,draft.image.height,draft.crop,value,anchor);draw();}
 $('facePhotoZoom').oninput=e=>zoom(Number(e.target.value));
 function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*CROP_SIZE,y:(e.clientY-r.top)/r.height*CROP_SIZE};}
 function startGesture(){
  const points=[...pointers.values()];if(!points.length||!draft){gesture=null;return;}
  const a=points[0],b=points[1]||a;
  gesture={crop:{...draft.crop},center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance:Math.hypot(b.x-a.x,b.y-a.y),count:points.length};
 }
 canvas.addEventListener('pointerdown',e=>{if(!draft||e.button!==0)return;e.preventDefault();canvas.focus();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));startGesture();});
 canvas.addEventListener('pointermove',e=>{
  if(!draft||!pointers.has(e.pointerId))return;e.preventDefault();pointers.set(e.pointerId,point(e));
  if(!gesture)return;const points=[...pointers.values()],a=points[0],b=points[1]||a,center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  const state=gesture.count>1&&gesture.distance>1?zoomCrop(draft.image.width,draft.image.height,gesture.crop,gesture.crop.zoom*Math.hypot(b.x-a.x,b.y-a.y)/gesture.distance,gesture.center):gesture.crop;
  draft.crop=normalizeCrop(draft.image.width,draft.image.height,{...state,x:state.x+center.x-gesture.center.x,y:state.y+center.y-gesture.center.y});draw();
 });
 function endPointer(e){pointers.delete(e.pointerId);if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);startGesture();}
 canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);canvas.addEventListener('lostpointercapture',e=>{pointers.delete(e.pointerId);startGesture();});
 canvas.addEventListener('wheel',e=>{if(!draft)return;e.preventDefault();zoom(draft.crop.zoom*Math.exp(-e.deltaY*.0015),point(e));},{passive:false});
 canvas.addEventListener('keydown',e=>{
  if(!draft)return;const move={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key];
  if(move){e.preventDefault();draft.crop=normalizeCrop(draft.image.width,draft.image.height,{...draft.crop,x:draft.crop.x+move[0],y:draft.crop.y+move[1]});draw();}
 });
 async function load(value){
  const id=++loadId;loading=false;saved=null;serialized=null;face.clear();$('welcomePhotoThumb').removeAttribute('src');updateButtons();
  if(!value?.photo){status('사진은 서버에 저장되지 않아요');return;}
  const sourceImage=new Image(),faceImage=new Image();sourceImage.src=value.source||value.photo;faceImage.src=value.photo;
  await Promise.all([sourceImage.decode(),faceImage.decode()]);if(id!==loadId)return;
  const source=doc.createElement('canvas');source.width=sourceImage.naturalWidth;source.height=sourceImage.naturalHeight;source.getContext('2d').drawImage(sourceImage,0,0);
  face.apply(faceImage);serialized={photo:value.photo,source:value.source||value.photo,crop:value.crop};saved={image:source,crop:normalizeCrop(source.width,source.height,value.crop||{})};$('welcomePhotoThumb').src=value.photo;updateButtons();status('이 기기에 저장된 사진');
 }
 updateButtons();return {load,get data(){return serialized;},get open(){return dialog.open;}};
}
