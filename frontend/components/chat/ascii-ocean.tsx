"use client";

import { useEffect, useRef } from "react";

/**
 * The empty chat is a dive into an ocean of papers. Three sharks, the agent,
 * cruise slowly through it, each in its own quiet colour. Bubbles rise now
 * and then.
 *
 * Drawn with WebGL in two cheap passes, one sample per square cell:
 *   1. A fragment shader turns each shark (tapered capsules laid along a
 *      swimming spine) into a tone and a colour for every cell. Tones are
 *      quantised into a few steady levels, so tiles do not shimmer.
 *   2. A second pass paints each cell as a muted tile with a glyph on it,
 *      over a faint grid. Glyphs are ordered by how dark they really are in
 *      the current font.
 * Sharks steer: they cruise forward at a steady speed, turn gently, keep off
 * the edges and away from the prompt and from each other. Each body follows
 * the trail its head has just swum. Reduced motion draws one still frame.
 */

const CELL = 10;
const FONT = `"Cascadia Mono", "SF Mono", Menlo, Consolas, ui-monospace, monospace`;
const CANDIDATES = " .,:;-=+tx%X80#@";
const GLYPHS = 12;
/** Tone steps. Fewer steps mean fewer tiles changing glyph as a body moves. */
const LEVELS = 6;

const SPINE = 14;
const CAPS_PER_SHARK = SPINE - 1 + 4 + 2 + 2 + 2; // body, wings (two fins each), pelvic fins, tail lobes, eyes
const SHARK_COUNT = 3;
const NC = CAPS_PER_SHARK * SHARK_COUNT;

/** Colour code of a shark body: 11, 12, 13 pick a colour family (see the shader). */
const FAMILY_BASE = 11;

const VERT = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const SCENE = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uGrid;
uniform vec2 uCell;
uniform float uTime;
uniform float uMotion;
uniform vec4 uMask;
uniform vec4 uCapA[${NC}];   // a.xy, b.xy (px)
uniform vec4 uCapB[${NC}];   // width at a, width at b, shade, colour code (0 = unused, 4 = eye)

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// Tapered capsules along each spine. Returns the tone of the nearest one.
float capsules(vec2 px, out float kind){
  float best = 1e5;
  float tone = 0.0;
  kind = 0.0;
  for (int i = 0; i < ${NC}; i++) {
    vec4 B = uCapB[i];
    if (B.w < 0.5) continue;
    vec4 A = uCapA[i];
    vec2 ba = A.zw - A.xy;
    vec2 pa = px - A.xy;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-3), 0.0, 1.0);
    float w = mix(B.x, B.y, h);
    float d = length(pa - ba * h) - w;
    if (d < 0.0 && d < best) {
      best = d;
      float depth = clamp(-d / max(w, 1.0), 0.0, 1.0);

      // Dark core with a darker rim to hold the outline. No grain: it would shimmer as bodies move.
      float t = B.z * (0.34 + 0.3 * pow(depth, 1.5));
      t += 0.14 * (1.0 - smoothstep(0.0, 0.28, depth));

      float k = floor(B.w);
      if (k > 10.5) {
        // Each family has a core colour and a lighter colour on its flanks and fin edges.
        float fam = k - 11.0;
        float core = fam < 0.5 ? 1.0 : (fam < 1.5 ? 2.0 : 3.0);
        float flank = fam < 0.5 ? 3.0 : (fam < 1.5 ? 6.0 : 1.0);
        bool inCore = depth > 0.42;
        k = inCore ? core : flank;
        if (!inCore) t *= 0.78;
      }
      tone = clamp(t, 0.14, 1.0);
      kind = k;
    }
  }
  return tone;
}

