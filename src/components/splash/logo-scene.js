/**
 * The KGR Cricket Academy logo built in 3D: the shield spins in, the letters land,
 * the batsman hits a ball, then the ribbon and stars appear.
 *
 * Adapted from the supplied kgr_cricket_academy_logo_3d_animation.html (three r128) to
 * the installed three: light strengths are multiplied by PI and colours are converted by
 * three itself, which gives the same look. Shapes and timings are the original ones.
 * Loaded only when the opening animation plays (see splash.tsx).
 */
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";

/** Seconds until the last star has landed, plus a moment to look at it. */
export const LOGO_DURATION = 5.4;

/** Size of the finished logo, in scene units. */
const LOGO = { width: 226, height: 280 };
const CAMERA_Z = 690;

/**
 * Draws into `stage`. Throws if the browser has no WebGL.
 * @param {HTMLElement} stage
 * @param {number} maxScale largest size, in pixels per scene unit (the logo is 280 units high)
 */
export function createLogoScene(stage, maxScale = 1.6) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.domElement.style.display='block';
  stage.appendChild(renderer.domElement);
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(28,1,10,3000);
  cam.position.z=CAMERA_Z;

  const C=h=>new THREE.Color(h);

  const es=new THREE.Scene();es.background=C('#56617a');
  [[0,9,2,9,1,6,5],[-9,2,5,1,7,5,4],[9,-1,5,1,7,3,2.4],[0,0,11,3,8,1,1.6],[0,-9,0,10,1,10,.35],[0,3,-10,8,3,1,3]].forEach(b=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(b[3],b[4],b[5]),new THREE.MeshBasicMaterial({color:new THREE.Color(b[6],b[6],b[6])}));
    m.position.set(b[0],b[1],b[2]);es.add(m);
  });
  const pm=new THREE.PMREMGenerator(renderer);
  const envMap=pm.fromScene(es,.03);scene.environment=envMap.texture;
  scene.add(new THREE.AmbientLight(0xffffff,.15*Math.PI));
  const key=new THREE.DirectionalLight(0xffffff,.75*Math.PI);key.position.set(-200,260,420);scene.add(key);
  const glint=new THREE.PointLight(0xfff2cc,0,0,0);scene.add(glint);

  const S=(c,m,r,e)=>new THREE.MeshStandardMaterial({color:C(c),metalness:m,roughness:r,envMapIntensity:e||1});
  const gold=S('#F2B02E',.95,.26,1.35),navy=S('#0A2266',.45,.4),ribbonM=S('#0B2A7D',.3,.4),white=S('#FFFFFF',0,.5,.75),side=S('#9DB6E6',.1,.5,.8),dark=S('#8A5206',.7,.4),swGold=S('#F6B62C',.6,.3,1.2);
  const lineM=new THREE.MeshBasicMaterial({color:C('#0F3596'),side:THREE.DoubleSide});
  const txtM=new THREE.MeshBasicMaterial({color:C('#FFFFFF'),side:THREE.DoubleSide}),txtS=new THREE.MeshBasicMaterial({color:C('#8FA9DE'),side:THREE.DoubleSide});

  const loader=new SVGLoader();
  const parse=d=>loader.parse('<svg xmlns="http://www.w3.org/2000/svg"><path d="'+d+'"/></svg>').paths[0];
  function ext(shape,z,depth,mats,bev){
    const o={depth:depth,curveSegments:14,bevelEnabled:!!bev};
    if(bev){o.bevelThickness=bev;o.bevelSize=bev*.8;o.bevelOffset=-bev*.8;o.bevelSegments=3;o.depth=depth-2*bev;}
    const m=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,o),mats);
    m.position.z=z+(bev||0);return m;
  }
  function solid(p,d,z,depth,mats,bev){parse(d).toShapes(true).forEach(s=>p.add(ext(s,z,depth,mats,bev)));}
  function stroke(p,d,z,w,mat,join,cap){
    const st=SVGLoader.getStrokeStyle(w,'#000',join||'round',cap||'round',4);
    parse(d).subPaths.forEach(s=>{const g=SVGLoader.pointsToStroke(s.getPoints(10),st);if(g){const m=new THREE.Mesh(g,mat);m.position.z=z;p.add(m);}});
  }
  function pivot(p,x,y,z){const o=new THREE.Group(),i=new THREE.Group();o.position.set(x,y,z||0);i.position.set(-x,-y,-(z||0));o.add(i);p.add(o);return{o:o,i:i,x:x,y:y,z:z||0};}

  const spin=new THREE.Group(),logo=new THREE.Group();
  logo.scale.set(1,-1,1);logo.position.set(-154,151,-6);spin.add(logo);scene.add(spin);

  const SH='M154 38C132 40 104 50 84 40C82 50 76 58 66 62C70 90 67 130 67 165C67 225 110 262 154 288C198 262 241 225 241 165C241 130 238 90 242 62C232 58 226 50 224 40C204 50 176 40 154 38Z';
  const pts=parse(SH).subPaths[0].getPoints(18).filter((p,i,a)=>i===0||p.distanceTo(a[i-1])>.01);
  if(pts[0].distanceTo(pts[pts.length-1])<.01)pts.pop();
  const sgn=THREE.ShapeUtils.area(pts)>0?1:-1;
  function off(d){
    const n=pts.length;
    return pts.map((p,i)=>{
      const a=pts[(i+n-1)%n],b=pts[(i+1)%n];
      const e1=p.clone().sub(a).normalize(),e2=b.clone().sub(p).normalize();
      const n1=new THREE.Vector2(e1.y,-e1.x),n2=new THREE.Vector2(e2.y,-e2.x);
      const m=n1.clone().add(n2).normalize(),k=Math.min(1.8,1/Math.max(.3,m.dot(n1)));
      return p.clone().add(m.multiplyScalar(d*k*sgn));
    });
  }
  logo.add(ext(new THREE.Shape(off(5)),-5,10,navy,1));
  const ring=new THREE.Shape(off(3.4));ring.holes.push(new THREE.Path(off(-3)));
  logo.add(ext(ring,-8.5,17,gold,1.4));

  const tc=document.createElement('canvas');tc.width=760;tc.height=1060;
  const x=tc.getContext('2d');x.scale(4,4);x.translate(-60,-30);
  const g=x.createLinearGradient(66,38,242,288);g.addColorStop(0,'#2560DC');g.addColorStop(.5,'#1240AE');g.addColorStop(1,'#08226C');
  x.fillStyle=g;x.fillRect(60,30,190,265);
  const pt=(d,c,a)=>{x.globalAlpha=a;x.fillStyle=c;x.fill(new Path2D(d));};
  pt('M60 30H150L60 150Z','#3B74E0',.3);
  pt('M60 172C110 150 190 140 250 100V300H60Z','#061850',.32);
  pt('M60 172C110 150 190 140 250 100V103C190 144 110 154 60 176Z','#5C92F0',.45);
  x.save();x.translate(78,135);x.rotate(12*Math.PI/180);x.translate(-78,-135);x.globalAlpha=.8;x.fillStyle='#A9C8FF';[73,76,79,82].forEach(q=>x.fillRect(q,132,2,5));x.restore();
  const tex=new THREE.CanvasTexture(tc);tex.flipY=false;tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const fg=new THREE.ShapeGeometry(new THREE.Shape(pts)),pa=fg.attributes.position,uv=fg.attributes.uv;
  for(let i=0;i<pa.count;i++)uv.setXY(i,(pa.getX(i)-60)/190,(pa.getY(i)-30)/265);
  const faceM=new THREE.MeshStandardMaterial({map:tex,metalness:.25,roughness:.42,side:THREE.DoubleSide});
  [5.15,-5.15].forEach(z=>{const m=new THREE.Mesh(fg,faceM);m.position.z=z;logo.add(m);});

  const KGR=['M105 55H121V59.5H117V68.8L126 59.5H123.5V55H138V59.5H134.5L126.4 67.6L135.6 79.5H140V84H124.5V79.5H126.2L120.6 72.6L117 76V79.5H121V84H105V79.5H109V59.5H105Z',
  'M168 55V65.5H164.5C163 61.5 160.5 59.5 157.3 59.5C152.5 59.5 150.3 63.5 150.3 69.5C150.3 76 152.6 79.8 157.6 79.8C159.8 79.8 161.6 79.2 163 78.2V74H158.5V69.8H173.5V74H170.8V81C167 83.6 162.5 84.6 157 84.6C147.5 84.6 141.8 78.6 141.8 69.6C141.8 60.6 147.8 54.5 156.4 54.5C159.6 54.5 162.2 55.4 164.4 57.2L165.2 55Z',
  'M176 55H193C200 55 203.5 58.3 203.5 63.5C203.5 67.8 201 70.5 197 71.4L202 79.5H206V84H197.5L190.2 72.3H188V79.5H191.5V84H176V79.5H180V59.5H176ZM188 59.8V67.8H191.5C194 67.8 195.3 66.3 195.3 63.8C195.3 61.2 194 59.8 191.5 59.8Z'];
  const letters=KGR.map((d,i)=>{const p=pivot(logo,[121,156,190][i],70);const h=new THREE.Group();h.position.x=-1.5;p.i.add(h);solid(h,d,5,9,[white,side],.7);return p;});
  const under=pivot(logo,154,92);solid(under.i,'M101 95Q154 83 207 95Q154 87.5 101 95Z',5,5,gold);

  const star=(()=>{const s=new THREE.Shape();for(let i=0;i<10;i++){const r=i%2?.42:1,a=-Math.PI/2+i*Math.PI/5;s[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}s.closePath();return s;})();
  const sg=new THREE.ExtrudeGeometry(star,{depth:.18,bevelEnabled:true,bevelThickness:.2,bevelSize:.22,bevelOffset:-.22,bevelSegments:1});sg.translate(0,0,-.09);
  const stars=[[154,23,10.5,3],[120,31,7,3],[188,31,7,3],[154,258,7,8]].map(a=>{const m=new THREE.Mesh(sg,gold);m.position.set(a[0],a[1],a[3]);m.userData.s=a[2]*1.05;logo.add(m);return m;});

  const back=new THREE.Group();back.position.set(154,0,0);back.rotation.y=Math.PI;logo.add(back);
  const bi=new THREE.Group();bi.scale.set(1.25,1.25,1);bi.position.set(-154*1.25,48,0);back.add(bi);
  KGR.forEach(d=>solid(bi,d,5,7,[white,side],.7));
  [[0,100,11],[-30,108,7],[30,108,7],[0,200,9]].forEach(a=>{const m=new THREE.Mesh(sg,gold);m.position.set(a[0],a[1]-8,7);m.scale.setScalar(a[2]);back.add(m);});

  const sw=pivot(logo,185,156);
  solid(sw.i,'M232 62C239 100 222 138 186 154C213 134 229 104 232 62Z',9,2.5,[white,side]);
  solid(sw.i,'M236 74C238 112 218 146 184 158C216 143 231 112 236 74Z',9.6,2.8,swGold);

  const bat=pivot(logo,130,204),B=bat.i,W=[white,side];
  solid(B,'M152 119C159 116.5 167 117.5 173 121.5L182 128L177 136L167 130.5L156 131Z',9,3,W);
  const blade=pivot(B,181,133);
  for(let i=0;i<9;i++)stroke(blade.i,'M183.5 139L178.5 122',10+i*.35,3.4,i===8?txtM:txtS);
  solid(blade.i,'M183.2 120.5C181 124 176 125 173.4 123L165.6 97.5C166 94 171 91.5 175 94.2Z',9.4,4.2,W);
  stroke(blade.i,'M176.8 122L169 96',13.7,.9,lineM);
  solid(B,'M119.5 157C116 164 109 168 104 174C99 181 94 187 88.5 193L79 198.5C75.5 200.5 76.5 204 80.5 204H97C100 204 100.5 202 101.5 199.5C107 194 113 191 118 186C121 182 128 180 134 176C140 172 146 168 149 163Z',9,4,W);
  const leg='M136 160C146 156 164 157 173 162.5C179.5 166 180.5 172 178.5 179C176.5 185 174.5 190 173.5 195.5L182 199C185.5 200.5 184.5 204 181 204H159C157 204 156.5 202 157 199.5C157 192 158.5 185 159 178.5C151 178 143 176 135 173Z';
  solid(B,leg,9,5,W);stroke(B,leg,14.05,1.2,lineM);
  solid(B,'M139 115C129 117 122 125 120.5 136C119.5 144 120.5 152 119.5 159C130 165 146 166 156 161C157 152 160 143 160.5 134L158 121L150 117Z',9,5.6,W);
  const face='M148.5 109.5H160L162.5 114L160.5 120.5L152 123L145 119.5L147 114.5Z';
  solid(B,face,9,6.2,W);stroke(B,face,15.25,.9,lineM);
  solid(B,'M134.5 112C131 101 137 93 146.5 93C155 93 160 98 161 104L167.5 107C168.5 108 167.5 109.4 166 109.3L157.5 108.8L148.5 109.5L147 114.5L142 118C138 117.5 135.5 115.5 134.5 112Z',9,7.2,W);
  ['M136 106.5C143 104 152 103.5 161 104.2','M141 99C144 97 148 96.5 151 97'].forEach(d=>stroke(B,d,16.3,.9,lineM));
  ['M148 113H162','M147 116.5H161.5','M154.5 109.8L154 122.5'].forEach(d=>stroke(B,d,15.35,.9,lineM));
  ['M119.8 157C131 162 146 162.5 156.5 158.5','M126 143C126.5 148 129 152 132 154.5','M153 154C150.5 156 148 157 145 157.5'].forEach(d=>stroke(B,d,14.75,.9,lineM));
  ['M144 164C151 163 158 164.5 163 167','M171 166C174 169 175 173 174 177','M159.5 180L178 181','M158.5 186L176 187','M157.5 192L174 193','M166 181L163.5 197','M160 201.5H182','M124 165C129 167 134 167 139 165'].forEach(d=>stroke(B,d,14.15,.9,lineM));
  ['M104 175L115 188.5','M98.5 182L109 193','M93 188.5L103 198','M112 170C114 175 118 179 122 181.5','M80 201.5H99'].forEach(d=>stroke(B,d,13.1,.9,lineM));
  const arm='M134 121C129 126 131 133 136 138L146.5 148.5C149.5 151 153 150.5 156 148.5L178 139.5L175 130.5L154 138L146 124.5C143 119 138 118 134 121Z';
  solid(B,arm,12,5.6,W);stroke(B,arm,17.65,1.2,lineM);stroke(B,'M139 140.5L150.5 131.5',17.7,.9,lineM);
  const glove='M172.5 131L176 127.5C179 125.5 184 126.5 185.5 130L187 137.5C187 141.5 181.5 144 177.5 141.5L174 140Z';
  solid(B,glove,12,6.6,W);stroke(B,glove,18.65,1,lineM);
  ['M177 131.5L185.5 130.5','M177.5 135L186.5 134','M178 138.5L186.5 137.5'].forEach(d=>stroke(B,d,18.7,.9,lineM));

  const rib=pivot(logo,154,221);
  ['M47 195H76V229H47L54 212Z','M261 195H232V229H261L254 212Z'].forEach(d=>solid(rib.i,d,9,3,gold,.5));
  ['M62 205L76 195V205Z','M246 205L232 195V205Z'].forEach(d=>solid(rib.i,d,12,1.2,dark));
  const rect=(a,b,c,d)=>new THREE.Shape([new THREE.Vector2(a,b),new THREE.Vector2(c,b),new THREE.Vector2(c,d),new THREE.Vector2(a,d)]);
  rib.i.add(ext(rect(61.5,204.5,246.5,238.5),8.6,11.8,ribbonM));
  const fr=rect(60,203,248,240);fr.holes.push(new THREE.Path([new THREE.Vector2(63.4,206.4),new THREE.Vector2(63.4,236.6),new THREE.Vector2(244.6,236.6),new THREE.Vector2(244.6,206.4)]));
  rib.i.add(ext(fr,8.4,14,gold,.7));
  const cC='M6.6 4.4V3Q6.6 0 3.3 0Q0 0 0 3V10Q0 13 3.3 13Q6.6 13 6.6 10V8.6',cA='M-0.4 14.8L3.6 -1L7.6 14.8M1.4 10.2H5.8',cE='M6.4 0H0V13H6.4M0 6.4H5.4';
  const word=[[0,cC],[11.6,'M0 14.8V0H3.4Q6.6 0 6.6 3.4Q6.6 6.8 3.4 6.8H0M3.6 6.8L6.8 14.8'],[23.2,'M0 -1.8V14.8'],[28.6,cC],[40.2,'M0 -1.8V14.8M6.6 -1.8L0.8 7.5M2.6 5L7 14.8'],[52,cE],[62.4,'M-0.8 0H8M3.6 0V14.8'],[76.6,cA,1],[88.6,cC],[100,cA,1],[112.2,'M0 0H3Q6.6 0 6.6 3.6V9.4Q6.6 13 3 13H0Z'],[123.8,cE],[135,'M0 -1.8V14.8M8.8 -1.8V14.8M0.3 -1L4.4 9L8.5 -1'],[148.6,'M-0.6 -1.8L3.4 7.2L7.4 -1.8M3.4 6.5V14.8',1]];
  const chars=word.map(w=>{
    const o=new THREE.Group(),i=new THREE.Group();o.position.set(72.9+(w[0]+3.3)*1.04,221.5,20.4);i.position.set(-3.3*1.04,-6.5,0);i.scale.x=1.04;o.add(i);logo.add(o);
    for(let k=0;k<8;k++)stroke(i,w[1],k*.38,3.6,k===7?txtM:txtS,w[2]?'bevel':'miter','butt');
    return o;
  });

  const ball=new THREE.Group();
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(5,32,24),S('#B3202A',.1,.32)));
  [-.5,0,.5].forEach(q=>{const m=new THREE.Mesh(new THREE.TorusGeometry(5,.17,8,48),white);m.position.z=q;ball.add(m);});
  logo.add(ball);
  const sparks=[];for(let i=0;i<16;i++){const m=new THREE.Mesh(sg,gold),a=i/16*Math.PI*2;m.userData.v=[Math.cos(a)*(40+i%4*14),Math.sin(a)*(40+i%3*16),30+i%5*14];logo.add(m);sparks.push(m);}

  const cl=v=>Math.min(1,Math.max(0,v)),seg=(t,a,d)=>cl((t-a)/d);
  const out=v=>1-Math.pow(1-v,3),io=v=>v<.5?4*v*v*v:1-Math.pow(-2*v+2,3)/2;
  const bk=v=>v<=0?0:v>=1?1:1+2.4*Math.pow(v-1,3)+1.4*Math.pow(v-1,2);
  const sc=(o,v)=>{o.visible=v>.002;o.scale.setScalar(Math.max(.001,v));};
  const mix=(a,b,k)=>a+(b-a)*k;
  const HIT=2.66;
  function pose(t){
    const a=out(seg(t,0,1.4));
    let ry=(a-1)*Math.PI*3;
    ry+=Math.sin((t-1.4)*.85)*.42*seg(t,1.4,1.6);
    spin.rotation.y=ry;
    spin.rotation.x=.07*Math.sin(t*.7)*seg(t,1.4,1);
    spin.scale.setScalar(Math.max(.001,mix(.05,1,bk(seg(t,0,1.4)))));
    spin.position.y=Math.sin(t*1.1)*2.5;
    const hk=seg(t,HIT,.35);if(hk>0&&hk<1)spin.position.x=Math.sin(hk*Math.PI*4)*2.4*(1-hk);else spin.position.x=0;
    letters.forEach((p,i)=>{const k=seg(t,.95+i*.17,.6),e=out(k);p.o.visible=k>0;p.o.position.z=mix(300,0,e);p.o.rotation.x=(1-e)*2.4;p.o.scale.setScalar(1+Math.sin(k*Math.PI)*.12);});
    const u=out(seg(t,1.65,.5));under.o.visible=u>0;under.o.scale.x=Math.max(.001,u);
    const b=seg(t,1.6,.65),be=out(b);bat.o.visible=b>0;bat.o.position.x=mix(10,130,be);bat.o.position.z=mix(170,0,be);bat.o.scale.setScalar(mix(.6,1,be));
    const s=seg(t,2.5,.42);blade.o.rotation.z=mix(2.4,0,io(s))-Math.sin(seg(t,2.92,.5)*Math.PI)*.16;
    sc(sw.o,out(seg(t,2.68,.5)));sw.o.rotation.z=(1-out(seg(t,2.68,.5)))*1.1;
    const r=bk(seg(t,3.05,.6));rib.o.visible=r>.002;rib.o.scale.x=Math.max(.001,r);
    chars.forEach((o,i)=>sc(o,bk(seg(t,3.45+i*.04,.35))));
    stars.forEach((m,i)=>{const k=seg(t,3.95+i*.13,.6);sc(m,bk(k)*m.userData.s);m.rotation.y=(1-out(k))*Math.PI*3;});
    ball.visible=t>2.05&&t<HIT+.8;
    if(t<HIT){const k=seg(t,2.05,HIT-2.05);ball.position.set(mix(330,209,k),mix(70,128,k)+Math.sin(k*Math.PI)*14,mix(140,16,k));}
    else{const k=seg(t,HIT,.8);ball.position.set(mix(209,345,k),mix(128,-10,k),mix(16,480,k*k*.4+k*.6));}
    ball.scale.setScalar(Math.max(.001,seg(t,2.05,.15)));
    ball.rotation.set(t*9,t*5,.4);
    const p=seg(t,HIT,.75);sparks.forEach((m,i)=>{m.visible=p>0&&p<1;const v=m.userData.v,e=out(p);m.position.set(207+v[0]*e,128+v[1]*e+18*p*p,18+v[2]*e);m.scale.setScalar(Math.max(.001,(1-p)*3.4));m.rotation.set(p*5+i,p*7,0);});
    const gt=t<4.4?0:seg((t-4.4)%5.5,0,1.5);
    glint.intensity=Math.sin(gt*Math.PI)*1.5*Math.PI;glint.position.set(mix(-240,240,gt),mix(150,-60,gt),130);
  }

  function resize(){
    const w=stage.clientWidth||1,h=stage.clientHeight||1;
    // Same viewing distance at every size, so the logo keeps its perspective.
    const pxPerUnit=Math.min(maxScale,w*.84/LOGO.width,h*.66/LOGO.height);
    cam.fov=2*Math.atan(h/pxPerUnit/2/CAMERA_Z)*180/Math.PI;
    cam.aspect=w/h;cam.updateProjectionMatrix();
    renderer.setSize(w,h);
  }
  resize();
  window.addEventListener('resize',resize);

  return {
    /** @param {number} t seconds since the start */
    draw(t){pose(t);renderer.render(scene,cam);},
    dispose(){
      window.removeEventListener('resize',resize);
      [scene,es].forEach(root=>root.traverse(o=>{
        if(!(o instanceof THREE.Mesh))return;
        o.geometry.dispose();
        [o.material].flat().forEach(m=>m.dispose());
      }));
      tex.dispose();envMap.dispose();pm.dispose();
      renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
    },
  };
}
