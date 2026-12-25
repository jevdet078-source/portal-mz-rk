// Геометрия: векторы, профили вращения, трубки по сплайну, сетка из SDF, BVH
const V={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
 dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 len:a=>Math.hypot(a[0],a[1],a[2]),norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
class Mesh{
  constructor(){this.p=[];this.n=[];this.t=[];this.m=[];}
  vert(p,n){this.p.push(p[0],p[1],p[2]);this.n.push(n[0],n[1],n[2]);return this.p.length/3-1;}
  tri(a,b,c,m){this.t.push(a,b,c);this.m.push(m);}
}
// система координат: o — начало, y — ось
function frame(o,y,xh){y=V.norm(y);let h=xh||(Math.abs(y[1])<.9?[0,1,0]:[1,0,0]);let z=V.norm(V.cross(h,y));let x=V.cross(y,z);return{o,x,y,z,
  P:p=>[o[0]+x[0]*p[0]+y[0]*p[1]+z[0]*p[2],o[1]+x[1]*p[0]+y[1]*p[1]+z[1]*p[2],o[2]+x[2]*p[0]+y[2]*p[1]+z[2]*p[2]],
  N:p=>[x[0]*p[0]+y[0]*p[1]+z[0]*p[2],x[1]*p[0]+y[1]*p[1]+z[1]*p[2],x[2]*p[0]+y[2]*p[1]+z[2]*p[2]]};}
// профиль [r,y,скругление] -> точки с нормалями (обход: наружная сторона справа по ходу снизу вверх)
function profile(pts,arc=10){const out=[];const n=pts.length;
  const nrm=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return[dy/l,-dx/l];};
  for(let i=0;i<n;i++){const p=pts[i];
    if(i===0){out.push([p[0],p[1],...nrm(p,pts[1])]);continue;}
    if(i===n-1){out.push([p[0],p[1],...nrm(pts[n-2],p)]);continue;}
    const a=pts[i-1],b=pts[i+1],n1=nrm(a,p),n2=nrm(p,b),r=p[2]||0;
    const d1=[-n1[1],n1[0]],d2=[-n2[1],n2[0]];
    const cr=d1[0]*d2[1]-d1[1]*d2[0],dt=Math.max(-1,Math.min(1,d1[0]*d2[0]+d1[1]*d2[1])),th=Math.acos(dt);
    if(r<=0||th<1e-3){out.push([p[0],p[1],...n1]);if(th>1e-3)out.push([p[0],p[1],...n2]);continue;}
    let tl=r*Math.tan(th/2);const mx=.499*Math.min(Math.hypot(p[0]-a[0],p[1]-a[1])*(i===1?2:1),Math.hypot(b[0]-p[0],b[1]-p[1])*(i===n-2?2:1));let R=r;if(tl>mx){R=r*mx/tl;tl=mx;}
    const s=cr>0?-1:1; // сторона центра
    const st=[p[0]-d1[0]*tl,p[1]-d1[1]*tl],c=[st[0]+n1[0]*R*s,st[1]+n1[1]*R*s];
    const a1=Math.atan2(n1[1],n1[0]);let da=Math.atan2(n1[0]*n2[1]-n1[1]*n2[0],n1[0]*n2[0]+n1[1]*n2[1]);
    const K=Math.max(3,Math.ceil(arc*Math.abs(da)/1.57));
    for(let k=0;k<=K;k++){const t=a1+da*k/K,nx=Math.cos(t),ny=Math.sin(t);out.push([c[0]-nx*R*s,c[1]-ny*R*s,nx,ny]);}
  }return out;}
function lathe(M,fr,pts,mat,seg=192,arc=10){const pr=profile(pts,arc);const rows=[];
  for(const q of pr){const row=[];for(let j=0;j<seg;j++){const a=j/seg*Math.PI*2,c=Math.cos(a),s=Math.sin(a);row.push(M.vert(fr.P([q[0]*c,q[1],q[0]*s]),V.norm(fr.N([q[2]*c,q[3],q[2]*s]))));}rows.push(row);}
  for(let i=0;i+1<rows.length;i++){if(Math.hypot(pr[i][0]-pr[i+1][0],pr[i][1]-pr[i+1][1])<1e-7)continue;for(let j=0;j<seg;j++){const k=(j+1)%seg,a=rows[i][j],b=rows[i][k],c=rows[i+1][k],d=rows[i+1][j];
    if(pr[i][0]>1e-6)M.tri(a,b,c,mat);if(pr[i+1][0]>1e-6)M.tri(a,c,d,mat);}}}
