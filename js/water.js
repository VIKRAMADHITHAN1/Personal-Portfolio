/**
 * VIKRAM ADHITHAN — Interactive Nordic Water Engine (Performance-Optimized)
 * Dual-layer real-time simulation:
 *   1. Custom WebGL procedural liquid surface:
 *      - Domain warp & caustic/capillary detail computed ONCE per pixel
 *        (cuts ~70% of noise ALU vs per-normal-sample evaluation).
 *      - Adaptive shader tier: 2-octave FBM + 8 ripples on mobile / low-core
 *        devices vs 3-octave FBM + 12 ripples on capable desktops.
 *      - Adaptive resolution scaling, dynamic auto-stepdown if frames lag,
 *        Android address-bar resize guard, safe context-loss/restore with
 *        no duplicate listeners, offscreen/hidden tab pausing, and
 *        prefers-reduced-motion compliance.
 *   2. Pre-rendered offscreen sprite 2D droplet & ring overlay:
 *      - Replaces per-frame radial gradient allocation with fast drawImage().
 *      - Skips clearRect() completely when idle & empty.
 */

(function () {
  'use strict';

  const hero = document.getElementById('hero');
  const glCanvas = document.getElementById('waterCanvas');
  const fxCanvas = document.getElementById('dropletCanvas');

  if (!hero || !glCanvas) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointerQuery = window.matchMedia('(pointer: coarse)');

  function isMobileProfile() {
    const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
    return window.innerWidth < 768 || coarsePointerQuery.matches || lowCores;
  }

  let mobileTier = isMobileProfile();
  const MAX_RIPPLES = mobileTier ? 8 : 12;
  const rippleData = new Float32Array(MAX_RIPPLES * 4); // [x, y, birthTime, strength]
  let rippleCursor = 0;

  /* ─── Shared Interaction State ─────────────────────────────────────────── */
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

  // Dynamic quality guard: lowers WebGL render scale subtly if device drops frames
  let slowFrameCount = 0;
  let qualityScalePenalty = 1.0;

  // Resize guard (avoids reallocating GPU buffers on mobile URL-bar jitter)
  let lastCssW = 0;
  let lastCssH = 0;

  function toAspectSpace(nx, ny, w, h) {
    const aspect = w / Math.max(1, h);
    return {
      x: (nx - 0.5) * aspect,
      y: ny - 0.5,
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

  /* ─── Layer 1: Optimized WebGL Procedural Liquid Surface ───────────────── */
  let gl = null;
  let program = null;
  let uniforms = null;
  let glBuffer = null;
  let glReady = false;
  let glWidth = 1;
  let glHeight = 1;
  let contextListenersBound = false;

  const VERT_SRC = `
    attribute vec2 a_position;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  function buildFragmentShader(ripplesCount, octaves) {
    return `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
      #else
        precision mediump float;
      #endif

      #define MAX_RIPPLES ${ripplesCount}
      #define FBM_OCTAVES ${octaves}

      uniform vec2 u_resolution;
      uniform float u_time;
      uniform float u_theme;
      uniform vec2 u_mouse;
      uniform vec2 u_mouseVel;
      uniform float u_mouseActive;
      uniform vec4 u_ripples[MAX_RIPPLES];

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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
        for (int i = 0; i < FBM_OCTAVES; i++) {
          v += amp * noise(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          amp *= 0.5;
        }
        return v;
      }

      // Fast analytic + ripple surface height using a PRE-COMPUTED warped point.
      // Calling this 3x for normals avoids repeating expensive FBM noise!
      float fastHeight(vec2 wp, vec2 p, float t) {
        float swell = 0.0;
        swell += sin(wp.x * 2.45 + wp.y * 1.15 + t * 0.84) * 0.058;
        swell += sin(wp.x * -1.75 + wp.y * 2.85 - t * 0.72) * 0.045;
        swell += cos(wp.x * 3.55 - wp.y * 2.15 + t * 0.56) * 0.025;
        swell += sin(dot(wp, wp) * 2.6 - t * 0.92 + 1.2) * 0.018;

        // Live pointer depression & directional wake ridge
        vec2 dm = p - u_mouse;
        float d2 = dot(dm, dm);
        float mouseEffect = 0.0;
        if (u_mouseActive > 0.01 && d2 < 0.42) {
          float dMouse = sqrt(d2);
          float well = -exp(-d2 * 14.0) * 0.052;
          float ring = sin(dMouse * 28.0 - t * 5.0) * exp(-dMouse * 5.0) * 0.024;
          float wake = dot(dm, u_mouseVel) * exp(-d2 * 10.5) * 0.085;
          mouseEffect = (well + ring + wake) * u_mouseActive;
        }

        // Interactive concentric ripple packets with fast bounding check
        float ripples = 0.0;
        for (int i = 0; i < MAX_RIPPLES; i++) {
          vec4 r = u_ripples[i];
          float age = t - r.z;
          if (age > 0.0 && age < 4.2 && r.w > 0.01) {
            vec2 dr = p - r.xy;
            float distSq = dot(dr, dr);
            float radius = age * 0.56;
            float maxR = radius + 0.34;
            if (distSq < maxR * maxR) {
              float dist = sqrt(distSq);
              float delta = dist - radius;
              float env = exp(-delta * delta * 34.0) * exp(-age * 0.9);
              float w = sin(delta * 42.0) * env * r.w;
              // Soft inner echo ring
              float d2Echo = dist - age * 0.36;
              float envEcho = exp(-d2Echo * d2Echo * 44.0) * exp(-age * 1.25);
              ripples += (w + sin(d2Echo * 50.0) * envEcho * r.w * 0.36) * 0.058;
            }
          }
        }

        return swell + mouseEffect + ripples;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / u_resolution.xy;
        float aspect = u_resolution.x / max(u_resolution.y, 1.0);
        vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
        float t = u_time;

        // Compute domain warp ONCE per pixel (huge GPU savings!)
        float wA = fbm(p * 1.15 + vec2(t * 0.14, -t * 0.09));
        float wB = fbm(p * 1.15 + vec2(-t * 0.11 + 3.4, t * 0.12 + 1.8));
        vec2 wp = p + (vec2(wA, wB) - 0.5) * 0.42;

        // Cheap finite-difference normals over analytic swells + ripples
        float eps = 0.012;
        float h  = fastHeight(wp, p, t);
        float hx = fastHeight(wp + vec2(eps, 0.0), p + vec2(eps, 0.0), t);
        float hy = fastHeight(wp + vec2(0.0, eps), p + vec2(0.0, eps), t);

        // Reuse warp values for delicate capillary shimmer (no extra FBM!)
        float fine = (wA - wB) * 0.022;
        h += fine;

        vec3 normal = normalize(vec3((h - hx) / eps * 0.42, (h - hy) / eps * 0.42, 1.0));
        vec3 viewDir = normalize(vec3(0.0, -0.18, 1.0));

        vec3 keyLight  = normalize(vec3(-0.38, 0.56, 0.73));
        vec3 fillLight = normalize(vec3(0.55, -0.25, 0.80));
        vec3 halfKey   = normalize(keyLight + viewDir);
        vec3 halfFill  = normalize(fillLight + viewDir);

        float diff      = clamp(dot(normal, keyLight) * 0.55 + 0.45, 0.0, 1.0);
        float specKey   = pow(max(dot(normal, halfKey), 0.0), 42.0);
        float specBroad = pow(max(dot(normal, halfKey), 0.0), 9.0);
        float specFill  = pow(max(dot(normal, halfFill), 0.0), 26.0);
        float fresnel   = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);

        // Fast luminous caustic shimmer derived from warped wave interference
        float cWave = abs(sin((wp.x * 4.2 + normal.x * 2.1) + t * 0.42) * cos((wp.y * 4.0 + normal.y * 2.1) - t * 0.36));
        float crest = smoothstep(0.01, 0.11, h + length(normal.xy) * 0.14);
        float caustics = pow(1.0 - cWave, 3.0) * (0.35 + crest * 0.85);
        float ringSparkle = smoothstep(0.18, 0.65, length(normal.xy));

        // ─── Light Theme: Nordic Mist & Teal ───
        vec3 lightDeep    = vec3(0.135, 0.365, 0.348);
        vec3 lightMid     = vec3(0.485, 0.655, 0.625);
        vec3 lightShallow = vec3(0.825, 0.880, 0.860);
        vec3 lightSky     = vec3(0.955, 0.968, 0.952);
        vec3 lightSpecCol = vec3(0.985, 0.992, 0.980);

        float depthMixL = smoothstep(-0.12, 0.11, h) * 0.72 + diff * 0.28;
        vec3 lightColor = mix(lightDeep, lightMid, smoothstep(0.0, 0.56, depthMixL));
        lightColor = mix(lightColor, lightShallow, smoothstep(0.48, 1.0, depthMixL));
        lightColor = mix(lightColor, vec3(0.875, 0.915, 0.900), 0.22);
        lightColor = mix(lightColor, lightSky, fresnel * 0.42 + specBroad * 0.18);
        lightColor += vec3(0.86, 0.95, 0.92) * caustics * 0.16;
        lightColor += lightSpecCol * (specKey * 0.52 + specFill * 0.20 + ringSparkle * 0.08);

        // ─── Dark Theme: Deep Forest Fjord & Moonlit Teal ───
        vec3 darkDeep    = vec3(0.032, 0.082, 0.080);
        vec3 darkMid     = vec3(0.082, 0.215, 0.208);
        vec3 darkShallow = vec3(0.185, 0.415, 0.398);
        vec3 darkSky     = vec3(0.480, 0.715, 0.688);
        vec3 darkSpecCol = vec3(0.760, 0.895, 0.875);

        float depthMixD = smoothstep(-0.12, 0.11, h) * 0.74 + diff * 0.26;
        vec3 darkColor = mix(darkDeep, darkMid, smoothstep(0.0, 0.55, depthMixD));
        darkColor = mix(darkColor, darkShallow, smoothstep(0.45, 1.0, depthMixD));
        darkColor = mix(darkColor, darkSky, fresnel * 0.34 + specBroad * 0.12);
        darkColor += vec3(0.32, 0.68, 0.65) * caustics * 0.22;
        darkColor += darkSpecCol * (specKey * 0.46 + specFill * 0.15 + ringSparkle * 0.10);

        vec3 color = mix(lightColor, darkColor, u_theme);
        float vGrad = smoothstep(0.0, 0.9, uv.y);
        color = mix(color * (0.94 + u_theme * 0.02), color * 1.03, vGrad);

        gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
      }
    `;
  }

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

  function bindContextListeners() {
    if (contextListenersBound) return;
    contextListenersBound = true;

    glCanvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      glReady = false;
      hero.classList.add('webgl-fallback');
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }, false);

    glCanvas.addEventListener('webglcontextrestored', () => {
      hero.classList.remove('webgl-fallback');
      initWebGL();
      resizeAll(true);
      startLoop();
    }, false);
  }

  function initWebGL() {
    bindContextListeners();
    try {
      gl = glCanvas.getContext('webgl', {
        alpha: false,
        antialias: false, // Fullscreen quad shader doesn't need MSAA; big mobile win
        depth: false,
        stencil: false,
        powerPreference: mobileTier ? 'default' : 'high-performance',
        preserveDrawingBuffer: false,
      }) || glCanvas.getContext('experimental-webgl');

      if (!gl) {
        hero.classList.add('webgl-fallback');
        return;
      }

      const octaves = mobileTier ? 2 : 3;
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, buildFragmentShader(MAX_RIPPLES, octaves));
      if (!vs || !fs) {
        hero.classList.add('webgl-fallback');
        return;
      }

      if (program) gl.deleteProgram(program);
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.warn('Water program link warning:', gl.getProgramInfoLog(program));
        hero.classList.add('webgl-fallback');
        return;
      }

      gl.useProgram(program);

      if (glBuffer) gl.deleteBuffer(glBuffer);
      glBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer);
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
    } catch (err) {
      console.warn('WebGL initialization failed, using CSS fallback.', err);
      hero.classList.add('webgl-fallback');
    }
  }

  /* ─── Layer 2: Pre-Rendered Sprite Droplets & Surface Rings ────────────── */
  const fxCtx = fxCanvas ? fxCanvas.getContext('2d', { alpha: true }) : null;
  let fxWidth = 1;
  let fxHeight = 1;
  let fxNeedsFinalClear = false;

  const droplets = [];
  const rings = [];

  // Offscreen cached droplet sprites (eliminates per-frame createRadialGradient)
  const SPRITE_SIZE = 40;
  function createDropletSprite(isDark) {
    const off = document.createElement('canvas');
    off.width = SPRITE_SIZE;
    off.height = SPRITE_SIZE;
    const c = off.getContext('2d');
    if (!c) return null;

    const half = SPRITE_SIZE / 2;
    const r = 13;
    const fillRgb = isDark ? '176, 224, 218' : '247, 250, 248';
    const edgeRgb = isDark ? '104, 180, 172' : '40, 127, 120';
    const shadowRgb = isDark ? '8, 22, 21' : '23, 59, 58';

    // Subtle soft shadow
    c.beginPath();
    c.ellipse(half + 1.2, half + 2.4, r * 0.94, r * 0.85, 0, 0, Math.PI * 2);
    c.fillStyle = `rgba(${shadowRgb}, 0.16)`;
    c.fill();

    // Liquid body
    c.beginPath();
    c.ellipse(half, half, r, r * 0.9, 0, 0, Math.PI * 2);
    const grad = c.createRadialGradient(half - 4, half - 4, 1.5, half, half, r * 1.05);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.52, `rgba(${fillRgb}, 0.44)`);
    grad.addColorStop(1, `rgba(${edgeRgb}, 0.56)`);
    c.fillStyle = grad;
    c.fill();

    // Delicate rim
    c.strokeStyle = `rgba(${edgeRgb}, 0.45)`;
    c.lineWidth = 1.2;
    c.stroke();

    // Crisp specular crescent
    c.beginPath();
    c.arc(half - 4.2, half - 4.0, 3.0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.95)';
    c.fill();

    return off;
  }

  const lightSprite = fxCtx ? createDropletSprite(false) : null;
  const darkSprite = fxCtx ? createDropletSprite(true) : null;

  function maxDroplets() {
    return mobileTier ? 16 : 42;
  }

  function maxRings() {
    return mobileTier ? 10 : 22;
  }

  function spawnRing(x, y, maxR, lineWidth, speed, alpha) {
    if (rings.length >= maxRings()) rings.shift();
    rings.push({ x, y, r: 4, maxR, lineWidth, speed, alpha });
  }

  function spawnDroplet(x, y, vx, vy, radius, life) {
    if (droplets.length >= maxDroplets()) droplets.shift();
    droplets.push({ x, y, vx, vy, r: radius, age: 0, life });
  }

  function triggerSplashBurst(x, y, intensity) {
    const count = mobileTier ? Math.round(5 * intensity) : Math.round(9 * intensity);
    spawnRing(x, y, 54 * intensity + 20, 1.35, 76, 0.42);
    spawnRing(x, y, 34 * intensity + 14, 0.9, 50, 0.26);

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (38 + Math.random() * 88) * intensity;
      spawnDroplet(
        x + Math.cos(angle) * 4,
        y + Math.sin(angle) * 4,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - (22 + Math.random() * 28) * intensity,
        1.6 + Math.random() * 2.9,
        0.52 + Math.random() * 0.52
      );
    }
  }

  function updateAndRenderDroplets(dt) {
    if (!fxCtx) return;

    // Skip work completely when there are no live rings or droplets
    if (rings.length === 0 && droplets.length === 0) {
      if (fxNeedsFinalClear) {
        fxCtx.clearRect(0, 0, fxWidth, fxHeight);
        fxNeedsFinalClear = false;
      }
      return;
    }

    fxNeedsFinalClear = true;
    fxCtx.clearRect(0, 0, fxWidth, fxHeight);

    const isDark = themeValue > 0.5;
    const ringRgb = isDark ? '148, 206, 198' : '27, 94, 88';
    const sprite = isDark ? darkSprite : lightSprite;

    // Expanding surface ripple rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.r += ring.speed * dt;
      const progress = ring.r / ring.maxR;
      if (progress >= 1) {
        rings.splice(i, 1);
        continue;
      }
      const alpha = ring.alpha * (1 - progress) * (1 - progress);
      fxCtx.beginPath();
      fxCtx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      fxCtx.strokeStyle = `rgba(${ringRgb}, ${alpha.toFixed(3)})`;
      fxCtx.lineWidth = Math.max(0.5, ring.lineWidth * (1 - progress * 0.55));
      fxCtx.stroke();
    }

    // Fast sprite-stamped translucent water droplets
    const drag = Math.pow(0.28, dt);
    for (let i = droplets.length - 1; i >= 0; i--) {
      const d = droplets[i];
      d.age += dt;
      if (d.age >= d.life) {
        if (d.r > 2.3) {
          spawnRing(d.x, d.y, 14 + d.r * 4.5, 0.8, 34, 0.22);
        }
        droplets.splice(i, 1);
        continue;
      }

      d.vy += 170 * dt;
      d.vx *= drag;
      d.x += d.vx * dt;
      d.y += d.vy * dt;

      const lifeT = d.age / d.life;
      const fadeIn = Math.min(1, lifeT * 5);
      const alpha = fadeIn * (1 - lifeT * lifeT);
      if (alpha <= 0.02) continue;

      const drawSize = d.r * 3.1;
      fxCtx.globalAlpha = alpha;
      if (sprite) {
        fxCtx.drawImage(sprite, d.x - drawSize * 0.5, d.y - drawSize * 0.5, drawSize, drawSize);
      }
    }
    fxCtx.globalAlpha = 1;
  }

  /* ─── Sizing (With Mobile Address-Bar Jitter Guard) ────────────────────── */
  function resizeAll(force) {
    const rect = hero.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width));
    const cssH = Math.max(1, Math.round(rect.height));

    // Ignore minor vertical-only height changes caused by mobile browser UI bars
    if (!force && cssW === lastCssW && Math.abs(cssH - lastCssH) < 120) {
      return;
    }
    lastCssW = cssW;
    lastCssH = cssH;
    mobileTier = isMobileProfile();

    const rawDpr = window.devicePixelRatio || 1;
    const baseScale = mobileTier
      ? Math.min(rawDpr, 1.0) * 0.52
      : Math.min(rawDpr, 1.25) * 0.72;
    const finalScale = Math.max(0.38, baseScale * qualityScalePenalty);

    glWidth = Math.max(1, Math.floor(cssW * finalScale));
    glHeight = Math.max(1, Math.floor(cssH * finalScale));

    glCanvas.width = glWidth;
    glCanvas.height = glHeight;
    if (gl && glReady) {
      gl.viewport(0, 0, glWidth, glHeight);
    }

    if (fxCanvas && fxCtx) {
      const fxDpr = mobileTier ? 1.0 : Math.min(rawDpr, 1.75);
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
    if (!heroVisible || !tabVisible || reducedMotionQuery.matches || !glReady) {
      rafId = null;
      return;
    }

    rafId = requestAnimationFrame(renderFrame);

    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDelta = (timestamp - lastTimestamp) / 1000;

    // Gentle FPS cap on mobile (~30-35fps) to eliminate thermal throttling & jank
    const minStep = mobileTier ? 0.029 : 0.0;
    if (rawDelta < minStep) return;

    // Dynamic quality auto-stepdown if frames are consistently heavy
    if (!mobileTier && rawDelta > 0.036 && rawDelta < 0.2) {
      slowFrameCount++;
      if (slowFrameCount > 18 && qualityScalePenalty > 0.65) {
        qualityScalePenalty = 0.72;
        resizeAll(true);
        slowFrameCount = 0;
      }
    } else if (rawDelta < 0.025) {
      slowFrameCount = Math.max(0, slowFrameCount - 1);
    }

    const dt = Math.min(rawDelta, 0.05);
    lastTimestamp = timestamp;
    simTime += dt;

    // Smoothly interpolate theme value
    if (Math.abs(targetThemeValue - themeValue) > 0.002) {
      themeValue += (targetThemeValue - themeValue) * Math.min(1, dt * 4.5);
    } else {
      themeValue = targetThemeValue;
    }

    // Smooth pointer inertia
    const prevX = pointer.x;
    const prevY = pointer.y;
    pointer.x += (pointer.targetX - pointer.x) * Math.min(1, dt * 7.5);
    pointer.y += (pointer.targetY - pointer.y) * Math.min(1, dt * 7.5);
    pointer.vx = pointer.x - prevX;
    pointer.vy = pointer.y - prevY;

    if (pointer.active && performance.now() - pointer.lastMoveAt > 3400) {
      pointer.active = false;
    }

    // Subtle ambient raindrop ripples
    const ambientInterval = mobileTier ? 2.8 : 1.9;
    if (simTime - lastAmbientRipple > ambientInterval) {
      lastAmbientRipple = simTime;
      const rx = 0.14 + Math.random() * 0.72;
      const ry = 0.16 + Math.random() * 0.68;
      pushRipple(rx, ry, 0.62 + Math.random() * 0.32, glWidth, glHeight);
      if (fxCtx) {
        spawnRing(rx * fxWidth, (1 - ry) * fxHeight, 32 + Math.random() * 24, 0.85, 32, 0.2);
      }
    }

    drawWebGLFrame();
    updateAndRenderDroplets(dt);
  }

  function startLoop() {
    if (reducedMotionQuery.matches) {
      drawWebGLFrame();
      return;
    }
    if (!rafId && heroVisible && tabVisible && glReady) {
      lastTimestamp = 0;
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  /* ─── Pointer & Touch Handlers ─────────────────────────────────────────── */
  function handlePointerMove(clientX, clientY) {
    if (reducedMotionQuery.matches || !heroVisible) return;
    const rect = hero.getBoundingClientRect();
    if (clientY < rect.top - 24 || clientY > rect.bottom + 24) return;

    const fxX = clientX - rect.left;
    const fxY = clientY - rect.top;
    const nx = Math.max(0, Math.min(1, fxX / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, 1 - fxY / Math.max(1, rect.height)));

    pointer.targetX = nx;
    pointer.targetY = ny;
    pointer.active = true;
    pointer.lastMoveAt = performance.now();

    const movedDist = Math.hypot(nx - pointer.lastSpawnX, ny - pointer.lastSpawnY);
    const threshold = mobileTier ? 0.068 : 0.044;
    if (movedDist > threshold) {
      pointer.lastSpawnX = nx;
      pointer.lastSpawnY = ny;
      const strength = Math.min(1.15, 0.48 + movedDist * 4.2);
      pushRipple(nx, ny, strength, glWidth, glHeight);

      if (fxCtx) {
        spawnRing(fxX, fxY, 34 + strength * 20, 0.95, 56, 0.26);
        if (!mobileTier) {
          spawnDroplet(
            fxX + (Math.random() - 0.5) * 12,
            fxY + (Math.random() - 0.5) * 12,
            (Math.random() - 0.5) * 58,
            -24 - Math.random() * 40,
            1.4 + Math.random() * 2.1,
            0.46 + Math.random() * 0.36
          );
        }
      }
    }
  }

  function handlePointerDown(clientX, clientY) {
    if (reducedMotionQuery.matches || !heroVisible) return;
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

    pushRipple(nx, ny, 1.32, glWidth, glHeight);
    if (fxCtx) triggerSplashBurst(fxX, fxY, mobileTier ? 0.8 : 1.0);
  }

  window.addEventListener('pointermove', (e) => {
    handlePointerMove(e.clientX, e.clientY);
  }, { passive: true });

  hero.addEventListener('pointerdown', (e) => {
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

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeAll(false);
      if (reducedMotionQuery.matches) drawWebGLFrame();
    }, 120);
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
  resizeAll(true);

  pushRipple(0.28, 0.56, 0.9, glWidth, glHeight);
  pushRipple(0.72, 0.38, 0.78, glWidth, glHeight);

  if (reducedMotionQuery.matches) {
    simTime = 1.15;
    drawWebGLFrame();
  } else {
    startLoop();
  }
})();
