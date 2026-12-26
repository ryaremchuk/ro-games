import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Depth-aware contact shading, soft highlights and a gentle defocus past the playable area.
export function lens(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  const image = new T.WebGLRenderTarget(1, 1, {
    samples: 2,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    colorSpace: T.SRGBColorSpace,
  })
  // Keep a single outgoing frame for the expanding stitched portal between worlds.
  const memory = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, colorSpace: T.SRGBColorSpace })
  const store = new T.MeshBasicMaterial({ map: image.texture, depthTest: false, depthWrite: false })
  const copy = new FullScreenQuad(store)
  let previous = '',
    elapsed = 1
  const res = new T.Vector2()
  const shader = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      art: { value: image.texture },
      depth: { value: image.depthTexture },
      pixel: { value: res },
      near: { value: camera.near },
      far: { value: camera.far },
      focus: { value: 15 },
      past: { value: memory.texture },
      reveal: { value: 1 },
      centre: { value: new T.Vector2(0.5, 0.5) },
    },
    vertexShader: `varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
  uniform sampler2D art;
  uniform highp sampler2D depth;
  uniform vec2 pixel;
  uniform sampler2D past;
  uniform vec2 centre;
  uniform float near,far,focus,reveal;
  varying vec2 p;
  float rangeAt(vec2 at){return (near*far)/(far-texture2D(depth,at).x*(far-near));}
  void main(){
    vec3 base=texture2D(art,p).rgb;
    float d=rangeAt(p);
    float radius=clamp(.021*9./d,.002,.034);
    vec2 ratio=vec2(pixel.x/pixel.y,1.);
    vec2 dir=vec2(1.,0.);
    mat2 turn=mat2(.382683,.92388,-.92388,.382683);
    float ao=0.;
    vec3 blur=vec3(0.),spark=vec3(0.);
    float dof=smoothstep(focus,focus*3.,d);
    for(int i=0;i<8;i++){
      float dist=radius*(.32+.68*float(i)/7.);
      vec2 offset=dir*ratio*dist;
      float a=d-rangeAt(p+offset);
      float b=d-rangeAt(p-offset);
      vec2 total=vec2(a,b);
      float limit=dist*d;
      vec2 nearWeight=1.-smoothstep(vec2(.04),vec2(.68),abs(total));
      vec2 block=smoothstep(vec2(limit*.15),vec2(limit*2.),total)*nearWeight;
      ao+=max(0.,block.x+block.y-.85*min(1.,abs(a-b)*.65/(limit+.001))*(a*b<0.?1.:0.));
      vec3 c=texture2D(art,p+dir*ratio*dof*.0043).rgb;
      blur+=c;
      vec3 g=texture2D(art,p+dir*ratio*dist*.54).rgb;
      spark+=g*smoothstep(.68,.97,dot(g,vec3(.37,.5,.13)));
      dir=turn*dir;
    }
    base=mix(base,blur*.125,dof*.86);
    base*=exp(-vec3(.094,.126,.15)*ao*(1.-dof));
    base+=spark*.017;
    vec2 edge=p-.5;
    base*=1.055-.58*dot(edge,edge);
    base=pow(max(base,vec3(0.)),vec3(1.04,1.055,1.03));
    if(reveal<1.){
      vec2 uv=(p-centre)/ratio;
      float radius=length(uv);
      float a=atan(uv.y,uv.x+.00001);
      float scallop=.037*cos(a*12.+reveal*3.)+.016*cos(a*24.+reveal*6.);
      float edge=radius*(1.+scallop)-mix(-.08,length(.77/ratio)*1.18,reveal);
      vec3 old=texture2D(past,centre+(p-centre)*(1.-.12*reveal)).rgb;
      base=mix(base,old,smoothstep(-.018,.018,edge));
      float stitch=(1.-smoothstep(.001,.005,abs(edge-.035)))*smoothstep(-.2,.2,cos(64.*a+reveal*4.));
      base=mix(base,vec3(1.,.79,.35),stitch+.86*(1.-smoothstep(.004,.018,abs(edge))));
      base+=vec3(1.,.61,.2)*.36*exp(-34.*abs(edge));
    }
    gl_FragColor=vec4(base,1.);
    #include <colorspace_fragment>
  }`,
  })
  const quad = new FullScreenQuad(shader)
  return {
    resize() {
      renderer.getDrawingBufferSize(res)
      image.setSize(res.x, res.y)
      previous = ''
      elapsed = 1
      res.set(1 / res.x, 1 / res.y)
    },
    draw(scene: T.Scene, focus: number, route: string, side: number, dt: number, reduced: boolean) {
      if (previous && previous !== route && !reduced) {
        memory.setSize(image.width, image.height)
        renderer.setRenderTarget(memory)
        copy.render(renderer)
        elapsed = 0
        shader.uniforms.centre.value.set(route === 'garden' ? 0.5 : 0.5 + side * 0.19, 0.52)
      }
      previous = route
      elapsed = Math.min(1, elapsed + dt / 0.79)
      shader.uniforms.focus.value = focus
      shader.uniforms.reveal.value = elapsed * elapsed * (3 - 2 * elapsed)
      renderer.setRenderTarget(image)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
    dispose() {
      memory.dispose()
      store.dispose()
      copy.dispose()
      image.dispose()
      shader.dispose()
      quad.dispose()
    },
  }
}
