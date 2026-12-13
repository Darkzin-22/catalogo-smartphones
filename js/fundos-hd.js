/* Fundos em alta definição: desenhados ao vivo pela placa de vídeo do aparelho (WebGL), na resolução da tela.
   Ficam nítidos em qualquer celular (não há vídeo esticado), pesam quase nada para baixar e aceitam qualquer cor.
   Pensados para não travar:
   - um único laço de animação para todos (fundo do site, prévia e miniaturas do painel), no máximo 30 quadros por segundo;
   - se o aparelho demorar para desenhar, a resolução cai sozinha até ele ficar folgado;
   - os fundos de luz suave são desenhados um pouco menores (não muda nada na tela: não têm detalhe fino);
   - param quando a aba fica escondida, quando o fundo sai da tela e atrás das janelas do site;
   - quem pede menos movimento no aparelho, ou está economizando internet, vê o fundo parado (mas nítido);
   - as miniaturas do painel usam uma única ligação com a placa de vídeo, desenhando uma de cada vez.
   Uso: FundosHD.cria(canvas, { id, cor, intensidade, velocidade, veu }) → { muda, visivel, para } ou null (sem WebGL).
        FundosHD.mini(canvas, { id, cor, intensidade, velocidade }) → { muda, visivel, para }. */
(function (raiz) {
  const doc = raiz.document;

  const CAB = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 R;
uniform float T;
uniform vec3 C;
uniform vec3 D;
uniform float I;
uniform float VEU;
#define PI 3.14159265
#define TAU 6.2831853
float h21(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<4;i++){s+=a*n2(p);p=m*p;a*=.5;}return s;}
float fbm3(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<3;i++){s+=a*n2(p);p=m*p;a*=.5;}return s/.875;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 U(){return (gl_FragCoord.xy-.5*R)/min(R.x,R.y);}
vec2 EXT(){return .5*R/min(R.x,R.y);}
float PX(){return 1./min(R.x,R.y);}
vec3 fim(vec3 c){
 c*=I;c=1.-exp(-c*1.25);
 vec2 q=gl_FragCoord.xy/R;
 c*=1.-VEU*(.85+.35*smoothstep(.35,.9,abs(q.y-.5)*2.));
 c+=(h21(gl_FragCoord.xy+fract(T*7.31))-.5)/255.;
 return max(c,0.);
}
`;

  /* cada modelo: q = escala da resolução (1 = nítido total; menor só nos de luz suave), fs = o desenho */
  const MODELOS = {
    'hd-orbitas': { q: 1, fs: `
void main(){
 vec2 u=U();float t=T;vec3 c=vec3(0.);
 c+=C*.06*fbm3(u*2.2+vec2(t*.02,0.));
 c+=C*.2*exp(-length(u)*4.5)+D*.35*exp(-length(u)*26.);
 for(int i=0;i<5;i++){
  float fi=float(i);float sg=mod(fi,2.)*2.-1.;
  vec2 p=rot(fi*.63+.3+t*.03*sg*(1.+fi*.3))*u;
  float inc=.22+.1*fi;p.y/=inc;
  float r=.16+.105*fi;
  float d=abs(length(p)-r)*inc;
  float a=atan(p.y,p.x)/TAU;
  float cab=fract(a*sg-t*(.06+.018*fi)+fi*.21);
  float rastro=pow(cab,4.)*smoothstep(1.,.985,cab);
  float linha=exp(-d/(PX()*1.3+.0006))*.7+exp(-d*50.)*.16;
  c+=C*linha*(.3+1.2*rastro)+D*linha*rastro*rastro*1.3;
 }
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-vortice': { q: .8, fs: `
void main(){
 vec2 u=U();float t=T*.6;
 float r=length(u);
 vec2 p=rot(log(r+.03)*2.4-t*.35)*u;
 float n=fbm(p*5.+3.);
 float bracos=pow(.5+.5*cos(atan(p.y,p.x)*2.),2.2);
 float g=exp(-r*2.6);
 vec3 c=C*bracos*n*n*g*3.+D*pow(n*bracos,4.)*g*2.4+C*.3*exp(-r*7.)+D*.5*exp(-r*30.);
 vec2 s=rot(t*.05)*u*38.;vec2 id=floor(s),f=fract(s)-.5;
 float h=h21(id);
 c+=D*step(.94,h)*smoothstep(.09,0.,length(f-(vec2(h21(id+7.),h21(id+3.))-.5)*.6))*(.5+.5*sin(t*3.+h*40.));
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-pulso': { q: 1, fs: `
void main(){
 vec2 u=U();float t=T;vec3 c=vec3(0.);
 float r=length(u)+.012*(n2(u*7.+t*.3)-.5);
 for(int i=0;i<5;i++){
  float fi=float(i);
  float ph=fract(t*.11+fi*.2);
  float rad=ph*1.25;
  float w=PX()*1.4+.002+ph*.012;
  float anel=exp(-abs(r-rad)/w);
  float vida=sin(ph*PI);vida*=vida;
  c+=(C*anel*1.1+D*anel*anel*.7)*vida;
 }
 c+=C*.3*exp(-r*5.)*(.82+.18*sin(t*1.6))+D*.7*exp(-r*30.);
 c+=C*.05*fbm3(u*2.5+vec2(0.,t*.02));
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-holofotes': { q: .8, fs: `
float feixe(vec2 u,vec2 o,float ang,float larg){
 vec2 d=u-o;float dist=length(d);
 float a=atan(d.x,-d.y);
 return exp(-pow((a-ang)/larg,2.))*exp(-dist*.55)*smoothstep(0.,.2,dist);
}
void main(){
 vec2 u=U();float t=T*.5;vec2 e=EXT();
 float topo=e.y+.04;
 float poeira=.5+.5*fbm(u*3.2+vec2(t*.18,-t*.04));
 vec3 c=vec3(0.);
 c+=C*feixe(u,vec2(-e.x*.75,topo),sin(t*.71)*.42+.2,.085)*poeira*1.5;
 c+=C*feixe(u,vec2(e.x*.75,topo),sin(t*.6+2.)*.42-.2,.085)*poeira*1.5;
 c+=D*feixe(u,vec2(0.,topo+.05),sin(t*.47+4.)*.33,.04)*poeira*1.1;
 c+=C*.1*exp(-abs(u.y+e.y)*3.5)*(.6+.4*poeira);
 c+=C*.12*exp(-abs(u.y-e.y)*6.);
 gl_FragColor=vec4(fim(c),1.);
}` },


    'hd-tunel': { q: 1, fs: `
void main(){
 vec2 u=U();float t=T*.5;
 u=rot(t*.08)*u;
 vec2 a2=abs(u);float rh=max(a2.x*.866+a2.y*.5,a2.y)+.0001;
 float r=length(u);float ang=atan(u.y,u.x);
 float z=.42/rh+t;
 float dz=abs(fract(z+.5)-.5);
 float dpx=dz*rh*rh/.42;
 float linha=exp(-dpx/(PX()*1.3+.0008))+exp(-dpx*40.)*.22;
 float k=floor(z+.5);
 float vez=.45+.55*pow(.5+.5*sin(k*1.9+t*1.5),2.);
 float neblina=smoothstep(.03,.4,rh);
 vec3 c=(C*linha*1.15+D*linha*linha*.6)*neblina*vez;
 c+=C*pow(abs(cos(3.*ang)),260.)*neblina*.35;
 c+=C*.22*exp(-r*6.)+D*.45*exp(-r*38.);
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-aurora': { q: .75, fs: `
void main(){
 vec2 u=U();float t=T*.4;vec2 e=EXT();vec3 c=vec3(0.);
 for(int i=0;i<3;i++){
  float fi=float(i);float sg=mod(fi,2.)*2.-1.;
  float y0=e.y*(.5-fi*.55);
  float onda=sin(u.x*3.1+t*.9*sg+fi*1.7)*.11+sin(u.x*1.3-t*.5*sg+fi*2.9)*.17+(fbm3(vec2(u.x*1.6+t*.25*sg,fi*5.))-.5)*.3;
  float dy=u.y-y0-onda;
  float cortina=exp(-max(dy,0.)*6.)*exp(-max(-dy,0.)*45.);
  float raios=pow(n2(vec2(u.x*24.+onda*34.,t*.45+fi*4.)),1.6);
  c+=mix(C,D,.15+.15*fi)*cortina*(.25+1.1*raios)*(1.-fi*.15);
 }
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-lava': { q: .8, fs: `
void main(){
 vec2 u=U();float t=T*.35;vec2 e=EXT();float f=0.;
 for(int i=0;i<6;i++){
  float fi=float(i);
  vec2 cc=vec2(cos(t*(.5+fi*.13)+fi*1.7)*e.x*(.55+.08*fi),sin(t*(.37+fi*.11)+fi*2.3)*e.y*(.42+.07*fi));
  vec2 d=u-cc;f+=(.011+.004*fi)/dot(d,d);
 }
 float dentro=smoothstep(.95,1.12,f);
 float borda=exp(-abs(f-1.05)*9.);
 vec3 c=C*.11*min(f,3.)+C*dentro*(.48+.25*smoothstep(1.2,6.,f))+D*borda*dentro*.9+D*.4*smoothstep(4.,14.,f);
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-geometria': { q: 1, fs: `
float hexd(vec2 p){p=abs(p);return max(p.x*.866+p.y*.5,p.y);}
void main(){
 vec2 u=U();float t=T*.3;vec3 c=vec3(0.);
 for(int i=0;i<8;i++){
  float fi=float(i);float sg=mod(fi,2.)*2.-1.;
  vec2 p=rot(t*(.12+.05*fi)*sg+fi*.4)*u;
  float r=(.08+.075*fi)*(1.+.035*sin(t*.8+fi));
  float d=abs(hexd(p)-r);
  float l=exp(-d/(PX()*1.2+.0005))*.85+exp(-d*45.)*.14;
  c+=mix(D,C,fi/7.)*l*(1.-fi*.06);
 }
 c+=C*.25*exp(-length(u)*5.)+D*.3*exp(-length(u)*30.);
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-linhas': { q: 1, fs: `
void main(){
 vec2 u=U();float t=T*.3;
 float k=28.;
 float desl=fbm(vec2(u.x*1.25-t*.55,u.y*.85+t*.05))*2.3+sin(u.x*2.1+t)*.22;
 float v=u.y*k+desl*k*.17;
 float d=abs(fract(v+.5)-.5)/(k*PX()*1.08);
 float linha=smoothstep(1.35,.25,d);
 float faixa=exp(-pow(u.y-.28*sin(u.x*1.6+t*.8)-.05,2.)*3.5);
 vec3 c=(C*.85+D*.35*faixa)*linha*(.12+.95*faixa)+C*.07*faixa;
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-eclipse': { q: .85, fs: `
void main(){
 vec2 u=U();float t=T*.3;
 u.y-=.1;
 float r=length(u);float R0=.21;
 vec2 dir=u/(r+.0001);
 float n=fbm(rot(t*.22)*dir*2.6+vec2(t*.12,0.));
 float n2_=fbm(rot(-t*.15)*dir*5.+3.);
 float fora=smoothstep(R0-.004,R0+.003,r);
 float coroa=pow(n,2.)*exp(-(r-R0)*4.2)*1.9+pow(n2_,3.)*exp(-(r-R0)*9.)*1.6;
 float anel=exp(-abs(r-R0)/(PX()*1.5+.0015));
 vec3 c=C*coroa*fora+D*anel*.95+C*exp(-abs(r-R0)*45.)*.5;
 c+=C*.04*(1.-fora)*smoothstep(R0,0.,r);
 c+=D*exp(-abs(u.y)*90.)*exp(-abs(u.x)*2.2)*.18*fora;
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-estrelas': { q: 1, fs: `
float camada(vec2 p,float esc,float sem){
 p*=esc;vec2 id=floor(p),f=fract(p)-.5;
 float h=h21(id+sem);
 vec2 o=vec2(h21(id+sem+1.3),h21(id+sem+7.1))-.5;
 vec2 g=f-o*.7;float d=length(g);
 float br=max(h-.55,0.)*2.2;
 float cruz=step(.96,h)*(exp(-abs(g.x)*90.)+exp(-abs(g.y)*90.))*exp(-d*9.)*.6;
 return br*(smoothstep(.06,0.,d)+.0025/(d*d+.004))+cruz;
}
void main(){
 vec2 u=U();float t=T;vec3 c=vec3(0.);
 for(int i=0;i<3;i++){
  float fi=float(i);
  vec2 p=rot(t*(.02+.014*fi))*u;
  float s=camada(p,12.+fi*9.,fi*13.)*(.7+.3*sin(t*(1.+fi)+fi*5.+p.x*9.));
  c+=mix(D,C,fi*.4)*s*(1.-fi*.15);
 }
 vec2 q=rot(t*.015)*u;
 float faixa=exp(-pow(dot(q,vec2(.6,.8))*2.2,2.));
 c+=C*(.12+.55*faixa)*pow(fbm(q*2.4+4.),2.4)*1.3;
 c+=C*.08*exp(-length(u)*2.);
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-facetas': { q: 1, fs: `
vec3 voro(vec2 p){
 vec2 n=floor(p),f=fract(p);float md=8.,md2=8.,id=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 g=vec2(float(i),float(j));
  vec2 o=.5+.42*sin(vec2(h21(n+g),h21(n+g+19.7))*TAU);
  vec2 r=g+o-f;float d=dot(r,r);
  if(d<md){md2=md;md=d;id=h21(n+g+3.1);}else if(d<md2){md2=d;}
 }
 return vec3(sqrt(md),sqrt(md2)-sqrt(md),id);
}
void main(){
 vec2 u=U();float t=T*.3;vec2 e=EXT();
 vec3 v=voro(u*4.6);
 float borda=1.-smoothstep(0.,PX()*4.6*2.2,v.y);
 vec2 dir=normalize(vec2(1.,.62));
 float pos=dot(u,dir);float lim=dot(e,abs(dir))+.4;
 float varre=exp(-pow(pos-mix(-lim,lim,fract(t*.16)),2.)*9.);
 float varre2=exp(-pow(dot(u,vec2(-dir.y,dir.x))-mix(lim,-lim,fract(t*.11+.5)),2.)*14.);
 float face=.2+.8*v.z;
 vec3 c=C*face*.1+C*(varre+varre2*.6)*face*.55+D*borda*(.1+varre*.9+varre2*.5)+C*borda*.08;
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-brilho': { q: .6, fs: `
void main(){
 vec2 u=U();float t=T*.25;vec2 e=EXT();vec3 c=vec3(0.);
 for(int i=0;i<4;i++){
  float fi=float(i);
  vec2 p=e*1.1*vec2(cos(t*(.6+fi*.17)+fi*1.9),sin(t*(.5+fi*.13)+fi*2.7));
  float g=exp(-length(u-p)*3.4);
  c+=mix(C,D,.1*fi)*g*.42;
 }
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-lasers': { q: 1, fs: `
void main(){
 vec2 u=U();float t=T*.4;vec2 e=EXT();vec3 c=vec3(0.);
 for(int i=0;i<6;i++){
  float fi=float(i);float sg=mod(fi,2.)*2.-1.;
  float ang=sg*(.55+.12*fi)+sin(t*(.5+fi*.09)+fi*1.3)*.28;
  vec2 o=vec2(sin(t*.27+fi*2.)*e.x*.6,e.y*(fi/2.5-1.));
  vec2 dir=vec2(cos(ang),sin(ang));
  float d=abs(dot(u-o,vec2(-dir.y,dir.x)));
  float l=exp(-d/(PX()*1.25+.0005))*.9+exp(-d*38.)*.22;
  float pulso=.55+.45*sin(t*1.7+fi*2.1);
  c+=mix(C,D,.3*mod(fi,2.))*l*pulso;
 }
 c+=C*.05*fbm3(u*2.+t*.05);
 gl_FragColor=vec4(fim(c),1.);
}` },

    'hd-nebulosa': { q: .6, fs: `
void main(){
 vec2 u=U();float t=T*.07;
 vec2 p=u*1.7;
 vec2 q=vec2(fbm3(p+vec2(t,-t*.6)),fbm3(p+vec2(5.2,1.3)-t*.5));
 float n=fbm(p+2.1*q+vec2(-t*.3,t*.2));
 vec3 c=C*pow(n,3.)*1.7+D*pow(n,7.)*2.4+C*.05*q.y;
 vec2 s=u*34.;vec2 id=floor(s),f=fract(s)-.5;float h=h21(id);
 c+=D*step(.955,h)*smoothstep(.1,0.,length(f))*(.6+.4*sin(T*2.+h*50.));
 gl_FragColor=vec4(fim(c),1.);
}` }
  };

  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* cor do brilho e cor de destaque (mais clara), de 0 a 1 */
  function hslRgb(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [r + m, g + m, b + m];
  }
  function cores(id) {
    if (id === 'branco') return { c: [0.62, 0.63, 0.68], d: [0.95, 0.95, 1] };
    if (!id || id === 'vermelho') return { c: [0.9, 0.06, 0.13], d: [1, 0.5, 0.52] };
    const F = raiz.Fundos;
    const cor = (F && F.corPorId && F.corPorId[id]) || { h: 350, s: 90 };
    const c = hslRgb(cor.h, Math.min(1, cor.s / 100 + 0.12), 0.5);
    const d = c.map(v => v + (1 - v) * 0.55);
    return { c, d };
  }
  function reduzido() { try { return !!(raiz.matchMedia && raiz.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function economia() {
    const c = raiz.navigator && raiz.navigator.connection;
    return !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')));
  }

  /* ---------- ligação com a placa de vídeo ---------- */
  function criaGL(canvas) {
    const op = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' };
    let gl = null;
    try { gl = canvas.getContext('webgl', op) || canvas.getContext('experimental-webgl', op); } catch (e) { gl = null; }
    if (!gl) return null;
    let progs = {};
    let buf = null;
    function prepara() {
      progs = {};
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    }
    prepara();
    function compila(tipo, fonte) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, fonte);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) { gl.deleteShader(s); return null; }
      return s;
    }
    function programa(id) {
      if (id in progs) return progs[id];
      const m = MODELOS[id];
      let pr = null;
      if (m) {
        const v = compila(gl.VERTEX_SHADER, VERT), f = compila(gl.FRAGMENT_SHADER, CAB + m.fs);
        if (v && f) {
          const p = gl.createProgram();
          gl.attachShader(p, v); gl.attachShader(p, f);
          gl.linkProgram(p);
          if (gl.getProgramParameter(p, gl.LINK_STATUS)) {
            pr = { p, a: gl.getAttribLocation(p, 'p'), u: {} };
            for (const n of ['R', 'T', 'C', 'D', 'I', 'VEU']) pr.u[n] = gl.getUniformLocation(p, n);
          }
        }
      }
      progs[id] = pr;
      return pr;
    }
    function desenha(id, w, h, s) {
      if (gl.isContextLost()) return false;
      const pr = programa(id);
      if (!pr) return false;
      gl.viewport(0, 0, w, h);
      gl.useProgram(pr.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(pr.a);
      gl.vertexAttribPointer(pr.a, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(pr.u.R, w, h);
      gl.uniform1f(pr.u.T, s.t);
      gl.uniform3fv(pr.u.C, s.rgb.c);
      gl.uniform3fv(pr.u.D, s.rgb.d);
      gl.uniform1f(pr.u.I, s.intensidade);
      gl.uniform1f(pr.u.VEU, s.veu);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }
    function solta() {
      try { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { /* já solto */ }
    }
    return { gl, programa, desenha, prepara, solta };
  }

  /* ---------- laço único de animação ---------- */
  const ativos = new Set();
  let pedido = 0;
  function laco(agora) {
    pedido = 0;
    if (doc.hidden) return;
    for (const a of ativos) { try { a.quadro(agora); } catch (e) { ativos.delete(a); } }
    if (ativos.size) pedido = raiz.requestAnimationFrame(laco);
  }
  function liga() { if (!pedido && ativos.size && !doc.hidden) pedido = raiz.requestAnimationFrame(laco); }
  if (doc) doc.addEventListener('visibilitychange', () => {
    for (const a of ativos) a.ultimo = 0;
    if (!doc.hidden) liga();
  });

  function estado(op) {
    const s = { id: null, corId: 'vermelho', rgb: cores('vermelho'), intensidade: 1, velocidade: 1, veu: clamp(Number(op.veu) || 0, 0, 0.8), t: 14 + Math.random() * 30 };
    return s;
  }
  function aplica(s, op) {
    if (op.id && MODELOS[op.id]) s.id = op.id;
    if ('cor' in op) { s.corId = op.cor; s.rgb = cores(op.cor); }
    if ('intensidade' in op) s.intensidade = clamp(Number(op.intensidade) || 1, 0.3, 1.6);
    if ('velocidade' in op) s.velocidade = clamp(Number(op.velocidade) || 1, 0.2, 2);
  }

  /* fundo grande (site ou prévia do painel): canvas próprio, na resolução da tela */
  function cria(canvas, opcoes = {}) {
    if (!canvas || !MODELOS[opcoes.id]) return null;
    const ctx = criaGL(canvas);
    if (!ctx) return null;
    const s = estado(opcoes);
    aplica(s, opcoes);
    const parado = reduzido() || economia();
    let escala = 1;            /* cai sozinha se o aparelho estiver demorando */
    let medidas = [], subiu = false, w = 0, h = 0;
    let visivel = true, vivo = true, perdido = false;

    function tamanho() {
      const cw = canvas.clientWidth || raiz.innerWidth || 400;
      const ch = canvas.clientHeight || raiz.innerHeight || 800;
      const dpr = Math.min(raiz.devicePixelRatio || 1, 2.5);
      let k = dpr * escala * MODELOS[s.id].q;
      const max = 2.4e6;
      if (cw * ch * k * k > max) k = Math.sqrt(max / (cw * ch));
      const nw = Math.max(2, Math.round(cw * k)), nh = Math.max(2, Math.round(ch * k));
      if (nw !== w || nh !== h) { w = nw; h = nh; canvas.width = w; canvas.height = h; }
    }
    function desenha() { if (!perdido) { tamanho(); ctx.desenha(s.id, w, h, s); } }

    const anim = {
      ultimo: 0,
      quadro(agora) {
        if (!visivel || perdido) return;
        const dt = this.ultimo ? agora - this.ultimo : 33;
        if (dt < 30) return;                    /* no máximo uns 30 quadros por segundo */
        this.ultimo = agora;
        s.t += Math.min(dt, 100) / 1000 * s.velocidade;
        if (s.t > 3600) s.t -= 3000;
        desenha();
        /* demorando (menos de ~20 quadros/s): desenha menor; muito folgado no começo: volta ao normal */
        medidas.push(dt);
        if (medidas.length >= 40) {
          const media = medidas.reduce((a, b) => a + b, 0) / medidas.length;
          medidas = [];
          if (media > 50 && escala > 0.45) escala = Math.max(0.45, escala * 0.8);
          else if (media < 36 && escala < 1 && !subiu) { escala = Math.min(1, escala * 1.25); subiu = true; }
        }
      }
    };
    let espera = 0;
    const aoMudarTamanho = () => { clearTimeout(espera); espera = setTimeout(() => { if (vivo && parado) desenha(); }, 150); };
    raiz.addEventListener('resize', aoMudarTamanho);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); perdido = true; });
    canvas.addEventListener('webglcontextrestored', () => { perdido = false; ctx.prepara(); w = h = 0; if (parado) desenha(); });

    if (parado) desenha(); else { ativos.add(anim); liga(); desenha(); }

    return {
      estado: s,
      hd: true,
      muda(op) { aplica(s, op || {}); w = h = 0; if (parado || !visivel) desenha(); },
      visivel(v) {
        visivel = !!v;
        if (parado) return;
        if (visivel) { anim.ultimo = 0; ativos.add(anim); liga(); } else ativos.delete(anim);
      },
      para() {
        vivo = false; ativos.delete(anim);
        raiz.removeEventListener('resize', aoMudarTamanho);
        ctx.solta();
      }
    };
  }

  /* ---------- miniaturas do painel: uma única ligação com a placa de vídeo para todas ---------- */
  const MW = 288, MH = 360;
  let comum = null;
  function ligacaoComum() {
    if (comum !== null) return comum;
    const cv = doc.createElement('canvas');
    cv.width = MW; cv.height = MH;
    const ctx = criaGL(cv);
    comum = ctx ? { cv, ctx } : false;
    if (ctx) {
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); comum.perdido = true; });
      cv.addEventListener('webglcontextrestored', () => { comum.perdido = false; ctx.prepara(); });
    }
    return comum;
  }
  function mini(canvas, opcoes = {}) {
    const s = estado(opcoes);
    aplica(s, opcoes);
    canvas.width = MW; canvas.height = MH;
    const c2 = canvas.getContext('2d');
    const parado = reduzido();
    let visivel = false;
    function desenha() {
      const g = ligacaoComum();
      if (!g || g.perdido || !s.id) {
        /* sem placa de vídeo: uma luz parada na cor escolhida */
        const [r, gr, b] = s.rgb.c.map(v => Math.round(v * 255));
        const grad = c2.createRadialGradient(MW / 2, MH * 0.45, 4, MW / 2, MH * 0.45, MH * 0.6);
        grad.addColorStop(0, `rgba(${r},${gr},${b},0.55)`); grad.addColorStop(1, '#050507');
        c2.fillStyle = grad; c2.fillRect(0, 0, MW, MH);
        return;
      }
      if (g.ctx.desenha(s.id, MW, MH, s)) c2.drawImage(g.cv, 0, 0);
    }
    const anim = {
      ultimo: 0,
      quadro(agora) {
        const dt = this.ultimo ? agora - this.ultimo : 50;
        if (dt < 48) return;                    /* miniaturas: uns 20 quadros por segundo */
        this.ultimo = agora;
        s.t += Math.min(dt, 100) / 1000 * s.velocidade;
        desenha();
      }
    };
    desenha();
    return {
      estado: s,
      hd: true,
      muda(op) { aplica(s, op || {}); if (parado || !visivel) desenha(); },
      visivel(v) {
        visivel = !!v;
        if (parado) return;
        if (visivel) { anim.ultimo = 0; ativos.add(anim); liga(); } else ativos.delete(anim);
      },
      para() { ativos.delete(anim); }
    };
  }

  const FundosHD = { cria, mini, modelos: Object.keys(MODELOS), existe: id => !!MODELOS[id], cores, _MODELOS: MODELOS, _CAB: CAB };
  if (typeof module !== 'undefined' && module.exports) module.exports = FundosHD;
  if (raiz && raiz.document) raiz.FundosHD = FundosHD;
})(typeof window !== 'undefined' ? window : globalThis);