void main(){
  vec2 cell = floor(gl_FragCoord.xy);
  float rowTop = uGrid.y - cell.y - 0.5;
  vec2 px = vec2((cell.x + 0.5) * uCell.x, rowTop * uCell.y);

  // Soft calm zone behind the prompt so text stays readable.
  vec2 mc = 0.5 * (uMask.xy + uMask.zw);
  vec2 mh = 0.5 * (uMask.zw - uMask.xy);
  vec2 dd = abs(px - mc) - mh;
  float outside = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0);
  float calm = smoothstep(0.0, 130.0, outside);

  float kind;
  float tone = capsules(px, kind);
  if (tone > 0.0) {
    // Everything stays a little pale, and paler still near the text.
    tone *= 0.88 * mix(0.5, 1.0, calm);
    // Snap to a few steady levels so a tile only changes when it really has to.
    tone = max(floor(tone * ${LEVELS}.0 + 0.5) / ${LEVELS}.0, 1.0 / ${LEVELS}.0);
    gl_FragColor = vec4(tone, kind / 6.0, 0.0, calm);
    return;
  }

  // Bubbles: a few single flecks rising at different speeds.
  float fleck = 0.0;
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float yy = cell.y - floor(uTime * (1.0 + fl * 0.8) * uMotion);
    float sway = floor(sin(cell.y * 0.13 + fl * 2.1 + uTime * 0.4 * uMotion) * 1.6 + 0.5);
    float hh = hash(vec2(cell.x + sway + fl * 41.0, yy + fl * 17.0));
    float thr = 0.9968 + (1.0 - calm) * 0.003;
    if (hh > thr) fleck = max(fleck, 0.25 + 0.1 * fl);
  }
  gl_FragColor = vec4(fleck, 0.0, 0.0, calm);
}
`;

const GLYPH_PASS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex;
uniform sampler2D uAtlas;
uniform vec2 uGrid;
uniform vec2 uCellPx;
uniform vec2 uCanvasPx;
uniform float uGlyphs;
uniform vec3 uInk;
uniform vec3 uTileLight;
uniform vec3 uPal0;
uniform vec3 uPal1;
uniform vec3 uPal2;
uniform vec3 uPal3;
uniform vec3 uPal4;
uniform vec3 uPal5;
uniform vec3 uGlyphHi;   // glyph colour on strong tiles
uniform vec3 uGlyphLo;   // glyph colour on pale tiles

void main(){
  vec2 px = vec2(gl_FragCoord.x, uCanvasPx.y - gl_FragCoord.y);
  vec2 cell = floor(px / uCellPx);
  vec2 local = fract(px / uCellPx);
  vec2 m = mod(px, uCellPx);
  vec2 tuv = vec2((cell.x + 0.5) / uGrid.x, (uGrid.y - cell.y - 0.5) / uGrid.y);
  vec4 s = texture2D(uTex, tuv);
  float tone = s.r;
  float kind = floor(s.g * 6.0 + 0.5);
  float calm = s.a;

  // A faint grid over everything, fading out behind the prompt.
  float line = (m.x < 1.0 || m.y < 1.0) ? 1.0 : 0.0;
  float gridA = line * 0.04 * calm;
  vec4 col = vec4(uInk * gridA, gridA);

  if (tone > 0.04) {
    float idx = floor(tone * (uGlyphs - 1.0) + 0.5);
    idx = kind > 0.5 ? max(idx, 1.0) : 2.0;
    float cov = texture2D(uAtlas, vec2((idx + local.x) / uGlyphs, local.y)).r;

    if (kind > 0.5) {
      vec3 pal = kind < 1.5 ? uPal0 : kind < 2.5 ? uPal1 : kind < 3.5 ? uPal2 : kind < 4.5 ? uPal3 : kind < 5.5 ? uPal4 : uPal5;
      vec3 tile = mix(uTileLight, pal, clamp(tone * 1.3, 0.0, 1.0));
      vec2 inside = step(vec2(1.0), m) * step(m, uCellPx - 1.0);
      float tileA = inside.x * inside.y * 0.9;
      col = vec4(tile * tileA + col.rgb * (1.0 - tileA), tileA + col.a * (1.0 - tileA));
      vec3 gc = tone > 0.5 ? uGlyphHi : uGlyphLo;
      float ga = cov * 0.78;
      col = vec4(gc * ga + col.rgb * (1.0 - ga), ga + col.a * (1.0 - ga));
    } else {
      float ga = cov * 0.45;
      col = vec4(uInk * ga + col.rgb * (1.0 - ga), ga + col.a * (1.0 - ga));
    }
  }
  gl_FragColor = col;
}
`;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function link(gl: WebGLRenderingContext, fragSrc: string) {
  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragSrc);
  const p = gl.createProgram();
  if (!vs || !fs || !p) return null;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(p));
    return null;
  }
  return p;
}

