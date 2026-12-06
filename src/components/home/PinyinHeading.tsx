import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { BOOT_SPLASH_EXIT_EVENT } from '../../utils/bootSplash';
import { prefersReducedMotion, subscribeToMotionPreference } from '../../utils/motion';
import { useNavDirection } from '../../utils/navDirection';

interface PinyinStep {
  hanzi?: string;
  pinyin?: string;
  raw?: string;
  em?: boolean;
  className?: string;
  breakBefore?: boolean;
  typeAscii?: boolean;
  pauseMs?: number;
}

interface CommittedChunk {
  text: string;
  em?: boolean;
  className?: string;
  breakBefore?: boolean;
  fresh?: boolean;
}

interface PinyinFrame {
  committed: CommittedChunk[];
  preedit?: { text: string; em?: boolean; className?: string; breakBefore?: boolean } | null;
  done: boolean;
}

const HERO_PINYIN_STEPS: PinyinStep[] = [
  { hanzi: '读懂', pinyin: 'dudong' },
  { hanzi: '机制', pinyin: 'jizhi' },
  { raw: '，', pauseMs: 140 },
  { breakBefore: true, hanzi: '写对', pinyin: 'xiedui', em: true, className: 'keep-together' },
  { raw: ' C++ ', em: true, className: 'keep-together', typeAscii: true },
  { hanzi: '大题', pinyin: 'dati', em: true, className: 'keep-together' },
  { raw: '。', em: true, className: 'keep-together' },
];

const HERO_FINAL_TEXT = '读懂机制，写对 C++ 大题。';

const FINAL_FRAME: PinyinFrame = {
  committed: [
    { text: '读懂机制，' },
    { text: '写对 C++ 大题。', em: true, className: 'keep-together', breakBefore: true },
  ],
  preedit: null,
  done: true,
};

function renderTokens(
  tokens: Array<{
    text: string;
    em?: boolean;
    className?: string;
    breakBefore?: boolean;
    isPreedit?: boolean;
    isFresh?: boolean;
  }>
) {
  // Group contiguous same-(em, className) inline chunks that don't start with a hard breakBefore
  const groups: Array<{
    em?: boolean;
    className?: string;
    breakBefore?: boolean;
    items: typeof tokens;
  }> = [];

  for (const tok of tokens) {
    const prev = groups[groups.length - 1];
    if (
      prev &&
      !tok.breakBefore &&
      Boolean(prev.em) === Boolean(tok.em) &&
      (prev.className ?? '') === (tok.className ?? '')
    ) {
      prev.items.push(tok);
    } else {
      groups.push({
        em: tok.em,
        className: tok.className,
        breakBefore: tok.breakBefore,
        items: [tok],
      });
    }
  }

  return groups.map((g, gIdx) => {
    const inner = g.items.map((item, iIdx) => {
      if (item.isPreedit) {
        return (
          <span key={iIdx} className="pinyin-preedit">
            {item.text}
          </span>
        );
      }
      if (item.isFresh) {
        return (
          <span key={iIdx} className="pinyin-commit">
            {item.text}
          </span>
        );
      }
      return <Fragment key={iIdx}>{item.text}</Fragment>;
    });

    const node = g.em ? (
      <em className={g.className}>{inner}</em>
    ) : g.className ? (
      <span className={g.className}>{inner}</span>
    ) : (
      <Fragment>{inner}</Fragment>
    );

    return (
      <Fragment key={gIdx}>
        {g.breakBefore ? <br /> : null}
        {node}
      </Fragment>
    );
  });
}

