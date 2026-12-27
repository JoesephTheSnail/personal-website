'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

const TRAIL = 6;

// Elements a person can click, not read or type into — these keep the
// pointer (triangle) treatment. `input`/`textarea` are deliberately absent:
// they're where you type, so they fall through to the text-caret check
// below instead of being treated as a button.
const POINTER_SELECTOR = 'a, button, [role="button"], select, label, summary';
const EDITABLE_SELECTOR =
  'textarea, [contenteditable="true"], [contenteditable=""], ' +
  'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button])' +
  ':not([type=submit]):not([type=reset]):not([type=file]):not([type=color]):not([type=image])';

export default function CustomCursor() {
  const pathname = usePathname();
  const dotRefs        = useRef<(HTMLDivElement | null)[]>([]);
  const dotIndigoRefs  = useRef<(HTMLDivElement | null)[]>([]);
  const [isFine, setIsFine] = useState(false);

  // The pointer itself is a CSS cursor (globals.css), drawn by the operating system.
  // This component only draws the dots that trail behind it, and listens for the
  // pointer type changing (e.g. a 2-in-1 laptop switching between touch and mouse).
  useEffect(() => {
    const mql = window.matchMedia('(pointer: fine)');
    setIsFine(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setIsFine(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!isFine) return;

    const mouse = { x: 0, y: 0 };
    const cur   = { x: 0, y: 0 };
    const dots: { x: number; y: number }[] = Array.from({ length: TRAIL }, () => ({ x: 0, y: 0 }));
    let rafId: number;
    let _visible = false;
    let _seen    = false;
    let _pointer = false;
    let _hidden  = false;
    let _text    = false;
    // 0 = fg color, 1 = accent, lerps smoothly
    let colorT = 0;
    // 0 = dots shown, 1 = hidden (over text)
    let textT = 0;

    // Reused per move rather than allocated fresh each time.
    const caretDetect: (x: number, y: number) => boolean = (() => {
      const withPosition = document as unknown as {
        caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node } | null;
      };
      const withRange = document as unknown as {
        caretRangeFromPoint?: (x: number, y: number) => Range | null;
      };
      if (typeof withPosition.caretPositionFromPoint === 'function') {
        return (x, y) => {
          const node = withPosition.caretPositionFromPoint!(x, y)?.offsetNode;
          return node?.nodeType === Node.TEXT_NODE && !!node.textContent?.trim();
        };
      }
      if (typeof withRange.caretRangeFromPoint === 'function') {
        return (x, y) => {
          const node = withRange.caretRangeFromPoint!(x, y)?.startContainer;
          return node?.nodeType === Node.TEXT_NODE && !!node.textContent?.trim();
        };
      }
      // Neither API exists (very old browser) — never claim a text cursor.
      return () => false;
    })();

    const onLeave = () => { _visible = false; };
    const onEnter = () => { _visible = true; };

    // Hit-testing (elementFromPoint + caret lookup) forces style/layout, and
    // a high-polling mouse fires mousemove far faster than the screen can
    // paint. Doing it per event meant that while a new page was mounting
    // the handler piled layout work onto an already-busy main thread.
    // The event now only records the position; the hit test runs at
    // most once per frame, from `tick`.
    let _needsHitTest = false;

    const onMove = (e: MouseEvent) => {
      mouse.x  = e.clientX;
      mouse.y  = e.clientY;
      // Start the trail at the pointer instead of flying in from the corner.
      if (!_seen) {
        _seen = true;
        cur.x = mouse.x; cur.y = mouse.y;
        dots.forEach((d) => { d.x = mouse.x; d.y = mouse.y; });
      }
      _visible = true;
      _needsHitTest = true;
    };

    const hitTest = () => {
      _needsHitTest = false;
      const el = document.elementFromPoint(mouse.x, mouse.y);
      _pointer = !!el?.closest(POINTER_SELECTOR);
      _hidden  = !!el?.closest('[data-hide-cursor]') && !_pointer;

      // Text mode never applies over something clickable or explicitly
      // hidden — a link made of text still gets the pointer treatment.
      _text = !_pointer && !_hidden && (
        !!el?.closest(EDITABLE_SELECTOR) || caretDetect(mouse.x, mouse.y)
      );
    };

    const tick = () => {
      if (_needsHitTest) hitTest();

      cur.x += (mouse.x - cur.x) * 0.42;
      cur.y += (mouse.y - cur.y) * 0.42;

      dots[0].x += (cur.x - dots[0].x) * 0.55;
      dots[0].y += (cur.y - dots[0].y) * 0.55;
      for (let i = 1; i < TRAIL; i++) {
        dots[i].x += (dots[i - 1].x - dots[i].x) * 0.45;
        dots[i].y += (dots[i - 1].y - dots[i].y) * 0.45;
      }

      const vis = _visible && !_hidden;

      // Smooth color lerp — slow enough to feel like a fade (~0.06 = ~300ms half-life)
      const colorTarget = _pointer && vis ? 1 : 0;
      colorT += (colorTarget - colorT) * 0.06;

      textT += ((_text && vis ? 1 : 0) - textT) * 0.22;

      // The comet trail is a pointer-personality flourish — it fades out
      // over text rather than trailing behind an I-beam, which
      // would read as decorative noise while reading or typing.
      dotRefs.current.forEach((el, i) => {
        if (!el) return;
        el.style.transform = `translate(${dots[i].x}px, ${dots[i].y}px)`;
        el.style.opacity   = vis ? String(+((1 - i / TRAIL) * 0.13 * (1 - colorT) * (1 - textT)).toFixed(3)) : '0';
      });
      dotIndigoRefs.current.forEach((el, i) => {
        if (!el) return;
        el.style.transform = `translate(${dots[i].x}px, ${dots[i].y}px)`;
        el.style.opacity   = vis ? String(+((1 - i / TRAIL) * 0.13 * colorT * (1 - textT)).toFixed(3)) : '0';
      });

      // Everything has eased onto its target (sub-pixel, sub-0.2% opacity): stop
      // the loop instead of rewriting identical styles 60 times a second while
      // the pointer is still. Any pointer event wakes it again.
      const near = (a: number, b: number, eps: number) => Math.abs(a - b) < eps;
      const settled =
        !_needsHitTest &&
        near(mouse.x, cur.x, 0.05) && near(mouse.y, cur.y, 0.05) &&
        dots.every((d, i) => near(d.x, i === 0 ? cur.x : dots[i - 1].x, 0.05) && near(d.y, i === 0 ? cur.y : dots[i - 1].y, 0.05)) &&
        near(colorT, colorTarget, 0.002) &&
        near(textT, _text && vis ? 1 : 0, 0.002);
      if (settled) {
        running = false;
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    let running = true;
    const wake = () => {
      if (running) return;
      running = true;
      rafId = requestAnimationFrame(tick);
    };
    const onMoveWake  = (e: MouseEvent) => { onMove(e); wake(); };
    const onLeaveWake = () => { onLeave(); wake(); };
    const onEnterWake = () => { onEnter(); wake(); };
    document.addEventListener('mousemove',  onMoveWake);
    document.addEventListener('mouseleave', onLeaveWake);
    document.addEventListener('mouseenter', onEnterWake);
    rafId = requestAnimationFrame(tick);

    return () => {
      document.removeEventListener('mousemove',  onMoveWake);
      document.removeEventListener('mouseleave', onLeaveWake);
      document.removeEventListener('mouseenter', onEnterWake);
      running = true; // block a late wake() from restarting a torn-down loop
      cancelAnimationFrame(rafId);
    };
  }, [isFine]);

  // The trailing-dot animation reads as laggy/"bugged" against a WebGL
  // canvas being drag-orbited — the native cursor's grab/grabbing feedback
  // is what that interaction actually needs, so full-bleed 3D previews opt
  // out the same way they already opt out of the sidebar nav.
  if (!isFine || pathname?.startsWith('/dev-preview') || /^\/projects\/[^/]+\/demo\/?$/.test(pathname ?? '')) return null;

  return (
    <>
      {/* fg-colored dot trail */}
      {Array.from({ length: TRAIL }, (_, i) => {
        const size = Math.max(2, 4.5 - i * 0.5);
        return (
          <div
            key={`dot-fg-${i}`}
            ref={(el) => { dotRefs.current[i] = el; }}
            className="fixed top-0 left-0 pointer-events-none z-[9997]"
            style={{ width: size, height: size, marginLeft: -(size / 2), marginTop: -(size / 2), borderRadius: '50%', background: 'var(--fg)', opacity: 0, willChange: 'transform, opacity' }}
          />
        );
      })}

      {/* accent-colored dot trail */}
      {Array.from({ length: TRAIL }, (_, i) => {
        const size = Math.max(2, 4.5 - i * 0.5);
        return (
          <div
            key={`dot-indigo-${i}`}
            ref={(el) => { dotIndigoRefs.current[i] = el; }}
            className="fixed top-0 left-0 pointer-events-none z-[9997]"
            style={{ width: size, height: size, marginLeft: -(size / 2), marginTop: -(size / 2), borderRadius: '50%', background: 'var(--accent)', opacity: 0, willChange: 'transform, opacity' }}
          />
        );
      })}
    </>
  );
}
