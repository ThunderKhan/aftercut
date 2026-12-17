"use client";

import { useEffect, useRef } from "react";
import { usePaused } from "./MotionProvider";
import styles from "./footer-shader.module.css";

// Original restrained contact-print light; the supplied Waves code is not used.
const vertexSource = `attribute vec2 aPoint;
void main() { gl_Position = vec4(aPoint, 0.0, 1.0); }`;
const fragmentSource = `precision mediump float;
uniform vec2 uSize;
uniform float uPhase;
void main() {
  vec2 p = gl_FragCoord.xy / uSize;
  // Two soft bands use the action and warm paper colors at low opacity.
  float line = 0.37 + 0.13 * cos(6.2 * p.x - uPhase);
  float bend = 0.11 * sin(9.0 * p.x + uPhase);
  float ribbon = 1.0 - smoothstep(0.01, 0.40, abs(p.y - line - bend));
  float veil = 1.0 - smoothstep(0.0, 0.35, abs(p.y - line + bend - 0.16));
  float amount = (0.105 * ribbon + 0.08 * veil) * (1.0 - smoothstep(0.35, 1.0, p.y));
  vec3 warmth = mix(vec3(236., 78., 2.), vec3(250., 245., 240.), 0.35 + veil * 0.55) / 255.;
  gl_FragColor = vec4(warmth, amount);
}`;

function pipeline(gl: WebGLRenderingContext) {
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const dispose = () => {
    gl.useProgram(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    gl.deleteProgram(program);
    gl.deleteBuffer(buffer);
  };
  if (!vertex || !fragment || !program || !buffer) {
    dispose();
    return null;
  }
  gl.shaderSource(vertex, vertexSource);
  gl.shaderSource(fragment, fragmentSource);
  gl.compileShader(vertex);
  gl.compileShader(fragment);
  if (!gl.getShaderParameter(vertex, gl.COMPILE_STATUS) ||
      !gl.getShaderParameter(fragment, gl.COMPILE_STATUS)) {
    dispose();
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return null;
  }
  const point = gl.getAttribLocation(program, "aPoint");
  const size = gl.getUniformLocation(program, "uSize");
  const phase = gl.getUniformLocation(program, "uPhase");
  if (point < 0 || !size || !phase) {
    dispose();
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
  return { size, phase, dispose };
}

export function FooterShader() {
  const ref = useRef<HTMLCanvasElement>(null);
  const paused = usePaused();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || paused || typeof IntersectionObserver === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const contrast = window.matchMedia("(forced-colors: active)");
    let gl: WebGLRenderingContext | null = null;
    let resources: ReturnType<typeof pipeline> = null;
    let visible = false;
    let unavailable = false;
    let frame = 0;
    let last: number | undefined;
    let elapsed = 0;

    function enabled() {
      return !unavailable && visible && !reduced.matches && !contrast.matches && !document.hidden;
    }

    function sync() {
      if (enabled()) {
        if (!frame) frame = requestAnimationFrame(draw);
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
        last = undefined;
        if (canvas) delete canvas.dataset.ready;
      }
    }

    function draw(now: number) {
      frame = 0;
      if (!canvas || !enabled()) return;
      if (last !== undefined && now - last < 48) {
        sync();
        return;
      }
      if (!resources) {
        try {
          gl = canvas.getContext("webgl", {
            alpha: true,
            antialias: false,
            depth: false,
            stencil: false,
            premultipliedAlpha: false,
            powerPreference: "low-power",
            failIfMajorPerformanceCaveat: true,
          });
          resources = gl ? pipeline(gl) : null;
        } catch {
          resources = null;
        }
        if (!resources) unavailable = true;
      }
      if (!gl || !resources) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(1.25, window.devicePixelRatio || 1, Math.sqrt(500_000 / (width * height)), 2048 / width, 2048 / height);
      const w = Math.max(1, Math.floor(width * scale));
      const h = Math.max(1, Math.floor(height * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (last !== undefined) elapsed += Math.min(100, now - last);
      last = now;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(resources.size, w, h);
      gl.uniform1f(resources.phase, (elapsed % 24_000) / 24_000 * Math.PI * 2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      canvas.dataset.ready = "true";
      sync();
    }

    function contextLost() {
      unavailable = true;
      sync();
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      sync();
    });
    observer.observe(canvas);
    canvas.addEventListener("webglcontextlost", contextLost);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    contrast.addEventListener("change", sync);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", contextLost);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
      contrast.removeEventListener("change", sync);
      resources?.dispose();
      delete canvas.dataset.ready;
      canvas.width = 1;
      canvas.height = 1;
    };
  }, [paused]);

  return <span className={styles.backdrop} aria-hidden="true">
    <canvas ref={ref} width={1} height={1} className={styles.canvas} />
  </span>;
}
