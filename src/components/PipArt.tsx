import clsx from 'clsx'
import type { ReactNode, Ref } from 'react'

/**
 * Pip, Doable's mascot: a small round bird. This is the drawing, used wherever Pip shows up
 * (on each page, the welcome, the tour, empty pages, breaks). The app icon in public/logo.svg is drawn to match.
 */

export type PipPose = 'idle' | 'sleep' | 'happy' | 'wave'

const PIP_COLORS = {
  body: '#f6b94f',
  outline: '#e39a32',
  belly: '#fde7b8',
  wing: '#e8a23c',
  beak: '#e8743b',
  cheek: '#f4a3a0',
  eye: '#2b2622',
}

const fill = { transformBox: 'fill-box', transformOrigin: 'center' } as const

export function PipArt({
  pose = 'idle',
  size = 60,
  className,
  svgRef,
  birdRef,
  pupilsRef,
  breathe = false,
  feet = true,
  children,
}: {
  pose?: PipPose
  /** Width in pixels. */
  size?: number
  className?: string
  svgRef?: Ref<SVGSVGElement>
  /** The whole bird, e.g. for hops. */
  birdRef?: Ref<SVGGElement>
  /** The eye's shine, which can be moved to look around. */
  pupilsRef?: Ref<SVGGElement>
  breathe?: boolean
  feet?: boolean
  /** Extra drawing on top, like a heart or "z"s. */
  children?: ReactNode
}) {
  const c = PIP_COLORS
  const wingUp = pose === 'wave' || pose === 'happy'
  return (
    <svg
      ref={svgRef}
      width={size}
      height={(size * 50) / 52}
      viewBox="0 0 52 50"
      aria-hidden
      className={clsx('overflow-visible', className)}
    >
      <g ref={birdRef} style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}>
        <g
          className={breathe ? (pose === 'sleep' ? 'pip-sleep' : 'pip-breathe') : undefined}
          style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
        >
          <path d="M8 31c-5-1-7-5-6-8 3 2 6 3 9 3z" fill={c.outline} />
          <ellipse cx="26" cy="30" rx="17" ry="15" fill={c.body} stroke={c.outline} strokeWidth="0.8" />
          <ellipse cx="29" cy="35" rx="10" ry="8.5" fill={c.belly} />
          {/* Wing: raised to wave or cheer, folded otherwise. */}
          <g
            className={pose === 'wave' ? 'pip-wave' : undefined}
            style={{
              transformBox: 'view-box',
              transformOrigin: '22px 27px',
              transform: wingUp && pose !== 'wave' ? 'rotate(-40deg)' : undefined,
            }}
          >
            <path d="M13 29c2-6 9-7 12-3-1 6-7 9-12 3z" fill={c.wing} />
          </g>
          <path d="M27 15c-1-4 1-6 3-6-1 2 0 4 1 5z" fill={c.outline} />
          <ellipse cx="36" cy="30" rx="3" ry="2" fill={c.cheek} opacity="0.75" />
          <path d="M40 24.5l6 2.3-6 2.4z" fill={c.beak} />

          {pose === 'sleep' ? (
            <path d="M31 25c1.3 1.4 3.7 1.4 5 0" stroke={c.eye} strokeWidth="1.6" fill="none" strokeLinecap="round" />
          ) : pose === 'happy' ? (
            <path d="M31 25.5c1.3-2 3.7-2 5 0" stroke={c.eye} strokeWidth="1.7" fill="none" strokeLinecap="round" />
          ) : (
            <g className="pip-blink" style={fill}>
              <circle cx="34" cy="24" r="3.2" fill={c.eye} />
              <g ref={pupilsRef} style={{ transition: 'transform 120ms ease-out' }}>
                <circle cx="35" cy="23" r="1.1" fill="#fff" />
              </g>
            </g>
          )}
        </g>
        {feet && <path d="M22 44v4M30 44v4" stroke={c.beak} strokeWidth="1.8" strokeLinecap="round" />}
      </g>
      {children}
    </svg>
  )
}
