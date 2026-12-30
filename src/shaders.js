export const quad = `#version 300 es
in vec2 q; out vec2 uv; void main(){ uv=q*.5+.5; gl_Position=vec4(q,0.,1.); }`

// The stack is springy: it gives under the hand and the dent travels outwards.
export const sim = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uC; uniform vec2 uAsp,uA,uB; uniform float uDt,uHand,uRad; uniform vec4 uPunch;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uC,0)-1;
  #define S(i,j) texelFetch(uC,clamp(p+ivec2(i,j),ivec2(0),m),0).x
  vec2 c=texelFetch(uC,p,0).xy; float lap=S(1,0)+S(-1,0)+S(0,1)+S(0,-1)-4.*c.x;
  float a=8200.*lap-26.*c.x-2.7*c.y;
  vec2 w=uv*uAsp, ab=uB-uA; float t=clamp(dot(w-uA,ab)/max(dot(ab,ab),1e-7),0.,1.), d=length(w-uA-ab*t)/uRad;
  a+=(4.4-c.x)*exp(-d*d)*330.*uHand;
  float e=length(w-uPunch.xy)/(uRad*1.25); a+=uPunch.z*exp(-e*e)*2600.;
  c.y+=a*uDt; c.x+=c.y*uDt; o=vec4(clamp(c.x,-7.,7.5),clamp(c.y,-160.,160.),0.,1.);
}`

// How deep the pile is cut at every point, in sheets, counted from the current section.
export const field = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D uC; uniform vec2 uRes; uniform float uT,uP,uHover; uniform int uI; uniform vec4 uBox[4]; uniform float uM;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float box(vec2 p,vec4 b){ vec2 d=abs(p-b.xy)-b.zw; return length(max(d,0.))+min(max(d.x,d.y),0.); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
// p: y down, height spans -1..1
float cut(int i,vec2 p,float A){
  bool tall=A<1.; float g;
  if(i==0){ // a canyon
    vec2 w=p+.42*vec2(noise(p*1.3+uT*.05)-.5,noise(p*1.3+9.-uT*.04)-.5)*2.;
    vec2 c=tall?vec2(.15,.12):vec2(A*.62,.5); g=1.15-length((w-c)*(tall?vec2(1.1,1.7):vec2(.8,1.)))*1.12+.35*(noise(w*3.1)-.5);
  } else if(i==1){ // a rosette, turning
    vec2 q=p-(tall?vec2(0.,-.42):vec2(-A*.42,-.06)); float r=length(q),a=atan(q.y,q.x);
    float k=.5+.5*cos(a*9.+uT*.22+r*2.6), n=.5+.5*cos(a*9.-uT*.17-r*3.2+1.); r/=tall?.62:1.;
    g=1.2-r*(1.08+.26*k)+.16*n*smoothstep(.1,.7,r);
  } else if(i==2){ // round wells, drifting
    float d=9.; for(int j=0;j<9;j++){ float f=float(j); vec2 c=vec2(sin(f*2.4+uT*.07)*A*.92,cos(f*1.7+.4-uT*.06)*.86); if(tall) c=vec2(sin(f*2.4+uT*.07)*.5,.5+.42*cos(f*1.7-uT*.06));
      float s=(tall?.13:.2)+.13*fract(f*.618); d=smin(d,(length(p-c)-s)/(s+.12),.22); }
    g=.62-d*.95;
  } else if(i==3){ // squares turning as they go down
    vec2 q=p-(tall?vec2(0.,-.4):vec2(A*.5,.1)); float r=length(q)/(tall?.7:1.); q*=rot(.35+r*.8+uT*.05); vec2 b=abs(q)/(tall?.7:1.); float s=pow(pow(b.x,5.)+pow(b.y,5.),.2); g=1.25-s*1.4;
  } else if(i==4){ // strata along the edge
    float x=p.x-A; g=1.05+x*(tall?3.6:1.45)+.2*sin(p.y*3.2+uT*.23)+.11*sin(p.y*7.1-uT*.17+x*4.);
  } else { // everything falls away around the way in
    float r=length(p*vec2(min(1.,1.5/A),1.)); g=-.62+r*1.22+.07*sin(atan(p.y,p.x)*6.+uT*.2)+uHover*.3;
  }
  return g;
}
float clear(vec2 p,vec4 b,float m){ return b.z<=0.?0.:1.-smoothstep(0.,m,box(p,b)); }
void main(){
  float A=uRes.x/uRes.y; vec2 p=vec2((uv.x*2.-1.)*A,1.-uv.y*2.);
  float m=A<1.?.16:.3;
  float ka=1.-(1.-clear(p,uBox[0],m))*(1.-clear(p,uBox[1],m)), kb=1.-(1.-clear(p,uBox[2],m))*(1.-clear(p,uBox[3],m));
  // text areas stay flat only while there is text on them
  ka*=1.-smoothstep(.12,.6,uP); kb*=smoothstep(.45,.95,uP);
  float g0=max(cut(uI,p,A),-1.)-1.7*ka; g0=max(g0,-1.6);
  float h=uM*clamp(g0+2.62*uP,0.,1.);
  if(uP>0.&&uI<5){ float g1=max(cut(uI+1,p,A),-1.)-1.7*kb; h+=uM*clamp(g1-2.7*(1.-uP),0.,1.); }
  else if(uI==4){ }
  float c=texture(uC,uv).x, quiet=mix(clear(p,uBox[1],.1),clear(p,uBox[3],.1),step(.5,uP));
  h+=c*(1.-.96*quiet)*mix(1.,.28,mix(clear(p,uBox[0],.12),clear(p,uBox[2],.12),step(.5,uP)));
  o=vec4(h+.35,0.,0.,1.);
}`

