// WebGL post-processing: phosphor persistence, quarter-res two-pass bloom, then a CRT composite
// (curvature, aperture mask, scanlines, chromatic aberration, grain, flicker, vignette, glass glare)
// plus event effects: impact shake, glitch tearing, warp radial blur, jump flash.

const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const H = 'precision highp float;varying vec2 uv;';
const PERSIST = H + 'uniform sampler2D scene,prev;uniform float persist;void main(){vec3 s=texture2D(scene,uv).rgb;vec3 p=texture2D(prev,uv).rgb*persist;gl_FragColor=vec4(max(s,p),1.);}';
const BRIGHT = H + `uniform sampler2D src;uniform vec2 px;uniform float thresh;
void main(){vec3 c=(texture2D(src,uv+px*vec2(-1,-1)).rgb+texture2D(src,uv+px*vec2(1,-1)).rgb+texture2D(src,uv+px*vec2(-1,1)).rgb+texture2D(src,uv+px*vec2(1,1)).rgb)*.25;
float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(thresh,thresh+.35,l),1.);}`;
const BLUR = H + `uniform sampler2D src;uniform vec2 dir;
void main(){vec3 c=texture2D(src,uv).rgb*.227;
c+=(texture2D(src,uv+dir*1.385).rgb+texture2D(src,uv-dir*1.385).rgb)*.316;
c+=(texture2D(src,uv+dir*3.231).rgb+texture2D(src,uv-dir*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}`;
const FINAL = H + `uniform sampler2D img,glow1,glow2;uniform vec2 res;uniform float time,curve,scan,bloom,aberr,grain,flick,vig,mask,glass,flash,glitch,warp,alert;uniform vec2 shake;uniform vec3 tint;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 samp(vec2 w,vec2 ab){return vec3(texture2D(img,w+ab).r,texture2D(img,w).g,texture2D(img,w-ab).b);}
void main(){
  vec2 c=uv*2.-1.;c+=c*(c.yx*c.yx)*curve;vec2 w=c*.5+.5+shake;
  if(w.x<0.||w.x>1.||w.y<0.||w.y>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  float row=floor(w.y*90.);
  if(glitch>0.){float g=step(1.-glitch*.25,h(vec2(row,floor(time*24.))));w.x+=g*(h(vec2(row,time))-.5)*.06*glitch;}
  vec2 px=1./res;
  vec2 ab=px*(aberr+glitch*6.)*(w-.5)*2.*(res.y/1080.);
  vec3 col=samp(w,ab);
  if(warp>0.){vec3 acc=col;for(int i=1;i<8;i++){float k=1.-float(i)*.035*warp;acc+=samp((w-.5)*k+.5,ab);}col=acc/8.;}
  vec3 b=texture2D(glow1,w).rgb*1.1+texture2D(glow2,w).rgb*1.6;
  col+=b*bloom;
  float per=max(2.,res.y/380.);
  col*=1.-scan*.5*(.5-.5*cos(gl_FragCoord.y*6.2832/per));
  if(mask>0.){float m=mod(gl_FragCoord.x,3.);vec3 mk=vec3(m<1.?1.:.55,m>=1.&&m<2.?1.:.55,m>=2.?1.:.55);col*=mix(vec3(1.),mk*1.25,mask);}
  col+=(h(gl_FragCoord.xy+fract(time)*91.)-.5)*grain;
  col*=1.-flick*h(vec2(floor(time*30.),3.));
  col*=mix(1.,smoothstep(1.9,.55,length(c)),vig);
  col+=glass*.35*smoothstep(.9,0.,length(c-vec2(-.55,.65)))*vec3(1.);
  col+=tint*alert*(.5+.5*sin(time*4.))*smoothstep(.6,1.5,length(c));
  col=mix(col,vec3(1.),flash);
  vec2 e=smoothstep(0.,.005,w)*smoothstep(0.,.005,1.-w);col*=e.x*e.y;
  gl_FragColor=vec4(col,1.);
}`;

