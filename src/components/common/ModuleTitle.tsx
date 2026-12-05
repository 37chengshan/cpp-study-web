import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { prefersReducedMotion, subscribeToMotionPreference } from '../../utils/motion';
import { useNavDirection } from '../../utils/navDirection';

export type ModuleTitleVariant =
  | 'overview'
  | 'labs'
  | 'quiz'
  | 'mistakes'
  | 'mock'
  | 'roadmap';

export interface TitleSegment {
  text: string;
  em?: boolean;
  className?: string;
  breakBefore?: boolean;
}

export interface ModuleTitleProps {
  variant: ModuleTitleVariant;
  segments: TitleSegment[];
  as?: 'h1' | 'h2';
  className?: string;
  style?: CSSProperties;
  trailing?: ReactNode;
}

export function ModuleTitle({
  variant,
  segments,
  as = 'h1',
  className = '',
  style,
  trailing,
}: ModuleTitleProps) {
  const { direction, transitionId, isViewTransition } = useNavDirection();
  const isForward = direction !== 'backward';
  const baseDelay = isViewTransition ? 180 : 30;

  const fullText = segments.map((seg) => seg.text).join('');

  const bodyRef = useRef<HTMLSpanElement>(null);
  const beamRef = useRef<HTMLSpanElement>(null);
  const ruleRef = useRef<HTMLSpanElement>(null);
  const oscPathRef = useRef<SVGPathElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const strikeRef = useRef<HTMLSpanElement>(null);
  const ribbonRef = useRef<HTMLSpanElement>(null);
  const curtainRef = useRef<HTMLSpanElement>(null);
  const wipeWrapRef = useRef<HTMLSpanElement>(null);
  const trackFillRef = useRef<HTMLSpanElement>(null);
  const trackBeadRef = useRef<HTMLSpanElement>(null);
  const activeAnimsRef = useRef<Animation[]>([]);

  const cancelAll = () => {
    for (const anim of activeAnimsRef.current) anim.cancel();
    activeAnimsRef.current = [];
  };

  useEffect(() => subscribeToMotionPreference(() => {
    if (prefersReducedMotion()) cancelAll();
  }), []);

  useLayoutEffect(() => {
    cancelAll();
    const bodyEl = bodyRef.current;
    if (!bodyEl || prefersReducedMotion() || typeof bodyEl.animate !== 'function') {
      return;
    }

    const anims: Animation[] = [];
    const safeAnim = (el: Element | null, kf: Keyframe[], opts: KeyframeAnimationOptions) => {
      if (!el || typeof el.animate !== 'function') return;
      const animation = el.animate(kf, opts);
      animation.onfinish = () => animation.cancel();
      anims.push(animation);
    };

    const ordered = Array.from(bodyEl.querySelectorAll<HTMLElement>('.mt-ch'));
    if (!isForward) ordered.reverse();
    const w = Math.max(80, bodyEl.offsetWidth);

    if (variant === 'overview') {
      const perDelay = ordered.length > 1 ? 230 / ordered.length : 0;
      safeAnim(
        beamRef.current,
        [
          { opacity: 0, transform: `translateX(${isForward ? 0 : w}px)` },
          { opacity: 0.95, offset: 0.14 },
          { opacity: 0.95, offset: 0.85 },
          { opacity: 0, transform: `translateX(${isForward ? w : 0}px)` },
        ],
        { duration: 430, delay: baseDelay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
      safeAnim(
        ruleRef.current,
        [
          { opacity: 0.9, transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(0)' },
          { opacity: 0.9, transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(1)', offset: 0.52 },
          { opacity: 0.9, transformOrigin: isForward ? 'right center' : 'left center', transform: 'scaleX(1)', offset: 0.53 },
          { opacity: 0, transformOrigin: isForward ? 'right center' : 'left center', transform: 'scaleX(0)' },
        ],
        { duration: 540, delay: baseDelay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
      ordered.forEach((ch, i) => {
        safeAnim(
          ch,
          [
            { opacity: 0, transform: `translateY(112%) rotate(${isForward ? '2.5deg' : '-2.5deg'})` },
            { opacity: 1, offset: 0.35 },
            { opacity: 1, transform: 'translateY(0) rotate(0deg)' },
          ],
          {
            duration: 360,
            delay: baseDelay + i * perDelay,
            easing: 'cubic-bezier(0.2, 0.9, 0.15, 1)',
            fill: 'both',
          }
        );
      });
    } else if (variant === 'labs') {
      const perDelay = ordered.length > 1 ? 210 / ordered.length : 0;
      safeAnim(
        oscPathRef.current,
        [
          { opacity: 0.95, transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(0.18) scaleY(1.25)' },
          { opacity: 0.95, transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(1) scaleY(1)', offset: 0.48 },
          { opacity: 0.4, transformOrigin: isForward ? 'right center' : 'left center', transform: 'scaleX(1) scaleY(0.12)', offset: 0.82 },
          { opacity: 0, transformOrigin: isForward ? 'right center' : 'left center', transform: 'scaleX(0.2) scaleY(0.05)' },
        ],
        { duration: 600, delay: baseDelay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
      ordered.forEach((ch, i) => {
        const dy = i % 2 === 0 ? -8 : 8;
        safeAnim(
          ch,
          [
            { opacity: 0, transform: `translateY(${dy}px) scale(0.95)`, filter: 'blur(2.5px)' },
            { opacity: 1, transform: `translateY(${-dy * 0.16}px) scale(1.01)`, filter: 'blur(0.3px)', offset: 0.6 },
            { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0px)' },
          ],
          {
            duration: 380,
            delay: baseDelay + i * perDelay,
            easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
            fill: 'both',
          }
        );
      });
    } else if (variant === 'quiz') {
      const perDelay = ordered.length > 1 ? 230 / ordered.length : 0;
      const startX = isForward ? -6 : w;
      const endX = isForward ? w + 4 : -10;
      safeAnim(
        cursorRef.current,
        [
          { opacity: 0.95, transform: `translateX(${startX}px)` },
          { opacity: 0.95, transform: `translateX(${endX}px)`, offset: 0.68 },
          { opacity: 0, offset: 0.78 },
          { opacity: 0.88, offset: 0.88 },
          { opacity: 0, transform: `translateX(${endX}px)` },
        ],
        { duration: 640, delay: baseDelay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
      ordered.forEach((ch, i) => {
        const endColor = ch.dataset.em === '1' ? 'var(--accent)' : 'var(--ink)';
        safeAnim(
          ch,
          [
            { opacity: 0, transform: 'rotateX(-82deg) translateY(-5px)', color: 'var(--accent)' },
            { opacity: 1, transform: 'rotateX(10deg) translateY(0)', color: 'var(--accent)', offset: 0.56 },
            { opacity: 1, transform: 'rotateX(0deg) translateY(0)', color: endColor },
          ],
          {
            duration: 340,
            delay: baseDelay + i * perDelay,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        );
      });
    } else if (variant === 'mistakes') {
      const perDelay = ordered.length > 1 ? 180 / ordered.length : 0;
      safeAnim(
        strikeRef.current,
        [
          { opacity: 0.9, transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(0)' },
          { opacity: 0.9, transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(1)', offset: 0.34 },
          { opacity: 0.9, transformOrigin: isForward ? 'right center' : 'left center', transform: 'scaleX(1)', offset: 0.42 },
          { opacity: 0, transformOrigin: isForward ? 'right center' : 'left center', transform: 'scaleX(0)' },
        ],
        { duration: 600, delay: baseDelay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
      safeAnim(
        ribbonRef.current,
        [
          { opacity: 0, transform: `translateX(${isForward ? -42 : w}px)` },
          { opacity: 1, transform: `translateX(${isForward ? w * 0.38 : w * 0.44}px)`, offset: 0.4 },
          { opacity: 0, transform: `translateX(${isForward ? w + 10 : -42}px)` },
        ],
        { duration: 460, delay: baseDelay + 150, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
      ordered.forEach((ch, i) => {
        safeAnim(
          ch,
          [
            { opacity: 0.4, transform: 'translateY(3px) skewX(-5deg)' },
            { opacity: 0.45, transform: 'translateY(2px) skewX(-2deg)', offset: 0.42 },
            { opacity: 1, transform: 'translateY(0) skewX(0deg)' },
          ],
          {
            duration: 420,
            delay: baseDelay + 90 + i * perDelay,
            easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
            fill: 'both',
          }
        );
      });
    } else if (variant === 'mock') {
      safeAnim(
        curtainRef.current,
        [
          { transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(0)' },
          { transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(1)', offset: 0.44 },
          { transformOrigin: isForward ? 'right center' : 'left center', transform: 'scaleX(1)', offset: 0.46 },
          { transformOrigin: isForward ? 'right center' : 'left center', transform: 'scaleX(0)' },
        ],
        { duration: 480, delay: baseDelay, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'both' }
      );
      safeAnim(
        wipeWrapRef.current,
        [
          { opacity: 0, transform: `translateX(${isForward ? -14 : 14}px) scaleX(1.045)`, filter: 'blur(4px)' },
          { opacity: 0, offset: 0.42 },
          { opacity: 1, transform: 'translateX(0) scaleX(1)', filter: 'blur(0px)' },
        ],
        { duration: 580, delay: baseDelay, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' }
      );
    } else if (variant === 'roadmap') {
      const perDelay = ordered.length > 1 ? 220 / ordered.length : 0;
      safeAnim(
        trackFillRef.current,
        [
          { opacity: 0.9, transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(0)' },
          { opacity: 0.9, transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(1)', offset: 0.72 },
          { opacity: 0, transformOrigin: isForward ? 'left center' : 'right center', transform: 'scaleX(1)' },
        ],
        { duration: 640, delay: baseDelay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
      safeAnim(
        trackBeadRef.current,
        [
          { opacity: 0.95, transform: `translateX(${isForward ? 0 : w}px) scale(0.9)` },
          { opacity: 1, transform: `translateX(${isForward ? w : 0}px) scale(1.15)`, offset: 0.72 },
          { opacity: 0, transform: `translateX(${isForward ? w : 0}px) scale(0.85)` },
        ],
        { duration: 640, delay: baseDelay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
      ordered.forEach((ch, i) => {
        safeAnim(
          ch,
          [
            { opacity: 0, transform: 'translateY(12px) scale(0.95)' },
            { opacity: 1, transform: 'translateY(-1.5px) scale(1.01)', offset: 0.65 },
            { opacity: 1, transform: 'translateY(0) scale(1)' },
          ],
          {
            duration: 350,
            delay: baseDelay + i * perDelay,
            easing: 'cubic-bezier(0.2, 0.9, 0.15, 1)',
            fill: 'both',
          }
        );
      });
    }

    activeAnimsRef.current = anims;
    return cancelAll;
  }, [variant, transitionId, isForward, baseDelay, fullText]);

  const Tag = as;
  const useChars = variant !== 'mock';
  const cellClass =
    variant === 'overview' ? 'mt-clip-cell' : variant === 'quiz' ? 'mt-persp-cell' : '';

  const renderContent = () => {
    if (!useChars) {
      return (
        <span ref={wipeWrapRef} className="mt-wipe-text">
          {segments.map((seg, idx) => (
            <Fragment key={idx}>
              {seg.breakBefore ? <br /> : null}
              {seg.em ? (
                <em className={seg.className}>{seg.text}</em>
              ) : seg.className ? (
                <span className={seg.className}>{seg.text}</span>
              ) : (
                seg.text
              )}
            </Fragment>
          ))}
        </span>
      );
    }

    return segments.map((seg, segIdx) => {
      const glyphs = Array.from(seg.text).map((ch, index) => {
        const chNode = (
          <span
            key={index}
            className="mt-ch"
            data-em={seg.em ? '1' : '0'}
          >
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        );
        if (!cellClass) return chNode;
        return (
          <span key={index} className={cellClass}>
            {chNode}
          </span>
        );
      });

      const holder = seg.em ? (
        <em className={seg.className}>{glyphs}</em>
      ) : seg.className ? (
        <span className={seg.className}>{glyphs}</span>
      ) : (
        glyphs
      );

      return (
        <Fragment key={segIdx}>
          {seg.breakBefore ? <br /> : null}
          {holder}
        </Fragment>
      );
    });
  };

  return (
    <Tag
      className={`module-title is-${variant} ${className}`.trim()}
      style={style}
      aria-label={fullText}
    >
      <span ref={bodyRef} className="mt-body">
        {renderContent()}

        {variant === 'overview' && (
          <span className="mt-overlay-clip" aria-hidden="true">
            <span ref={beamRef} className="mt-scan-beam" />
            <span ref={ruleRef} className="mt-base-rule" />
          </span>
        )}

        {variant === 'labs' && (
          <span className="mt-osc-wrap" aria-hidden="true">
            <svg className="mt-osc-svg" viewBox="0 0 300 16" preserveAspectRatio="none">
              <path
                ref={oscPathRef}
                className="mt-osc-path"
                d="M 0 8 C 18 1, 28 15, 46 8 C 64 2, 74 14, 92 8 C 110 3, 120 13, 138 8 C 156 5, 166 11, 184 8 C 204 6.5, 224 9.5, 246 8 L 300 8"
              />
            </svg>
          </span>
        )}

        {variant === 'quiz' && (
          <span className="mt-overlay-clip" aria-hidden="true">
            <span ref={cursorRef} className="mt-term-cursor" />
          </span>
        )}

        {variant === 'mistakes' && (
          <span className="mt-overlay-clip" aria-hidden="true">
            <span ref={strikeRef} className="mt-strike-line" />
            <span
              ref={ribbonRef}
              className={`mt-erase-ribbon ${isForward ? '' : 'is-back'}`.trim()}
            />
          </span>
        )}

        {variant === 'mock' && (
          <span className="mt-overlay-clip" aria-hidden="true">
            <span
              ref={curtainRef}
              className={`mt-seal-curtain ${isForward ? '' : 'is-back'}`.trim()}
            />
          </span>
        )}

        {variant === 'roadmap' && (
          <span className="mt-milestone-track" aria-hidden="true">
            <span className="mt-milestone-rail">
              <span ref={trackFillRef} className="mt-milestone-fill" />
              <span ref={trackBeadRef} className="mt-milestone-bead" />
            </span>
          </span>
        )}
      </span>
      {trailing}
    </Tag>
  );
}
