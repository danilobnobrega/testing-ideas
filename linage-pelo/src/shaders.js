export const simV = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`

const roots = `
uniform sampler2D uPA,uNA,uPB,uNB; uniform float uMix,uTime;
float h1(float n){ return fract(sin(n*91.17)*43758.5453); }
float strandMix(float r){ float k = clamp(uMix*1.55 - r*.55, 0., 1.); return k*k*k*(k*(k*6.-15.)+10.); }
void root(ivec2 id, float r, out vec3 p, out vec3 n, out float k, out vec4 pa, out vec4 pb, out float len){
  pa = texelFetch(uPA,id,0); pb = texelFetch(uPB,id,0);
  vec4 na = texelFetch(uNA,id,0), nb = texelFetch(uNB,id,0);
  k = strandMix(r); float air = k*(1.-k)*4.;
  n = normalize(mix(na.xyz,nb.xyz,k) + vec3(1e-4));
  p = mix(pa.xyz,pb.xyz,k) + n*air*(.25+r*.9);
  len = mix(na.w,nb.w,k);
}`

// Every strand is a small damped spring that remembers how it was combed.
export const simF = `precision highp float; precision highp sampler2D;
in vec2 vUv; layout(location=0) out vec4 oB; layout(location=1) out vec4 oV;
uniform sampler2D uB,uV; uniform float uDt,uRadius,uPress,uPulseT; uniform vec3 uRo,uRd,uMove,uInertia,uPo,uPd;
${roots}
void main(){
  ivec2 id = ivec2(gl_FragCoord.xy); float r = h1(float(id.x)*.37+float(id.y)*1.91);
  vec3 p,n; float k,len; vec4 a,b; root(id,r,p,n,k,a,b,len);
  vec3 B = texelFetch(uB,id,0).xyz, V = texelFetch(uV,id,0).xyz;
  p += n*len*.5;
  vec3 q = p-uRo; vec3 off = q - uRd*dot(q,uRd); float d = length(off);
  float hit = exp(-d*d/(uRadius*uRadius)) * smoothstep(-.15,.35,-dot(n,uRd));
  vec3 F = uMove*hit*(.8+.4*r) + normalize(off+1e-4)*hit*uPress;
  vec3 q2 = p-uPo; vec3 o2 = q2-uPd*dot(q2,uPd); float ring = length(o2)-uPulseT*7.;
  F += normalize(o2+1e-4)*exp(-ring*ring*7.)*95.*exp(-uPulseT*1.8)*step(0.,uPulseT);
  F += uInertia*(.7+.6*r);
  float K = mix(11.,22.,r*r), C = mix(2.1,3.2,r);
  V += (F - K*B - C*V)*uDt; B += V*uDt;
  float l = length(B); if(l>2.1){ B *= 2.1/l; V *= .7; }
  oB = vec4(B,1.); oV = vec4(V,1.);
}`

export const furV = `precision highp float; precision highp sampler2D;
in vec2 aId; in float aR;
uniform sampler2D uB; uniform vec3 uDown; uniform float uW,uPuff;
out vec3 vC,vN,vT; out float vt,vs,vR;
${roots}
vec3 unpack(float f){ vec3 c = vec3(floor(f/65536.), floor(mod(f,65536.)/256.), mod(f,256.))/255.; return pow(c,vec3(2.2)); }
void main(){
  ivec2 id = ivec2(aId); float r = h1(aId.x*.37+aId.y*1.91);
  vec3 p,n; float k,len; vec4 a,b; root(id,r,p,n,k,a,b,len);
  vec3 bend = texelFetch(uB,id,0).xyz; bend -= n*min(dot(bend,n),0.);
  float t = position.y;
  // tufts: neighbours lean together
  vec3 w = sin(p.yzx*vec3(5.3,4.7,5.9)+uTime*.5)+sin(p.zxy*vec3(11.,12.7,10.3)-uTime*.3)*.5;
  vec3 jitter = vec3(h1(r*7.1),h1(r*13.7),h1(r*3.3))-.5;
  vec3 d0 = normalize(n + uDown*.42 + w*.17 + jitter*.42);
  vec3 c2 = uDown*.38 + bend;
  float L = len*(.72+.5*aR)*(1.+uPuff);
  vec3 o = d0*t + c2*t*t; float m = length(o); o = o/max(m,1e-4)*t*L*mix(1.,min(m/max(t,1e-4),1.),.5);
  vec3 T = normalize(d0 + c2*2.*t);
  vec4 mv = modelViewMatrix*vec4(p+o,1.);
  vec3 Tv = normalize(normalMatrix*T);
  vec3 side = cross(Tv,normalize(-mv.xyz)); side /= max(length(side),.25);
  mv.xyz += side*position.x*uW*(1.-t*t*.88+2.2*pow(1.-t,5.));
  vC = unpack(k<.5?a.w:b.w); vN = normalize(normalMatrix*n); vT = Tv; vt = t; vs = position.x; vR = aR;
  gl_Position = projectionMatrix*mv;
}`

export const furF = `precision highp float;
in vec3 vC,vN,vT; in float vt,vs,vR; out vec4 o;
void main(){
  vec3 L = normalize(vec3(-.45,.85,.62)), T = normalize(vT), N = normalize(vN);
  float wrap = clamp(dot(N,L)*.62+.42,0.,1.);
  float tl = dot(T,L), sheen = pow(sqrt(max(1.-tl*tl,0.)),18.);
  vec3 H = normalize(L+vec3(0,0,1)); float th = dot(T,H), spec = pow(sqrt(max(1.-th*th,0.)),70.);
  float ao = smoothstep(-.12,.8,vt);
  vec3 deep = vC*vC*.42 + vC*.05;
  vec3 c = mix(deep, vC*(.88+.24*vR), ao);
  c *= .42 + .66*wrap;
  c += vC*sheen*.16*wrap*vt + (vC*.8+.02)*spec*.22*wrap*vt;
  c += vC*pow(1.-abs(N.z),3.)*.28*vt;
  o = vec4(c,1.);
  o.rgb = mix(12.92*o.rgb, 1.055*pow(max(o.rgb,0.),vec3(1./2.4))-.055, step(.0031308,o.rgb));
}`
