import * as THREE from 'three';

const noiseGLSL=`
float whash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(whash(i),whash(i+vec2(1,0)),f.x),mix(whash(i+vec2(0,1)),whash(i+vec2(1,1)),f.x),f.y);}
float wfbm(vec2 p){float a=.5,n=0.;for(int i=0;i<4;i++){n+=a*wnoise(p);p=mat2(.8,-.6,.6,.8)*p*2.07+vec2(17.1,9.2);a*=.5;}return n;}`;
const deformation=`
float crest=pow(clamp(position.y/135.,0.,1.),2.);
transformed.y+=(sin(position.x*.036+waterTime*1.35)*3.5+sin(position.x*.091-waterTime*1.8)*1.1)*crest;
transformed.z+=(sin(position.x*.043-waterTime*1.1)*3.+sin(position.x*.11+waterTime)*.8)*crest;`;

// A swept, curled surface with environment reflections, turbulent foam and falling spray.
export function createTsunamiSurface(width=820,height=135){
 const group=new THREE.Group(),columns=144,rows=64,positions=[],uvs=[],indices=[];
 const profile=new THREE.CatmullRomCurve3([[0,-320],[12,-200],[40,-125],[87,-60],[123,-12],[135,12],[129,34],[110,47],[95,40],[88,25],[57,9],[0,0]].map(([y,z])=>new THREE.Vector3(0,y/135*height,z)));
 for(let j=0;j<=rows;j++){const p=profile.getPoint(j/rows);for(let i=0;i<=columns;i++){positions.push((i/columns-.5)*width,p.y,p.z);uvs.push(i/columns,j/rows);}}
 for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){const a=j*(columns+1)+i,b=a+columns+1;indices.push(a,b,a+1,b,b+1,a+1);}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 const waterTime={value:0},fade={value:1};
 const water=new THREE.MeshPhysicalMaterial({color:'#287e87',roughness:.18,metalness:.06,clearcoat:.85,clearcoatRoughness:.17,ior:1.333,envMapIntensity:1.5,transparent:true,opacity:.96,side:THREE.DoubleSide});
 water.onBeforeCompile=shader=>{
  shader.uniforms.waterTime=waterTime;
  shader.vertexShader='uniform float waterTime;varying vec2 waterUv;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwaterUv=uv;\n'+deformation);
  shader.fragmentShader='uniform float waterTime;varying vec2 waterUv;\n'+noiseGLSL+'\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 flow=vec2(waterUv.x*110.,waterUv.y*22.-waterTime*.75);
   float ripple=wfbm(flow);vec2 slope=vec2(wfbm(flow+vec2(.12,0.))-ripple,wfbm(flow+vec2(0.,.12))-ripple);
   normal=normalize(normal+vec3(slope*1.8,0.));`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float depth=wfbm(vec2(waterUv.x*12.,waterUv.y*7.-waterTime*.12));
   diffuseColor.rgb*=.58+depth*.8;`);
 };
 water.customProgramCacheKey=()=> 'tsunami-reflective-water-v1';
 const waterMesh=new THREE.Mesh(geometry,water);waterMesh.frustumCulled=false;group.add(waterMesh);
 const foamMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,uniforms:{waterTime,fade},
  vertexShader:`uniform float waterTime;varying vec2 flowUv;varying float waterHeight;void main(){vec3 transformed=position;${deformation}flowUv=uv;waterHeight=position.y/135.;gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}`,
  fragmentShader:`uniform float waterTime;uniform float fade;varying vec2 flowUv;varying float waterHeight;${noiseGLSL}
   void main(){
    vec2 flow=vec2(flowUv.x*48.,flowUv.y*18.-waterTime*.65);
    float warp=wfbm(flow*.48+waterTime*.08);float n=wfbm(flow+vec2(warp*4.,warp*2.));
    float crest=smoothstep(.78,.99,waterHeight);
    float streaming=smoothstep(.6,.92,flowUv.y)*smoothstep(.39,.66,wfbm(vec2(flowUv.x*95.+warp*2.,flowUv.y*5.-waterTime*.5)));
    float coverage=clamp(crest*(.38+n)+streaming*.65,0.,1.);
    float alpha=smoothstep(.43,.77,n+coverage*.54)*coverage*fade;
    if(alpha<.025)discard;vec3 c=mix(vec3(.39,.64,.68),vec3(.88,.96,.95),crest*.65+n*.4);
    gl_FragColor=vec4(c,alpha*.95);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 const foamMesh=new THREE.Mesh(geometry,foamMaterial);foamMesh.renderOrder=1;foamMesh.frustumCulled=false;group.add(foamMesh);
 const trailGeometry=new THREE.PlaneGeometry(width+20,370,24,16),trailMaterial=new THREE.MeshPhysicalMaterial({color:'#256773',roughness:.27,metalness:.12,clearcoat:.7,transparent:true,opacity:.76,side:THREE.DoubleSide,envMapIntensity:1.2});
 const trail=new THREE.Mesh(trailGeometry,trailMaterial);trail.rotation.x=-Math.PI/2;trail.position.set(0,1.2,-160);group.add(trail);
 const count=600,sprayPositions=new Float32Array(count*3),sprayGeometry=new THREE.BufferGeometry();sprayGeometry.setAttribute('position',new THREE.BufferAttribute(sprayPositions,3));
 const bytes=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4,r=Math.hypot(x-15.5,y-15.5)/16;bytes[i]=bytes[i+1]=bytes[i+2]=255;bytes[i+3]=Math.max(0,1-r*r)**2*170;}
 const texture=new THREE.DataTexture(bytes,32,32);texture.needsUpdate=true;
 const sprayMaterial=new THREE.PointsMaterial({map:texture,color:'#e4f3f1',size:7,transparent:true,opacity:.8,depthWrite:false});
 const spray=new THREE.Points(sprayGeometry,sprayMaterial);spray.frustumCulled=false;spray.renderOrder=2;group.add(spray);
 function update(time,opacity=1){waterTime.value=time;fade.value=opacity;water.opacity=.97*opacity;trailMaterial.opacity=.76*opacity;sprayMaterial.opacity=.8*opacity;
  for(let i=0;i<count;i++){const phase=(time*.34+i*.6180339)%1,fall=phase*phase,x=((i*.75487766)%1-.5)*width;
   const longFall=i%3===0;sprayPositions[i*3]=x+Math.sin(i*2.4+time)*2;
   sprayPositions[i*3+1]=height+Math.sin(x*.036+time*1.35)*3.5+Math.sin(phase*Math.PI)*9-fall*(longFall?height:29);
   sprayPositions[i*3+2]=19+phase*(longFall?53:33)+Math.sin(x*.043-time*1.1)*3;
  }sprayGeometry.attributes.position.needsUpdate=true;
 }
 update(0);
 return {group,update,dispose(){geometry.dispose();water.dispose();foamMaterial.dispose();trailGeometry.dispose();trailMaterial.dispose();sprayGeometry.dispose();sprayMaterial.dispose();texture.dispose();}};
}