/** Pick GLYPHS characters spread evenly from lightest to darkest in this font. */
function buildAtlas(gl: WebGLRenderingContext, dpr: number) {
  const gw = Math.round(CELL * dpr * 2);
  const gh = gw;
  const fontPx = gh * 0.78;
  const probe = document.createElement("canvas");
  probe.width = gw;
  probe.height = gh;
  const pc = probe.getContext("2d", { willReadFrequently: true });
  const atlas = document.createElement("canvas");
  atlas.width = gw * GLYPHS;
  atlas.height = gh;
  const ac = atlas.getContext("2d");
  if (!pc || !ac) return null;

  pc.font = `${fontPx}px ${FONT}`;
  pc.textAlign = "center";
  pc.textBaseline = "middle";
  const measured = Array.from(CANDIDATES).map((ch) => {
    pc.fillStyle = "#000";
    pc.fillRect(0, 0, gw, gh);
    pc.fillStyle = "#fff";
    pc.fillText(ch, gw / 2, gh / 2 + 1);
    const data = pc.getImageData(0, 0, gw, gh).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i];
    return { ch, sum };
  });
  measured.sort((a, b) => a.sum - b.sum);
  const chosen = Array.from(
    { length: GLYPHS },
    (_, i) => measured[Math.round((i / (GLYPHS - 1)) * (measured.length - 1))].ch,
  );
  chosen[0] = " ";

  ac.fillStyle = "#000";
  ac.fillRect(0, 0, atlas.width, gh);
  ac.fillStyle = "#fff";
  ac.font = `${fontPx}px ${FONT}`;
  ac.textAlign = "center";
  ac.textBaseline = "middle";
  chosen.forEach((ch, i) => ac.fillText(ch, gw * i + gw / 2, gh / 2 + 1));

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

type V3 = [number, number, number];
type Palette = { ink: V3; tile: V3; pal: V3[]; hi: V3; lo: V3 };

// Slate, olive, teal, grey, coral, sand: muted like pigment on paper. Dark theme glows instead.
const LIGHT: Palette = {
  ink: [0.1, 0.11, 0.14],
  tile: [0.91, 0.915, 0.93],
  pal: [[0.27, 0.33, 0.52], [0.4, 0.38, 0.25], [0.16, 0.42, 0.47], [0.3, 0.3, 0.34], [0.82, 0.36, 0.2], [0.72, 0.62, 0.42]],
  hi: [0.97, 0.96, 0.96],
  lo: [0.12, 0.12, 0.17],
};
const DARK: Palette = {
  ink: [0.9, 0.92, 0.97],
  tile: [0.11, 0.115, 0.135],
  pal: [[0.5, 0.57, 0.84], [0.72, 0.68, 0.46], [0.4, 0.76, 0.8], [0.62, 0.62, 0.68], [0.96, 0.53, 0.34], [0.9, 0.84, 0.7]],
  hi: [0.05, 0.06, 0.09],
  lo: [0.88, 0.9, 0.96],
};

type Point = { x: number; y: number };

type Shark = {
  x: number;
  y: number;
  heading: number;
  /** Relative size, where 1 is the biggest. */
  size: number;
  /** Cruising speed in px per second. */
  speed: number;
  /** Colour family, 0 to 2. */
  family: number;
  /** Where the head has been, newest first. The body follows this. */
  trail: Point[];
  /** Offsets the slow wander and the tail beat, so sharks do not move in step. */
  phase: number;
};

/** The roster: biggest first. Each has its own cruise speed and colour. */
const ROSTER = [
  { size: 1, speed: 54, family: 0, at: [0.22, 0.2], heading: 0.2 },
  { size: 0.78, speed: 48, family: 1, at: [0.8, 0.82], heading: Math.PI + 0.3 },
  { size: 0.6, speed: 44, family: 2, at: [0.82, 0.18], heading: Math.PI * 0.8 },
];

/** A sleek shark outline, as a fraction of its length: a long conical snout, widest across the gills, then a clean taper. */
function sharkHalfWidth(s: number) {
  if (s < 0.2) return 0.092 * Math.pow(Math.sin(((s / 0.2) * Math.PI) / 2), 0.9);
  if (s < 0.34) return 0.092 + 0.016 * smooth(0.2, 0.34, s);
  if (s < 0.84) return 0.019 + 0.089 * Math.pow(1 - (s - 0.34) / 0.5, 1.3);
  const k = (s - 0.84) / 0.16;
  return 0.019 * (1 - k) + 0.012 * Math.sin(k * Math.PI) + 0.002;
}

type Props = {
  /** Element the sharks should stay clear of, usually the prompt block. */
  avoidRef?: React.RefObject<HTMLElement | null>;
  className?: string;
};

