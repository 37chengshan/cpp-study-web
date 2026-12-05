import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../utils/motion';
import { TWEAKS_EVENT } from '../../utils/tweaks';

const GLYPH_POOL = '测控指针虚表多态线程堆栈类对象同步通信';

export function ScrambleHeading({ text }: { text: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [display, setDisplay] = useState(text);
  const hasPlayed = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let rafId = 0;

    const stopNow = () => {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      setDisplay(text);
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
        if (!entry?.isIntersecting || hasPlayed.current) return;
        hasPlayed.current = true;
        io.disconnect();

        if (prefersReducedMotion()) {
          stopNow();
          return;
        }

        const chars = Array.from(text);
        const start = performance.now();
        const duration = 1050;

        const tick = (now: number) => {
          if (prefersReducedMotion()) {
            stopNow();
            return;
          }
          const progress = Math.min(1, (now - start) / duration);
          const next = chars
            .map((ch, idx) => {
              if (progress * 1.15 - 0.15 > idx / chars.length || /[，。、：·\sA-Za-z0-9+]/.test(ch)) {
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
            setDisplay(text);
          }
        };

        rafId = window.requestAnimationFrame(tick);
      },
      { threshold: 0.35 }
    );

    io.observe(el);
    return () => {
      io.disconnect();
      window.cancelAnimationFrame(rafId);
      mql?.removeEventListener('change', onMotionChange);
      window.removeEventListener(TWEAKS_EVENT, onMotionChange);
    };
  }, [text]);

  return (
    <h2 ref={ref} className="editorial-scramble" aria-label={text}>
      {display}
    </h2>
  );
}