// кубический B-сплайн, концы проходят через крайние точки
function bspline(cp,N=1200){const P=[V.sub(V.mul(cp[0],2),cp[1]),...cp,V.sub(V.mul(cp[cp.length-1],2),cp[cp.length-2])];const S=P.length-3,raw=[];
  for(let i=0;i<=N;i++){let u=i/N*S,k=Math.min(S-1,Math.floor(u)),t=u-k;const b=[(1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6];let q=[0,0,0];for(let j=0;j<4;j++)q=V.add(q,V.mul(P[k+j],b[j]));raw.push(q);}
  // равномерно по длине
  const L=[0];for(let i=1;i<raw.length;i++)L.push(L[i-1]+V.len(V.sub(raw[i],raw[i-1])));const tot=L[L.length-1];
  const at=s=>{s=Math.max(0,Math.min(tot,s));let lo=0,hi=L.length-1;while(hi-lo>1){const m=(lo+hi)>>1;L[m]<=s?lo=m:hi=m;}return V.mix(raw[lo],raw[hi],(s-L[lo])/((L[hi]-L[lo])||1));};
  const tan=s=>V.norm(V.sub(at(Math.min(tot,s+.02)),at(Math.max(0,s-.02))));return{at,tan,len:tot};}
// трубка: rings [{s,r,ns,nr}] ns — наклон нормали вдоль оси
function sweep(M,cv,R,mat,{seg=72,step=.06,capA=0,capB=0,inner=0,s0=0,s1=cv.len,rf=null}={}){const rg=[];const K=8;
  if(capA){if(inner)rg.push([s0,inner,-1,0]);for(let k=0;k<=K;k++){const a=k/K*Math.PI/2;rg.push([s0+capA*(1-Math.sin(a)),R-capA+capA*Math.sin(a),-Math.cos(a),Math.sin(a)]);}rg.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);}
  if(capA){const g=[];if(inner)g.push([s0,inner,-1,0]);for(let k=0;k<=K;k++){const a=k/K*Math.PI/2;g.push([s0+capA*(1-Math.cos(a)),R-capA+capA*Math.sin(a),-Math.cos(a),Math.sin(a)]);}rg.length=0;rg.push(...g);}
  const a=s0+capA,b=s1-capB,n=Math.max(2,Math.ceil((b-a)/step));for(let i=0;i<=n;i++){const s=a+(b-a)*i/n;rg.push([s,rf?rf(s):R,0,1]);}
  if(capB){for(let k=1;k<=K;k++){const t=k/K*Math.PI/2;rg.push([s1-capB+capB*Math.sin(t),R-capB+capB*Math.cos(t),Math.sin(t),Math.cos(t)]);}if(inner)rg.push([s1,inner,1,0]);}
  let T=cv.tan(rg[0][0]),U=V.norm(V.cross(Math.abs(T[1])<.9?[0,1,0]:[1,0,0],T));const rows=[];
  for(const g of rg){const t=cv.tan(g[0]);U=V.norm(V.sub(U,V.mul(t,V.dot(U,t))));const W=V.cross(t,U),o=cv.at(g[0]),row=[];
    for(let j=0;j<seg;j++){const q=j/seg*Math.PI*2,d=V.add(V.mul(U,Math.cos(q)),V.mul(W,Math.sin(q)));row.push(M.vert(V.add(o,V.mul(d,g[1])),V.norm(V.add(V.mul(d,g[3]),V.mul(t,g[2])))));}rows.push(row);}
  for(let i=0;i+1<rows.length;i++)for(let j=0;j<seg;j++){const k=(j+1)%seg;M.tri(rows[i][j],rows[i][k],rows[i+1][k],mat);M.tri(rows[i][j],rows[i+1][k],rows[i+1][j],mat);}}
// SDF -> surface nets с точной подгонкой вершин и нормалей
function sdfMesh(M,f,lo,hi,h,mat){const nx=Math.ceil((hi[0]-lo[0])/h)+1,ny=Math.ceil((hi[1]-lo[1])/h)+1,nz=Math.ceil((hi[2]-lo[2])/h)+1;const G=new Float32Array(nx*ny*nz);const I=(x,y,z)=>x+nx*(y+ny*z);
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)G[I(x,y,z)]=f([lo[0]+x*h,lo[1]+y*h,lo[2]+z*h]);
  const id=new Int32Array(nx*ny*nz).fill(-1);const e=h*.05;const grad=p=>V.norm([f([p[0]+e,p[1],p[2]])-f([p[0]-e,p[1],p[2]]),f([p[0],p[1]+e,p[2]])-f([p[0],p[1]-e,p[2]]),f([p[0],p[1],p[2]+e])-f([p[0],p[1],p[2]-e])]);
  for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){let s=0;for(let k=0;k<8;k++)if(G[I(x+(k&1),y+(k>>1&1),z+(k>>2))]<0)s++;if(s===0||s===8)continue;
    let p=[lo[0]+(x+.5)*h,lo[1]+(y+.5)*h,lo[2]+(z+.5)*h];for(let k=0;k<5;k++){const g=grad(p),d=f(p);p=V.sub(p,V.mul(g,d));}id[I(x,y,z)]=M.vert(p,grad(p));}
  const Q=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;if(fl){M.tri(a,b,c,mat);M.tri(a,c,d,mat);}else{M.tri(a,c,b,mat);M.tri(a,d,c,mat);}};
  for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){const a=G[I(x,y,z)]<0;
    if(a!==(G[I(x+1,y,z)]<0))Q(id[I(x,y-1,z-1)],id[I(x,y,z-1)],id[I(x,y,z)],id[I(x,y-1,z)],a);
    if(a!==(G[I(x,y+1,z)]<0))Q(id[I(x-1,y,z-1)],id[I(x-1,y,z)],id[I(x,y,z)],id[I(x,y,z-1)],a);
    if(a!==(G[I(x,y,z+1)]<0))Q(id[I(x-1,y-1,z)],id[I(x,y-1,z)],id[I(x,y,z)],id[I(x-1,y,z)],a);}}
