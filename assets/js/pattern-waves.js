import { Renderer, Program, Mesh, Triangle, RenderTarget, Texture } from 'https://cdn.jsdelivr.net/npm/ogl@1.0.11/+esm';

const QUAD_VERT = `#version 300 es
    in vec2 position;
    void main() {
        gl_Position = vec4(position, 0.0, 1.0);
    }
`;

const RIPPLE_FRAG = `#version 300 es
    precision highp float;
    uniform sampler2D uPrev;
    uniform vec2 uTexel;
    uniform vec2 uViewport;
    uniform vec2 uPtrPrev;
    uniform vec2 uPtrCurr;
    uniform float uRadius;
    uniform float uPulse;
    out vec4 fragColor;

    void main() {
        vec2 uv = gl_FragCoord.xy * uTexel;
        vec2 cur = texture(uPrev, uv).rg;
        float n = texture(uPrev, uv + vec2(0.0, uTexel.y)).r;
        float s = texture(uPrev, uv - vec2(0.0, uTexel.y)).r;
        float e = texture(uPrev, uv + vec2(uTexel.x, 0.0)).r;
        float w = texture(uPrev, uv - vec2(uTexel.x, 0.0)).r;
        float nextH = ((n + s + e + w) * 0.5 - cur.g) * 0.974;

        vec2 px = uv * uViewport;
        vec2 seg = uPtrCurr - uPtrPrev;
        float lenSq = max(dot(seg, seg), 1e-4);
        float proj = clamp(dot(px - uPtrPrev, seg) / lenSq, 0.0, 1.0);
        float dist = length(px - (uPtrPrev + seg * proj)) / max(uRadius, 1.0);
        nextH -= uPulse * exp(-dist * dist * 2.2);

        fragColor = vec4(nextH, cur.r, 0.0, 1.0);
    }
`;

const WAVE_FIELD_FRAG = `#version 300 es
    precision highp float;
    uniform vec2 uViewport;
    uniform float uDpr;
    uniform vec2 uGridOrigin;
    uniform vec2 uCellSize;
    uniform float uTime;
    uniform float uScale;
    uniform vec2 uDir;
    uniform float uDepth;
    uniform vec3 uLightDir;
    uniform float uShine;
    uniform float uContrast;
    uniform float uOpacity;
    uniform float uFadeSpan;
    uniform float uIntro;
    uniform sampler2D uRippleMap;
    uniform float uRippleMix;
    out vec4 fragColor;

    float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
    }

    float valueNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        float a = hash31(i);
        float b = hash31(i + vec3(1.0, 0.0, 0.0));
        float c = hash31(i + vec3(0.0, 1.0, 0.0));
        float d = hash31(i + vec3(1.0, 1.0, 0.0));
        float e = hash31(i + vec3(0.0, 0.0, 1.0));
        float g = hash31(i + vec3(1.0, 0.0, 1.0));
        float h = hash31(i + vec3(0.0, 1.0, 1.0));
        float k = hash31(i + vec3(1.0, 1.0, 1.0));
        return mix(
            mix(mix(a, b, u.x), mix(c, d, u.x), u.y),
            mix(mix(e, g, u.x), mix(h, k, u.x), u.y),
            u.z
        ) * 2.0 - 1.0;
    }

    float silkHeight(vec2 css) {
        vec2 p = (css - 0.5 * uViewport) / uScale;
        vec2 ortho = vec2(-uDir.y, uDir.x);
        float along = dot(p, uDir);
        float across = dot(p, ortho);
        float warp = valueNoise(vec3(across * 0.9, along * 0.35, uTime * 0.06)) * 1.65 + 0.35 * sin(across * 1.7 + uTime * 0.22);
        float phase = along * 5.4 + warp - uTime * 0.48;
        float envelope = 0.62 + 0.38 * valueNoise(vec3(along * 0.5 + 2.5, across * 0.45, uTime * 0.04));
        float wave = (sin(phase) + 0.32 * sin(2.0 * phase + 1.2) + 0.16 * sin(phase * 2.4 + 2.0)) * envelope;
        float h = wave * uIntro;
        if (uRippleMix > 0.0) {
            h += texture(uRippleMap, css / uViewport).r * uRippleMix;
        }
        return h;
    }

    void main() {
        vec2 cell = floor(gl_FragCoord.xy);
        vec2 pxCenter = uGridOrigin + (cell + 0.5) * uCellSize;
        vec2 css = pxCenter / uDpr;
        vec2 uv = css / uViewport;

        float stepPx = max(uCellSize.y / uDpr, 4.0);
        float h = silkHeight(css);
        float dx = (silkHeight(css + vec2(stepPx, 0.0)) - silkHeight(css - vec2(stepPx, 0.0))) / (2.0 * stepPx);
        float dy = (silkHeight(css + vec2(0.0, stepPx)) - silkHeight(css - vec2(0.0, stepPx))) / (2.0 * stepPx);

        vec2 slope = vec2(dx, dy) * uScale * uDepth * 0.38;
        vec3 normal = normalize(vec3(-slope, 1.0));
        float diff = clamp(dot(normal, uLightDir), 0.0, 1.0);
        vec3 halfVec = normalize(uLightDir + vec3(0.0, 0.0, 1.0));
        float spec = pow(clamp(dot(normal, halfVec), 0.0, 1.0), 140.0) * uShine * 1.1;

        float shade = clamp(diff * (0.72 + 0.28 * clamp(h * 0.5 + 0.5, 0.0, 1.0)) * 0.8 + spec, 0.0, 1.0);
        shade = clamp((shade - 0.42) * uContrast + 0.42, 0.0, 1.0);

        float dotLevel = pow(shade, 2.15);
        float highlight = clamp(spec * 1.5, 0.0, 1.0);
        vec2 centered = uv * 2.0 - 1.0;
        float edgeFade = 1.0 - smoothstep(1.0 - uFadeSpan, 1.18, length(centered));

        float radial = length(css - 0.5 * uViewport) / max(0.5 * length(uViewport), 1.0);
        float introMask = smoothstep(radial - 0.06, radial + 0.3, uIntro * 1.35);
        float alpha = uOpacity * edgeFade * introMask * (0.18 + 0.82 * dotLevel);
        float lift = clamp(h * uDepth * 0.4, -0.45, 0.45);

        fragColor = vec4(dotLevel, alpha, highlight, lift + 0.5);
    }
`;

