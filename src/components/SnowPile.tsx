'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSnowSeason } from '@/lib/useSnowSeason';

const COLUMN = 4; // px of rule per column of snow
const DEEPEST = 18; // px
const HEIGHT = 28; // canvas height, matches .snow-pile
const SNOW = '#EEE9DF';
const MOST = 260; // how much one snowball can hold
const GRAVITY = 1900; // px/s²

type Ball = { mass: number; x: number; y: number; vx: number; vy: number; held: boolean };
type Bit = { x: number; y: number; vx: number; vy: number; r: number; life: number };

const radius = (mass: number) => Math.min(19, 3 + Math.sqrt(mass));

/** Snow that settles on the rule it sits above. Moving the mouse through it packs a
 *  snowball onto the cursor; click and flick to throw it. Winter only, mouse only. */
export default function SnowPile() {
  const on = useSnowSeason();
  const pileRef = useRef<HTMLCanvasElement>(null);
  const throwRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const pile = pileRef.current;
    const air = throwRef.current;
    if (!on || !pile || !air) return;
    const pileCtx = pile.getContext('2d')!;
    const airCtx = air.getContext('2d')!;
    let heights = new Float32Array(0);
    let ball: Ball | null = null;
    let bits: Bit[] = [];
    let trail: { x: number; y: number; t: number }[] = [];
    let armed = false; // the button went down while holding a ball
    let frame = 0;
    let last = 0;
    let hintUntil = 0;
    let hinted = false;

    const scale = (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawPile = () => {
      const w = pile.clientWidth;
      pileCtx.clearRect(0, 0, w, HEIGHT);
      pileCtx.fillStyle = SNOW;
      pileCtx.globalAlpha = 0.9;
      pileCtx.beginPath();
      pileCtx.moveTo(0, HEIGHT);
      for (let i = 0; i < heights.length; i++) {
        const x = i * COLUMN + COLUMN / 2;
        const next = heights[Math.min(i + 1, heights.length - 1)];
        pileCtx.quadraticCurveTo(x, HEIGHT - heights[i], x + COLUMN / 2, HEIGHT - (heights[i] + next) / 2);
      }
      pileCtx.lineTo(w, HEIGHT);
      pileCtx.fill();
    };

    const resize = () => {
      const w = pile.clientWidth;
      if (!w) return;
      const next = new Float32Array(Math.ceil(w / COLUMN));
      // A first uneven dusting, so there is something to see on arrival.
      for (let i = 0; i < next.length; i++) next[i] = heights[i] ?? 3 + Math.sin(i / 7) * 1.2 + Math.sin(i / 2.9) * 0.6 + Math.random();
      heights = next;
      scale(pile, pileCtx, w, HEIGHT);
      scale(air, airCtx, window.innerWidth, window.innerHeight);
      drawPile();
    };

    const add = (column: number, amount: number) => {
      if (column >= 0 && column < heights.length) heights[column] = Math.min(DEEPEST, heights[column] + amount);
    };

    // Fresh snow lands in small clumps, then steep sides slump into their neighbours.
    const fall = window.setInterval(() => {
      if (document.hidden || !heights.length) return;
      const clumps = Math.ceil(heights.length / 130);
      for (let n = 0; n < clumps; n++) {
        const at = Math.floor(Math.random() * heights.length);
        for (let d = -3; d <= 3; d++) add(at + d, (1 - Math.abs(d) / 4) * 0.6);
      }
      for (let i = 1; i < heights.length; i++) {
        const slope = heights[i] - heights[i - 1];
        if (Math.abs(slope) > 1.5) { heights[i] -= slope * 0.25; heights[i - 1] += slope * 0.25; }
      }
      drawPile();
    }, 500);

    const splat = (x: number, y: number, mass: number) => {
      for (let n = 0; n < Math.min(28, 8 + mass / 8); n++) {
        const angle = Math.PI + Math.random() * Math.PI;
        const speed = 60 + Math.random() * 260;
        bits.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 1 + Math.random() * 2.5, life: 0.5 + Math.random() * 0.4 });
      }
    };

    const tick = (time: number) => {
      const dt = Math.min(0.033, (time - last) / 1000 || 0.016);
      last = time;
      airCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (ball && !ball.held) {
        const rule = pile.getBoundingClientRect();
        const before = ball.y;
        ball.vy += GRAVITY * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        const r = radius(ball.mass);
        const landed = ball.vy > 0 && before + r <= rule.bottom && ball.y + r >= rule.bottom && ball.x > rule.left && ball.x < rule.right;
        if (landed) {
          const at = Math.floor((ball.x - rule.left) / COLUMN);
          for (let d = -6; d <= 6; d++) add(at + d, (ball.mass / 49) * (1 - Math.abs(d) / 7));
          drawPile();
        }
        if (landed || ball.y + r >= window.innerHeight || ball.x - r <= 0 || ball.x + r >= window.innerWidth) {
          splat(Math.max(r, Math.min(window.innerWidth - r, ball.x)), Math.min(ball.y, window.innerHeight - r), ball.mass);
          ball = null;
        }
      }

      airCtx.fillStyle = SNOW;
      bits = bits.filter((b) => (b.life -= dt) > 0);
      for (const b of bits) {
        b.vy += GRAVITY * 0.6 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        airCtx.globalAlpha = Math.min(1, b.life * 2);
        airCtx.beginPath();
        airCtx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        airCtx.fill();
      }

      airCtx.globalAlpha = 1;
      if (ball) {
        const r = radius(ball.mass);
        const shade = airCtx.createRadialGradient(ball.x - r / 3, ball.y - r / 3, r / 5, ball.x, ball.y, r);
        shade.addColorStop(0, '#FFFFFF');
        shade.addColorStop(1, '#C9D6DC');
        airCtx.fillStyle = shade;
        airCtx.beginPath();
        airCtx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
        airCtx.fill();
        if (ball.held && time < hintUntil) {
          airCtx.fillStyle = SNOW;
          airCtx.font = `12px ${getComputedStyle(document.body).fontFamily}`;
          airCtx.fillText('Click and flick to throw', ball.x + r + 8, ball.y + 4);
        }
      }

      frame = (ball && !ball.held) || bits.length || (ball && time < hintUntil + 50) ? requestAnimationFrame(tick) : 0;
    };
    const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !pile.offsetParent) return;
      const now = performance.now();
      trail = [...trail.filter((p) => now - p.t < 90), { x: e.clientX, y: e.clientY, t: now }];

      const rule = pile.getBoundingClientRect();
      const x = e.clientX - rule.left;
      const at = Math.floor(x / COLUMN);
      const inSnow = x >= 0 && x < rule.width && e.clientY > rule.bottom - (heights[at] ?? 0) - 10 && e.clientY < rule.bottom + 8;
      if (inSnow && (!ball || (ball.held && ball.mass < MOST))) {
        let taken = 0;
        for (let d = -4; d <= 4; d++) {
          const i = at + d;
          if (i < 0 || i >= heights.length) continue;
          const bite = Math.min(heights[i], 3);
          heights[i] -= bite;
          taken += bite;
        }
        if (taken > 0.5) {
          if (!ball) {
            ball = { mass: 0, x: 0, y: 0, vx: 0, vy: 0, held: true };
            if (!hinted) { hinted = true; hintUntil = now + 3500; }
          }
          ball.mass = Math.min(MOST, ball.mass + taken * 0.6);
          drawPile();
        }
      }
      if (ball?.held) {
        // Centred on the pointer; the cursor art is centred on the same point and draws on top.
        ball.x = e.clientX;
        ball.y = e.clientY;
        run();
      }
    };

    const down = (e: MouseEvent) => {
      if (e.button !== 0 || !ball?.held) return;
      armed = true;
      // Stops a flick from selecting text or dragging an image. Clicks on links still work.
      e.preventDefault();
    };

    const release = () => {
      if (!armed || !ball?.held) return;
      armed = false;
      const first = trail[0];
      const end = trail[trail.length - 1];
      const span = first && end ? (end.t - first.t) / 1000 : 0;
      const fresh = end && performance.now() - end.t < 90 && span > 0.008;
      const clamp = (v: number) => Math.max(-2400, Math.min(2400, v));
      ball.held = false;
      ball.vx = fresh ? clamp((end.x - first.x) / span) : 0;
      ball.vy = fresh ? clamp((end.y - first.y) / span) : 0;
      run();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(pile);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('mousedown', down);
    window.addEventListener('mouseup', release);
    window.addEventListener('dragend', release);
    return () => {
      observer.disconnect();
      window.clearInterval(fall);
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('mousedown', down);
      window.removeEventListener('mouseup', release);
      window.removeEventListener('dragend', release);
    };
  }, [on]);

  if (!on) return null;
  return (
    <>
      <canvas ref={pileRef} className="snow-pile" aria-hidden="true" />
      {createPortal(<canvas ref={throwRef} className="snow-throw" aria-hidden="true" />, document.body)}
    </>
  );
}
