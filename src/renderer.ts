// 알파 패킹 영상 그리기 (doc/plan.md 6.5 C 방식)
// 영상 한 장에 [위: 진주 색 (미리 곱한 색), 아래: 투명도]가 들어 있다. WebGL로 둘을 합쳐 배경 위에 그린다.

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Layer {
  video: HTMLVideoElement
  rect: Rect // CSS px
  opacity: number
  flip: boolean
}

const VS = `
attribute vec2 aPos;
uniform vec4 uRect;
uniform float uFlip;
varying vec2 vUv;
void main() {
  vUv = vec2(uFlip > 0.5 ? 1.0 - aPos.x : aPos.x, aPos.y);
  gl_Position = vec4(uRect.x + aPos.x * uRect.z, uRect.y - aPos.y * uRect.w, 0.0, 1.0);
}`

const FS = `
precision mediump float;
uniform sampler2D uTex;
uniform float uOpacity;
uniform vec3 uTint;
uniform float uHalfPx;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  float v = clamp(vUv.y * 0.5, 0.0, 0.5 - uHalfPx);
  vec3 c = texture2D(uTex, vec2(vUv.x, v)).rgb;
  vec2 ap = vec2(vUv.x, 0.5 + uHalfPx + v);
  float a = texture2D(uTex, ap).r;
  // 가장자리 1px 깎기: 흰 배경이 남은 밝은 테두리(헤일로)를 없앤다
  float m = min(min(texture2D(uTex, ap + vec2(uTexel.x * 1.5, 0.0)).r, texture2D(uTex, ap - vec2(uTexel.x * 1.5, 0.0)).r),
                min(texture2D(uTex, ap + vec2(0.0, uTexel.y * 1.5)).r, texture2D(uTex, ap - vec2(0.0, uTexel.y * 1.5)).r));
  float a2 = min(a, m);
  // 반투명 테두리는 털 색(어두운 색)만 남긴다. 불투명한 소품 안쪽은 그대로.
  float cap = a * mix(0.28, 1.0, smoothstep(0.3, 0.97, a));
  c = min(c, vec3(cap)) * (a2 / max(a, 0.001)) * uTint;
  gl_FragColor = vec4(c, a2) * uOpacity;
}`

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader')
  return sh
}

interface TexState {
  tex: WebGLTexture
  lastTime: number
  ready: boolean
}

export class AlphaRenderer {
  private gl: WebGLRenderingContext
  private uRect: WebGLUniformLocation
  private uFlip: WebGLUniformLocation
  private uOpacity: WebGLUniformLocation
  private uTint: WebGLUniformLocation
  private uHalfPx: WebGLUniformLocation
  private uTexel: WebGLUniformLocation
  private textures = new Map<HTMLVideoElement, TexState>()
  private tint: [number, number, number] = [1, 1, 1]
  private dpr = 1

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false })
    if (!gl) throw new Error('WebGL not available')
    this.gl = gl
    const prog = gl.createProgram()!
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS))
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link')
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    const aPos = gl.getAttribLocation(prog, 'aPos')
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
    this.uRect = gl.getUniformLocation(prog, 'uRect')!
    this.uFlip = gl.getUniformLocation(prog, 'uFlip')!
    this.uOpacity = gl.getUniformLocation(prog, 'uOpacity')!
    this.uTint = gl.getUniformLocation(prog, 'uTint')!
    this.uHalfPx = gl.getUniformLocation(prog, 'uHalfPx')!
    this.uTexel = gl.getUniformLocation(prog, 'uTexel')!
    gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  }

  /** 브라우저가 그래픽 자원을 거둬 갔는가 */
  lost(): boolean {
    return this.gl.isContextLost()
  }

  setTint(t: [number, number, number]) {
    this.tint = t
  }

  /** 화면 크기에 맞춰 캔버스 해상도 조정 (CSS px 기준 크기) */
  resize(cssW: number, cssH: number) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(cssW * this.dpr)
    const h = Math.round(cssH * this.dpr)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
  }

  private texFor(video: HTMLVideoElement): TexState {
    let st = this.textures.get(video)
    if (!st) {
      const gl = this.gl
      const tex = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      st = { tex, lastTime: -1, ready: false }
      this.textures.set(video, st)
    }
    return st
  }

  /** 영상의 새 프레임을 텍스처로 올린다. 아직 프레임이 없으면 false */
  upload(video: HTMLVideoElement): boolean {
    const st = this.texFor(video)
    if (video.readyState < 2 || video.videoWidth === 0) return st.ready
    if (st.ready && st.lastTime === video.currentTime) return true
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, st.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video)
    st.lastTime = video.currentTime
    st.ready = true
    return true
  }

  /** 새 클립을 넣기 전: 이전 프레임이 잠깐 보이지 않게 */
  invalidate(video: HTMLVideoElement) {
    const st = this.textures.get(video)
    if (st) {
      st.ready = false
      st.lastTime = -1
    }
  }

  draw(layers: Layer[]) {
    const gl = this.gl
    const W = this.canvas.width
    const H = this.canvas.height
    gl.viewport(0, 0, W, H)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform3f(this.uTint, this.tint[0], this.tint[1], this.tint[2])
    for (const l of layers) {
      if (l.opacity <= 0.001) continue
      const st = this.textures.get(l.video)
      if (!st?.ready) continue
      gl.bindTexture(gl.TEXTURE_2D, st.tex)
      const x = (l.rect.x * this.dpr) / W
      const y = (l.rect.y * this.dpr) / H
      const w = (l.rect.w * this.dpr) / W
      const h = (l.rect.h * this.dpr) / H
      gl.uniform4f(this.uRect, x * 2 - 1, 1 - y * 2, w * 2, h * 2)
      gl.uniform1f(this.uFlip, l.flip ? 1 : 0)
      gl.uniform1f(this.uOpacity, Math.min(1, l.opacity))
      gl.uniform1f(this.uHalfPx, 0.5 / Math.max(1, l.video.videoHeight))
      gl.uniform2f(this.uTexel, 1 / Math.max(1, l.video.videoWidth), 1 / Math.max(1, l.video.videoHeight))
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
  }
}