const HALFTONE_FRAG = `#version 300 es
    precision highp float;
    uniform sampler2D uFieldTex;
    uniform vec2 uGridOrigin;
    uniform vec2 uCellSize;
    uniform vec2 uGridDims;
    uniform float uMarkRatio;
    uniform vec3 uBaseColor;
    uniform vec3 uHighlightColor;
    out vec4 fragColor;

    void main() {
        vec2 rel = gl_FragCoord.xy - uGridOrigin;
        float col = floor(rel.x / uCellSize.x);
        float row = floor(rel.y / uCellSize.y);
        vec4 outCol = vec4(0.0);

        if (col >= 0.0 && col < uGridDims.x) {
            float span = uCellSize.y * uMarkRatio;
            for (int k = -1; k <= 1; k++) {
                float r = row + float(k);
                if (r < 0.0 || r >= uGridDims.y) continue;
                vec4 sampleData = texelFetch(uFieldTex, ivec2(int(col), int(r)), 0);
                if (sampleData.g < 0.002) continue;

                vec2 dotCenter = (vec2(col, r) + 0.5) * uCellSize + vec2(0.0, (sampleData.a - 0.5) * uCellSize.y);
                float radius = 0.5 * span * max(sqrt(sampleData.r), 0.14);
                float coverage = clamp(0.5 - (length(rel - dotCenter) - radius), 0.0, 1.0);
                float a = coverage * sampleData.g;
                if (a > outCol.a) {
                    vec3 rgb = mix(uBaseColor, uHighlightColor, sampleData.b);
                    outCol = vec4(rgb * a, a);
                }
            }
        }
        fragColor = outCol;
    }
`;

