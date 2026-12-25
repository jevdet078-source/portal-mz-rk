// Сцена по референсу: стеклянный блок с крестом, карта пациента, щит с замком, стетоскоп, капсула, таблетка, 4 плитки
const N_=['STEEL','GLASS','CORE','CROSS','CARDG','CARDC','INK','INK2','HEART','WHITE','SHG','SHC','LOCK','KEY','TILEG','TILEC','ICON','CAPW','CAPB','TAB','HALO'];
const K_={};N_.forEach((n,i)=>K_[n]=16+i);
// --- 2D-расстояния
const h2=(x,y)=>Math.sqrt(x*x+y*y);
const rbox=(x,y,a,b,r)=>{const u=Math.abs(x)-a+r,v=Math.abs(y)-b+r;return h2(Math.max(u,0),Math.max(v,0))+Math.min(Math.max(u,v),0)-r;};
// суперэллипс-скругление (плавнее обычной дуги)
const sbox=(x,y,a,b,r,n=2.7)=>{const u=Math.max(Math.abs(x)-a+r,0),v=Math.max(Math.abs(y)-b+r,0),m=Math.max(Math.abs(x)-a+r,Math.abs(y)-b+r);if(u<=0||v<=0)return Math.max(u,v)>0?Math.max(u,v)-r:m-r;return(u**n+v**n)**(1/n)-r;};
const sg=(x,y,a,b)=>{const px=x-a[0],py=y-a[1],bx=b[0]-a[0],by=b[1]-a[1],t=Math.max(0,Math.min(1,(px*bx+py*by)/(bx*bx+by*by||1)));return h2(px-bx*t,py-by*t);};
const lines=(L,w)=>(x,y)=>{let d=1e9;for(const l of L)for(let i=0;i+1<l.length;i++){const q=sg(x,y,l[i],l[i+1]);if(q<d)d=q;}return d-w;};
const poly=P=>(x,y)=>{let d=1e18,s=1;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j],ex=b[0]-a[0],ey=b[1]-a[1],wx=x-a[0],wy=y-a[1],t=Math.max(0,Math.min(1,(wx*ex+wy*ey)/(ex*ex+ey*ey))),qx=wx-ex*t,qy=wy-ey*t;d=Math.min(d,qx*qx+qy*qy);const c1=y>=a[1],c2=y<b[1],c3=ex*wy>ey*wx;if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s=-s;}return s*Math.sqrt(d);};
const arc=(cx,cy,r,a0,a1,n=18)=>Array.from({length:n+1},(_,i)=>{const a=(a0+(a1-a0)*i/n)*Math.PI/180;return[cx+Math.cos(a)*r,cy+Math.sin(a)*r];});
const bez=(a,b,c,d,n=16)=>Array.from({length:n},(_,i)=>{const t=i/n,u=1-t;return[0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k]);});
const heart=(s,ox=0,oy=0)=>(x,y)=>{x=Math.abs((x-ox)/s);y=(y-oy)/s+.56;if(y+x>1)return(h2(x-.25,y-.75)-Math.SQRT2/4)*s;const m=.5*Math.max(x+y,0);return Math.sqrt(Math.min(x*x+(y-1)**2,(x-m)**2+(y-m)**2))*Math.sign(x-y)*s;};
// выдавливание со скруглённой кромкой: h — полутолщина
const ext=(f,h,r)=>p=>{const u=f(p[0],p[1])+r,v=Math.abs(p[2])-h+r;return Math.min(Math.max(u,v),0)+h2(Math.max(u,0),Math.max(v,0))-r;};
// --- положение: сдвиг + поворот вокруг y (вправо +), наклон назад, крен
function place(o,yaw=0,tilt=0,roll=0){const r=Math.PI/180;const cy=Math.cos(yaw*r),sy=Math.sin(yaw*r),ct=Math.cos(tilt*r),st=Math.sin(tilt*r),cr=Math.cos(roll*r),sr=Math.sin(roll*r);
  const N=p=>{let x=p[0]*cr-p[1]*sr,y=p[0]*sr+p[1]*cr,z=p[2];const y2=y*ct+z*st,z2=-y*st+z*ct;return[x*cy+z2*sy,y2,-x*sy+z2*cy];};return{N,P:p=>V.add(o,N(p)),in:(x,y,z)=>place(V.add(o,N([x,y,z])),yaw,tilt,roll)};}
