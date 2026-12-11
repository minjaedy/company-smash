export const MAP_SCALE=1.5;
export const CITY_MAP={width:710*MAP_SCALE,depth:380*MAP_SCALE,halfWidth:355*MAP_SCALE,halfDepth:190*MAP_SCALE};
export const CROSS_STREETS=[-164,182].map(x=>x*MAP_SCALE);
export const ALLEY_STREETS=[-262,-67,73,278].map(x=>x*MAP_SCALE);
export const PARCEL_EDGES=[-326,-262,-164,-67,73,182,278,326].map(x=>x*MAP_SCALE);
export const BACK_STREETS=[91,145,145*MAP_SCALE];
export const BACK_ROWS=[112,168,168*MAP_SCALE];

export function roadAnchors(){
 const points=[];
 for(let x=-CITY_MAP.halfWidth+20;x<CITY_MAP.halfWidth;x+=55)points.push({x,z:0});
 for(const x of [...CROSS_STREETS,...ALLEY_STREETS])for(let z=-CITY_MAP.halfDepth+25;z<CITY_MAP.halfDepth;z+=65)points.push({x,z});
 for(const side of [-1,1])for(const z of BACK_STREETS)for(let x=-460;x<490;x+=95)points.push({x,z:z*side});
 return points;
}