export const paper = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D uF,uPal,uSA,uSB; uniform vec2 uRes; uniform vec4 uRA,uRB; uniform vec3 uCA,uCB; uniform float uBase,uDpr;
// signed distance into a letter, css px. uC*: how far it is opened, sheets to jump, step width
float letter(sampler2D s,vec4 r,vec3 c,vec2 px){ vec2 t=(px-r.xy)/r.zw; if(c.x<=0.||any(lessThan(t,vec2(0.)))||any(greaterThan(t,vec2(1.)))) return -40.; return texture(s,t).x-(1.-c.x)*c.z*6.; }
float gH(vec2 px){ return texture(uF,vec2(px.x/uRes.x,1.-px.y/uRes.y)).x; }
float full(vec2 px){ float h=gH(px),a=letter(uSA,uRA,uCA,px),b=letter(uSB,uRB,uCB,px);
  if(a>0.) h+=uCA.y+min(a/uCA.z,2.6); if(b>0.) h+=uCB.y+min(b/uCB.z,2.6); return h; }
vec3 pal(float i){ return texelFetch(uPal,ivec2(int(clamp(i+uBase,0.,63.)),0),0).rgb; }
float h21(vec2 p){ p=fract(p*vec2(233.34,851.73)); p+=dot(p,p+23.45); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y); }
float shade(vec2 px,float k,float deep){
  float s=0.; vec2 L=normalize(vec2(-.62,-.78)); float u=max(5.,uRes.y*.0115)*mix(1.,.3,deep);
  for(int j=1;j<=9;j++){ float f=float(j); float x=full(px+L*(f*u-u*.45)); float e=k-f+1.;
    s=max(s,(1.-smoothstep(e-.12,e+.01,x))*(1.-f*.07)); }
  // the closer sheet also leaves a soft, tight shadow all round
  float c=0.; for(int j=0;j<6;j++){ float a=float(j)*1.0472; c+=1.-smoothstep(k-.5,k+.05,full(px+vec2(cos(a),sin(a))*u*.75)); }
  return 1.-(.46*s+.3*c/6.)*mix(1.,.5,deep);
}
vec3 look(vec2 px,float h,float fw,float deep){
  float k=floor(h),f=h-k; vec3 c=pal(k)*shade(px,k,deep);
  float e=smoothstep(0.,fw,f); vec3 up=pal(k-1.)*1.05+.03; // the lit lip of the sheet above
  c=mix(up,c,e); c+=(1.-smoothstep(fw*.5,fw*2.6,1.-f))*.055;
  return c;
}
void main(){
  vec2 px=vec2(uv.x,1.-uv.y)*uRes; float h=gH(px),fw=clamp(fwidth(h)*1.15,1e-4,.6);
  float a=letter(uSA,uRA,uCA,px),b=letter(uSB,uRB,uCB,px),d=max(a,b),aa=.55/uDpr;
  vec3 c; float t=smoothstep(-aa,aa,d);
  if(t<1.) c=look(px,h,fw,0.);
  if(t>0.){ vec3 q=a>b?uCA:uCB; float dd=max(d,.001); float hl=h+q.y+min(dd/q.z,2.6); vec3 cl=look(px,hl,clamp(1.1/(q.z*uDpr),fw,.5),1.); c=t<1.?mix(c,cl,t):cl; }
  vec2 g=px*uDpr; float grain=n2(g*vec2(.55,.8))*.5+n2(g*vec2(.09,.31)+floor(h)*17.)*.3+h21(floor(g))*.2;
  c*=.965+.07*grain;
  o=vec4(c,1.);
}`