function solid(M,fr,f,lo,hi,h,mat){const m=new Mesh();sdfMesh(m,f,lo,hi,h,mat);const b=M.p.length/3;for(let i=0;i<m.p.length;i+=3)M.vert(fr.P([m.p[i],m.p[i+1],m.p[i+2]]),V.norm(fr.N([m.n[i],m.n[i+1],m.n[i+2]])));for(let i=0;i<m.m.length;i++)M.tri(b+m.t[i*3],b+m.t[i*3+1],b+m.t[i*3+2],mat);}
// плита a×b, полутолщина h
const plate=(M,fr,f,a,b,h,r,g,mat,z=0)=>solid(M,z?fr.in(0,0,z):fr,ext(f,h,r),[-a-3*g,-b-3*g,-h-3*g],[a+3*g,b+3*g,h+3*g],g,mat);

const ICONS={
 pill:()=>{const c=Math.SQRT1_2,R=(x,y)=>[(x-y)*c,(x+y)*c];const r=.44,l=.62;const o=[...arc(l,0,r,-90,90),...arc(-l,0,r,90,270)];o.push(o[0]);return[o,[[0,-r],[0,r]],arc(l,0,.2,8,70,6)].map(q=>q.map(p=>R(...p)));},
 hosp:()=>[[[-1.2,-.92],[1.2,-.92]],[[-.52,-.92],[-.52,.94],[.52,.94],[.52,-.92]],[[-.52,.34],[-1.06,.34],[-1.06,-.92]],[[.52,.34],[1.06,.34],[1.06,-.92]],[[0,.24],[0,.68]],[[-.22,.46],[.22,.46]],[[-.2,-.92],[-.2,-.36],[.2,-.36],[.2,-.92]],[[-.8,-.06],[-.78,-.06]],[[-.8,-.48],[-.78,-.48]],[[.8,-.06],[.78,-.06]],[[.8,-.48],[.78,-.48]]],
 flask:()=>[[[-.44,1.06],[.44,1.06]],[[-.27,1.06],[-.27,.3],...arc(-.76,-.79,.22,155,270,8),...arc(.76,-.79,.22,270,385,8),[.27,.3],[.27,1.06]],[[-.57,-.28],[-.3,-.2],[0,-.28],[.3,-.36],[.57,-.28]],[[-.2,-.66],[-.18,-.66]],[[.26,-.62],[.28,-.62]]],
 clip:()=>{const r=.2,X=.86,Y=1.02;const o=[[-.36,Y-.12],...arc(-X+r,Y-.12-r,r,90,180,7),...arc(-X+r,-Y+r,r,180,270,7),...arc(X-r,-Y+r,r,270,360,7),...arc(X-r,Y-.12-r,r,0,90,7),[.36,Y-.12]];const b=[[-.36,Y-.3],[-.36,Y+.02],[-.2,Y+.02],...arc(0,Y+.02,.2,180,0,8),[.36,Y+.02],[.36,Y-.3],[-.36,Y-.3]];
   return[o,b,[[-.52,.22],[-.38,.08],[-.14,.36]],[[.14,.2],[.52,.2]],[[-.52,-.42],[-.38,-.56],[-.14,-.28]],[[.14,-.44],[.52,-.44]]];},
};
function tile(M,fr,name,s=1.95){const m=K_;
  plate(M,fr,(x,y)=>sbox(x,y,s,s,.72),s,s,.34,.13,.05,m.TILEG);
  plate(M,fr,(x,y)=>sbox(x,y,s-.16,s-.16,.6),s,s,.10,.05,.05,m.TILEC);
  const L=ICONS[name](),k=s/1.95;plate(M,fr,(x,y)=>lines(L,.066)(x/k,y/k)*k,1.35*k,1.35*k,.07,.035,.026,m.ICON,.34+.075);}

