import type { FocusBackground } from '../lib/prefs'

/**
 * A moving scene behind the Focus timer. Pure CSS, so it costs nothing to load,
 * and it holds still when your device asks for reduced motion.
 */
export function FocusScene({ scene }: { scene: Exclude<FocusBackground, 'none'> }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {scene === 'aurora' && (
        <>
          <div className="absolute inset-0 bg-[#141735]" />
          <div className="scene-blob absolute -top-24 -left-20 size-96 rounded-full bg-[#5b3fd6] opacity-60 blur-3xl" />
          <div
            className="scene-blob absolute top-10 -right-24 size-[26rem] rounded-full bg-[#1fb5a3] opacity-45 blur-3xl"
            style={{ animationDelay: '-6s', animationDuration: '22s' }}
          />
          <div
            className="scene-blob absolute -bottom-32 left-1/4 size-[28rem] rounded-full bg-[#d6408f] opacity-35 blur-3xl"
            style={{ animationDelay: '-12s', animationDuration: '26s' }}
          />
        </>
      )}

      {scene === 'rain' && (
        <>
          <div className="absolute inset-0 bg-gradient-to-b from-[#161d28] to-[#2b384b]" />
          {/* City lights, out of focus behind the window. */}
          {[
            ['12%', '70%', '#f5b75b'],
            ['30%', '78%', '#7fb2ff'],
            ['55%', '66%', '#f58b5b'],
            ['72%', '80%', '#f5d75b'],
            ['88%', '70%', '#9f7fff'],
          ].map(([left, top, color]) => (
            <div
              key={left}
              className="absolute size-24 rounded-full opacity-30 blur-2xl"
              style={{ left, top, background: color }}
            />
          ))}
          <div className="scene-rain absolute inset-0 opacity-50" />
          <div className="scene-rain absolute inset-0 opacity-30" style={{ animationDuration: '0.9s', backgroundSize: '160px 260px' }} />
        </>
      )}

      {scene === 'sunset' && (
        <>
          <div className="absolute inset-0 bg-gradient-to-b from-[#ffb36b] via-[#f0727f] to-[#5b3f8f]" />
          <div className="scene-bob absolute left-1/2 bottom-[30%] size-40 -translate-x-1/2 translate-y-1/2 rounded-full bg-[#ffe2a8] opacity-70 shadow-[0_0_120px_40px_rgba(255,214,150,0.4)]" />
          <div className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-b from-[#6b4a9e] to-[#2b2456]" />
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="scene-shimmer absolute left-1/2 h-1 -translate-x-1/2 rounded-full bg-[#ffd9a0]/50"
              style={{ bottom: `${24 - i * 6}%`, width: `${30 - i * 5}%`, animationDelay: `${i * -0.7}s` }}
            />
          ))}
        </>
      )}

      {scene === 'ocean' && (
        <>
          <div className="absolute inset-0 bg-gradient-to-b from-[#8fdcec] via-[#2f86ad] to-[#123f61]" />
          {[
            ['#2b7ea3', '40%', '18s', 0.7],
            ['#1f6890', '28%', '13s', 0.8],
            ['#14506f', '16%', '9s', 0.95],
          ].map(([color, height, duration, opacity]) => (
            <svg
              key={color as string}
              className="scene-wave absolute bottom-0 left-0 w-[200%]"
              style={{ height: height as string, animationDuration: duration as string, opacity: opacity as number }}
              viewBox="0 0 1200 100"
              preserveAspectRatio="none"
            >
              <path
                d="M0 40 Q 75 10 150 40 T 300 40 T 450 40 T 600 40 T 750 40 T 900 40 T 1050 40 T 1200 40 V100 H0 Z"
                fill={color as string}
              />
            </svg>
          ))}
        </>
      )}

      {scene === 'stars' && (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,#41357e,#100d29_70%)]" />
          {Array.from({ length: 60 }, (_, i) => {
            // Spread out evenly without randomness, so it looks the same every time.
            const x = (i * 37.7) % 100
            const y = (i * 61.3) % 100
            const size = 1 + (i % 3)
            return (
              <span
                key={i}
                className="absolute rounded-full bg-white"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  width: size,
                  height: size,
                  opacity: 0.4 + (i % 5) / 10,
                  animation: `twinkle ${3 + (i % 4)}s ease-in-out ${(i % 7) * -0.6}s infinite`,
                }}
              />
            )
          })}
          <div className="scene-shooting absolute top-[15%] left-[10%] h-px w-24 bg-gradient-to-r from-transparent to-white" />
        </>
      )}

      {/* A soft shade so the clock always reads clearly. */}
      <div className="absolute inset-0 bg-black/15" />
    </div>
  )
}
