import { SegmentedTabs } from '../common/SegmentedTabs';
import { CounterRace } from './CounterRace';
import { LabFlight, useLabMotion } from './LabMotion';
import { useState } from 'react';
import { Plus, Play, RotateCcw, Lock, Unlock, AlertTriangle } from 'lucide-react';

type WorkerState = 'sleeping' | 'grabbing' | 'running' | 'deadlocked';
type MutexHolder = number | 'main' | null;

interface PoolWorker {
  id: number;
  state: WorkerState;
  currentTask?: string;
}

export function ConcurrencyPoolLab() {
  const [tab, setTab] = useState<'pool' | 'race'>('pool');
  const [queue, setQueue] = useState<string[]>(['采集#1', '滤波#2']);
  const [pendingEnqueues, setPendingEnqueues] = useState<string[]>([]);
  const [workers, setWorkers] = useState<PoolWorker[]>([
    { id: 1, state: 'sleeping' },
    { id: 2, state: 'sleeping' },
    { id: 3, state: 'sleeping' },
  ]);
  const [mutexOwner, setMutexOwner] = useState<MutexHolder>(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [caption, setCaption] = useState<{
    text: string;
    tone: 'neutral' | 'ok' | 'err';
  }>({
    text: '线程池初始化完成：3 个工作线程正在 cv.wait() 休眠等待，队列已有 2 个待处理任务。点击“推进一步调度”观察互斥锁与临界区流转。',
    tone: 'neutral',
  });
  const [nextJobSeq, setNextJobSeq] = useState(3);

  const enqueueJobs = (count: number) => {
    const added = Array.from(
      { length: count },
      (_, idx) => `采集#${nextJobSeq + idx}`
    );
    setNextJobSeq((s) => s + count);

    if (mutexOwner !== null) {
      setPendingEnqueues((p) => [...p, ...added]);
      const isDeadlock = workers.some((w) => w.state === 'deadlocked');
      setCaption({
        text: isDeadlock
          ? `互斥阻塞！Worker #1 死锁霸占 std::mutex 不放，主线程调用 lock_guard(mtx) 永久卡死，新任务（${added.join('、')}）被迫滞留锁外等待队列！`
          : mutexOwner === 'main'
            ? `主线程仍在持有 std::mutex 写入前一批任务，新任务（${added.join('、')}）在锁门外排队等候下一次入锁。`
            : `互斥阻塞中：Worker #${mutexOwner} 正在临界区持有 std::mutex！主线程调用 lock_guard(mtx) 无法强行写队列，任务（${added.join('、')}）挂在锁门外阻塞区等待解锁。`,
        tone: isDeadlock ? 'err' : 'neutral',
      });
      return;
    }

    setQueue((q) => [...q, ...added]);
    setCaption({
      text: `std::mutex 空闲：主线程获取 lock_guard(mtx) 将 ${count} 个任务压入队列并自动释放锁，随后触发 cv.notify_one() 唤醒休眠线程。`,
      tone: 'ok',
    });
  };

  const stepScheduler = () => {
    if (workers.some((w) => w.state === 'deadlocked')) {
      setCaption({
        text: '死锁卡死：Worker #1 裸用 mtx.lock() 后提前 return 漏写 unlock()，整个线程池与等待入队的主线程全部永久阻塞！请点重置。',
        tone: 'err',
      });
      return;
    }

    // 0. If main thread is currently holding mutex to flush blocked enqueues, commit & release lock.
    if (mutexOwner === 'main') {
      const count = pendingEnqueues.length;
      setQueue((q) => [...q, ...pendingEnqueues]);
      setPendingEnqueues([]);
      setMutexOwner(null);
      setCaption({
        text: `主线程持锁完毕，已将阻塞区 ${count} 个任务全部压入 FIFO 队列并退出 lock_guard 释放 std::mutex（触发 cv.notify_all()）。`,
        tone: 'ok',
      });
      return;
    }

    // 1. If a worker is holding mutex inside critical section, release lock first.
    const grabbingWorker = workers.find((w) => w.state === 'grabbing');
    if (grabbingWorker) {
      setWorkers((ws) =>
        ws.map((w) =>
          w.id === grabbingWorker.id ? { ...w, state: 'running' } : w
        )
      );
      if (pendingEnqueues.length > 0) {
        setMutexOwner('main');
        setCaption({
          text: `Worker #${grabbingWorker.id} 走出临界区释放 mutex 并开始并发执行「${grabbingWorker.currentTask}」；锁外阻塞等待的主线程立刻抢占 mutex 准备写入挂起任务！`,
          tone: 'ok',
        });
      } else {
        setMutexOwner(null);
        setCaption({
          text: `Worker #${grabbingWorker.id} 走出临界区花括号自动解锁 mutex，现在无锁并发执行任务「${grabbingWorker.currentTask}」！`,
          tone: 'ok',
        });
      }
      return;
    }

    // 2. If lock is free and producer had blocked tasks pending, let main thread acquire mutex cleanly.
    if (mutexOwner === null && pendingEnqueues.length > 0) {
      setMutexOwner('main');
      setCaption({
        text: `std::mutex 已空闲，挂起等待中的主线程立即获取 lock_guard(mtx) 准备写入阻塞区 ${pendingEnqueues.length} 个任务。`,
        tone: 'neutral',
      });
      return;
    }

    // 3. Wake sleeping worker to grab mutex & pop one task.
    const idleWorker = workers.find((w) => w.state === 'sleeping');
    if (queue.length > 0 && idleWorker) {
      const [head, ...rest] = queue;
      setQueue(rest);
      setMutexOwner(idleWorker.id);
      setWorkers((ws) =>
        ws.map((w) =>
          w.id === idleWorker.id
            ? { ...w, state: 'grabbing', currentTask: head }
            : w
        )
      );
      setCaption({
        text: `Worker #${idleWorker.id} 被条件变量唤醒并锁住 std::mutex，从队列取出「${head}」（此时若点投递任务将按互斥原则在锁外阻塞等待）。`,
        tone: 'neutral',
      });
      return;
    }

    // 4. Complete a running worker.
    const runningWorker = workers.find((w) => w.state === 'running');
    if (runningWorker) {
      setCompletedCount((c) => c + 1);
      setWorkers((ws) =>
        ws.map((w) =>
          w.id === runningWorker.id
            ? { ...w, state: 'sleeping', currentTask: undefined }
            : w
        )
      );
      setCaption({
        text: `Worker #${runningWorker.id} 完成「${runningWorker.currentTask}」，回到 cv.wait() 休眠待命。`,
        tone: 'ok',
      });
      return;
    }

    setCaption({
      text: '任务队列为空，3 个线程全部安静休眠在 cv.wait()（零 CPU 空转）。点击“投递任务”继续演示。',
      tone: 'neutral',
    });
  };

  const triggerDeadlockDemo = () => {
    setMutexOwner(1);
    setWorkers([
      { id: 1, state: 'deadlocked', currentTask: '异常分支提前 return!' },
      { id: 2, state: 'sleeping' },
      { id: 3, state: 'sleeping' },
    ]);
    setCaption({
      text: '反面教材：Worker #1 手动调用 mtx.lock() 后遇到异常分支直接 return，未执行 unlock()，mutex 永远被锁死，所有线程与后续入队操作永久卡死！务必改用 lock_guard<mutex>！',
      tone: 'err',
    });
  };

  const resetPool = () => {
    setQueue(['采集#1', '滤波#2']);
    setPendingEnqueues([]);
    setWorkers([
      { id: 1, state: 'sleeping' },
      { id: 2, state: 'sleeping' },
      { id: 3, state: 'sleeping' },
    ]);
    setMutexOwner(null);
    setCompletedCount(0);
    setNextJobSeq(3);
    setCaption({
      text: '线程池已重置，mutex 处于解锁空闲状态，队列有 2 个任务待调度。',
      tone: 'neutral',
    });
  };

  const motion = useLabMotion(JSON.stringify([tab, queue, workers, mutexOwner, caption.text]), caption.tone === 'err');
  return (
    <div className="lab-frame" ref={motion}>
      <div className="lab-header">
        <div>
          <h3 className="lab-title">std::mutex 互斥锁抢占 & 线程池调度实验室</h3>
          <p className="lab-subtitle">
            模拟任务入队阻塞、条件变量唤醒、临界区加锁出队及临界区外并发执行全过程
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {pendingEnqueues.length > 0 && (
            <span className="tag-pill is-danger mono-num">
              锁外等锁任务：{pendingEnqueues.length}
            </span>
          )}
          <span className="tag-pill mono-num">已完成任务：{completedCount}</span>
        </div>
      </div>

      <SegmentedTabs role="group" aria-label="并发实验模式">
        <button type="button" className={`lab-tab-btn ${tab === 'pool' ? 'is-active' : ''}`} aria-pressed={tab === 'pool'} onClick={() => setTab('pool')}>线程池调度</button>
        <button type="button" className={`lab-tab-btn ${tab === 'race' ? 'is-active' : ''}`} aria-pressed={tab === 'race'} onClick={() => setTab('race')}>竞态与互斥</button>
      </SegmentedTabs>
      {tab === 'race' ? <CounterRace /> : <>
      <div className="lab-controls">
        <button type="button" className="lab-ctrl-btn" onClick={() => enqueueJobs(1)}>
          <Plus size={14} /> 投递任务 (+1)
        </button>
        <button type="button" className="lab-ctrl-btn" onClick={() => enqueueJobs(3)}>
          <Plus size={14} /> 批量投递 (+3)
        </button>
        <button type="button" className="lab-ctrl-btn is-accent" onClick={stepScheduler}>
          <Play size={14} /> 推进一步调度
        </button>
        <button type="button" className="lab-ctrl-btn" onClick={triggerDeadlockDemo}>
          <AlertTriangle size={14} /> 演练裸锁死锁陷阱
        </button>
        <button type="button" className="lab-ctrl-btn" onClick={resetPool}>
          <RotateCcw size={14} /> 重置
        </button>
      </div>

      <div className="lab-canvas">
        <svg viewBox="0 0 640 240" className="lab-svg" role="img" aria-label="线程池与互斥锁状态图">
          {/* Task Queue */}
          <rect
            x="20"
            y="24"
            width="214"
            height="192"
            rx="10"
            fill="var(--bg)"
            stroke="var(--line-strong)"
            strokeWidth="1.5"
          />
          <text x="36" y="48" fontSize="13" fontWeight="500" fill="var(--ink)">
            FIFO 共享队列 ({queue.length})
          </text>
          {queue.length === 0 ? (
            <text x="127" y="124" textAnchor="middle" fontSize="12.5" fill="var(--muted)">
              队列空 (cv.wait 休眠)
            </text>
          ) : (
            queue.slice(0, 4).map((job, idx) => (
              <g key={job} data-lab-object={job}>
                <rect x="36" y={62 + idx * 34} width="182" height="26" rx="6" fill="var(--card)" stroke="var(--line)" />
                <text x="48" y={79 + idx * 34} fontSize="12.5" fontFamily="var(--mono)" fill="var(--ink)">
                  {job}
                </text>
              </g>
            ))
          )}

          {/* Mutex Gate */}
          <rect
            x="256"
            y="24"
            width="142"
            height="104"
            rx="10"
            fill={mutexOwner !== null ? 'var(--danger-bg)' : 'var(--success-bg)'}
            stroke={mutexOwner !== null ? 'var(--danger)' : 'var(--success)'}
            strokeWidth="1.6"
          />
          <text x="327" y="52" textAnchor="middle" fontSize="13" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
            std::mutex
          </text>
          <text
            x="327"
            y="78"
            textAnchor="middle"
            fontSize="12"
            fill={mutexOwner !== null ? 'var(--danger)' : 'var(--success)'}
          >
            {mutexOwner === 'main'
              ? '锁定 (主线程写队列)'
              : mutexOwner !== null
                ? `锁定 (Worker #${mutexOwner})`
                : '空闲 (Unlocked)'}
          </text>
          <text x="327" y="106" textAnchor="middle" fontSize="11.5" fill="var(--muted)">
            lock_guard 互斥门禁
          </text>

          {/* Blocked Producer Waiting Area */}
          <rect
            x="256"
            y="142"
            width="142"
            height="74"
            rx="10"
            fill={pendingEnqueues.length > 0 ? 'var(--warn-bg)' : 'var(--bg)'}
            stroke={pendingEnqueues.length > 0 ? 'var(--warn)' : 'var(--line)'}
            strokeWidth="1.4"
          />
          <text x="327" y="164" textAnchor="middle" fontSize="12" fontWeight="500" fill="var(--ink)">
            锁外阻塞等待区
          </text>
          <text
            x="327"
            y="186"
            textAnchor="middle"
            fontSize="11.5"
            fontFamily="var(--mono)"
            fill={pendingEnqueues.length > 0 ? 'var(--warn)' : 'var(--muted)'}
          >
            {pendingEnqueues.length > 0
              ? `${pendingEnqueues.length} 项待入锁: ${pendingEnqueues[0]}`
              : '主线程未阻塞'}
          </text>
          <text x="327" y="204" textAnchor="middle" fontSize="10.5" fill="var(--muted)">
            等锁释放后再安全入队
          </text>

          {/* Workers */}
          {workers.map((w, idx) => {
            const y = 24 + idx * 66;
            const color =
              w.state === 'deadlocked'
                ? 'var(--danger)'
                : w.state === 'grabbing'
                  ? 'var(--warn)'
                  : w.state === 'running'
                    ? 'var(--success)'
                    : 'var(--line-strong)';
            const bg =
              w.state === 'deadlocked'
                ? 'var(--danger-bg)'
                : w.state === 'grabbing'
                  ? 'var(--warn-bg)'
                  : w.state === 'running'
                    ? 'var(--success-bg)'
                    : 'var(--bg)';
            return (
              <g key={w.id} data-lab-object={`worker-${w.id}`}>
                <rect x="420" y={y} width="198" height="52" rx="8" fill={bg} stroke={color} strokeWidth="1.6" />
                <text x="434" y={y + 21} fontSize="12.5" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
                  Worker #{w.id}
                </text>
                <text x="434" y={y + 40} fontSize="11.5" fill="var(--muted)">
                  {w.state === 'sleeping' && 'cv.wait() 休眠待命'}
                  {w.state === 'grabbing' && `持有锁取任务: ${w.currentTask}`}
                  {w.state === 'running' && `无锁并发执行: ${w.currentTask}`}
                  {w.state === 'deadlocked' && `${w.currentTask}`}
                </text>
              </g>
            );
          })}
          {workers.map((worker, index) => worker.state === 'running' && worker.currentTask ? (
            <LabFlight key={worker.currentTask} route={`M 180 72 Q 322 55 416 ${50 + index * 66}`} animationKey={worker.currentTask}>
              <rect x="-26" y="-9" width="52" height="18" rx="8" fill="var(--success)" />
              <text y="4" textAnchor="middle" fontSize="10" fill="var(--semantic-ink)">{worker.currentTask}</text>
            </LabFlight>
          ) : null)}
        </svg>
      </div>

      <div
        className={`lab-caption ${
          caption.tone === 'ok'
            ? 'is-ok'
            : caption.tone === 'err'
              ? 'is-err'
              : ''
        }`}
      >
        {mutexOwner !== null ? (
          <Lock size={14} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
        ) : (
          <Unlock size={14} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
        )}
        {caption.text}
      </div>
      </>}
    </div>
  );
}
