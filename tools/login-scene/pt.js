const FS=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D tN,tP,tG;uniform vec2 uRes;uniform ivec2 uOff;uniform uint uSeed;uniform bool uEmpty;uniform vec3 cO,cX,cY,cZ;uniform float uTan,uFocus,uLens;uniform vec2 uShift;
#define NM 48
#define NL 8
uniform vec4 mA[NM],mB[NM],mC[NM],mD[NM],mE[NM],mG[NM],mH[NM];uniform vec3 uBg;uniform vec2 uFar; // A: rgb,type  B: rough,aniso,f0,bump  C: axis,bumpFreq  D: center,extra
uniform vec4 lC[NL],lU[NL],lV[NL],lE[NL];uniform int nL,nS; // первые nL — свет, до nS — флаги
uniform vec3 eTop,eHor,eBot,gCol;uniform vec2 gSpec;uniform float uClamp;
layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
uvec4 S;uint rnd(){S=S*1664525u+1013904223u;S.x+=S.y*S.w;S.y+=S.z*S.x;S.z+=S.x*S.y;S.w+=S.y*S.z;S^=S>>16u;S.x+=S.y*S.w;S.y+=S.z*S.x;S.z+=S.x*S.y;S.w+=S.y*S.z;return S.x;}
float R(){return float(rnd()>>8u)*(1./16777216.);}
uniform uint uI;const uint AL[16]=uint[16](4118222524u,3948751082u,3786253661u,3630443268u,3481044723u,3337794166u,3200438599u,3068735433u,2942452063u,2821365456u,2705261756u,2593935909u,2487191299u,2384839400u,2286699445u,2192598107u);uvec2 PX;uint hs(uint x){x^=x>>16u;x*=0x7feb352du;x^=x>>15u;x*=0x846ca68bu;x^=x>>16u;return x;}
float Q(int k){uint o=hs(PX.x*73856093u^hs(PX.y*19349663u+uint(k)*83492791u));return float((o+uI*AL[k])>>8u)*(1./16777216.);}
const float PI=3.14159265;
vec4 TX(sampler2D t,int i){return texelFetch(t,ivec2(i&2047,i>>11),0);}
float box(vec3 lo,vec3 hi,vec3 o,vec3 id,float tm){vec3 a=(lo-o)*id,b=(hi-o)*id,mn=min(a,b),mx=max(a,b);float n=max(max(mn.x,mn.y),max(mn.z,0.)),f=min(min(mx.x,mx.y),min(mx.z,tm));return n<=f?n:1e30;}
bool trace(vec3 o,vec3 d,inout float tm,out int tri,out vec2 uv,bool any){tri=-1;uv=vec2(0);if(uEmpty)return false;vec3 id=1./(d+vec3(equal(d,vec3(0)))*1e-12);int st[40];int sp=0;int n=0;
  vec4 a=TX(tN,0),b=TX(tN,1);if(box(a.xyz,b.xyz,o,id,tm)>1e29)return false;
  for(int it=0;it<4000;it++){
    if(b.w>0.){int s=int(a.w),c=int(b.w);for(int i=0;i<c;i++){int k=(s+i)*3;vec3 v0=TX(tP,k).xyz,e1=TX(tP,k+1).xyz,e2=TX(tP,k+2).xyz;vec3 p=cross(d,e2);float de=dot(e1,p);if(abs(de)<1e-14)continue;float iv=1./de;vec3 q=o-v0;float u=dot(q,p)*iv;if(u<0.||u>1.)continue;vec3 r=cross(q,e1);float v=dot(d,r)*iv;if(v<0.||u+v>1.)continue;float t=dot(e2,r)*iv;if(t>1e-5&&t<tm){tm=t;tri=s+i;uv=vec2(u,v);if(any)return true;}}
      if(sp==0)break;n=st[--sp];a=TX(tN,n*2);b=TX(tN,n*2+1);continue;}
    int l=int(a.w);vec4 la=TX(tN,l*2),lb=TX(tN,l*2+1),ra=TX(tN,l*2+2),rb=TX(tN,l*2+3);float tl=box(la.xyz,lb.xyz,o,id,tm),tr=box(ra.xyz,rb.xyz,o,id,tm);
    if(tl>1e29&&tr>1e29){if(sp==0)break;n=st[--sp];a=TX(tN,n*2);b=TX(tN,n*2+1);}
    else if(tl<=tr){if(tr<1e29)st[sp++]=l+1;a=la;b=lb;}else{if(tl<1e29)st[sp++]=l;a=ra;b=rb;}
  }return tri>=0;}
