export const CROP_SIZE=512;
export const FACE_GUIDE={x:40,y:20,width:432,height:472};
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function normalizeCrop(width,height,state={}){
 const rotation=((Math.round((state.rotation||0)/90)*90)%360+360)%360;
 const sideways=rotation===90||rotation===270;
 const w=sideways?height:width,h=sideways?width:height;
 const zoom=clamp(Number(state.zoom)||1,1,4),scale=Math.max(CROP_SIZE/w,CROP_SIZE/h)*zoom;
 const maxX=Math.max(0,(w*scale-CROP_SIZE)/2),maxY=Math.max(0,(h*scale-CROP_SIZE)/2);
 return {rotation,zoom,x:clamp(state.x||0,-maxX,maxX),y:clamp(state.y||0,-maxY,maxY),scale};
}
export function zoomCrop(width,height,state,zoom,anchor={x:CROP_SIZE/2,y:CROP_SIZE/2}){
 const current=normalizeCrop(width,height,state),next=clamp(zoom,1,4),ratio=next/current.zoom;
 const x=anchor.x-CROP_SIZE/2,y=anchor.y-CROP_SIZE/2;
 return normalizeCrop(width,height,{...current,zoom:next,x:x-(x-current.x)*ratio,y:y-(y-current.y)*ratio});
}
export function drawCrop(ctx,image,state){
 const crop=normalizeCrop(image.width,image.height,state);
 ctx.clearRect(0,0,CROP_SIZE,CROP_SIZE);ctx.fillStyle='#e1b493';ctx.fillRect(0,0,CROP_SIZE,CROP_SIZE);
 ctx.save();ctx.translate(CROP_SIZE/2+crop.x,CROP_SIZE/2+crop.y);ctx.rotate(crop.rotation*Math.PI/180);
 ctx.scale(crop.scale,crop.scale);ctx.drawImage(image,-image.width/2,-image.height/2);ctx.restore();
 return crop;
}
export function faceCropCanvas(image,state,doc=document){
 const raw=doc.createElement('canvas');raw.width=raw.height=CROP_SIZE;drawCrop(raw.getContext('2d'),image,state);
 const out=doc.createElement('canvas');out.width=out.height=CROP_SIZE;
 const g=FACE_GUIDE;out.getContext('2d').drawImage(raw,g.x,g.y,g.width,g.height,0,0,CROP_SIZE,CROP_SIZE);
 return out;
}
