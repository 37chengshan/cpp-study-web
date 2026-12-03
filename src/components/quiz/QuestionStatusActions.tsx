import { getMistakeBookStatus } from '../../engine/quiz';
import type { QuestionMasteryStatus, QuestionProgressRecord } from '../../types';

export function QuestionStatusActions({ record, onSetStatus, onSetMistakeBook }: {
  record?: QuestionProgressRecord;
  onSetStatus: (status: QuestionMasteryStatus) => void;
  onSetMistakeBook?: (included: boolean) => void;
}) {
  const inMistakeBook = onSetMistakeBook
    ? getMistakeBookStatus(record) !== undefined
    : record?.status === 'mistake';

  return (
    <div className="quiz-status-group" role="group" aria-label="学习状态与错题本">
      <button type="button" className="lab-ctrl-btn quiz-status-btn is-success"
        aria-pressed={record?.status === 'mastered'} onClick={() => onSetStatus('mastered')}>
        {record?.status === 'mastered' && <span aria-hidden="true">✓ </span>}标为已掌握
      </button>
      <button type="button" className="lab-ctrl-btn quiz-status-btn is-warn"
        aria-pressed={record?.status === 'review'} onClick={() => onSetStatus('review')}>
        待复习
      </button>
      {onSetMistakeBook ? (
        <button type="button" className={`lab-ctrl-btn quiz-status-btn ${inMistakeBook ? 'is-danger is-saved' : ''}`}
          onClick={() => onSetMistakeBook(!inMistakeBook)}>
          {inMistakeBook ? '移出错题本' : '加入错题本'}
        </button>
      ) : (
        <button type="button" className="lab-ctrl-btn quiz-status-btn is-danger"
          aria-pressed={inMistakeBook} onClick={() => onSetStatus('mistake')}>
          加入错题本
        </button>
      )}
    </div>
  );
}