export class Post {
  constructor(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = fs => {
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const cache = {}; p.u = n => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)));
      return p;
    };
    this.P = { persist: prog(PERSIST), bright: prog(BRIGHT), blur: prog(BLUR), final: prog(FINAL) };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.sceneTex = this.tex();
    this.cur = 0; this.W = 0; this.H = 0;
  }
  tex(w, h) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }
  target(w, h) { const gl = this.gl, t = this.tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h }; }
  free(o) { if (o) { this.gl.deleteTexture(o.t); this.gl.deleteFramebuffer(o.f); } }
  resize(W, H) {
    this.W = W; this.H = H;
    [this.A, this.B, this.q1, this.q2, this.e1, this.e2].forEach(o => this.free(o));
    this.A = this.target(W, H); this.B = this.target(W, H);
    const qw = Math.max(2, W >> 2), qh = Math.max(2, H >> 2), ew = Math.max(2, W >> 3), eh = Math.max(2, H >> 3);
    this.q1 = this.target(qw, qh); this.q2 = this.target(qw, qh);
    this.e1 = this.target(ew, eh); this.e2 = this.target(ew, eh);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
  }
  pass(prog, out, tex, setup) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null);
    gl.viewport(0, 0, out ? out.w : this.W, out ? out.h : this.H);
    gl.useProgram(prog);
    tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    setup?.(prog);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  render(scene, fx, ev, dt, time, quality) {
    const gl = this.gl, P = this.P;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);
    const [cur, prev] = this.cur ? [this.B, this.A] : [this.A, this.B];
    this.cur ^= 1;
    this.pass(P.persist, cur, [this.sceneTex, prev.t], p => { gl.uniform1i(p.u('scene'), 0); gl.uniform1i(p.u('prev'), 1); gl.uniform1f(p.u('persist'), Math.pow(fx.persist, dt * 60)); });
    const full = quality >= 2;
    if (full) {
      this.pass(P.bright, this.q1, [cur.t], p => { gl.uniform1i(p.u('src'), 0); gl.uniform2f(p.u('px'), 1 / this.W, 1 / this.H); gl.uniform1f(p.u('thresh'), fx.thresh); });
      const blur = (a, b, s) => {
        this.pass(P.blur, b, [a.t], p => { gl.uniform1i(p.u('src'), 0); gl.uniform2f(p.u('dir'), s / a.w, 0); });
        this.pass(P.blur, a, [b.t], p => { gl.uniform1i(p.u('src'), 0); gl.uniform2f(p.u('dir'), 0, s / a.h); });
      };
      blur(this.q1, this.q2, 1);
      this.pass(P.blur, this.e1, [this.q1.t], p => { gl.uniform1i(p.u('src'), 0); gl.uniform2f(p.u('dir'), 0.5 / this.q1.w, 0.5 / this.q1.h); });
      blur(this.e1, this.e2, 1.6); blur(this.e1, this.e2, 2.4);
    }
    this.pass(P.final, null, [cur.t, this.q1.t, this.e1.t], p => {
      gl.uniform1i(p.u('img'), 0); gl.uniform1i(p.u('glow1'), 1); gl.uniform1i(p.u('glow2'), 2);
      gl.uniform2f(p.u('res'), this.W, this.H); gl.uniform1f(p.u('time'), time % 1000);
      for (const k of ['curve', 'scan', 'aberr', 'grain', 'flick', 'vig', 'mask', 'glass']) gl.uniform1f(p.u(k), fx[k]);
      gl.uniform1f(p.u('bloom'), full ? fx.bloom : 0);
      gl.uniform1f(p.u('flash'), ev.flash); gl.uniform1f(p.u('glitch'), ev.glitch); gl.uniform1f(p.u('warp'), ev.warp); gl.uniform1f(p.u('alert'), ev.alert);
      gl.uniform2f(p.u('shake'), ev.sx, ev.sy); gl.uniform3f(p.u('tint'), ev.tint[0], ev.tint[1], ev.tint[2]);
    });
  }
}