int matOf(int t){return int(TX(tP,t*3).w);}
vec3 nrmOf(int t,vec2 u){return normalize(TX(tG,t*3).xyz*(1.-u.x-u.y)+TX(tG,t*3+1).xyz*u.x+TX(tG,t*3+2).xyz*u.y);}
vec3 gnOf(int t){return normalize(cross(TX(tP,t*3+1).xyz,TX(tP,t*3+2).xyz));}
float h3(vec3 p){uvec3 q=uvec3(ivec3(p)+4096)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15u;n*=2246822519u;return float(n>>8u)/16777216.;}
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1)),f.x),f.y),f.z);}
float smask(vec2 p,float s){vec2 a=smoothstep(vec2(1.),vec2(1.-s),abs(p));return a.x*a.y;}
// излучение по направлению: купол + софтбоксы + чёрные флаги; w света учитывает MIS
vec3 sky(vec3 o,vec3 d,float pdf,bool spec,bool noLight,float inv){vec3 c=d.y>0.?mix(eHor,eTop,pow(d.y,.6)):mix(eHor,eBot,pow(-d.y,.5));float T[NL];
  // от дальних к ближним
  float last=1e30;for(int k=0;k<nS;k++){float bt=-1.;int bi=-1;vec2 bp;for(int i=0;i<nS;i++){vec3 n=cross(lU[i].xyz,lV[i].xyz);float dn=dot(d,n);if(dn>=0.)continue;float t=dot(lC[i].xyz-o,n)/dn;if(t<=0.||t>=last||t<=bt)continue;vec3 p=o+d*t-lC[i].xyz;vec2 q=vec2(dot(p,lU[i].xyz)/dot(lU[i].xyz,lU[i].xyz),dot(p,lV[i].xyz)/dot(lV[i].xyz,lV[i].xyz));if(abs(q.x)<1.&&abs(q.y)<1.){bt=t;bi=i;bp=q;}}
    if(bi<0)break;last=bt;float m=smask(bp,lE[bi].w);
    if(bi<nL){if(noLight)continue;float w=1.;if(!spec){vec3 n=cross(lU[bi].xyz,lV[bi].xyz);float A=4.*length(n);float pl=bt*bt/(A*abs(dot(d,normalize(n))))*inv;w=pdf*pdf/(pdf*pdf+pl*pl);}c+=lE[bi].rgb*m*w;}
    else c=mix(c,lE[bi].rgb,m);}
  return c;}
