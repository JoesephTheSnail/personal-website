'use client';

import { useSnowSeason } from '@/lib/useSnowSeason';

const FLAKES = 36;
// A fixed scatter (no Math.random), spread evenly by stepping with irrational-like ratios.
const frac = (n: number) => n - Math.floor(n);

/** Very faint falling snow in winter. Each flake is one CSS transform animation, so it runs off
 *  the main thread; it takes no clicks, and reduced motion hides it (see `.snow` in globals.css). */
export default function Snow() {
  const on = useSnowSeason();
  if (!on) return null;

  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: FLAKES }, (_, i) => {
        const size = 2 + frac(i * 0.414) * 2.5;
        const duration = 16 + frac(i * 0.732) * 14;
        return (
          <i
            key={i}
            style={{
              left: `${frac(i * 0.618) * 100}%`,
              width: size,
              height: size,
              opacity: 0.12 + frac(i * 0.303) * 0.2,
              animationDuration: `${duration}s`,
              animationDelay: `${-frac(i * 0.571) * duration}s`,
              ['--drift' as string]: `${Math.round((frac(i * 0.149) - 0.5) * 90)}px`,
            }}
          />
        );
      })}
    </div>
  );
}
