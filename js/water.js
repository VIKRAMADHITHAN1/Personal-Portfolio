/**
 * VIKRAM ADHITHAN — Interactive Nordic Water Engine
 * Dual-layer real-time simulation:
 *   1. Custom WebGL procedural liquid surface with layered swells,
 *      domain-warped flow, true finite-difference normals, Fresnel
 *      reflections, caustic shimmer, and a 16-slot live ripple ring buffer.
 *   2. Synchronized high-DPI 2D droplet, splash burst & ring overlay.
 *
 * Respects prefers-reduced-motion, pauses offscreen/hidden, adapts quality
 * for mobile devices, transitions smoothly between light & dark themes,
 * and activates a graceful CSS fallback when WebGL is unavailable.
 */

(function () {
  'use strict';

  const hero = document.getElementById('hero');
  const glCanvas = document.getElementById('waterCanvas');
  const fxCanvas = document.getElementById('dropletCanvas');

  if (!hero || !glCanvas) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isSmallScreen = () => window.innerWidth < 768;

  /* ─── Shared Interaction State ─────────────────────────────────────────── */
  const MAX_RIPPLES = 16;
  const rippleData = new Float32Array(MAX_RIPPLES * 4); // [x, y, birthTime, strength]
  let rippleCursor = 0;

  const pointer = {
    x: 0.5,
    y: 0.5,
    targetX: 0.5,
    targetY: 0.5,
    vx: 0,
    vy: 0,
    lastSpawnX: 0.5,
    lastSpawnY: 0.5,
    active: false,
    lastMoveAt: 0,
  };

  let simTime = 0;
  let lastTimestamp = 0;
  let rafId = null;
  let heroVisible = true;
  let tabVisible = !document.hidden;
  let themeValue = document.documentElement.getAttribute('data-theme') === 'dark' ? 1.0 : 0.0;
  let targetThemeValue = themeValue;
  let lastAmbientRipple = 0;

  function toAspectSpace(nx, ny, w, h) {
    const aspect = w / Math.max(1, h);
    return {
      x: (nx - 0.5) * aspect,
      y: (ny - 0.5),
    };
  }

  function pushRipple(nx, ny, strength, w, h) {
    const p = toAspectSpace(nx, ny, w, h);
    const base = rippleCursor * 4;
    rippleData[base] = p.x;
    rippleData[base + 1] = p.y;
    rippleData[base + 2] = simTime;
    rippleData[base + 3] = strength;
    rippleCursor = (rippleCursor + 1) % MAX_RIPPLES;
  }

  /* ─── Layer 1: WebGL Procedural Liquid Surface ─────────────────────────── */
  let gl = null;
  let program = null;
  let uniforms = null;
  let glReady = false;
  let glWidth = 1;
  let glHeight = 1;

  const VERT_SRC = `
    attribute vec2 a_position;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif

    #define MAX_RIPPLES 16

    uniform vec2 u_resolution;
    uniform float u_time;
    uniform float u_theme;
    uniform vec2 u_mouse;
    uniform vec2 u_mouseVel;
    uniform float u_mouseActive;
    uniform vec4 u_ripples[MAX_RIPPLES];

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);

      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));

      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
      for (int i = 0; i < 4; i++) {
        v += amp * noise(p);
        p = rot * p * 2.03 + vec2(1.7, 9.2);
        amp *= 0.5;
      }
      return v;
    }

    float waterHeight(vec2 p, float t) {
      // Gentle domain warp for natural liquid flow
      vec2 q = vec2(
        fbm(p * 1.15 + vec2(t * 0.14, -t * 0.09)),
        fbm(p * 1.15 + vec2(-t * 0.11 + 3.4, t * 0.12 + 1.8))
      );

      vec2 wp = p + (q - 0.5) * 0.42;

      // Directional layered swell harmonics
      float swell = 0.0;
      swell += sin(wp.x * 2.4 + wp.y * 1.15 + t * 0.85) * 0.055;
      swell += sin(wp.x * -1.75 + wp.y * 2.85 - t * 0.72) * 0.044;
      swell += cos(wp.x * 3.6 - wp.y * 2.1 + t * 0.58) * 0.026;
      swell += sin(length(wp * 1.3) * 4.2 - t * 0.92) * 0.022;

      // Capillary fine texture
      float fine = (fbm(wp * 3.9 + vec2(t * 0.28, -t * 0.22)) - 0.5) * 0.036;

      // Live pointer depression & wake ridge
      vec2 dm = p - u_mouse;
      float dMouse = length(dm);
      float cursorWell = -exp(-dMouse * dMouse * 14.0) * 0.055 * u_mouseActive;
      float cursorRing = sin(dMouse * 28.0 - t * 5.0) * exp(-dMouse * 4.8) * 0.026 * u_mouseActive;
      float wake = dot(dm, u_mouseVel) * exp(-dMouse * dMouse * 10.0) * 0.09;

      // Interactive concentric ripple packets (ring buffer)
      float ripples = 0.0;
      for (int i = 0; i < MAX_RIPPLES; i++) {
        vec4 r = u_ripples[i];
        float age = t - r.z;
        if (age > 0.0 && age < 4.6 && r.w > 0.001) {
          float dist = length(p - r.xy);
          float radius = age * 0.56;
          float delta = dist - radius;
          float envelope = exp(-delta * delta * 36.0) * exp(-age * 0.85);
          float wave = sin(delta * 44.0) * envelope * r.w;
          // Secondary inner echo ring for convincing liquid bounce
          float r2 = age * 0.36;
          float d2 = dist - r2;
          float env2 = exp(-d2 * d2 * 48.0) * exp(-age * 1.15);
          float wave2 = sin(d2 * 52.0) * env2 * r.w * 0.42;
          ripples += (wave + wave2) * 0.058;
        }
      }

      return swell + fine + cursorWell + cursorRing + wake + ripples;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / u_resolution.xy;
      float aspect = u_resolution.x / max(u_resolution.y, 1.0);
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
      float t = u_time;

      // Compute height & surface normal via finite differences
      float eps = 0.011;
      float h  = waterHeight(p, t);
      float hx = waterHeight(p + vec2(eps, 0.0), t);
      float hy = waterHeight(p + vec2(0.0, eps), t);

      vec3 normal = normalize(vec3((h - hx) / eps * 0.42, (h - hy) / eps * 0.42, 1.0));
      vec3 viewDir = normalize(vec3(0.0, -0.18, 1.0));

      // Two balanced northern-sky light sources
      vec3 keyLight  = normalize(vec3(-0.38, 0.56, 0.73));
      vec3 fillLight = normalize(vec3(0.55, -0.25, 0.80));

      vec3 halfKey  = normalize(keyLight + viewDir);
      vec3 halfFill = normalize(fillLight + viewDir);

      float diff = clamp(dot(normal, keyLight) * 0.55 + 0.45, 0.0, 1.0);
      float specKey  = pow(max(dot(normal, halfKey), 0.0), 46.0);
      float specBroad = pow(max(dot(normal, halfKey), 0.0), 10.0);
      float specFill = pow(max(dot(normal, halfFill), 0.0), 28.0);
      float fresnel  = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);

      // Luminous caustic-like ribbons along ridge intersections
      float crest = smoothstep(0.015, 0.11, h + length(normal.xy) * 0.14);
      float causticPattern = fbm(p * 4.4 + normal.xy * 1.4 + vec2(t * 0.18, -t * 0.15));
      float caustics = pow(smoothstep(0.46, 0.82, causticPattern), 2.1) * (0.45 + crest * 0.9);

      // Subtle liquid contour lines from ripple rings
      float ringSparkle = smoothstep(0.18, 0.65, length(normal.xy));

      // ─── Light Theme Palette: Nordic Mist & Teal ───
      vec3 lightDeep     = vec3(0.135, 0.365, 0.348); // Deep Nordic Teal trough
      vec3 lightMid      = vec3(0.485, 0.655, 0.625); // Soft Sage water body
      vec3 lightShallow  = vec3(0.825, 0.880, 0.860); // Nordic Mist surface
      vec3 lightSky      = vec3(0.955, 0.968, 0.952); // Warm White sky glint
      vec3 lightSpecCol  = vec3(0.985, 0.992, 0.980);

      float depthMixL = smoothstep(-0.13, 0.12, h) * 0.72 + diff * 0.28;
      vec3 lightColor = mix(lightDeep, lightMid, smoothstep(0.0, 0.56, depthMixL));
      lightColor = mix(lightColor, lightShallow, smoothstep(0.48, 1.0, depthMixL));
      // Blend toward soft mist so text stays effortlessly crisp while waves stay vivid
      lightColor = mix(lightColor, vec3(0.875, 0.915, 0.900), 0.22);
      lightColor = mix(lightColor, lightSky, fresnel * 0.42 + specBroad * 0.18);
      lightColor += vec3(0.86, 0.95, 0.92) * caustics * 0.20;
      lightColor += lightSpecCol * (specKey * 0.55 + specFill * 0.22 + ringSparkle * 0.08);

      // ─── Dark Theme Palette: Deep Forest Fjord & Moonlit Teal ───
      vec3 darkDeep     = vec3(0.032, 0.082, 0.080); // Deep fjord obsidian
      vec3 darkMid      = vec3(0.082, 0.215, 0.208); // Forest teal body
      vec3 darkShallow  = vec3(0.185, 0.415, 0.398); // Muted teal crest
      vec3 darkSky      = vec3(0.480, 0.715, 0.688); // Moonlit mist highlight
      vec3 darkSpecCol  = vec3(0.760, 0.895, 0.875);

      float depthMixD = smoothstep(-0.13, 0.12, h) * 0.74 + diff * 0.26;
      vec3 darkColor = mix(darkDeep, darkMid, smoothstep(0.0, 0.55, depthMixD));
      darkColor = mix(darkColor, darkShallow, smoothstep(0.45, 1.0, depthMixD));
      darkColor = mix(darkColor, darkSky, fresnel * 0.34 + specBroad * 0.12);
      darkColor += vec3(0.32, 0.68, 0.65) * caustics * 0.26;
      darkColor += darkSpecCol * (specKey * 0.48 + specFill * 0.16 + ringSparkle * 0.10);

      vec3 color = mix(lightColor, darkColor, u_theme);

      // Soft horizon depth gradient (deeper near bottom-center for visual weight)
      float vGrad = smoothstep(0.0, 0.9, uv.y);
      color = mix(color * (0.94 + u_theme * 0.02), color * 1.03, vGrad);

      // Subtle atmospheric grain to prevent gradient banding
      float grain = (hash(gl_FragCoord.xy + fract(t) * 100.0) - 0.5) * 0.012;
      color += grain;

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
    }
  `;

  function compileShader(context, type, source) {
    const shader = context.createShader(type);
    context.shaderSource(shader, source);
    context.compileShader(shader);
    if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
      console.warn('Water shader compile warning:', context.getShaderInfoLog(shader));
      context.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function initWebGL() {
    try {
      gl = glCanvas.getContext('webgl', {
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      }) || glCanvas.getContext('experimental-webgl');

      if (!gl) {
        hero.classList.add('webgl-fallback');
        return;
      }

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) {
        hero.classList.add('webgl-fallback');
        return;
      }

      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.warn('Water program link warning:', gl.getProgramInfoLog(program));
        hero.classList.add('webgl-fallback');
        return;
      }

      gl.useProgram(program);

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );

      const posLoc = gl.getAttribLocation(program, 'a_position');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      uniforms = {
        resolution: gl.getUniformLocation(program, 'u_resolution'),
        time: gl.getUniformLocation(program, 'u_time'),
        theme: gl.getUniformLocation(program, 'u_theme'),
        mouse: gl.getUniformLocation(program, 'u_mouse'),
        mouseVel: gl.getUniformLocation(program, 'u_mouseVel'),
        mouseActive: gl.getUniformLocation(program, 'u_mouseActive'),
        ripples: gl.getUniformLocation(program, 'u_ripples[0]') || gl.getUniformLocation(program, 'u_ripples'),
      };

      glReady = true;

      glCanvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        glReady = false;
        hero.classList.add('webgl-fallback');
      }, false);

      glCanvas.addEventListener('webglcontextrestored', () => {
        hero.classList.remove('webgl-fallback');
        initWebGL();
        resizeAll();
      }, false);
    } catch (err) {
      console.warn('WebGL initialization failed, falling back gracefully.', err);
      hero.classList.add('webgl-fallback');
    }
  }

  /* ─── Layer 2: Synchronized 2D Droplets, Splashes & Expanding Rings ────── */
  const fxCtx = fxCanvas ? fxCanvas.getContext('2d') : null;
  let fxWidth = 1;
  let fxHeight = 1;
  let fxDpr = 1;

  const droplets = [];
  const rings = [];

  function maxDroplets() {
    return isSmallScreen() ? 26 : 56;
  }

  function spawnRing(x, y, maxR, lineWidth, speed, alpha) {
    if (rings.length > 28) rings.shift();
    rings.push({
      x,
      y,
      r: 4,
      maxR,
      lineWidth,
      speed,
      alpha,
    });
  }

  function spawnDroplet(x, y, vx, vy, radius, life) {
    if (droplets.length >= maxDroplets()) droplets.shift();
    droplets.push({
      x,
      y,
      vx,
      vy,
      r: radius,
      age: 0,
      life,
      settled: false,
    });
  }

  function triggerSplashBurst(x, y, intensity = 1) {
    const count = isSmallScreen()
      ? Math.round(6 * intensity)
      : Math.round(10 * intensity);

    spawnRing(x, y, 56 * intensity + 22, 1.4, 78, 0.44);
    spawnRing(x, y, 36 * intensity + 14, 0.9, 52, 0.28);

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (38 + Math.random() * 92) * intensity;
      const radius = 1.6 + Math.random() * 3.1;
      spawnDroplet(
        x + Math.cos(angle) * 4,
        y + Math.sin(angle) * 4,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - (24 + Math.random() * 32) * intensity,
        radius,
        0.55 + Math.random() * 0.6
      );
    }
  }

  function updateAndRenderDroplets(dt) {
    if (!fxCtx) return;

    fxCtx.clearRect(0, 0, fxWidth, fxHeight);

    const isDark = themeValue > 0.5;
    // Harmonized refractive droplet & ring colors
    const ringRgb = isDark ? '148, 206, 198' : '27, 94, 88';
    const dropFillRgb = isDark ? '176, 224, 218' : '247, 250, 248';
    const dropEdgeRgb = isDark ? '104, 180, 172' : '40, 127, 120';
    const dropShadowRgb = isDark ? '8, 22, 21' : '23, 59, 58';

    // Expanding surface ripple rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.r += ring.speed * dt;
      const progress = ring.r / ring.maxR;
      if (progress >= 1) {
        rings.splice(i, 1);
        continue;
      }
      const alpha = ring.alpha * Math.pow(1 - progress, 1.55);
      fxCtx.beginPath();
      fxCtx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      fxCtx.strokeStyle = `rgba(${ringRgb}, ${alpha.toFixed(3)})`;
      fxCtx.lineWidth = Math.max(0.5, ring.lineWidth * (1 - progress * 0.6));
      fxCtx.stroke();
    }

    // Translucent water droplets with gravity, specular highlight & landing ring
    for (let i = droplets.length - 1; i >= 0; i--) {
      const d = droplets[i];
      d.age += dt;
      if (d.age >= d.life) {
        if (!d.settled && d.r > 2.2) {
          spawnRing(d.x, d.y, 16 + d.r * 5, 0.8, 34, 0.24);
        }
        droplets.splice(i, 1);
        continue;
      }

      // Soft physical motion
      d.vy += 175 * dt;
      d.vx *= Math.pow(0.28, dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;

      const lifeT = d.age / d.life;
      const alpha = Math.sin(Math.min(1, lifeT * 5) * Math.PI * 0.5) * (1 - Math.pow(lifeT, 1.8));
      if (alpha <= 0.01) continue;

      const speed = Math.hypot(d.vx, d.vy);
      const stretch = Math.min(1.55, 1 + speed * 0.0022);
      const angle = Math.atan2(d.vy, d.vx);

      fxCtx.save();
      fxCtx.translate(d.x, d.y);
      fxCtx.rotate(angle);

      // Subtle depth shadow underneath droplet
      fxCtx.beginPath();
      fxCtx.ellipse(0.8, 1.6, d.r * stretch * 0.95, d.r * 0.85, 0, 0, Math.PI * 2);
      fxCtx.fillStyle = `rgba(${dropShadowRgb}, ${(alpha * 0.16).toFixed(3)})`;
      fxCtx.fill();

      // Refractive liquid body
      fxCtx.beginPath();
      fxCtx.ellipse(0, 0, d.r * stretch, d.r * 0.9, 0, 0, Math.PI * 2);
      const grad = fxCtx.createRadialGradient(-d.r * 0.3, -d.r * 0.3, d.r * 0.1, 0, 0, d.r * 1.15);
      grad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.88).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(${dropFillRgb}, ${(alpha * 0.42).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${dropEdgeRgb}, ${(alpha * 0.52).toFixed(3)})`);
      fxCtx.fillStyle = grad;
      fxCtx.fill();

      // Delicate rim
      fxCtx.strokeStyle = `rgba(${dropEdgeRgb}, ${(alpha * 0.45).toFixed(3)})`;
      fxCtx.lineWidth = 0.65;
      fxCtx.stroke();

      // Specular crescent highlight
      fxCtx.beginPath();
      fxCtx.arc(-d.r * 0.28, -d.r * 0.26, Math.max(0.55, d.r * 0.28), 0, Math.PI * 2);
      fxCtx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.92).toFixed(3)})`;
      fxCtx.fill();

      fxCtx.restore();
    }
  }

  /* ─── Sizing ───────────────────────────────────────────────────────────── */
  function resizeAll() {
    const rect = hero.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);

    // WebGL shader scales adaptively to stay silky smooth at 60fps
    const mobile = isSmallScreen();
    const glScale = mobile ? 0.68 : Math.min(window.devicePixelRatio || 1, 1.35) * 0.82;
    glWidth = Math.max(1, Math.floor(cssW * glScale));
    glHeight = Math.max(1, Math.floor(cssH * glScale));

    glCanvas.width = glWidth;
    glCanvas.height = glHeight;
    if (gl && glReady) {
      gl.viewport(0, 0, glWidth, glHeight);
    }

    // Droplet overlay stays razor-sharp
    if (fxCanvas && fxCtx) {
      fxDpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
      fxWidth = cssW;
      fxHeight = cssH;
      fxCanvas.width = Math.max(1, Math.floor(cssW * fxDpr));
      fxCanvas.height = Math.max(1, Math.floor(cssH * fxDpr));
      fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);
    }
  }

  /* ─── Rendering Loop ───────────────────────────────────────────────────── */
  function drawWebGLFrame() {
    if (!gl || !glReady || !uniforms) return;

    const p = toAspectSpace(pointer.x, pointer.y, glWidth, glHeight);
    const activeFactor = pointer.active ? 1.0 : 0.0;

    gl.useProgram(program);
    gl.uniform2f(uniforms.resolution, glWidth, glHeight);
    gl.uniform1f(uniforms.time, simTime);
    gl.uniform1f(uniforms.theme, themeValue);
    gl.uniform2f(uniforms.mouse, p.x, p.y);
    gl.uniform2f(uniforms.mouseVel, pointer.vx * 18.0, pointer.vy * 18.0);
    gl.uniform1f(uniforms.mouseActive, activeFactor);
    gl.uniform4fv(uniforms.ripples, rippleData);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function renderFrame(timestamp) {
    if (!heroVisible || !tabVisible || reducedMotionQuery.matches) {
      rafId = null;
      return;
    }

    rafId = requestAnimationFrame(renderFrame);

    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDelta = (timestamp - lastTimestamp) / 1000;
    // Cap frame rate gracefully on mobile devices (~40fps)
    const minStep = isSmallScreen() ? 0.022 : 0.0;
    if (rawDelta < minStep) return;

    const dt = Math.min(rawDelta, 0.05);
    lastTimestamp = timestamp;
    simTime += dt;

    // Smoothly interpolate theme value for liquid color morph
    themeValue += (targetThemeValue - themeValue) * Math.min(1, dt * 4.5);

    // Smooth pointer inertia
    const prevX = pointer.x;
    const prevY = pointer.y;
    pointer.x += (pointer.targetX - pointer.x) * Math.min(1, dt * 7.5);
    pointer.y += (pointer.targetY - pointer.y) * Math.min(1, dt * 7.5);
    pointer.vx = (pointer.x - prevX);
    pointer.vy = (pointer.y - prevY);

    // Gentle idle decay of active hover flag
    if (performance.now() - pointer.lastMoveAt > 3600) {
      pointer.active = false;
    }

    // Periodic ambient Nordic raindrop ripples so surface always breathes
    const ambientInterval = isSmallScreen() ? 2.4 : 1.75;
    if (simTime - lastAmbientRipple > ambientInterval) {
      lastAmbientRipple = simTime;
      const rx = 0.14 + Math.random() * 0.72;
      const ry = 0.16 + Math.random() * 0.68;
      pushRipple(rx, ry, 0.62 + Math.random() * 0.35, glWidth, glHeight);

      // Subtle dew ring on 2D layer synced to same drop
      const fxX = rx * fxWidth;
      const fxY = (1 - ry) * fxHeight;
      spawnRing(fxX, fxY, 34 + Math.random() * 28, 0.9, 32, 0.22);
    }

    drawWebGLFrame();
    updateAndRenderDroplets(dt);
  }

  function startLoop() {
    if (reducedMotionQuery.matches) {
      drawWebGLFrame();
      return;
    }
    if (!rafId && heroVisible && tabVisible) {
      lastTimestamp = 0;
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  /* ─── Pointer & Touch Handlers ─────────────────────────────────────────── */
  function handlePointerMove(clientX, clientY) {
    if (reducedMotionQuery.matches) return;
    const rect = hero.getBoundingClientRect();
    if (clientY < rect.top - 40 || clientY > rect.bottom + 40) return;

    const fxX = clientX - rect.left;
    const fxY = clientY - rect.top;
    const nx = Math.max(0, Math.min(1, fxX / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, 1 - fxY / Math.max(1, rect.height)));

    pointer.targetX = nx;
    pointer.targetY = ny;
    pointer.active = true;
    pointer.lastMoveAt = performance.now();

    const movedDist = Math.hypot(nx - pointer.lastSpawnX, ny - pointer.lastSpawnY);
    if (movedDist > (isSmallScreen() ? 0.055 : 0.042)) {
      pointer.lastSpawnX = nx;
      pointer.lastSpawnY = ny;
      const strength = Math.min(1.15, 0.45 + movedDist * 4.5);
      pushRipple(nx, ny, strength, glWidth, glHeight);

      if (fxCtx) {
        spawnRing(fxX, fxY, 38 + strength * 22, 1.0, 56, 0.28);
        // Shed delicate spray droplets along cursor trajectory
        const dropCount = isSmallScreen() ? 1 : 2;
        for (let i = 0; i < dropCount; i++) {
          spawnDroplet(
            fxX + (Math.random() - 0.5) * 14,
            fxY + (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 65,
            -25 - Math.random() * 48,
            1.4 + Math.random() * 2.2,
            0.48 + Math.random() * 0.42
          );
        }
      }
    }
  }

  function handlePointerDown(clientX, clientY) {
    if (reducedMotionQuery.matches) return;
    const rect = hero.getBoundingClientRect();
    if (clientY < rect.top || clientY > rect.bottom) return;

    const fxX = clientX - rect.left;
    const fxY = clientY - rect.top;
    const nx = Math.max(0, Math.min(1, fxX / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, 1 - fxY / Math.max(1, rect.height)));

    pointer.targetX = nx;
    pointer.targetY = ny;
    pointer.active = true;
    pointer.lastMoveAt = performance.now();

    pushRipple(nx, ny, 1.38, glWidth, glHeight);
    if (fxCtx) triggerSplashBurst(fxX, fxY, 1.0);
  }

  window.addEventListener('pointermove', (e) => {
    handlePointerMove(e.clientX, e.clientY);
  }, { passive: true });

  hero.addEventListener('pointerdown', (e) => {
    // Allow interactive buttons/links inside hero to still receive their click cleanly
    handlePointerDown(e.clientX, e.clientY);
  }, { passive: true });

  /* ─── Theme Synchronization ────────────────────────────────────────────── */
  const themeObserver = new MutationObserver(() => {
    targetThemeValue = document.documentElement.getAttribute('data-theme') === 'dark' ? 1.0 : 0.0;
    if (reducedMotionQuery.matches) {
      themeValue = targetThemeValue;
      drawWebGLFrame();
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  /* ─── Visibility, Resize & Reduced Motion ──────────────────────────────── */
  if ('IntersectionObserver' in window) {
    const heroObs = new IntersectionObserver((entries) => {
      heroVisible = entries[0].isIntersecting;
      if (heroVisible) startLoop();
    }, { threshold: 0.02 });
    heroObs.observe(hero);
  }

  document.addEventListener('visibilitychange', () => {
    tabVisible = !document.hidden;
    if (tabVisible) startLoop();
  });

  window.addEventListener('resize', () => {
    resizeAll();
    if (reducedMotionQuery.matches) drawWebGLFrame();
  }, { passive: true });

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', () => {
      if (reducedMotionQuery.matches) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        drawWebGLFrame();
        if (fxCtx) fxCtx.clearRect(0, 0, fxWidth, fxHeight);
      } else {
        startLoop();
      }
    });
  }

  /* ─── Boot ─────────────────────────────────────────────────────────────── */
  initWebGL();
  resizeAll();

  // Seed two gentle opening ripples so first frame feels luminous & alive
  pushRipple(0.28, 0.56, 0.9, glWidth, glHeight);
  pushRipple(0.72, 0.38, 0.8, glWidth, glHeight);

  if (reducedMotionQuery.matches) {
    simTime = 1.15;
    drawWebGLFrame();
  } else {
    startLoop();
  }
})();
