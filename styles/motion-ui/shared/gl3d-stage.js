// Motion UI v3 — Agency-Grade WebGL2 3D UI Panel Stage + 12-Subframe 180° Cinema Motion Blur
// Renders 2x-supersampled crisp 2D-canvas UI panels, editorial photo cards, floating badges,
// smartphones, and giant kinetic typography in true 3D perspective with:
//   - Optical depth-of-field (focus/aperture mip bias + subtle 5-tap bokeh smoothing)
//   - Moving diagonal glass sheen band (clipped cleanly to panel alpha)
//   - Glossy studio floor reflection (exact floor-plane clip + exponential decay + mip softness)
//   - Subtle depth fog (background-aware; preserves transparency in --alpha overlay mode)
//   - GPU RGBA16F 12-subframe / 180° shutter cinema motion blur accumulator (exact for opaque & --alpha)
//
// World units ≈ screen px when camera distance ≈ 1600 at fov 36–38°. +Y is up, +Z is toward viewer.

const M = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
    }
    return o;
  },
  persp(fovRad, asp, n, f) {
    const t = 1 / Math.tan(fovRad / 2);
    const o = new Float32Array(16);
    o[0] = t / asp;
    o[5] = t;
    o[10] = (f + n) / (n - f);
    o[11] = -1;
    o[14] = (2 * f * n) / (n - f);
    return o;
  },
  look(e, c, up) {
    const z = norm(sub(e, c));
    const x = norm(cross(up, z));
    const y = cross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -dot(x, e), -dot(y, e), -dot(z, e), 1,
    ]);
  },
  model(p, r, s) {
    const [rx, ry, rz] = r;
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);
    const sxv = Array.isArray(s) ? s[0] : s;
    const syv = Array.isArray(s) ? s[1] : s;
    const szv = Array.isArray(s) ? (s[2] ?? 1) : s;
    const Ry = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1];
    const Rx = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1];
    const Rz = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    let m = M.mul(M.mul(Ry, Rx), Rz);
    m = M.mul([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1], m);
    return M.mul(m, [sxv, 0, 0, 0, 0, syv, 0, 0, 0, 0, szv, 0, 0, 0, 0, 1]);
  },
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Compute Euler [rx, ry, 0] matching Ry·Rx·Rz so a panel faces the camera eye. */
export function faceCamera(pos, eye) {
  const dx = eye[0] - pos[0];
  const dy = eye[1] - pos[1];
  const dz = eye[2] - pos[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  return [-Math.asin(Math.max(-1, Math.min(1, dy / len))), Math.atan2(dx, dz), 0];
}

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error('GL3D shader error: ' + gl.getShaderInfoLog(sh));
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const pr = gl.createProgram();
  gl.attachShader(pr, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(pr, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
    throw new Error('GL3D link error: ' + gl.getProgramInfoLog(pr));
  }
  return pr;
}

/**
 * Create a lightweight WebGL2 3D panel stage.
 * @param {number} width  Output canvas width in physical pixels (e.g. 1080 * SCALE)
 * @param {number} height Output canvas height in physical pixels (e.g. 1920 * SCALE)
 * @param {object} [stageOpts] { supersample: 2 }
 */
export function createStage(width, height, stageOpts = {}) {
  const cv = document.createElement('canvas');
  cv.width = width;
  cv.height = height;
  const gl = cv.getContext('webgl2', {
    premultipliedAlpha: true,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) {
    throw new Error('GL3D requires WebGL2 (launch headless Chrome with --gpu / --enable-gpu)');
  }

  const vs = `#version 300 es
    in vec2 aP;
    uniform mat4 uVP, uM;
    uniform vec2 uS;
    out vec2 vUV;
    out vec3 vW;
    void main() {
      vec4 w = uM * vec4((aP.x - 0.5) * uS.x, (0.5 - aP.y) * uS.y, 0.0, 1.0);
      vW = w.xyz;
      vUV = aP;
      gl_Position = uVP * w;
    }`;

  const fs = `#version 300 es
    precision highp float;
    in vec2 vUV;
    in vec3 vW;
    uniform sampler2D uT;
    uniform vec2 uTexel;
    uniform float uA, uB, uL, uFy, uRef, uRefA, uRefD;
    uniform float uFn, uFf, uFogStr, uAlphaMode;
    uniform float uSh, uShP, uShW, uShAng;
    uniform vec3 uC, uFc, uTint;
    out vec4 o;

    vec4 sampleBokeh(vec2 uv, float bias) {
      vec4 c = texture(uT, uv, bias);
      if (bias > 0.35) {
        // 8-tap circular optical rack-focus bokeh kernel (creamy out-of-focus foreground & depth planes)
        float r = min(4.2, bias * 0.78);
        vec2 d = uTexel * r * exp2(min(bias, 3.6) * 0.52);
        vec4 s0 = texture(uT, clamp(uv + vec2( d.x,       0.0), 0.001, 0.999), bias);
        vec4 s1 = texture(uT, clamp(uv + vec2(-d.x,       0.0), 0.001, 0.999), bias);
        vec4 s2 = texture(uT, clamp(uv + vec2( 0.0,       d.y), 0.001, 0.999), bias);
        vec4 s3 = texture(uT, clamp(uv + vec2( 0.0,      -d.y), 0.001, 0.999), bias);
        vec2 d7 = d * 0.7071;
        vec4 s4 = texture(uT, clamp(uv + vec2( d7.x,  d7.y), 0.001, 0.999), bias);
        vec4 s5 = texture(uT, clamp(uv + vec2(-d7.x,  d7.y), 0.001, 0.999), bias);
        vec4 s6 = texture(uT, clamp(uv + vec2( d7.x, -d7.y), 0.001, 0.999), bias);
        vec4 s7 = texture(uT, clamp(uv + vec2(-d7.x, -d7.y), 0.001, 0.999), bias);
        c = c * 0.24 + (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7) * 0.095;
      }
      return c;
    }

    void main() {
      if (uRef > 0.5 && vW.y > uFy) discard;
      vec4 c = sampleBokeh(vUV, uB);
      if (c.a < 0.002) discard;

      // Key light brightness & subtle tint
      c.rgb *= uL * uTint;

      // Moving diagonal glass sheen band (clipped strictly inside panel alpha)
      if (uSh > 0.001) {
        float ca = cos(uShAng), sa = sin(uShAng);
        float proj = vUV.x * ca + vUV.y * sa;
        float dist = abs(proj - uShP);
        float broad = pow(max(0.0, 1.0 - dist / max(0.04, uShW)), 1.9);
        float glint = pow(max(0.0, 1.0 - abs(proj - (uShP - uShW * 0.18)) / max(0.015, uShW * 0.24)), 3.2) * 0.55;
        c.rgb += vec3(uSh * (broad + glint)) * c.a;
      }

      // Subtle depth fog (smoothstep, alpha-safe)
      float f = smoothstep(uFn, uFf, distance(vW, uC)) * uFogStr;
      if (uAlphaMode < 0.5) {
        c.rgb = mix(c.rgb, uFc * c.a, f);
      } else {
        c *= (1.0 - f * 0.65);
      }

      float a = uA;
      if (uRef > 0.5) {
        a *= uRefA * exp(-max(0.0, uFy - vW.y) / max(1.0, uRefD));
      }
      o = c * a;
    }`;

  const pr = createProgram(gl, vs, fs);
  gl.useProgram(pr);

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'aP');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  [
    'uVP', 'uM', 'uS', 'uT', 'uTexel', 'uA', 'uB', 'uL',
    'uFy', 'uRef', 'uRefA', 'uRefD',
    'uFn', 'uFf', 'uFogStr', 'uAlphaMode',
    'uC', 'uFc', 'uTint',
    'uSh', 'uShP', 'uShW', 'uShAng',
  ].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });

  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const maxAniso = aniso ? Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);

  const defaultTS = stageOpts.supersample ?? 2;

  function texture(src) {
    const t = gl.createTexture();
    const o = {
      t,
      src,
      w: src.width || 1,
      h: src.height || 1,
      update() {
        o.w = src.width || 1;
        o.h = src.height || 1;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
      },
      dispose() {
        gl.deleteTexture(t);
      },
    };
    o.update();
    return o;
  }

  /**
   * Create a 2x-supersampled crisp 2D-canvas panel texture with dirty-key caching.
   * drawFn receives (ctx, { w, h, pad, ts }) with transform already shifted by pad and scaled by ts.
   * NOTE: Canvas shadow offsets ignore ctx transforms — multiply shadowBlur/shadowOffset by ts!
   */
  function createPanel(w, h, pad, drawFn, ts = defaultTS) {
    const c = document.createElement('canvas');
    c.width = Math.ceil((w + pad * 2) * ts);
    c.height = Math.ceil((h + pad * 2) * ts);
    const p = {
      canvas: c,
      w: w + pad * 2,
      h: h + pad * 2,
      innerW: w,
      innerH: h,
      pad,
      ts,
      tex: null,
      key: null,
    };
    p.redraw = (...args) => {
      const key = JSON.stringify(args);
      if (key === p.key && p.tex) return p;
      p.key = key;
      const g = c.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      g.setTransform(ts, 0, 0, ts, pad * ts, pad * ts);
      drawFn(g, { w, h, pad, ts }, ...args);
      if (p.tex) p.tex.update();
      else p.tex = texture(c);
      return p;
    };
    return p;
  }

  function render(panels, opts) {
    gl.useProgram(pr);
    gl.bindVertexArray(vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const fov = opts.fov ?? 36;
    const VP = M.mul(
      M.persp((fov * Math.PI) / 180, cv.width / cv.height, 10, 40000),
      M.look(opts.eye, opts.target, opts.up || [0, 1, 0])
    );
    gl.uniformMatrix4fv(U.uVP, false, VP);
    gl.uniform3fv(U.uC, opts.eye);

    const fog = opts.fog || { near: 1e5, far: 2e5, color: [0, 0, 0], strength: 0 };
    gl.uniform1f(U.uFn, fog.near ?? 1e5);
    gl.uniform1f(U.uFf, fog.far ?? 2e5);
    gl.uniform3fv(U.uFc, fog.color || [0, 0, 0]);
    gl.uniform1f(U.uFogStr, fog.strength ?? 0.85);
    gl.uniform1f(U.uAlphaMode, opts.alphaMode ? 1 : 0);
    gl.uniform1f(U.uFy, opts.floorY ?? -1e6);
    gl.uniform1f(U.uRefA, opts.reflectAlpha ?? 0.22);
    gl.uniform1f(U.uRefD, opts.reflectDecay ?? 175.0);

    const fwd = norm(sub(opts.target, opts.eye));
    const list = panels
      .filter((p) => p && p.tex && (p.alpha ?? 1) > 0.002)
      .map((p) => {
        const z = dot(sub(p.pos, opts.eye), fwd);
        return { p, z, d: z - (p.bias || 0) };
      })
      .filter((it) => it.z > 20)
      .sort((a, b) => b.d - a.d);

    const drawOne = (p, zDepth, mirror) => {
      let m = M.model(p.pos, p.rot || [0, 0, 0], p.scale ?? 1);
      if (mirror) {
        const fy = opts.floorY;
        m = M.mul([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * fy, 0, 1], m);
      }
      const focus = opts.focus ?? zDepth;
      const dofBlur = (opts.aperture || 0) * Math.abs(zDepth - focus) / Math.max(1, focus);
      const blur = Math.min(9.5, (p.blur ?? 0) + dofBlur);

      gl.uniformMatrix4fv(U.uM, false, m);
      gl.uniform2f(U.uS, p.w, p.h);
      gl.uniform2f(U.uTexel, 1 / Math.max(1, p.tex.w), 1 / Math.max(1, p.tex.h));
      gl.uniform1f(U.uA, p.alpha ?? 1);
      gl.uniform1f(U.uB, blur + (mirror ? 1.75 : 0));
      gl.uniform1f(U.uL, p.light ?? 1);
      gl.uniform3fv(U.uTint, p.tint || [1, 1, 1]);
      gl.uniform1f(U.uRef, mirror ? 1 : 0);
      gl.uniform1f(U.uSh, mirror ? 0 : (p.sheen || 0));
      gl.uniform1f(U.uShP, p.sheenPos ?? 0.5);
      gl.uniform1f(U.uShW, p.sheenWidth ?? 0.22);
      gl.uniform1f(U.uShAng, p.sheenAngle ?? 0.52);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, p.tex.t);
      gl.uniform1i(U.uT, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    // 1. Ground plane / contact shadows (unsorted, in focus)
    if (opts.ground) {
      for (const gp of opts.ground) {
        if (gp && gp.tex && (gp.alpha ?? 1) > 0.002) drawOne(gp, opts.focus || 1600, false);
      }
    }
    // 2. Glossy floor reflections (mirrored across opts.floorY)
    if (opts.floorY != null && !opts.noReflect) {
      for (const { p, z } of list) {
        if (p.reflect !== false) drawOne(p, z, true);
      }
    }
    // 3. Sorted panels back-to-front
    for (const { p, z } of list) {
      drawOne(p, z, false);
    }
    return cv;
  }

  function project(pt, opts) {
    const fov = opts.fov ?? 36;
    const VP = M.mul(
      M.persp((fov * Math.PI) / 180, cv.width / cv.height, 10, 40000),
      M.look(opts.eye, opts.target, opts.up || [0, 1, 0])
    );
    const x = VP[0] * pt[0] + VP[4] * pt[1] + VP[8] * pt[2] + VP[12];
    const y = VP[1] * pt[0] + VP[5] * pt[1] + VP[9] * pt[2] + VP[13];
    const w = VP[3] * pt[0] + VP[7] * pt[1] + VP[11] * pt[2] + VP[15];
    return [(x / w * 0.5 + 0.5) * cv.width, (0.5 - y / w * 0.5) * cv.height, w];
  }

  return { gl, canvas: cv, texture, createPanel, render, project };
}

/**
 * Cinema Motion Blur Accumulator (12 sub-frames across a 180° shutter).
 * Uses WebGL2 RGBA16F additive accumulation for exact linear averaging in BOTH opaque
 * and transparent (--alpha) modes with zero ghosting and zero 8-bit banding.
 * Falls back transparently to 2D linear accumulation if EXT_color_buffer_float is absent.
 */
export function createMotionBlurAccumulator(width, height) {
  const outCv = document.createElement('canvas');
  outCv.width = width;
  outCv.height = height;
  const gl = outCv.getContext('webgl2', {
    premultipliedAlpha: true,
    alpha: true,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  const floatExt = gl && gl.getExtension('EXT_color_buffer_float');

  if (gl && floatExt) {
    const vs = `#version 300 es
      in vec2 aP; out vec2 vUV;
      void main() { vUV = aP; gl_Position = vec4(aP * 2.0 - 1.0, 0.0, 1.0); }`;
    const fsAdd = `#version 300 es
      precision highp float; in vec2 vUV; uniform sampler2D uT; uniform float uW; out vec4 o;
      void main() { vec4 c = texture(uT, vec2(vUV.x, 1.0 - vUV.y)); o = c * uW; }`;
    const fsOut = `#version 300 es
      precision highp float; in vec2 vUV; uniform sampler2D uT; out vec4 o;
      void main() { o = clamp(texture(uT, vUV), 0.0, 1.0); }`;

    const prAdd = createProgram(gl, vs, fsAdd);
    const prOut = createProgram(gl, vs, fsOut);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    for (const pr of [prAdd, prOut]) {
      const l = gl.getAttribLocation(pr, 'aP');
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    }

    const fboTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const srcTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const uAddT = gl.getUniformLocation(prAdd, 'uT');
    const uAddW = gl.getUniformLocation(prAdd, 'uW');
    const uOutT = gl.getUniformLocation(prOut, 'uT');

    return {
      mode: 'webgl2-rgba16f',
      canvas: outCv,
      /**
       * Accumulate `subFrames` (default 12) across a 180° shutter (`0.5 / fps`).
       * `renderSubFrame(ts, subIndex)` must draw into and return a 2D/WebGL canvas of size (width, height).
       */
      accumulate(t, { total = 12, fps = 30, subFrames = 12, shutterDeg = 180, renderSubFrame }) {
        const sub = Math.max(1, Math.round(subFrames));
        const shutter = (shutterDeg / 360) / fps;
        const w = 1 / sub;

        gl.bindVertexArray(vao);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, width, height);
        gl.disable(gl.BLEND);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.useProgram(prAdd);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform1f(uAddW, w);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, srcTex);
        gl.uniform1i(uAddT, 0);

        for (let i = 0; i < sub; i++) {
          const offset = sub === 1 ? 0 : (i / (sub - 1) - 0.5) * shutter;
          const ts = Math.max(0, Math.min(total, t + offset));
          const frameCv = renderSubFrame(ts, i);
          gl.bindTexture(gl.TEXTURE_2D, srcTex);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frameCv);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        // Blit accumulated half-float result to output canvas
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, width, height);
        gl.disable(gl.BLEND);
        gl.useProgram(prOut);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, fboTex);
        gl.uniform1i(uOutT, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return outCv;
      },
    };
  }

  // Fallback 2D canvas accumulator (exact float buffer for alpha, hardware 1/(i+1) for opaque)
  const acc2d = document.createElement('canvas');
  acc2d.width = width;
  acc2d.height = height;
  const gAcc = acc2d.getContext('2d');
  return {
    mode: 'canvas2d-fallback',
    canvas: acc2d,
    accumulate(t, { total = 12, fps = 30, subFrames = 12, shutterDeg = 180, alphaMode = false, renderSubFrame }) {
      const sub = Math.max(1, Math.round(subFrames));
      const shutter = (shutterDeg / 360) / fps;
      if (!alphaMode || sub === 1) {
        gAcc.setTransform(1, 0, 0, 1, 0, 0);
        gAcc.globalAlpha = 1;
        gAcc.clearRect(0, 0, width, height);
        for (let i = 0; i < sub; i++) {
          const offset = sub === 1 ? 0 : (i / (sub - 1) - 0.5) * shutter;
          const ts = Math.max(0, Math.min(total, t + offset));
          const frameCv = renderSubFrame(ts, i);
          gAcc.globalAlpha = 1 / (i + 1);
          gAcc.drawImage(frameCv, 0, 0);
        }
        gAcc.globalAlpha = 1;
        return acc2d;
      }
      // Exact linear premultiplied float average for --alpha fallback
      const sum = new Float32Array(width * height * 4);
      for (let i = 0; i < sub; i++) {
        const offset = (i / (sub - 1) - 0.5) * shutter;
        const ts = Math.max(0, Math.min(total, t + offset));
        const frameCv = renderSubFrame(ts, i);
        const px = frameCv.getContext('2d').getImageData(0, 0, width, height).data;
        for (let k = 0; k < px.length; k += 4) {
          const a = px[k + 3] / 255;
          sum[k] += px[k] * a;
          sum[k + 1] += px[k + 1] * a;
          sum[k + 2] += px[k + 2] * a;
          sum[k + 3] += px[k + 3];
        }
      }
      const out = gAcc.createImageData(width, height);
      const d = out.data;
      for (let k = 0; k < d.length; k += 4) {
        const aAvg = sum[k + 3] / sub;
        d[k + 3] = Math.round(aAvg);
        if (aAvg > 0.5) {
          const invA = 255 / aAvg;
          d[k] = Math.min(255, Math.round((sum[k] / sub) * invA));
          d[k + 1] = Math.min(255, Math.round((sum[k + 1] / sub) * invA));
          d[k + 2] = Math.min(255, Math.round((sum[k + 2] / sub) * invA));
        }
      }
      gAcc.putImageData(out, 0, 0);
      return acc2d;
    },
  };
}

export const GL3D = { create: createStage, createStage, createMotionBlurAccumulator, faceCamera };

if (typeof window !== 'undefined') {
  window.GL3D = GL3D;
}
