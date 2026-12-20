
/**
 * VIKRAM ADHITHAN — Interactive Fluid Wave Engine
 * WebGL procedural waves with mouse-reactive displacement.
 * Adaptive dark/light themes.
 */

(function () {
    'use strict';

    const canvas = document.getElementById('particleCanvas');
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
    });

    if (!gl) {
        console.warn('WebGL unavailable. Fluid background disabled.');
        return;
    }

    const vertexShaderSource = `
        attribute vec2 a_position;

        void main() {
            gl_Position = vec4(a_position, 0.0, 1.0);
        }
    `;

    const fragmentShaderSource = `
        precision highp float;

        uniform vec2 u_resolution;
        uniform vec2 u_mouse;
        uniform float u_time;
        uniform float u_light;

        #define PI 3.14159265359

        float wave(vec2 p, float t) {
            float a = sin(p.x * 2.2 + t * 0.65);
            float b = cos(p.y * 2.8 - t * 0.48);
            float c = sin((p.x + p.y) * 1.7 + t * 0.35);
            float d = cos(length(p) * 3.0 - t * 0.55);

            return a * 0.28 + b * 0.24 + c * 0.20 + d * 0.18;
        }

        void main() {
            vec2 uv = gl_FragCoord.xy / u_resolution.xy;

            float aspect = u_resolution.x / u_resolution.y;

            vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

            float t = u_time;

            // Mouse influence
            vec2 mouse = (u_mouse - 0.5) * vec2(aspect, 1.0);
            float mouseDist = length(p - mouse);

            float influence = exp(-mouseDist * 3.2);
            float displacement = influence * 0.22;

            p += normalize(p - mouse + 0.001) * displacement;

            // Layered flowing wave surfaces
            float w1 = wave(p * 1.0, t);
            float w2 = wave(p * 1.65 + vec2(1.4, 0.7), t * 0.8);
            float w3 = wave(p * 2.4 - vec2(0.8, 1.2), t * 0.55);

            float height = w1 * 0.55 + w2 * 0.3 + w3 * 0.15;

            // Smooth mouse ripple
            float ripple = sin(mouseDist * 19.0 - t * 2.2);
            height += ripple * influence * 0.055;

            // Surface lighting
            float light = smoothstep(-0.65, 0.75, height);
            float contour = smoothstep(
                0.91,
                1.0,
                sin(height * 12.0 + t * 0.15) * 0.5 + 0.5
            );

            // Dark palette
            vec3 darkBase = vec3(0.035, 0.035, 0.055);
            vec3 darkViolet = vec3(0.35, 0.20, 0.68);
            vec3 darkCyan = vec3(0.12, 0.48, 0.55);

            // Light palette
            vec3 lightBase = vec3(0.91, 0.89, 0.85);
            vec3 lightViolet = vec3(0.48, 0.36, 0.70);
            vec3 lightCyan = vec3(0.25, 0.53, 0.57);

            vec3 base = mix(darkBase, lightBase, u_light);
            vec3 violet = mix(darkViolet, lightViolet, u_light);
            vec3 cyan = mix(darkCyan, lightCyan, u_light);

            // Blend wave colors
            float blend = smoothstep(-0.7, 0.8, height);

            vec3 color = mix(base, violet, blend * 0.55);
            color = mix(color, cyan, smoothstep(0.45, 1.0, w2) * 0.25);

            // Subtle wave highlights
            color += vec3(contour * 0.055);

            // Mouse glow
            float glow = exp(-mouseDist * 2.8) * 0.12;
            color += mix(violet, cyan, 0.5) * glow;

            // Edge falloff
            float vignette = 1.0 - smoothstep(0.25, 0.85, length(p) * 0.8);
            color = mix(base, color, vignette * 0.9 + 0.1);

            gl_FragColor = vec4(color, 0.94);
        }
    `;

    function createShader(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error(gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }

        return shader;
    }

    const vertexShader = createShader(
        gl.VERTEX_SHADER,
        vertexShaderSource
    );

    const fragmentShader = createShader(
        gl.FRAGMENT_SHADER,
        fragmentShaderSource
    );

    if (!vertexShader || !fragmentShader) return;

    const program = gl.createProgram();

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error(gl.getProgramInfoLog(program));
        return;
    }

    gl.useProgram(program);

    // Full-screen quad
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);

    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([
            -1, -1,
             1, -1,
            -1,  1,
            -1,  1,
             1, -1,
             1,  1
        ]),
        gl.STATIC_DRAW
    );

    const positionLocation = gl.getAttribLocation(
        program,
        'a_position'
    );

    gl.enableVertexAttribArray(positionLocation);

    gl.vertexAttribPointer(
        positionLocation,
        2,
        gl.FLOAT,
        false,
        0,
        0
    );

    const resolutionLocation = gl.getUniformLocation(
        program,
        'u_resolution'
    );

    const mouseLocation = gl.getUniformLocation(
        program,
        'u_mouse'
    );

    const timeLocation = gl.getUniformLocation(
        program,
        'u_time'
    );

    const lightLocation = gl.getUniformLocation(
        program,
        'u_light'
    );

    let width = 0;
    let height = 0;
    let animationId;
    let lastFrame = 0;
    let isVisible = true;

    const mouse = {
        x: 0.5,
        y: 0.5,
        targetX: 0.5,
        targetY: 0.5
    };

    const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    );

    let lightTheme = document.documentElement.getAttribute(
        'data-theme'
    ) === 'light';

    let time = 0;

    function resize() {
        const rect = canvas.getBoundingClientRect();

        const isMobile = window.innerWidth < 768;
        const pixelRatio = Math.min(
            window.devicePixelRatio || 1,
            isMobile ? 1.25 : 1.75
        );

        width = Math.max(1, Math.floor(rect.width * pixelRatio));
        height = Math.max(1, Math.floor(rect.height * pixelRatio));

        canvas.width = width;
        canvas.height = height;

        gl.viewport(0, 0, width, height);

        gl.uniform2f(
            resolutionLocation,
            width,
            height
        );
    }

    function updateTheme() {
        lightTheme = document.documentElement.getAttribute(
            'data-theme'
        ) === 'light';
    }

    function render(timestamp) {
        if (!isVisible) {
            animationId = null;
            return;
        }

        animationId = requestAnimationFrame(render);

        // Limit rendering to approximately 30 FPS on mobile.
        const isMobile = window.innerWidth < 768;
        const frameInterval = isMobile ? 1000 / 30 : 1000 / 60;

        if (timestamp - lastFrame < frameInterval) return;

        const delta = Math.min(
            (timestamp - lastFrame) / 1000,
            0.05
        );

        lastFrame = timestamp;

        if (!reducedMotion.matches) {
            time += delta;
        }

        // Smooth mouse movement
        mouse.x += (mouse.targetX - mouse.x) * 0.045;
        mouse.y += (mouse.targetY - mouse.y) * 0.045;

        gl.uniform1f(timeLocation, time);

        gl.uniform2f(
            mouseLocation,
            mouse.x,
            mouse.y
        );

        gl.uniform1f(
            lightLocation,
            lightTheme ? 1.0 : 0.0
        );

        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function handleMouseMove(event) {
        const rect = canvas.getBoundingClientRect();

        mouse.targetX = (event.clientX - rect.left) / rect.width;
        mouse.targetY = 1.0 - (
            (event.clientY - rect.top) / rect.height
        );
    }

    function handlePointerLeave() {
        mouse.targetX = 0.5;
        mouse.targetY = 0.5;
    }

    // Mouse and touch interaction
    window.addEventListener('pointermove', handleMouseMove, {
        passive: true
    });

    window.addEventListener('pointerleave', handlePointerLeave);

    // Adaptive theme changes
    const themeObserver = new MutationObserver(updateTheme);

    themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
    });

    // Resize handling
    const resizeObserver = new ResizeObserver(resize);

    resizeObserver.observe(canvas.parentElement);

    window.addEventListener('resize', resize);

    // Pause when the hero is not visible
    const visibilityObserver = new IntersectionObserver(entries => {
        isVisible = entries[0].isIntersecting;

        if (isVisible && !animationId) {
            lastFrame = 0;
            animationId = requestAnimationFrame(render);
        }
    });

    visibilityObserver.observe(canvas);

    // Initial render
    resize();

    gl.clearColor(0, 0, 0, 0);

    if (!reducedMotion.matches) {
        animationId = requestAnimationFrame(render);
    } else {
        gl.uniform1f(timeLocation, 0);
        gl.uniform2f(mouseLocation, 0.5, 0.5);
        gl.uniform1f(lightLocation, lightTheme ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

})();
