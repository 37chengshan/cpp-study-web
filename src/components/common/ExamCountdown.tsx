import { memo, useEffect, useState } from 'react';
import { FIXED_EXAM_TARGET_ISO, getExamCountdown } from '../../engine/progress';

export const ExamCountdown = memo(function ExamCountdown({ compact = false }: { compact?: boolean }) {
  const [countdown, setCountdown] = useState(() => getExamCountdown());
  useEffect(() => {
    if (countdown.expired) return;
    const timer = window.setInterval(() => setCountdown(getExamCountdown()), 1000);
    return () => window.clearInterval(timer);
  }, [countdown.expired]);

  const units = [
    ['天', countdown.days], ['时', countdown.hours],
    ['分', countdown.minutes], ['秒', countdown.seconds],
  ] as const;

  return (
    <div className={`exam-countdown${compact ? ' is-compact' : ''}`}>
      <div className="exam-caption">
        {countdown.expired ? '闭卷考试已开考' : '距闭卷开考'}
        <time dateTime={FIXED_EXAM_TARGET_ISO}>2026-12-22 19:00 北京时间（UTC+8）</time>
      </div>
      <div className="exam-units" role="timer">
        {units.map(([label, value]) => (
          <span className="exam-unit" key={label}>
            <strong>{String(value).padStart(2, '0')}</strong><span>{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
});