float D_(vec3 h,vec2 a){vec3 k=vec3(h.xy/a,h.z);float d=dot(k,k);return 1./(PI*a.x*a.y*d*d);}
float Lm(vec3 v,vec2 a){vec2 q=v.xy*a;return(-1.+sqrt(1.+dot(q,q)/(v.z*v.z)))*.5;}
vec3 vndf(vec3 v,vec2 a,vec2 xi){vec3 vh=normalize(vec3(a*v.xy,v.z));float l=dot(vh.xy,vh.xy);vec3 T1=l>0.?vec3(-vh.y,vh.x,0)/sqrt(l):vec3(1,0,0),T2=cross(vh,T1);float r=sqrt(xi.x),ph=2.*PI*xi.y;float t1=r*cos(ph),t2=r*sin(ph),s=.5*(1.+vh.z);t2=(1.-s)*sqrt(max(0.,1.-t1*t1))+s*t2;vec3 n=t1*T1+t2*T2+sqrt(max(0.,1.-t1*t1-t2*t2))*vh;return normalize(vec3(a*n.xy,max(1e-6,n.z)));}
float fr(float c,float f0){float m=1.-c;float m2=m*m;return f0+(1.-f0)*m2*m2*m;}
struct Mt{int type;vec3 col;vec2 a;float f0;};
float pSpec(Mt m,vec3 v){if(m.type==1)return 1.;float f=fr(v.z,m.f0);return clamp(f/(f+(1.-f)*max(m.col.r,max(m.col.g,m.col.b))),.12,.9);}
vec3 evalB(Mt m,vec3 v,vec3 l,out float pdf){pdf=0.;if(l.z<=0.||v.z<=0.)return vec3(0);vec3 h=normalize(v+l);float D=D_(h,m.a),lv=Lm(v,m.a),ll=Lm(l,m.a);float vh=max(0.,dot(v,h));float ps=pSpec(m,v);pdf=ps*D/((1.+lv)*4.*v.z);float s=D/((1.+lv+ll)*4.*v.z);
  if(m.type==1){float k=1.-vh;k=k*k*k*k*k;return(m.col+(1.-m.col)*k)*s;}
  float F=fr(vh,m.f0);pdf+=(1.-ps)*l.z/PI;return vec3(F*s)+m.col*(1.-fr(v.z,m.f0))*(1.-fr(l.z,m.f0))*1.05*l.z/PI;}
