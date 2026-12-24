// The last pass: soft bloom from lamps and sun, a warm grade, a little vignette, over an antialiased frame.
import * as THREE from 'three';

const QUAD = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.frame = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: 4 });
    this.small = [2, 4, 8, 16, 32].map(() => [
      new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }),
      new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }),
    ]);
    this.from = 0;
    this.scene = new THREE.Scene();
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const pass = (uniforms, fragmentShader) =>
      new THREE.ShaderMaterial({ uniforms, vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false });
    this.bright = pass(
      { t: { value: null } },
      'uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c=min(texture2D(t,vUv).rgb,vec3(6.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.02,1.9,l),1.); }',
    );
    this.blur = pass(
      { t: { value: null }, d: { value: new THREE.Vector2() } },
      'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }',
    );
    this.final = pass(
      {
        t: { value: null },
        b0: { value: null },
        b1: { value: null },
        b2: { value: null },
        b3: { value: null },
        b4: { value: null },
        glass: { value: 0 },
        aspect: { value: 1.7 },
      },
      `
uniform sampler2D t,b0,b1,b2,b3,b4; uniform float glass, aspect; varying vec2 vUv;
vec3 curve(vec3 x){ x*=0.98; return clamp((x*(2.35*x+0.2))/(x*(2.0*x+0.72)+0.17),0.,1.); }
void main(){
  vec3 c=texture2D(t,vUv).rgb;
  c+=(texture2D(b0,vUv).rgb*.5+texture2D(b1,vUv).rgb*.5+texture2D(b2,vUv).rgb*.45+texture2D(b3,vUv).rgb*.4+texture2D(b4,vUv).rgb*.35)*.55;
  c=curve(c);
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.13); c=mix(c*vec3(.97,.98,1.06),c*vec3(1.03,1.,.96),smoothstep(.1,.8,l));
  vec2 p=vUv-.5; c*=1.-dot(p,p)*.34;
  if(glass>0.){ float r=length(p*vec2(aspect,1.)); float m=smoothstep(.462,.455,r); c=mix(vec3(.05,.035,.07)+vec3(.55,.36,.14)*smoothstep(.485,.475,r)*smoothstep(.452,.466,r),c*(1.-smoothstep(.3,.46,r)*.45),mix(1.,m,glass)); }
  c=pow(c,vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/255.;
  gl_FragColor=vec4(c,1.); }`,
    );
  }
  /** Samples per pixel for smooth edges; 0 turns it off. */
  sharpen(samples) {
    this.frame.samples = samples;
    this.frame.dispose();
  }
  resize(w, h) {
    this.frame.setSize(w, h);
    this.small.forEach((p, i) => p.forEach((r) => r.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))));
    this.final.uniforms.aspect.value = w / h;
  }
  run(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.eye);
  }
  /** Leave out the widest, dearest ring of the glow. */
  lighten(on) {
    this.from = on ? 1 : 0;
  }
  render(scene, camera, glass) {
    this.renderer.setRenderTarget(this.frame);
    this.renderer.render(scene, camera);
    let src = this.frame.texture;
    this.small.forEach(([a, b], i) => {
      if (i < this.from) return;
      if (i === this.from) {
        this.bright.uniforms.t.value = src;
        this.run(this.bright, a);
      } else {
        this.blur.uniforms.t.value = src;
        this.blur.uniforms.d.value.set(0.5 / a.width, 0.5 / a.height);
        this.run(this.blur, a);
      }
      this.blur.uniforms.t.value = a.texture;
      this.blur.uniforms.d.value.set(1 / a.width, 0);
      this.run(this.blur, b);
      this.blur.uniforms.t.value = b.texture;
      this.blur.uniforms.d.value.set(0, 1 / a.height);
      this.run(this.blur, a);
      src = a.texture;
      this.final.uniforms[`b${i}`].value = src;
      if (i === 1 && this.from) this.final.uniforms.b0.value = src;
    });
    this.final.uniforms.t.value = this.frame.texture;
    this.final.uniforms.glass.value = glass;
    this.run(this.final, null);
  }
}
