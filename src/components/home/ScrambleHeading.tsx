import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { prefersReducedMotion } from '../../utils/motion';
import { TWEAKS_EVENT } from '../../utils/tweaks';

const GLYPH_POOL = '测控指针虚表多态线程堆栈类对象同步通信';

export interface ScrambleSegment {
  text: string;
  em?: boolean;
  className?: string;
  breakBefore?: boolean;
}

export interface ScrambleHeadingProps {
  text?: string;
  segments?: ScrambleSegment[];
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
  duration?: number;
  trailing?: ReactNode;
}

export function ScrambleHeading({
  text,
  segments,
  as = 'h2',
  className = 'editorial-scramble',
  duration = 1050,
  trailing,
}: ScrambleHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);

  const resolvedSegments = useMemo<ScrambleSegment[]>(
    () => (segments && segments.length > 0 ? segments : [{ text: text ?? '' }]),
    [segments, text]
  );

  const fullText = useMemo(
    () => resolvedSegments.map((seg) => seg.text).join(''),
    [resolvedSegments]
  );

  const segmentRanges = useMemo(() => {
    let offset = 0;
    return resolvedSegments.map((seg) => {
      const len = Array.from(seg.text).length;
      const range = { seg, start: offset, end: offset + len };
      offset += len;
      return range;
    });
  }, [resolvedSegments]);

  const [display, setDisplay] = useState(fullText);
  const hasPlayed = useRef(false);
  const prevFullTextRef = useRef(fullText);

  if (prevFullTextRef.current !== fullText) {
    prevFullTextRef.current = fullText;
    hasPlayed.current = false;
  }

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let disposed = false;
    let rafId = 0;
    const chars = Array.from(fullText);

    setDisplay(fullText);

    const stopNow = () => {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (!disposed) {
        setDisplay(fullText);
      }
    };

    const onMotionChange = () => {
      if (prefersReducedMotion()) {
        stopNow();
      }
    };

    const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mql?.addEventListener('change', onMotionChange);
    window.addEventListener(TWEAKS_EVENT, onMotionChange);

    const io = new IntersectionObserver(
      ([entry]) => {
        if (disposed || !entry?.isIntersecting || hasPlayed.current) return;
        hasPlayed.current = true;
        io.disconnect();

        if (prefersReducedMotion() || chars.length === 0) {
          stopNow();
          return;
        }

        const start = performance.now();

        const tick = (now: number) => {
          if (disposed) return;
          if (prefersReducedMotion()) {
            stopNow();
            return;
          }
          const progress = Math.min(1, (now - start) / duration);
          const next = chars
            .map((ch, idx) => {
              if (
                progress * 1.15 - 0.15 > idx / chars.length ||
                /[，。、：·\sA-Za-z0-9+]/.test(ch)
              ) {
                return ch;
              }
              return GLYPH_POOL[(Math.random() * GLYPH_POOL.length) | 0];
            })
            .join('');
          setDisplay(next);
          if (progress < 1) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            rafId = 0;
            setDisplay(fullText);
          }
        };

        rafId = window.requestAnimationFrame(tick);
      },
      { threshold: 0.35 }
    );

    io.observe(el);
    return () => {
      disposed = true;
      io.disconnect();
      window.cancelAnimationFrame(rafId);
      mql?.removeEventListener('change', onMotionChange);
      window.removeEventListener(TWEAKS_EVENT, onMotionChange);
    };
  }, [fullText, duration]);

  const displayChars = Array.from(display);
  const Tag = as;

  return (
    <Tag ref={ref} className={className} aria-label={fullText}>
      {segmentRanges.map(({ seg, start, end }, idx) => {
        const chunk = displayChars.slice(start, end).join('');
        const node = seg.em ? (
          <em className={seg.className}>{chunk}</em>
        ) : seg.className ? (
          <span className={seg.className}>{chunk}</span>
        ) : (
          chunk
        );
        return (
          <Fragment key={idx}>
            {seg.breakBefore ? <br /> : null}
            {node}
          </Fragment>
        );
      })}
      {trailing}
    </Tag>
  );
}
