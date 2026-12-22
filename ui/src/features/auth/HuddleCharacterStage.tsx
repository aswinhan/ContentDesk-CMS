import { useEffect, useRef } from 'react'
import { motion, useReducedMotion, useSpring } from 'motion/react'

export interface HuddleCharacterStageProps {
  isEmailFocused?: boolean
  isPasswordActive: boolean
  isPeeking: boolean
  shakeKey: number
  isSuccess: boolean
  showCaption?: boolean
  warmSmile?: boolean
}

const SPRING_GLIDE = {
  duration: 0.32,
  ease: [0.22, 1, 0.36, 1] as const,
}

export function HuddleCharacterStage({
  isEmailFocused = false,
  isPasswordActive,
  isPeeking,
  shakeKey,
  isSuccess,
  showCaption = true,
  warmSmile = false,
}: HuddleCharacterStageProps) {
  const prefersReducedMotion = useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)

  const pupilX = useSpring(0, { stiffness: 260, damping: 24, mass: 0.6 })
  const pupilY = useSpring(0, { stiffness: 260, damping: 24, mass: 0.6 })
  const headTilt = useSpring(0, { stiffness: 180, damping: 22, mass: 0.8 })

  useEffect(() => {
    if (prefersReducedMotion) {
      pupilX.set(0)
      pupilY.set(0)
      headTilt.set(0)
      return
    }

    if (isPasswordActive) {
      pupilX.set(-4.2)
      pupilY.set(-2)
      headTilt.set(-2.5)
      return
    }

    if (isEmailFocused) {
      pupilX.set(3.8)
      pupilY.set(0.5)
      headTilt.set(2)
      return
    }

    pupilX.set(warmSmile ? 2.4 : 0)
    pupilY.set(0)
    headTilt.set(warmSmile ? 1.2 : 0)
  }, [isEmailFocused, isPasswordActive, prefersReducedMotion, pupilX, pupilY, headTilt, warmSmile])

  useEffect(() => {
    if (prefersReducedMotion) return

    const handlePointerMove = (e: PointerEvent) => {
      if (isPasswordActive || isEmailFocused) return
      const rect = stageRef.current?.getBoundingClientRect()
      if (!rect) return

      const centerX = rect.left + rect.width / 2
      const centerY = rect.top + rect.height / 2
      const normX = Math.max(-1, Math.min(1, (e.clientX - centerX) / (window.innerWidth * 0.45)))
      const normY = Math.max(-1, Math.min(1, (e.clientY - centerY) / (window.innerHeight * 0.45)))

      pupilX.set(normX * 3.8)
      pupilY.set(normY * 2.6)
      headTilt.set(normX * 2.2)
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', handlePointerMove)
  }, [isEmailFocused, isPasswordActive, prefersReducedMotion, pupilX, pupilY, headTilt])

  const idleFloat = (delay: number, duration: number) =>
    prefersReducedMotion
      ? {}
      : {
          y: [0, -3, 0],
          transition: {
            duration,
            delay,
            repeat: Infinity,
            ease: 'easeInOut' as const,
          },
        }

  const shakeAnimate =
    shakeKey > 0 && !prefersReducedMotion
      ? { x: [0, -7, 7, -5, 5, -2, 0] }
      : isSuccess && !prefersReducedMotion
        ? { y: [0, -10, 0, -4, 0] }
        : { x: 0, y: 0 }

  const ochrePeeking = isPasswordActive && isPeeking

  return (
    <div
      ref={stageRef}
      data-testid="huddle-character-stage"
      data-averted={isPasswordActive ? 'true' : 'false'}
      data-peeking={ochrePeeking ? 'true' : 'false'}
      className="flex w-full flex-col items-center justify-end gap-3 md:gap-4"
    >
      <motion.div
        key={`stage-motion-${shakeKey}-${isSuccess ? 'ok' : 'idle'}`}
        animate={shakeAnimate}
        transition={{ duration: isSuccess ? 0.48 : 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="flex w-full justify-center"
      >
        <svg
          viewBox="0 0 360 230"
          className="h-auto w-full max-w-[230px] overflow-visible md:max-w-[340px]"
          role="img"
          aria-label="Four geometric characters that look away when typing your password"
        >
          {/* 1. Tall rounded-top Soft Slate block (#64748B) back-left */}
          <motion.g
            style={{
              transformOrigin: '86px 226px',
              rotate: prefersReducedMotion || isPasswordActive ? undefined : headTilt,
            }}
            animate={
              isPasswordActive
                ? { x: -6, rotate: -5 }
                : isSuccess && !prefersReducedMotion
                  ? { y: [0, -8, 0] }
                  : { x: 0, rotate: 0, ...idleFloat(0, 3.8) }
            }
            transition={SPRING_GLIDE}
          >
            <path
              d="M36 226 V72 C36 44.3858 58.3858 22 86 22 C113.614 22 136 44.3858 136 72 V226 Z"
              fill="var(--color-char-slate)"
            />
            <circle cx="72" cy="76" r="8.5" fill="var(--color-on-primary)" />
            <circle cx="100" cy="76" r="8.5" fill="var(--color-on-primary)" />
            <motion.g style={{ x: pupilX, y: pupilY }}>
              <circle cx="74" cy="76" r="4.2" fill="var(--color-secondary)" />
              <circle cx="102" cy="76" r="4.2" fill="var(--color-secondary)" />
            </motion.g>
            <path
              d="M79 94 Q86 100 93 94"
              stroke="var(--color-secondary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          </motion.g>

          {/* 3. Sleek Deep Graphite rounded arch (#262B33) peeking middle */}
          <motion.g
            style={{
              transformOrigin: '196px 226px',
              rotate: prefersReducedMotion || isPasswordActive ? undefined : headTilt,
            }}
            animate={
              isPasswordActive
                ? { x: 5, rotate: 6 }
                : isSuccess && !prefersReducedMotion
                  ? { y: [0, -10, 0] }
                  : { x: 0, rotate: 0, ...idleFloat(0.4, 4.2) }
            }
            transition={SPRING_GLIDE}
          >
            <path
              d="M150 226 V108 C150 82.5949 170.595 62 196 62 C221.405 62 242 82.5949 242 108 V226 Z"
              fill="var(--color-char-graphite)"
            />
            <circle cx="182" cy="108" r="8" fill="var(--color-on-primary)" />
            <circle cx="210" cy="108" r="8" fill="var(--color-on-primary)" />
            <motion.g style={{ x: pupilX, y: pupilY }}>
              <circle cx="184" cy="108" r="4" fill="var(--color-secondary)" />
              <circle cx="212" cy="108" r="4" fill="var(--color-secondary)" />
            </motion.g>
            <line
              x1="190"
              y1="124"
              x2="202"
              y2="124"
              stroke="var(--color-on-primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.85"
            />
          </motion.g>

          {/* 4. Warm Ochre rounded pillar (#EAB308) right — peeks back when Show Password is toggled */}
          <motion.g
            style={{
              transformOrigin: '276px 226px',
              rotate: prefersReducedMotion || isPasswordActive ? undefined : headTilt,
            }}
            animate={
              ochrePeeking
                ? { x: 1, rotate: -2 }
                : isPasswordActive
                  ? { x: 6, rotate: 5 }
                  : isSuccess && !prefersReducedMotion
                    ? { y: [0, -9, 0] }
                    : { x: 0, rotate: 0, ...idleFloat(0.8, 3.6) }
            }
            transition={SPRING_GLIDE}
          >
            <path
              d="M236 226 V114 C236 91.9086 253.909 74 276 74 C298.091 74 316 91.9086 316 114 V226 Z"
              fill="var(--color-char-ochre)"
            />
            <circle cx="264" cy="116" r="7.5" fill="var(--color-on-primary)" />
            <circle cx="288" cy="116" r="7.5" fill="var(--color-on-primary)" />
            <motion.g
              style={ochrePeeking ? undefined : { x: pupilX, y: pupilY }}
              animate={ochrePeeking ? { x: 3.2, y: 0.4 } : undefined}
              transition={SPRING_GLIDE}
            >
              <circle cx="266" cy="116" r="3.8" fill="var(--color-secondary)" />
              <circle cx="290" cy="116" r="3.8" fill="var(--color-secondary)" />
            </motion.g>
            <path
              d="M270 132 Q276 138 282 132"
              stroke="var(--color-secondary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          </motion.g>

          {/* 2. Wide friendly Warm ABB Coral-Red semi-circle (#E53945) front-left */}
          <motion.g
            style={{
              transformOrigin: '118px 226px',
              rotate: prefersReducedMotion || isPasswordActive ? undefined : headTilt,
            }}
            animate={
              isPasswordActive
                ? { x: -4, rotate: -3 }
                : isSuccess && !prefersReducedMotion
                  ? { y: [0, -7, 0] }
                  : { x: 0, rotate: 0, ...idleFloat(0.2, 4.0) }
            }
            transition={SPRING_GLIDE}
          >
            <path
              d="M16 226 C16 169.667 61.667 124 118 124 C174.333 124 220 169.667 220 226 Z"
              fill="var(--color-char-coral)"
            />
            <circle cx="96" cy="172" r="9" fill="var(--color-on-primary)" />
            <circle cx="136" cy="172" r="9" fill="var(--color-on-primary)" />
            <motion.g style={{ x: pupilX, y: pupilY }}>
              <circle cx="98" cy="172" r="4.5" fill="var(--color-secondary)" />
              <circle cx="138" cy="172" r="4.5" fill="var(--color-secondary)" />
            </motion.g>
            <path
              d="M108 192 Q116 200 124 192"
              stroke="var(--color-secondary)"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
          </motion.g>
        </svg>
      </motion.div>

      {showCaption && (
        <p className="max-w-[290px] text-center text-[13px] leading-[1.45] text-text-secondary">
          Characters look away automatically when typing your password.
        </p>
      )}
    </div>
  )
}
