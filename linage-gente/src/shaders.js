const body = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aK; // part slot only side
layout(location=3) in vec4 iA; // x y z yaw
layout(location=4) in vec4 iB; // stride gait arms scale
layout(location=5) in vec4 iC; // colours
layout(location=6) in vec4 iD; // hair, extras, seed, look
uniform mat4 uVP; uniform vec4 uHero; uniform vec2 uSun; uniform float uT; uniform vec3 uPal[22];
void turn(inout vec3 p, inout vec3 n, vec3 o, float a){ float c=cos(a), s=sin(a); p-=o;
  p=vec3(p.x, p.y*c+p.z*s, p.z*c-p.y*s)+o; n=vec3(n.x, n.y*c+n.z*s, n.z*c-n.y*s); }
bool person(out vec3 p, out vec3 n){
  p=aP; n=aN; float only=aK.z;
  if(only>.5 && only<5.5 && abs(only-1.-iD.x)>.5) return false;
  if(only>5.5 && only<6.5 && mod(iD.y,2.)<.5) return false;
  if(only>6.5 && iD.y<1.5) return false;
  float g1=min(iB.y,1.), g2=max(iB.y-1.,0.), sd=aK.w, ph=iB.x+(sd>0.?3.14159:0.), up=iB.z;
  float amp=.52*g1+.38*g2, sw=sin(ph)*amp;
  if(aK.x>1.5 && aK.x<2.5){
    float bend=max(0.,cos(ph))*(.75*g1+.95*g2)+.12*g2;
    if(aP.y<.47) turn(p,n,vec3(0,.47,0),-bend);
    turn(p,n,vec3(0,.86,0),sw+.14*g2);
  } else if(aK.x>2.5){
    float el=mix(.18+.12*g1+1.25*g2,.25,up);
    if(aP.y<1.1) turn(p,n,vec3(0,1.1,0),el);
    turn(p,n,vec3(0,1.38,0),mix(-sw*.95,2.75+.28*sin(uT*7.+iD.z*6.+sd),up));
    p.x+=sd*(1.38-p.y)*mix(.06,-.22,up);
  } else if(aK.x>.5){
    vec2 d=uHero.xz-iA.xz; float l=length(d);
    float a=atan(d.x,d.y)-iA.w; a=mod(a+3.14159,6.28318)-3.14159;
    a=clamp(a,-1.15,1.15)*smoothstep(6.5,3.,l)*iD.w; float c=cos(a), s=sin(a);
    p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);
  }
  if(aK.x<1.5||aK.x>2.5) turn(p,n,vec3(0,.86,0),-.05*g1-.2*g2);
  p.y+=abs(cos(iB.x))*(.045*g1+.09*g2)-.02*g1;
  p*=iB.w; float c=cos(iA.w), s=sin(iA.w);
  p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);
  p+=iA.xyz; return true; }
`
export const personV = body + `out vec3 vN; out vec3 vC; out float vH;
void main(){ vec3 p,n; if(!person(p,n)){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float k=aK.y; int id=k<.5?int(iC.x):k<1.5?int(iC.y):k<2.5?int(iC.z):k<3.5?int(iC.w):(iC.y==8.?0:8);
  if(aK.z>5.5&&aK.z<6.5) id=int(mod(iC.y+3.,9.));
  vN=n; vC=uPal[id]; vH=(p.y-iA.y)/iB.w; gl_Position=uVP*vec4(p,1.); }`
export const personF = `#version 300 es
precision highp float; in vec3 vN; in vec3 vC; in float vH; out vec4 o; uniform vec2 uSun; uniform vec3 uBounce;
void main(){ vec3 n=normalize(vN), l=normalize(vec3(-uSun.x,1.05,-uSun.y));
  float d=smoothstep(-.12,.62,dot(n,l)), sky=.5+.5*n.y;
  vec3 shade=mix(uBounce*.62,vec3(.66,.68,.88),sky)*mix(.82,1.,smoothstep(0.,.8,vH));
  o=vec4(vC*mix(shade,vec3(1.05,1.03,.99),d),1.); }`
// the same person pressed flat along the light
export const shadowV = body + `void main(){ vec3 p,n; if(!person(p,n)){ gl_Position=vec4(2.,2.,2.,1.); return; }
  gl_Position=uVP*vec4(p.x+uSun.x*p.y,.0,p.z+uSun.y*p.y,1.); }`
export const shadowF = `#version 300 es
precision mediump float; out vec4 o; uniform vec3 uShade; void main(){ o=vec4(uShade,1.); }`
export const groundV = `#version 300 es
precision highp float; layout(location=0) in vec2 a; uniform mat4 uVP; uniform vec4 uBox; out vec2 w;
void main(){ w=uBox.xy+a*uBox.zw; gl_Position=uVP*vec4(w.x,0.,w.y,1.); }`
export const groundF = `#version 300 es
precision highp float; in vec2 w; out vec4 o; uniform vec4 uCut[5]; uniform vec3 uCol[6];
void main(){ vec3 c=uCol[0];
  for(int i=0;i<5;i++){ vec2 q=w-uCut[i].xy; float d=dot(q,uCut[i].zw), t=dot(q,vec2(-uCut[i].w,uCut[i].z));
    d+=2.6*sin(t*.16+float(i)*2.); float f=fwidth(d); c=mix(c,uCol[i+1],smoothstep(-f,f,d)); }
  o=vec4(c,1.); }`
export const decalV = `#version 300 es
precision highp float; layout(location=0) in vec2 a; uniform mat4 uVP; uniform vec4 uO,uAx; out vec2 u;
void main(){ u=a*.5+.5; vec2 w=uO.xy+uAx.xy*a.x+uAx.zw*a.y; u.y=1.-u.y; gl_Position=uVP*vec4(w.x,0.,w.y,1.); }`
export const decalF = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D uTex; uniform vec3 uInk;
void main(){ o=vec4(uInk,texture(uTex,u).a); }`