vec3 shadow(vec3 o,vec3 d,float tm){vec3 T=vec3(1);for(int i=0;i<18;i++){float t=tm;int tr;vec2 uv;if(!trace(o,d,t,tr,uv,false))return T;int mi=matOf(tr);int sy=int(mA[mi].w);if(sy==4){T*=1.-mE[mi].w;o+=d*(t+2e-4);tm-=t+2e-4;continue;}if(sy!=2)return vec3(0);vec3 n=nrmOf(tr,uv);float c=dot(d,n);T*=1.-fr(abs(c),.04);if(c>0.)T*=exp(-mA[mi].rgb*t);else T*=1.;o+=d*(t+2e-4);tm-=t+2e-4;}return vec3(0);}
void main(){ivec2 px=ivec2(gl_FragCoord.xy)+uOff;S=uvec4(uvec2(px),uSeed,uint(px.x)*7919u+uint(px.y)*104729u);rnd();rnd();PX=uvec2(px);
  // фильтр: tent
  float r1=2.*Q(0),r2=2.*Q(1);vec2 j=vec2(r1<1.?sqrt(r1)-1.:1.-sqrt(2.-r1),r2<1.?sqrt(r2)-1.:1.-sqrt(2.-r2));
  vec2 q=((vec2(px)+.5+j*.85)/uRes*2.-1.)*vec2(uRes.x/uRes.y,1.)*uTan+uShift*uTan;vec3 d=normalize(cX*q.x+cY*q.y-cZ);vec3 fp=cO+d*(uFocus/dot(d,-cZ));
  float lr=sqrt(Q(2))*uLens,lp=2.*PI*Q(3);vec3 o=cO+(cX*cos(lp)+cY*sin(lp))*lr;d=normalize(fp-o);
  vec3 L=vec3(0),T=vec3(1);float pdf=1.;bool spec=true,met=false,tubeM=false,ground=false,noL=false,cam=true;
  for(int b=0;b<26;b++){float t=1e9;int tr;vec2 uv;bool h=trace(o,d,t,tr,uv,false);float tg=d.y<-1e-6?-o.y/d.y:1e30;bool g=tg>1e-5&&tg<t;if(!h&&!g&&cam&&b>0){L+=T*uBg;break;}if(!h&&!g){vec3 c=sky(o,d,pdf,spec,noL,b==1?1.:1./float(nL));if(met){float a=atan(d.x,d.z);float s1=smoothstep(.10,.0,abs(d.y-.16)-.10),s2=.55+.45*sin(a*3.+.8);c*=1.-.80*s1*s2;}c*=T;if(b>1)c=min(c,vec3(ground?.9:uClamp));L+=c;break;}
    if(b==0)ground=g;
    vec3 N,Ng,P;Mt m;vec3 Tn=vec3(1,0,0);
    if(g){if(b==1&&tubeM)T*=.42;P=o+d*tg;P.y=0.;if(cam&&b>0){float ff=smoothstep(uFar.x,uFar.y,-P.z);if(R()<ff){L+=T*uBg;break;}}N=Ng=vec3(0,1,0);m=Mt(0,gCol,vec2(gSpec.x),gSpec.y);}
    else{P=o+d*t;int mi=matOf(tr);N=nrmOf(tr,uv);Ng=gnOf(tr);if(dot(Ng,N)<0.)Ng=-Ng;vec4 A=mA[mi],B=mB[mi],C=mC[mi],E=mD[mi];
      int ty=int(A.w);
      if(ty==2){float c=dot(d,N);bool in_=c>0.;vec3 n=in_?-N:N;float eta=in_?1.5:1./1.5;if(in_)T*=exp(-A.rgb*t);float ci=abs(c),s2=eta*eta*(1.-ci*ci);float F=1.;float ct=0.;if(s2<1.){ct=sqrt(1.-s2);float rs=(eta*ci-ct)/(eta*ci+ct),rp=(eta*ct-ci)/(eta*ct+ci);F=.5*(rs*rs+rp*rp);}
        if(R()<F){cam=false;d=reflect(d,n);o=P+Ng*(dot(d,Ng)>0.?2e-4:-2e-4);}else{d=normalize(eta*d+(eta*ci-ct)*n);o=P+Ng*(dot(d,Ng)>0.?2e-4:-2e-4);if(!spec||noL){noL=true;}}
        if(!spec)noL=true;continue;}
      if(ty==4){if(R()>mE[mi].w){o=P+d*3e-4;continue;}ty=0;}
      {vec3 em=mE[mi].rgb;if(mH[mi].z>0.){vec3 dc=P-mD[mi].xyz;em*=exp(-dot(dc,dc)/(mH[mi].z*mH[mi].z));}if(em.r+em.g+em.b>0.)L+=T*em*(dot(Ng,d)<0.?1.:0.);}
      if(mH[mi].y!=mH[mi].x)A.rgb=mix(A.rgb,mG[mi].rgb,smoothstep(mH[mi].x,mH[mi].y,P.y));
      if(dot(Ng,d)>0.){Ng=-Ng;N=-N;}
      if(B.w>0.){vec3 pp=P*C.w;float e=.05;float n0=vn(pp)+.35*vn(pp*3.1);vec3 gr=vec3(vn(pp+vec3(e,0,0))+.35*vn((pp+vec3(e,0,0))*3.1),vn(pp+vec3(0,e,0))+.35*vn((pp+vec3(0,e,0))*3.1),vn(pp+vec3(0,0,e))+.35*vn((pp+vec3(0,0,e))*3.1))-n0;N=normalize(N-B.w*(gr/e-N*dot(gr/e,N)));}
      if(b==0&&ty==1&&B.y==0.)tubeM=true;float ro=B.x;vec2 al=vec2(ro*ro);if(B.y>0.){al=vec2(max(.0012,al.x*(1.-B.y)),al.x*(1.+B.y*2.));Tn=cross(C.xyz,P-E.xyz);}
      m=Mt(ty,A.rgb,max(al,vec2(.0012)),B.z);
      if(ty==3){ // точёный металл: микробороздки по радиусу
        m.type=1;}
    }
    if(dot(N,-d)<.001)N=normalize(N+(-d)*(.002-dot(N,-d)));
    vec3 X=Tn-N*dot(Tn,N);X=dot(X,X)<1e-8?normalize(cross(N,abs(N.y)<.9?vec3(0,1,0):vec3(1,0,0))):normalize(X);vec3 Y=cross(N,X);
    vec3 v=vec3(dot(-d,X),dot(-d,Y),dot(-d,N));vec3 O=P+Ng*3e-4;
    for(int k=0;k<(b==0?nL:1);k++){int li=b==0?k:min(nL-1,int(R()*float(nL)));vec2 s=(b==0?vec2(Q(4+k*2),Q(5+k*2)):vec2(R(),R()))*2.-1.;float inv=b==0?1.:1./float(nL);vec3 lp=lC[li].xyz+lU[li].xyz*s.x+lV[li].xyz*s.y;vec3 w=lp-O;float d2=dot(w,w),ds=sqrt(d2);w/=ds;vec3 ln=cross(lU[li].xyz,lV[li].xyz);float A=4.*length(ln);float cl=-dot(w,normalize(ln));
      if(cl>0.&&dot(w,Ng)>0.){vec3 l=vec3(dot(w,X),dot(w,Y),dot(w,N));float pb;vec3 f=evalB(m,v,l,pb);float pl=d2/(A*cl)*inv;if(max(f.x,max(f.y,f.z))>0.){vec3 sh=shadow(O,w,ds);if(sh.x+sh.y+sh.z>0.){vec3 c=T*f*sh*lE[li].rgb*smask(s,lE[li].w)/pl*(pl*pl/(pl*pl+pb*pb));if(b>0)c=min(c,vec3(ground?.9:uClamp));L+=c;}}}}
    vec3 l;float ps=pSpec(m,v);vec3 xi=b==0?vec3(Q(12),Q(13),Q(14)):vec3(R(),R(),R());if(xi.z<ps){vec3 hh=vndf(v,m.a,xi.xy);l=reflect(-v,hh);}else{float r=sqrt(xi.x),ph=2.*PI*xi.y;l=vec3(r*cos(ph),r*sin(ph),0);l.z=sqrt(max(0.,1.-r*r));}
    vec3 f=evalB(m,v,l,pdf);if(pdf<=0.)break;cam=false;met=m.type==1;T*=f/pdf;d=X*l.x+Y*l.y+N*l.z;if(dot(d,Ng)<=0.)break;o=O;spec=false;noL=false;
    if(b>3){float p=min(.95,max(T.x,max(T.y,T.z)));if(R()>p)break;T/=p;}
  }
  if(any(isnan(L))||any(isinf(L)))L=vec3(0);
  if(ground){o0=vec4(0);o1=vec4(L,1);}else{o0=vec4(L,1);o1=vec4(0);}
}`;
function makeGL(){const c=document.createElement('canvas');const gl=c.getContext('webgl2',{powerPreference:'high-performance',antialias:false});if(!gl)throw new Error('нет webgl2');gl.getExtension('EXT_color_buffer_float');gl.getExtension('EXT_float_blend');
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x;};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);gl.bindVertexArray(gl.createVertexArray());
  const e=gl.getExtension('WEBGL_debug_renderer_info');return{gl,pr,gpu:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):''};}
let CTX=null;
function setup(scene){CTX=CTX||makeGL();const{gl,pr}=CTX;const U=n=>gl.getUniformLocation(pr,n);const bvh=buildBVH(scene.mesh);
  (CTX.tex||[]).forEach(t=>gl.deleteTexture(t));CTX.tex=[bvh.nt,bvh.tp,bvh.tn].map((a,i)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,a[0],a[1],0,gl.RGBA,gl.FLOAT,a[2]);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);return t;});
  gl.uniform1i(U('tN'),0);gl.uniform1i(U('tP'),1);gl.uniform1i(U('tG'),2);
  const A=[],B=[],C=[],D=[],E1=[],G1=[],H1=[];for(let i=0;i<48;i++){const m=scene.mats[i]||{};A.push(...(m.col||[0,0,0]),m.type||0);B.push(m.rough??.3,m.aniso||0,m.f0??.04,m.bump||0);C.push(...(m.axis||[0,1,0]),m.freq||1);D.push(...(m.center||[0,0,0]),0);E1.push(...(m.em||[0,0,0]),m.alpha??1);G1.push(...(m.col2||[0,0,0]),0);H1.push(...(m.gy||[0,0]),m.glow||0,0);}gl.uniform4fv(U("mE"),E1);gl.uniform4fv(U("mG"),G1);gl.uniform4fv(U("mH"),H1);gl.uniform2f(U("uFar"),...(scene.far||[14,40]));
  gl.uniform4fv(U('mA'),A);gl.uniform4fv(U('mB'),B);gl.uniform4fv(U('mC'),C);gl.uniform4fv(U('mD'),D);
  const ls=[...scene.lights,...(scene.flags||[])];const lc=[],lu=[],lv=[],le=[];for(let i=0;i<8;i++){const l=ls[i]||{c:[0,0,0],u:[1,0,0],v:[0,0,1],e:[0,0,0]};lc.push(...l.c,0);lu.push(...l.u,0);lv.push(...l.v,0);le.push(...l.e,l.soft??.25);}
  gl.uniform4fv(U('lC'),lc);gl.uniform4fv(U('lU'),lu);gl.uniform4fv(U('lV'),lv);gl.uniform4fv(U('lE'),le);gl.uniform1i(U('nL'),scene.lights.length);gl.uniform1i(U('nS'),ls.length);
  const E=scene.env;gl.uniform3fv(U('eTop'),E.top);gl.uniform3fv(U('eHor'),E.hor);gl.uniform3fv(U('eBot'),E.bot);gl.uniform3fv(U('gCol'),scene.ground.col);gl.uniform2f(U('gSpec'),scene.ground.rough**2,scene.ground.f0);gl.uniform1f(U('uClamp'),scene.clamp||10);
  const c=scene.cam,z=V.norm(V.sub(c.pos,c.at)),x=V.norm(V.cross([0,1,0],z)),y=V.cross(z,x);gl.uniform3fv(U('cO'),c.pos);gl.uniform3fv(U('cX'),x);gl.uniform3fv(U('cY'),y);gl.uniform3fv(U('cZ'),z);gl.uniform1f(U('uTan'),Math.tan(c.fov*Math.PI/360));
  gl.uniform1f(U('uFocus'),V.dot(V.sub(c.pos,c.focus),z));gl.uniform1f(U('uLens'),c.lens||0);gl.uniform2f(U('uShift'),...(c.shift||[0,0]));
  return{tris:bvh.count,nodes:bvh.nodes,gpu:CTX.gpu};}
// тайлами с паузами: видеокарта общая
async function render(W,H,spp,{empty=false,tile=256,rest=0,onp=()=>{},seed=1,full=null,off=[0,0]}={}){const{gl,pr}=CTX;const U=n=>gl.getUniformLocation(pr,n);const T=()=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,tile,tile);return t;};
  const a=T(),b=T(),fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,a,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,b,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  gl.uniform2f(U('uRes'),...(full||[W,H]));gl.uniform1i(U('uEmpty'),empty?1:0);const O=new Float32Array(W*H*4),G=new Float32Array(W*H*4),buf=new Float32Array(tile*tile*4),one=new Float32Array(4);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  const nx=Math.ceil(W/tile),ny=Math.ceil(H/tile);let k=0;const t0=performance.now();
  for(let ty=0;ty<ny;ty++)for(let tx=0;tx<nx;tx++){const w=Math.min(tile,W-tx*tile),h=Math.min(tile,H-ty*tile);gl.viewport(0,0,tile,tile);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2i(U('uOff'),off[0]+tx*tile,off[1]+ty*tile);
    for(let s=0;s<spp;s++){gl.uniform1ui(U('uI'),s+(seed-1)*spp);gl.uniform1ui(U('uSeed'),(seed*100003+s*2654435+1)>>>0);gl.drawArrays(gl.TRIANGLES,0,3);if(s%8===7){gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,one);if(rest)await new Promise(r=>setTimeout(r,rest));}}
    for(const[att,D] of[[gl.COLOR_ATTACHMENT0,O],[gl.COLOR_ATTACHMENT1,G]]){gl.readBuffer(att);gl.readPixels(0,0,tile,tile,gl.RGBA,gl.FLOAT,buf);for(let y=0;y<h;y++)for(let x=0;x<w*4;x++)D[((H-1-(ty*tile+y))*W+tx*tile)*4+x]=buf[y*tile*4+x]/spp;}
    onp(++k,nx*ny,(performance.now()-t0)/1000);await new Promise(r=>setTimeout(r,1));}
  gl.disable(gl.SCISSOR_TEST);gl.deleteTexture(a);gl.deleteTexture(b);gl.deleteFramebuffer(fb);return{W,H,O,G};}