function scene(o){const M=new Mesh(),m=K_;const L=o.lay||{};
  // --- блок с крестом
  const B=place([.3,5.75,-5.2],o.byaw??16,o.btilt??7,0);
  plate(M,B,(x,y)=>sbox(x,y,5.25,5.25,2.0),5.25,5.25,1.55,.42,.115,m.GLASS);
  plate(M,B,(x,y)=>sbox(x,y,4.82,4.82,1.7),4.82,4.82,1.08,.30,.115,m.CORE,.02);
  const cr=(x,y)=>Math.min(rbox(x,y,3.0,1.06,.3),rbox(x,y,1.06,3.0,.3));plate(M,B,cr,3.0,3.0,.62,.17,.06,m.CROSS,1.55+.63);
  // --- карта пациента
  const C=place([-5.1,3.72,2.6],o.cyaw??11,o.ctilt??13,o.croll??.6);const q=.62;
  plate(M,C,(x,y)=>sbox(x,y,4.95,3.3,.85),4.95,3.3,.46,.17,.07,m.CARDG);
  plate(M,C,(x,y)=>sbox(x,y,4.7,3.05,.66),4.7,3.05,.2,.08,.07,m.CARDC,-.02);
  const zi=.46+.085;
  // портрет
  plate(M,C.in(-2.95,.95,zi),(x,y)=>Math.min(h2(x,(y-.58)*.93)-.56,Math.max(rbox(x,y+1.02,1.02,.95,.78),-(y+1.24))),1.2,1.4,.08,.045,.034,m.INK);
  const ln=(x0,x1,y)=>plate(M,C.in((x0+x1)/2,y,zi),(x,y)=>rbox(x,y,(x1-x0)/2,.13,.13),(x1-x0)/2,.13,.07,.045,.034,m.INK2);
  ln(-1.35,3.7,1.92);ln(-1.35,3.7,1.2);ln(-1.35,1.6,.48);ln(-3.95,.35,-1.12);ln(-3.95,.35,-1.84);
  // сердце с пульсом
  plate(M,C.in(2.72,-1.22,zi+.05),(x,y)=>heart(1.95)(x,y)-.12,1.5,1.4,.13,.07,.034,m.HEART);
  plate(M,C.in(2.72,-1.22,zi+.21),lines([[[-1.0,.02],[-.5,.02],[-.27,.44],[.03,-.5],[.3,.26],[.46,.02],[1.0,.02]]],.05),1.1,.6,.05,.03,.022,m.WHITE);
  // --- щит с замком
  const S=place([7.0,3.55,2.2],o.syaw??-13,o.stilt??9,0);
  const half=[...bez([0,3.25],[.75,2.72],[1.7,2.42],[2.62,2.36],36),...bez([2.62,2.36],[2.86,-.4],[1.9,-2.2],[0,-3.2],60)];const sh=[...half,...half.slice(1).reverse().map(p=>[-p[0],p[1]])];sh.push([0,-3.2]);const uniq=sh.filter((p,i)=>!i||h2(p[0]-sh[i-1][0],p[1]-sh[i-1][1])>1e-4);const sd=poly([...half,[0,-3.2],...half.slice(1).reverse().map(p=>[-p[0],p[1]])]);
  plate(M,S,(x,y)=>sd(x,y)-.12,2.95,3.5,.55,.2,.05,m.SHG);
  plate(M,S,(x,y)=>sd(x,y)+.42,2.5,3.1,.3,.1,.07,m.SHC,.05);
  const zl=.55+.2;
  plate(M,S.in(0,-.42,zl),(x,y)=>rbox(x,y,1.16,.94,.26),1.16,.94,.2,.09,.04,m.LOCK);
  plate(M,S.in(0,.5,zl-.02),lines([[[-.72,-.1],[-.72,.42],...arc(0,.42,.72,180,0,22),[.72,-.1]]],.17),1.0,1.4,.15,.12,.04,m.LOCK);
  plate(M,S.in(0,-.42,zl+.22),(x,y)=>Math.min(h2(x,y-.16)-.22,rbox(x,y+.2,.085,.34,.07)),.3,.6,.05,.03,.02,m.KEY);
  // --- капсула: две половины, у синей чуть больший радиус
  {const g=(o.capyaw??-24)*Math.PI/180,ax=[Math.cos(g),0,Math.sin(g)],r=1.22,l=1.42,cc=[9.9,r+.03,5.4];const cap=(dir,R,len,mat)=>{const pr=[];const f=frame(cc,V.mul(ax,dir));for(let i=0;i<=28;i++){const a=i/28*Math.PI/2;pr.push([Math.cos(a)*R,len+Math.sin(a)*R]);}const pts=[[R-.12,-.02],[R,-.02,.03],[R,len],...pr.slice(1,-1),[0,len+R]];latheN(M,f,pts,mat,R,len);};
   cap(-1,r-.045,l,m.CAPW);cap(1,r,l,m.CAPB);}
  // --- таблетка с риской
  {const T=place([5.0,.42,6.2],20,-90,0);solid(M,T,p=>{const R=1.12,rr=h2(p[0],p[1]);const u=rr-R+.16,v=Math.abs(p[2])-(.40-.10*(rr/R)**2)+.16;let d=Math.min(Math.max(u,v),0)+h2(Math.max(u,0),Math.max(v,0))-.16;const n=h2(p[0],Math.abs(p[2])-.46)-.13;return Math.max(d,-n);},[-1.25,-1.25,-.5],[1.25,1.25,.5],.035,m.TAB);}
  // --- стетоскоп
  const c=[1.5,0,8.6],cf=frame(c,[0,1,0]);chest(M,cf);const sd1=V.norm([-1,0,-.10]),so=V.add(c,[0,1.21,0]);stem(M,frame(so,sd1));const P=(d,h)=>{const q=V.add(c,V.mul(sd1,d));return[q[0],h,q[2]];};const y=.62;
  const cv=bspline([P(1.9,1.21),P(2.9,1.21),P(4.2,1.1),P(6.2,.72),[-7.4,y,8.5],[-10.4,y,7.2],[-12.3,y,4.7],[-12.6,y,1.7],[-11.4,y,-1.2],[-9.0,y,-3.4],[-6.6,y,-5.6],[-4.2,y,-8.0],[-1,y,-9.4],[2,y,-9.6]],3000);
  sweep(M,cv,.62,MT.TUBE,{capA:.09,inner:.3,seg:80,step:.07});
  // --- плитки
  const tl=o.tiles||[['pill',[-13.0,7.5,-.4],20,9,1.5],['hosp',[-8.5,10.5,-2.0],15,7,1.5],['flask',[7.7,11.1,-1.6],-13,7,-1.5],['clip',[11.9,8.5,.2],-19,9,-2]];
  for(const[n,p,a,b,r]of tl)tile(M,place(p,a,b,r),n);
  const mt=[];mt[MT.TUBE]={col:lin('#148CBB'),rough:.25,f0:.045};mt[MT.METAL]={type:1,col:[.74,.79,.83],rough:.12};mt[MT.TURN]={type:1,col:[.72,.78,.83],rough:.17,aniso:.5,axis:cf.y,center:cf.o};mt[MT.FACE]={col:lin('#DFE9EE'),rough:.14,f0:.05};mt[MT.RIM]={type:1,col:[.64,.73,.80],rough:.16};mt[MT.TIP]={col:lin('#0B3A50'),rough:.34};
  const G=(n,v)=>mt[K_[n]]=v;
  G('GLASS',{type:2,col:[.055,.014,.006]});G('CORE',{col:lin('#8AD6F5'),col2:lin('#25A6DC'),gy:[.4,11.5],rough:.35,f0:.04,em:[.17,.40,.50],center:B.P([0,-.4,1]),glow:4.6});
  G('CROSS',{col:[.93,.96,.98],rough:.22,f0:.05,em:[.50,.56,.6]});
  G('CARDG',{type:2,col:[.12,.03,.012]});G('CARDC',{type:4,alpha:.74,col:lin('#DDF2FB'),rough:.4,em:[.09,.12,.14]});
  G('INK',{col:lin('#3BABD9'),rough:.28,f0:.045});G('INK2',{col:lin('#86CDE9'),rough:.3,f0:.045});G('HEART',{col:lin('#1C97CB'),rough:.2,f0:.05});G('WHITE',{col:[.95,.97,.98],rough:.25,em:[.25,.27,.28]});
  G('SHG',{type:2,col:[.12,.03,.012]});G('SHC',{type:4,alpha:.93,col:lin('#23A0D6'),col2:lin('#7FD3F2'),gy:[.8,6.8],rough:.3,f0:.04,em:[.01,.05,.09]});
  G('LOCK',{col:[.92,.955,.975],rough:.2,f0:.05,em:[.16,.18,.19]});G('KEY',{col:lin('#0B7AA6'),rough:.3});
  G('TILEG',{type:2,col:[.10,.03,.015]});G('TILEC',{type:4,alpha:.5,col:lin('#E3F4FD'),rough:.4,em:[.10,.13,.15]});G('ICON',{col:lin('#1590C4'),rough:.25,f0:.045});
  G('CAPW',{col:lin('#F3F8FB'),rough:.12,f0:.05});G('CAPB',{col:lin('#1691C4'),rough:.12,f0:.05});G('TAB',{col:lin('#F2F8FB'),rough:.38,f0:.04});
  return{mesh:M,mats:mt,far:[12,34],
   lights:[rect([-20,40,-6],[0,3,0],40,26,9,.35),rect([32,26,16],[2,3,0],16,34,3.6,.5),rect([-30,16,30],[-3,3,2],8,26,6,.5),rect([4,44,34],[0,3,2],34,14,4,.5)],
   flags:[rect([10,16,60],[0,4,0],70,10,[.03,.08,.12],.5),rect([-40,9,-30],[0,4,0],40,8,[.06,.12,.17],.5)],
   env:{top:[.62,.72,.80],hor:[.62,.74,.83],bot:[.6,.7,.76]},ground:{col:[.74,.84,.90],rough:.13,f0:.10},
   cam:{pos:[0,19.6,42.6],at:[-.1,4.75,0],fov:26.2,focus:[-4,4,4],lens:.16}};}
// тело вращения с полусферой: нормали сферы точные
function latheN(M,fr,pts,mat,R,len,seg=160){const rows=[],Ns=[];pts.forEach((q,i)=>{let n;if(i===0)n=[0,-1];else if(q[1]>=len)n=[q[0]/R,(q[1]-len)/R];else n=[1,0];Ns.push(n);const row=[];for(let j=0;j<seg;j++){const a=j/seg*2*Math.PI,c=Math.cos(a),s=Math.sin(a);row.push(M.vert(fr.P([q[0]*c,q[1],q[0]*s]),V.norm(fr.N([n[0]*c,n[1],n[0]*s]))));}rows.push(row);});
  for(let i=0;i+1<rows.length;i++)for(let j=0;j<seg;j++){const k=(j+1)%seg,a=rows[i][j],b=rows[i][k],c=rows[i+1][k],d=rows[i+1][j];M.tri(a,b,c,mat);if(pts[i+1][0]>1e-6)M.tri(a,c,d,mat);}}
const SCENES={R:scene};