/** Mounts an interactive OGL WebGL2 halftone wave canvas inside `container`. */
export function mountPatternWaves(container, opts = {}) {
    if (!container) return;

    const config = {
        spacing: 9,
        markSize: 0.92,
        depth: 0.95,
        shine: 0.85,
        contrast: 1.25,
        speed: 0.35,
        scale: 520,
        directionDeg: 20,
        opacity: 0.8,
        fadeSpan: 0.55,
        color: [201 / 255, 244 / 255, 1 / 255],
        highlight: [236 / 255, 1, 145 / 255],
        cursorRadius: 55,
        cursorStrength: 0.65,
        ...opts
    };

    const renderer = new Renderer({ alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    const gl = renderer.gl;
    if (!renderer.isWebgl2) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return;
    }

    gl.clearColor(0, 0, 0, 0);
    const canvas = gl.canvas;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const geometry = new Triangle(gl);
    const blankTex = new Texture(gl);
    const hasFloatFbo = !!gl.getExtension('EXT_color_buffer_float');

    const makeFieldTarget = (w, h) =>
        new RenderTarget(gl, { width: w, height: h, depth: false, minFilter: gl.NEAREST, magFilter: gl.NEAREST });

    const makeRippleTarget = (w, h) =>
        new RenderTarget(gl, {
            width: w,
            height: h,
            depth: false,
            type: gl.HALF_FLOAT,
            format: gl.RGBA,
            internalFormat: gl.RGBA16F,
            minFilter: gl.LINEAR,
            magFilter: gl.LINEAR
        });

    const dropTarget = target => {
        gl.deleteFramebuffer(target.buffer);
        gl.deleteTexture(target.texture.texture);
    };

    let fieldTarget = makeFieldTarget(1, 1);
    let ripplePair = null;
    let rippleLive = false;
    let rippleUntil = 0;
    let rippleStepAcc = 0;

    const rippleUniforms = {
        uPrev: { value: blankTex },
        uTexel: { value: [1, 1] },
        uViewport: { value: [1, 1] },
        uPtrPrev: { value: [0, 0] },
        uPtrCurr: { value: [0, 0] },
        uRadius: { value: config.cursorRadius },
        uPulse: { value: 0 }
    };

    const rippleMesh = new Mesh(gl, {
        geometry,
        program: new Program(gl, {
            vertex: QUAD_VERT,
            fragment: RIPPLE_FRAG,
            uniforms: rippleUniforms,
            depthTest: false,
            depthWrite: false
        })
    });

    const radDir = (config.directionDeg * Math.PI) / 180;
    const radLight = ((config.directionDeg + 180) * Math.PI) / 180;

    const fieldUniforms = {
        uViewport: { value: [1, 1] },
        uDpr: { value: 1 },
        uGridOrigin: { value: [0, 0] },
        uCellSize: { value: [1, 1] },
        uTime: { value: 0 },
        uScale: { value: config.scale },
        uDir: { value: [Math.cos(radDir), Math.sin(radDir)] },
        uDepth: { value: config.depth },
        uLightDir: { value: [Math.cos(radLight) * 0.78, Math.sin(radLight) * 0.78, 0.62] },
        uShine: { value: config.shine },
        uContrast: { value: config.contrast },
        uOpacity: { value: config.opacity },
        uFadeSpan: { value: config.fadeSpan },
        uIntro: { value: 0 },
        uRippleMap: { value: blankTex },
        uRippleMix: { value: 0 }
    };

    const fieldMesh = new Mesh(gl, {
        geometry,
        program: new Program(gl, {
            vertex: QUAD_VERT,
            fragment: WAVE_FIELD_FRAG,
            uniforms: fieldUniforms,
            depthTest: false,
            depthWrite: false
        })
    });

    const markUniforms = {
        uFieldTex: { value: fieldTarget.texture },
        uGridOrigin: { value: [0, 0] },
        uCellSize: { value: [1, 1] },
        uGridDims: { value: [1, 1] },
        uMarkRatio: { value: config.markSize },
        uBaseColor: { value: config.color },
        uHighlightColor: { value: config.highlight }
    };

    const markMesh = new Mesh(gl, {
        geometry,
        program: new Program(gl, {
            vertex: QUAD_VERT,
            fragment: HALFTONE_FRAG,
            uniforms: markUniforms,
            depthTest: false,
            depthWrite: false
        })
    });

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, inside: false, synced: false, burst: 0 };

    let viewW = 1;
    let viewH = 1;
    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let introProgress = reducedMotion ? 1 : 0;
    let isVisible = true;
    let isAlive = true;

    const syncSize = () => {
        viewW = Math.max(1, container.clientWidth);
        viewH = Math.max(1, container.clientHeight);
        renderer.dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.5e6 / (viewW * viewH)));
        renderer.setSize(viewW, viewH);

        if (hasFloatFbo) {
            const rw = Math.min(512, Math.max(4, Math.ceil(viewW / 8)));
            const rh = Math.min(512, Math.max(4, Math.ceil(viewH / 8)));
            if (!ripplePair || ripplePair.w !== rw || ripplePair.h !== rh) {
                if (ripplePair) {
                    dropTarget(ripplePair.read);
                    dropTarget(ripplePair.write);
                }
                ripplePair = { w: rw, h: rh, read: makeRippleTarget(rw, rh), write: makeRippleTarget(rw, rh) };
                rippleLive = false;
            }
        }
    };

    const clearRipples = () => {
        if (!ripplePair) return;
        [ripplePair.read, ripplePair.write].forEach(t => {
            renderer.bindFramebuffer(t);
            gl.viewport(0, 0, t.width, t.height);
            gl.clear(gl.COLOR_BUFFER_BIT);
        });
        renderer.bindFramebuffer();
    };

    const renderFrame = now => {
        rafId = 0;
        if (!isAlive || !isVisible) return;

        const dt = Math.min(0.05, Math.max(1 / 240, (now - lastTs) / 1000));
        lastTs = now;

        if (!reducedMotion) {
            elapsed += dt * config.speed;
            introProgress = Math.min(1, introProgress + dt / 1.8);
        }

        if (ripplePair && !reducedMotion && (pointer.inside || pointer.burst > 0)) {
            if (pointer.inside && !pointer.synced) {
                pointer.lastX = pointer.x;
                pointer.lastY = pointer.y;
                pointer.synced = true;
            }
            rippleUntil = now + 4500;
        }

        const runRipple = !!ripplePair && !reducedMotion && now < rippleUntil;
        if (runRipple) {
            rippleStepAcc = Math.min(rippleStepAcc + dt * 60, 4);
            const moved = Math.hypot(pointer.x - pointer.lastX, pointer.y - pointer.lastY);
            let pulse = (pointer.inside ? Math.min(moved / 14, 1) * 0.35 * config.cursorStrength : 0) + pointer.burst * config.cursorStrength;
            pointer.burst = 0;

            rippleUniforms.uTexel.value = [1 / ripplePair.w, 1 / ripplePair.h];
            rippleUniforms.uViewport.value = [viewW, viewH];
            rippleUniforms.uPtrPrev.value = [pointer.lastX, viewH - pointer.lastY];
            rippleUniforms.uPtrCurr.value = [pointer.x, viewH - pointer.y];

            while (rippleStepAcc >= 1) {
                rippleStepAcc -= 1;
                rippleUniforms.uPrev.value = ripplePair.read.texture;
                rippleUniforms.uPulse.value = pulse;
                renderer.render({ scene: rippleMesh, target: ripplePair.write, clear: false });
                const tmp = ripplePair.read;
                ripplePair.read = ripplePair.write;
                ripplePair.write = tmp;
                pulse = 0;
            }
            pointer.lastX = pointer.x;
            pointer.lastY = pointer.y;
            rippleLive = true;
        } else if (rippleLive) {
            clearRipples();
            rippleLive = false;
        }

        const canvasW = gl.canvas.width;
        const canvasH = gl.canvas.height;
        const dpr = canvasW / viewW;
        const pitch = Math.max(4, Math.round(config.spacing * dpr));
        const cols = Math.min(4096, Math.ceil(canvasW / pitch) + 1);
        const rows = Math.min(4096, Math.ceil(canvasH / pitch) + 2);
        const origin = [Math.floor((canvasW - cols * pitch) / 2), Math.floor((canvasH - rows * pitch) / 2)];

        if (fieldTarget.width !== cols || fieldTarget.height !== rows) {
            dropTarget(fieldTarget);
            fieldTarget = makeFieldTarget(cols, rows);
            markUniforms.uFieldTex.value = fieldTarget.texture;
        }

        fieldUniforms.uViewport.value = [viewW, viewH];
        fieldUniforms.uDpr.value = dpr;
        fieldUniforms.uGridOrigin.value = origin;
        fieldUniforms.uCellSize.value = [pitch, pitch];
        fieldUniforms.uTime.value = elapsed;
        fieldUniforms.uIntro.value = 1 - Math.pow(1 - introProgress, 3);
        fieldUniforms.uRippleMap.value = ripplePair && rippleLive ? ripplePair.read.texture : blankTex;
        fieldUniforms.uRippleMix.value = rippleLive ? 0.32 : 0;
        renderer.render({ scene: fieldMesh, target: fieldTarget });

        markUniforms.uGridOrigin.value = origin;
        markUniforms.uCellSize.value = [pitch, pitch];
        markUniforms.uGridDims.value = [cols, rows];
        renderer.render({ scene: markMesh });

        if (!reducedMotion || runRipple) {
            rafId = requestAnimationFrame(renderFrame);
        }
    };

    const kick = () => {
        if (!rafId && isVisible && isAlive) {
            lastTs = performance.now();
            rafId = requestAnimationFrame(renderFrame);
        }
    };

    const updatePointer = (e, burst = 0) => {
        const rect = container.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
        if (inside !== pointer.inside) pointer.synced = false;
        pointer.x = x;
        pointer.y = y;
        pointer.inside = inside;
        if (inside && burst) pointer.burst = burst;
        if (inside) kick();
    };

    const onPointerMove = e => updatePointer(e);
    const onPointerDown = e => updatePointer(e, 1.1);
    const onPointerLeave = () => {
        pointer.inside = false;
        pointer.synced = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('blur', onPointerLeave);

    const resizeObserver = new ResizeObserver(() => {
        syncSize();
        kick();
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) kick();
    });
    intersectionObserver.observe(container);

    syncSize();
    kick();

    window.addEventListener('pagehide', () => {
        isAlive = false;
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        intersectionObserver.disconnect();
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('blur', onPointerLeave);
        if (ripplePair) {
            dropTarget(ripplePair.read);
            dropTarget(ripplePair.write);
        }
        dropTarget(fieldTarget);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    }, { once: true });
}

const initDefaultMount = () => {
    const target = document.getElementById('hero-pattern-waves');
    if (target) mountPatternWaves(target);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDefaultMount);
} else {
    initDefaultMount();
}