function buildBVH(M){const n=M.t.length/3,P=M.p,T=M.t;const bb=new Float32Array(n*6),ce=new Float32Array(n*3);
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){const a=P[T[i*3]*3+k],b=P[T[i*3+1]*3+k],c=P[T[i*3+2]*3+k];bb[i*6+k]=Math.min(a,b,c);bb[i*6+3+k]=Math.max(a,b,c);ce[i*3+k]=(a+b+c)/3;}
  const ix=new Uint32Array(n);for(let i=0;i<n;i++)ix[i]=i;const nodes=[];const B=16;
  const bounds=(s,e)=>{const r=[1e30,1e30,1e30,-1e30,-1e30,-1e30];for(let i=s;i<e;i++){const q=ix[i]*6;for(let k=0;k<3;k++){if(bb[q+k]<r[k])r[k]=bb[q+k];if(bb[q+3+k]>r[3+k])r[3+k]=bb[q+3+k];}}return r;};
  const area=r=>{const x=r[3]-r[0],y=r[4]-r[1],z=r[5]-r[2];return x<0?0:x*y+y*z+z*x;};
  nodes.push({b:bounds(0,n),s:0,e:n});const st=[0];
  while(st.length){const ni=st.pop(),N=nodes[ni],c=N.e-N.s;if(c<=3){N.leaf=1;continue;}
    let cl=[1e30,1e30,1e30],ch=[-1e30,-1e30,-1e30];for(let i=N.s;i<N.e;i++)for(let k=0;k<3;k++){const v=ce[ix[i]*3+k];if(v<cl[k])cl[k]=v;if(v>ch[k])ch[k]=v;}
    let best=1e30,bk=-1,bs=0;for(let k=0;k<3;k++){const w=ch[k]-cl[k];if(w<1e-9)continue;const cnt=new Uint32Array(B),bx=Array.from({length:B},()=>[1e30,1e30,1e30,-1e30,-1e30,-1e30]);
      for(let i=N.s;i<N.e;i++){const t=ix[i],j=Math.min(B-1,((ce[t*3+k]-cl[k])/w*B)|0);cnt[j]++;const r=bx[j],q=t*6;for(let a=0;a<3;a++){if(bb[q+a]<r[a])r[a]=bb[q+a];if(bb[q+3+a]>r[3+a])r[3+a]=bb[q+3+a];}}
      const mg=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.min(a[2],b[2]),Math.max(a[3],b[3]),Math.max(a[4],b[4]),Math.max(a[5],b[5])];
      const ra=new Float64Array(B),rc=new Uint32Array(B);let r=[1e30,1e30,1e30,-1e30,-1e30,-1e30],q=0;for(let j=B-1;j>0;j--){r=mg(r,bx[j]);q+=cnt[j];ra[j]=area(r);rc[j]=q;}
      r=[1e30,1e30,1e30,-1e30,-1e30,-1e30];q=0;for(let j=0;j<B-1;j++){r=mg(r,bx[j]);q+=cnt[j];if(!q||!rc[j+1])continue;const co=area(r)*q+ra[j+1]*rc[j+1];if(co<best){best=co;bk=k;bs=j;}}}
    let mid;if(bk<0)mid=(N.s+N.e)>>1;else{const w=ch[bk]-cl[bk];let i=N.s,j=N.e-1;while(i<=j){const t=ix[i];if(Math.min(B-1,((ce[t*3+bk]-cl[bk])/w*B)|0)<=bs)i++;else{ix[i]=ix[j];ix[j]=t;j--;}}mid=i;if(mid===N.s||mid===N.e)mid=(N.s+N.e)>>1;}
    N.l=nodes.length;nodes.push({b:bounds(N.s,mid),s:N.s,e:mid},{b:bounds(mid,N.e),s:mid,e:N.e});st.push(N.l,N.l+1);}
  const W=2048,pad=k=>{const h=Math.ceil(k/W);return[W,h,new Float32Array(W*h*4)];};
  const nt=pad(nodes.length*2);nodes.forEach((N,i)=>{nt[2].set([N.b[0],N.b[1],N.b[2],N.leaf?N.s:N.l,N.b[3],N.b[4],N.b[5],N.leaf?N.e-N.s:0],i*8);});
  const tp=pad(n*3),tn=pad(n*3);for(let i=0;i<n;i++){const t=ix[i],a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3;
    tp[2].set([P[a],P[a+1],P[a+2],M.m[t],P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2],0,P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2],0],i*12);
    const Nn=M.n;tn[2].set([Nn[a],Nn[a+1],Nn[a+2],0,Nn[b],Nn[b+1],Nn[b+2],0,Nn[c],Nn[c+1],Nn[c+2],0],i*12);}
  return{nt,tp,tn,count:n,nodes:nodes.length};}
