/* ============================================================
   ССК «ХАСКИ» — REDESIGN v2 · HORIZONX WEBGL LIQUID SILK SHADER
   Плавный обсидианово-арктический WebGL-шейдер на фоне сцены.
   Автопауза вне экрана и на скрытой вкладке; полное отключение при
   prefers-reduced-motion и в режиме для слабовидящих.
   ============================================================ */
(function () {
  'use strict';

  var root = document.documentElement;
  var rmQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  function motionOff() {
    return root.dataset.readingMode === 'on' || rmQuery.matches;
  }

  var VERT = [
    'attribute vec2 a_pos;',
    'void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }'
  ].join('\n');

  var FRAG = [
    'precision mediump float;',
    'uniform vec2 u_res;',
    'uniform float u_time;',
    'uniform vec2 u_mouse;',
    'uniform float u_light;',
    '',
    'float hash(vec2 p){',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    'float noise(vec2 p){',
    '  vec2 i = floor(p), f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  float a = hash(i), b = hash(i + vec2(1.0, 0.0));',
    '  float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
    '}',
    'float fbm(vec2 p){',
    '  float v = 0.0, a = 0.5;',
    '  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);',
    '  for(int i = 0; i < 4; i++){',
    '    v += a * noise(p);',
    '    p = rot * p * 2.04 + vec2(1.7, 9.2);',
    '    a *= 0.5;',
    '  }',
    '  return v;',
    '}',
    'void main(){',
    '  vec2 uv = gl_FragCoord.xy / max(u_res, vec2(1.0));',
    '  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / max(min(u_res.x, u_res.y), 1.0);',
    '  vec2 m = (u_mouse - 0.5) * 0.45;',
    '  float t = u_time * 0.16;',
    '',
    '  vec2 q = vec2(fbm(p * 1.45 + vec2(t, -t * 0.7)), fbm(p * 1.45 + vec2(-t * 0.6, t * 0.9) + 3.1));',
    '  float r = fbm(p * 1.7 + 1.4 * q + m + vec2(t * 0.4, -t * 0.3));',
    '  float ridge = smoothstep(0.28, 0.86, r);',
    '  float ribbon = smoothstep(0.46, 0.58, abs(sin(p.y * 2.4 + q.x * 3.2 - t * 1.3)));',
    '',
    '  vec3 darkBase = vec3(0.020, 0.024, 0.032);',
    '  vec3 darkMid  = vec3(0.042, 0.072, 0.108);',
    '  vec3 iceCyan  = vec3(0.180, 0.680, 0.920);',
    '  vec3 darkCol  = mix(darkBase, darkMid, ridge);',
    '  darkCol = mix(darkCol, iceCyan, pow(ridge, 3.0) * 0.34 + (1.0 - ribbon) * 0.06);',
    '  float grain = (hash(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) * 0.018;',
    '  darkCol += grain;',
    '',
    '  vec3 lightBase = vec3(0.956, 0.956, 0.941);',
    '  vec3 lightMist = vec3(0.855, 0.918, 0.960);',
    '  vec3 lightCol  = mix(lightBase, lightMist, ridge * 0.65);',
    '  lightCol = mix(lightCol, vec3(0.74, 0.88, 0.96), pow(ridge, 3.0) * 0.35);',
    '',
    '  vec3 col = mix(darkCol, lightCol, u_light);',
    '  float vig = smoothstep(1.35, 0.25, length(uv - 0.5) * 1.35);',
    '  col = mix(mix(darkBase, lightBase, u_light), col, 0.45 + 0.55 * vig);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function mountShader(canvas) {
    var gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false });
    } catch (e) { gl = null; }
    if (!gl) return;

    var vs = compile(gl, gl.VERTEX_SHADER, VERT);
    var fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;

    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    var posLoc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    var uRes = gl.getUniformLocation(prog, 'u_res');
    var uTime = gl.getUniformLocation(prog, 'u_time');
    var uMouse = gl.getUniformLocation(prog, 'u_mouse');
    var uLight = gl.getUniformLocation(prog, 'u_light');

    var mx = 0.5, my = 0.5, tmx = 0.5, tmy = 0.5;
    var visible = true;
    var raf = null;
    var t0 = performance.now();

    function resize() {
      var rect = canvas.getBoundingClientRect();
      var scale = Math.min(window.devicePixelRatio || 1, 1.25) * 0.65;
      var w = Math.max(64, Math.floor(rect.width * scale));
      var h = Math.max(64, Math.floor(rect.height * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function draw(now) {
      raf = null;
      if (!visible || document.hidden || motionOff()) return;
      mx += (tmx - mx) * 0.05;
      my += (tmy - my) * 0.05;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - t0) * 0.001);
      gl.uniform2f(uMouse, mx, 1.0 - my);
      gl.uniform1f(uLight, root.classList.contains('theme-light') ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      raf = requestAnimationFrame(draw);
    }

    function sync() {
      if (motionOff()) {
        if (raf) { cancelAnimationFrame(raf); raf = null; }
        canvas.style.opacity = '0';
        return;
      }
      canvas.style.opacity = '1';
      resize();
      if (visible && !document.hidden && !raf) {
        raf = requestAnimationFrame(draw);
      }
    }

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('pointermove', function (e) {
      if (!visible || motionOff()) return;
      tmx = e.clientX / Math.max(window.innerWidth, 1);
      tmy = e.clientY / Math.max(window.innerHeight, 1);
    }, { passive: true });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          visible = en.isIntersecting;
          sync();
        });
      }, { threshold: 0.02 }).observe(canvas);
    }

    document.addEventListener('visibilitychange', sync);
    document.addEventListener('husky:reading-mode', sync);
    try { rmQuery.addEventListener('change', sync); } catch (e) {}

    sync();
  }

  document.querySelectorAll('[data-hx-shader]').forEach(mountShader);
})();