export function AsciiOcean({ avoidRef, className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sceneProg = link(gl, SCENE);
    const glyphProg = link(gl, GLYPH_PASS);
    const atlas = buildAtlas(gl, dpr);
    if (!sceneProg || !glyphProg || !atlas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const sceneTex = gl.createTexture();
    const fbo = gl.createFramebuffer();

    const loc = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name);
    const S = {
      grid: loc(sceneProg, "uGrid"),
      cell: loc(sceneProg, "uCell"),
      time: loc(sceneProg, "uTime"),
      motion: loc(sceneProg, "uMotion"),
      mask: loc(sceneProg, "uMask"),
      capA: loc(sceneProg, "uCapA"),
      capB: loc(sceneProg, "uCapB"),
    };
    const G = {
      tex: loc(glyphProg, "uTex"),
      atlas: loc(glyphProg, "uAtlas"),
      grid: loc(glyphProg, "uGrid"),
      cellPx: loc(glyphProg, "uCellPx"),
      canvasPx: loc(glyphProg, "uCanvasPx"),
      glyphs: loc(glyphProg, "uGlyphs"),
      ink: loc(glyphProg, "uInk"),
      tile: loc(glyphProg, "uTileLight"),
      pal: [0, 1, 2, 3, 4, 5].map((i) => loc(glyphProg, `uPal${i}`)),
      hi: loc(glyphProg, "uGlyphHi"),
      lo: loc(glyphProg, "uGlyphLo"),
    };

    // The theme lives on the chat wrapper, not on <html>.
    const themeRoot = host.closest("[data-theme]");
    const readPalette = () => (themeRoot?.getAttribute("data-theme") === "dark" ? DARK : LIGHT);

    let width = 0;
    let height = 0;
    let cols = 1;
    let rows = 1;
    let raf = 0;
    let last = 0;
    let clock = 0;
    let palette = readPalette();
    let sharks: Shark[] = [];
    const capA = new Float32Array(NC * 4);
    const capB = new Float32Array(NC * 4);
    let capCount = 0;
    /** The prompt block, in canvas pixels. Sharks steer around it. */
    let avoid: [number, number, number, number] = [-1e4, -1e4, -1e4, -1e4];

    const lengthOf = (sh: Shark) => clamp(Math.min(width, height) * 0.5, 200, 380) * sh.size;

    const seed = () => {
      sharks = ROSTER.map((r, i) => {
        const sh: Shark = {
          x: r.at[0] * width,
          y: r.at[1] * height,
          heading: r.heading,
          size: r.size,
          speed: r.speed,
          family: r.family,
          trail: [],
          phase: i * 2.1,
        };
        // Start with a straight trail behind the head, so the body is already stretched out.
        const L = lengthOf(sh);
        for (let d = 0; d <= L * 1.1; d += 3) {
          sh.trail.push({ x: sh.x - Math.cos(sh.heading) * d, y: sh.y - Math.sin(sh.heading) * d });
        }
        return sh;
      });
    };

    const readAvoid = () => {
      const el = avoidRef?.current;
      if (!el) return;
      const hr = host.getBoundingClientRect();
      const ar = el.getBoundingClientRect();
      avoid = [ar.left - hr.left, ar.top - hr.top, ar.right - hr.left, ar.bottom - hr.top];
    };

    /** One steering step: cruise forward, wander a little, keep clear of edges, the prompt and each other. */
    const step = (dt: number) => {
      const margin = Math.min(width, height) * 0.1;
      const cx = (avoid[0] + avoid[2]) / 2;
      const cy = (avoid[1] + avoid[3]) / 2;
      const hw = (avoid[2] - avoid[0]) / 2 + 90;
      const hh = (avoid[3] - avoid[1]) / 2 + 70;

      for (const sh of sharks) {
        // Desired direction = where it is already going, bent by a slow wander and by anything to avoid.
        const wander = 0.4 * Math.sin(clock * 0.35 + sh.phase);
        let dx = Math.cos(sh.heading + wander);
        let dy = Math.sin(sh.heading + wander);

        const push = (fx: number, fy: number) => {
          dx += fx;
          dy += fy;
        };
        if (sh.x < margin) push((margin - sh.x) / margin * 2.2, 0);
        if (sh.x > width - margin) push(-(sh.x - (width - margin)) / margin * 2.2, 0);
        if (sh.y < margin) push(0, (margin - sh.y) / margin * 2.2);
        if (sh.y > height - margin) push(0, -(sh.y - (height - margin)) / margin * 2.2);

        // The prompt block: lean away from its centre once inside the padded box.
        const nx = (sh.x - cx) / hw;
        const ny = (sh.y - cy) / hh;
        if (Math.abs(nx) < 1 && Math.abs(ny) < 1) {
          const depth = 1 - Math.max(Math.abs(nx), Math.abs(ny));
          const n = Math.hypot(nx, ny) || 1;
          push((nx / n) * (1 + depth * 2.5), (ny / n) * (1 + depth * 2.5));
        }

        for (const other of sharks) {
          if (other === sh) continue;
          const ox = sh.x - other.x;
          const oy = sh.y - other.y;
          const dist = Math.hypot(ox, oy) || 1;
          const reach = (lengthOf(sh) + lengthOf(other)) * 0.55;
          if (dist < reach) push((ox / dist) * (1 - dist / reach) * 2.4, (oy / dist) * (1 - dist / reach) * 2.4);
        }

        // Turn toward it, never faster than a shark can bend.
        const desired = Math.atan2(dy, dx);
        const turn = clamp(angleDiff(desired, sh.heading) * 1.6, -0.55, 0.55);
        sh.heading += turn * dt;
        sh.x += Math.cos(sh.heading) * sh.speed * dt;
        sh.y += Math.sin(sh.heading) * sh.speed * dt;

        const head = sh.trail[0];
        if (!head || Math.hypot(sh.x - head.x, sh.y - head.y) >= 3) {
          sh.trail.unshift({ x: sh.x, y: sh.y });
          if (sh.trail.length > 400) sh.trail.pop();
        }
      }
    };

    /** Writes one tapered capsule into the uniform arrays. */
    const push = (a: Point, b: Point, wa: number, wb: number, shade: number, code: number) => {
      capA.set([a.x, a.y, b.x, b.y], capCount * 4);
      capB.set([wa, wb, shade, code], capCount * 4);
      capCount++;
    };

    /** Spine points from head to tail, one every `seg` pixels along the trail. */
    const spineOf = (sh: Shark, seg: number) => {
      const pts: Point[] = [{ x: sh.x, y: sh.y }];
      let prev = pts[0];
      let acc = 0;
      for (let k = 0; k < sh.trail.length && pts.length < SPINE; k++) {
        const p = sh.trail[k];
        acc += Math.hypot(p.x - prev.x, p.y - prev.y);
        if (acc >= seg) {
          pts.push(p);
          acc = 0;
        }
        prev = p;
      }
      while (pts.length < SPINE) pts.push(pts[pts.length - 1]);
      return pts;
    };

    const dirOf = (pts: Point[], i: number): Point => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const n = Math.hypot(dx, dy) || 1;
      return { x: dx / n, y: dy / n }; // head to tail
    };

    const build = (sh: Shark, still: boolean) => {
      const L = lengthOf(sh);
      const N = SPINE;
      const base = spineOf(sh, L / (N - 1));
      // The tail beats: the sway grows toward the tail.
      const spine = base.map((p, i) => {
        const dir = dirOf(base, i);
        const off = still ? 0 : L * 0.05 * Math.pow(i / (N - 1), 1.3) * Math.sin(clock * 3 - i * 0.5 + sh.phase);
        return { x: p.x - dir.y * off, y: p.y + dir.x * off };
      });
      const wAt = (i: number) => Math.max(sharkHalfWidth(i / (N - 1)) * L, 1.5);
      const code = FAMILY_BASE + sh.family;

      for (let i = 0; i < N - 1; i++) push(spine[i], spine[i + 1], wAt(i), wAt(i + 1), i < 3 ? 1.12 : 1, code);

      const frame = (i: number) => {
        const dir = dirOf(spine, i);
        return { dir, nrm: { x: -dir.y, y: dir.x } };
      };
      // Wings: two slim fins fanned from the body to one tip, swept back.
      for (const side of [1, -1]) {
        const { dir, nrm } = frame(5);
        const tip = {
          x: spine[5].x + nrm.x * side * (wAt(5) + 0.15 * L) + dir.x * 0.13 * L,
          y: spine[5].y + nrm.y * side * (wAt(5) + 0.15 * L) + dir.y * 0.13 * L,
        };
        for (const [root, thick] of [[4, 0.03], [6, 0.024]] as const) {
          const a = { x: spine[root].x + nrm.x * side * wAt(root) * 0.6, y: spine[root].y + nrm.y * side * wAt(root) * 0.6 };
          push(a, tip, thick * L, 0.005 * L, 0.85, code);
        }
      }
      // Pelvic fins: two small ones.
      for (const side of [1, -1]) {
        const { dir, nrm } = frame(8);
        const a = { x: spine[8].x + nrm.x * side * wAt(8) * 0.5, y: spine[8].y + nrm.y * side * wAt(8) * 0.5 };
        const b = { x: a.x + nrm.x * side * 0.06 * L + dir.x * 0.045 * L, y: a.y + nrm.y * side * 0.06 * L + dir.y * 0.045 * L };
        push(a, b, 0.018 * L, 0.003 * L, 0.8, code);
      }
      // Forked tail: a longer upper lobe and a shorter lower one.
      const { dir: td, nrm: tn } = frame(N - 1);
      const tail = spine[N - 1];
      const lobe = (len: number, side: number, wide: number) =>
        push(tail, { x: tail.x + td.x * len * L + tn.x * side * wide * L, y: tail.y + td.y * len * L + tn.y * side * wide * L }, 0.026 * L, 0.003 * L, 0.85, code);
      lobe(0.18, 1, 0.085);
      lobe(0.13, -1, 0.07);
      // Eyes: small dark tiles on either side of the head.
      const { nrm: hn } = frame(2);
      for (const side of [1, -1]) {
        const e = { x: spine[2].x + hn.x * side * wAt(2) * 0.62, y: spine[2].y + hn.y * side * wAt(2) * 0.62 };
        push(e, e, Math.max(5, L * 0.016), Math.max(5, L * 0.016), 2.6, 4);
      }
    };

    const draw = () => {
      if (gl.isContextLost()) return;
      const still = reduced.matches;
      capA.fill(0);
      capB.fill(0);
      capCount = 0;
      sharks.forEach((sh) => build(sh, still));

      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, cols, rows);
      gl.useProgram(sceneProg);
      gl.uniform2f(S.grid, cols, rows);
      gl.uniform2f(S.cell, CELL, CELL);
      gl.uniform1f(S.time, clock);
      gl.uniform1f(S.motion, still ? 0 : 1);
      gl.uniform4f(S.mask, avoid[0], avoid[1], avoid[2], avoid[3]);
      gl.uniform4fv(S.capA, capA);
      gl.uniform4fv(S.capB, capB);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(glyphProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.uniform1i(G.tex, 0);
      gl.uniform1i(G.atlas, 1);
      gl.uniform2f(G.grid, cols, rows);
      gl.uniform2f(G.cellPx, CELL * dpr, CELL * dpr);
      gl.uniform2f(G.canvasPx, canvas.width, canvas.height);
      gl.uniform1f(G.glyphs, GLYPHS);
      gl.uniform3fv(G.ink, palette.ink);
      gl.uniform3fv(G.tile, palette.tile);
      palette.pal.forEach((c, i) => gl.uniform3fv(G.pal[i], c));
      gl.uniform3fv(G.hi, palette.hi);
      gl.uniform3fv(G.lo, palette.lo);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    /** Reduced motion: let the sharks settle for a few seconds, then show one frame. */
    const drawStill = () => {
      readAvoid();
      for (let i = 0; i < 160; i++) {
        clock += 0.05;
        step(0.05);
      }
      draw();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      readAvoid();
      step(dt);
      draw();
    };

    const start = () => {
      cancelAnimationFrame(raf);
      if (reduced.matches) {
        drawStill();
      } else {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      cols = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);

      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      seed();
      if (reduced.matches) drawStill();
    };

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
    };

    // Swap palettes when the chat theme flips.
    const themeObserver = new MutationObserver(() => {
      palette = readPalette();
      if (reduced.matches) draw();
    });
    if (themeRoot) themeObserver.observe(themeRoot, { attributes: true, attributeFilter: ["data-theme"] });

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    canvas.addEventListener("webglcontextlost", onLost);
    reduced.addEventListener("change", start);
    resize();
    start();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      reduced.removeEventListener("change", start);
    };
  }, [avoidRef]);

  return <canvas ref={canvasRef} aria-hidden className={`pointer-events-none absolute inset-0 ${className}`} />;
}