export function PinyinHeading({
  className = '',
  trailing,
}: {
  className?: string;
  trailing?: ReactNode;
}) {
  const { isViewTransition, transitionId } = useNavDirection();
  const baseDelay = isViewTransition ? 190 : 30;
  const [frame, setFrame] = useState<PinyinFrame>(() =>
    prefersReducedMotion() ? FINAL_FRAME : { committed: [], preedit: null, done: false }
  );

  useEffect(() => {
    if (prefersReducedMotion()) {
      setFrame(FINAL_FRAME);
      return;
    }

    let disposed = false;
    const timers: number[] = [];

    const clearTimers = () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
      timers.length = 0;
    };

    const unsubscribe = subscribeToMotionPreference(() => {
      if (prefersReducedMotion()) {
        clearTimers();
        if (!disposed) setFrame(FINAL_FRAME);
      }
    });

    const timeline: Array<{ at: number; frame: PinyinFrame }> = [];
    const acc: CommittedChunk[] = [];
    let t = baseDelay;
    const keyMs = 40;

    const pushSnap = (preedit: PinyinFrame['preedit'] = null, done = false) => {
      timeline.push({
        at: t,
        frame: {
          committed: acc.map((c) => ({ ...c })),
          preedit,
          done,
        },
      });
    };

    pushSnap(null, false);

    for (const step of HERO_PINYIN_STEPS) {
      if (step.raw !== undefined) {
        if (step.typeAscii) {
          let first = true;
          for (const ch of Array.from(step.raw)) {
            t += 28;
            acc.push({
              text: ch,
              em: step.em,
              className: step.className,
              breakBefore: first ? step.breakBefore : false,
            });
            first = false;
            pushSnap(null, false);
          }
        } else {
          t += Math.round(keyMs * 1.1);
          acc.push({
            text: step.raw,
            em: step.em,
            className: step.className,
            breakBefore: step.breakBefore,
          });
          pushSnap(null, false);
          if (step.pauseMs) t += step.pauseMs;
        }
        continue;
      }

      const pyChars = Array.from(step.pinyin ?? '');
      for (let k = 1; k <= pyChars.length; k++) {
        t += keyMs;
        pushSnap(
          {
            text: pyChars.slice(0, k).join(''),
            em: step.em,
            className: step.className,
            breakBefore: step.breakBefore,
          },
          false
        );
      }
      t += 62;
      acc.push({
        text: step.hanzi ?? '',
        em: step.em,
        className: step.className,
        breakBefore: step.breakBefore,
        fresh: true,
      });
      pushSnap(null, false);
      acc[acc.length - 1].fresh = false;
    }

    t += 40;
    timeline.push({ at: t, frame: FINAL_FRAME });

    let started = false;
    const startTyping = () => {
      if (started || disposed || prefersReducedMotion()) return;
      started = true;
      for (const entry of timeline) {
        const id = window.setTimeout(() => {
          if (!disposed) setFrame(entry.frame);
        }, entry.at);
        timers.push(id);
      }
    };
    if (document.documentElement.dataset.bootSplash === 'active') {
      window.addEventListener(BOOT_SPLASH_EXIT_EVENT, startTyping, { once: true });
    } else {
      startTyping();
    }

    return () => {
      disposed = true;
      clearTimers();
      window.removeEventListener(BOOT_SPLASH_EXIT_EVENT, startTyping);
      unsubscribe();
    };
  }, [baseDelay, transitionId]);

  const liveTokens = [
    ...frame.committed.map((c) => ({
      text: c.text,
      em: c.em,
      className: c.className,
      breakBefore: c.breakBefore,
      isFresh: c.fresh,
    })),
    ...(frame.preedit
      ? [
          {
            text: frame.preedit.text,
            em: frame.preedit.em,
            className: frame.preedit.className,
            breakBefore: frame.preedit.breakBefore,
            isPreedit: true,
          },
        ]
      : []),
  ];

  return (
    <h1 className={className} aria-label={HERO_FINAL_TEXT}>
      <span className="pinyin-stack">
        {!frame.done && (
          <span className="pinyin-ghost" aria-hidden="true">
            {renderTokens(FINAL_FRAME.committed)}
          </span>
        )}
        <span className="pinyin-live" aria-hidden={!frame.done}>
          {frame.done ? renderTokens(FINAL_FRAME.committed) : renderTokens(liveTokens)}
        </span>
      </span>
      {trailing}
    </h1>
  );
}
