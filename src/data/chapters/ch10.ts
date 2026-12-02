import type { Chapter } from '../../types';

export const ch10: Chapter = {
  id: 'ch10',
  order: 10,
  title: '多线程同步、线程池与串口速记',
  subtitle: '串口帧格式速记、thread 生命周期、mutex 锁与线程池架构',
  pptSources: ['13串口与线程.pptx'],
  mode: 'mixed',
  examWeight: 4,
  estimatedMinutes: 45,
  coreQuestionTypes: ['串口标准与帧格式选择题', 'join/detach 生命周期判断', 'mutex 与线程池同步实现大题'],
  thesis: '串口按时间顺序把字节一帧帧送进上位机；多线程让采集和界面并行不卡顿，但共享队列必须靠 mutex 加锁与条件变量协同才不会踩踏。',
  sections: [
    {
      id: 'ch10-1',
      chapterId: 'ch10',
      order: 1,
      title: '10.1 【紧凑速记】串口通信、标准对比与异步帧格式',
      mode: 'compact',
      estimatedMinutes: 10,
      analogy: '并行线像 8 车道同时齐步跑，距离稍远时钟就歪了彼此串道；串口像单车道快递传送带，按统一约定好的节奏（波特率）一比特接一比特发，靠起始位和停止位对齐每一字节边界。',
      problemContext: '测控上位机常通过 RS-232 或 RS-485 对接下位机（如 51 单片机、PLC、传感器）。本节重点应对选择题与协议填空：三种总线差异、UART 异步帧结构与串口操作四步骤。',
      blocks: [
        {
          type: 'table',
          title: '串口三大物理接口标准速记表（PPT 13 · S8）',
          headers: ['标准', '信号方式与双工性', '最大传输距离', '节点能力与典型场景'],
          rows: [
            ['RS-232', '单端信号（共地），全双工（TXD/RXD/GND 至少 3 线）', '约 15 m', '点对点 1 对 1，抗共模干扰弱，电脑调试直连'],
            ['RS-422', '两对差分双绞线（4 线），全双工', '约 1200 m', '1 主机对多从机（1 发多收），高速抗干扰'],
            ['RS-485', '一对差分双绞线（A/B 两线），半双工', '约 1200 m', '多点总线互连（默认最高 32 节点），工业现场最常见']
          ]
        },
        {
          type: 'list',
          title: 'UART 异步串行帧格式与通信四步骤（PPT 13 · S12-S25）',
          items: [
            '常见参数缩写 “9600, N, 8, 1” 含义：波特率 9600 bps、无奇偶校验（None）、8 位数据位、1 位停止位（每字节额外加 1 位低电平起始位和 1 位高电平停止位，共 10 bit，因此实际有效字节速率约 9600 / 10 = 960 字节/秒！）；',
            '一帧多字节报文由应用层协议自主定义帧头、长度、有效数据与帧尾校验；单片机收到 1 字节硬件将 RI 标志置位；',
            '上位机标准 4 步（对应 MSComm 控件）：① 配置并打开串口（串口号/波特率/缓冲区/格式）→ ② 发送数据（put_Output）→ ③ 事件/查询接收并解析（OnComm 中 get_CommEvent()==2 读 get_Input）→ ④ 关闭串口（put_PortOpen(FALSE)）；',
            'CPU 与外设 I/O 三种控制方式：程序查询（CPU 忙等效率低）、中断控制（外设就绪发中断，主流实时响应）、DMA（直接内存存取，大块数据不经 CPU 直搬内存）。'
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch10-ex-1',
          title: '随堂补全 · 串口通信速率与 MSComm 参数解析',
          prompt: '补全 MSComm 打开 COM3、设置为波特率 115200 无校验 8 数据位 1 停止位的配置语句。',
          codeTemplate: `m_mscomm.put_CommPort({{blank1}});         // 选中 COM3 端口
m_mscomm.put_Settings(_T("{{blank2}}")); // 115200 波特率、无校验、8 数据位、1 停止位
if (!m_mscomm.get_PortOpen()) {
    m_mscomm.put_PortOpen(TRUE);
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '端口号整数',
              answer: '3',
              hint: 'COM3 对应传入整数 3'
            },
            {
              id: 'blank2',
              placeholder: '串口参数配置串',
              answer: '115200,n,8,1',
              acceptableAnswers: ['115200,N,8,1', '115200, n, 8, 1'],
              hint: '参照默认 "9600,n,8,1" 写法把波特率换成 115200'
            }
          ],
          explanation: '串口设置字符串顺序永远为“波特率,校验位(n/o/e),数据位,停止位”；在 115200,N,8,1 下每字节占 10 bit（1 起始+8 数据+1 停止），最大字节吞吐率约 11520 B/s。'
        }
      ]
    },
    {
      id: 'ch10-2',
      chapterId: 'ch10',
      order: 2,
      title: '10.2 进程与线程、竞态条件、join() vs detach()',
      mode: 'core',
      estimatedMinutes: 14,
      analogy: '进程好比一座独立厂房，水电气和门牌互相隔离；线程则是厂房里并行干活的多位工人，共用同一套设备内存——配合好效率翻倍，同时抢同一把扳手不加锁就会撞车。',
      problemContext: '如果把串口接收和界面刷新全塞在单线程里，界面会卡死无响应。C++11 起提供标准 std::thread 开启工作线程，但线程对象离开作用域前必须明确决定是等它做完（join）还是放飞后台（detach），否则直接崩溃。',
      blocks: [
        {
          type: 'table',
          title: 'std::thread 的 join() vs detach() 生命周期判决表（PPT 13 · S52-S53）',
          headers: ['操作', '主线程行为', '关键约束与陷阱'],
          rows: [
            ['t.join()', '主线程阻塞挂起在 join() 这一行，必须等子线程彻底执行完毕才继续往下走', '常用于主线程汇总子线程采样或计算结果；一个线程不能重复 join 两次'],
            ['t.detach()', '子线程与 std::thread 对象解绑进入后台守护运行，主线程立刻往下执行', '若 main() 先返回退出，整个进程立即销毁，后台分离线程也被强制掐断'],
            ['既不 join 也不 detach', 'std::thread 析构时检测到 joinable() 仍为 true', '当场调用 std::terminate() 导致程序异常崩溃！']
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch10-ex-2',
          title: '随堂补全 · 启动并安全汇合子线程防崩溃',
          prompt: '创建一个执行 collectTask 函数的子线程并等待其完整结束，防止作用域结束崩溃。',
          codeTemplate: `void collectTask(int channelId);

int main() {
    std::thread worker({{blank1}}, 1);   // 传入线程入口函数及参数 1
    // ... 主线程并行做其他准备 ...
    worker.{{blank2}};                   // 必须等待子线程完成或显式分离，否则析构崩溃
    return 0;
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '线程函数名',
              answer: 'collectTask',
              acceptableAnswers: ['&collectTask'],
              hint: '第一个参数传入线程启动函数名，后续依次传该函数的实参'
            },
            {
              id: 'blank2',
              placeholder: '阻塞等待线程结束调用',
              answer: 'join()',
              acceptableAnswers: ['join( )'],
              hint: '需要阻塞等子线程完成再退出 main，调用 join()'
            }
          ],
          explanation: 'C++11 起 std::thread 析构前若仍是 joinable 状态未处理，会立刻触发 terminate() 崩溃；主线程要等子线程结果必用 join()。'
        }
      ]
    },
    {
      id: 'ch10-3',
      chapterId: 'ch10',
      order: 3,
      title: '10.3 std::mutex、条件变量与线程池架构',
      mode: 'core',
      estimatedMinutes: 21,
      analogy: '每次来一个采样任务就现招工人再解雇（频繁创建销毁线程）开销极大；线程池提前养好固定数量的工人，在任务队列门口靠条件变量“有活通知抢锁领单、没活睡觉等待”不空转耗 CPU，干完通过 mutex 锁安全提交结果。',
      problemContext: '多路线程同时 push/pop 共享任务队列会让链表或容器内部结构损坏；如果手动写 mtx.lock() 却在中间分支提前 return 忘了 mtx.unlock() 就会永久死锁；工作线程若写 while(queue.empty()) {} 死等则会把 CPU 跑满 100%。',
      labId: 'concurrency-pool',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: '线程池核心同步与工作循环实现（PPT 13 · S54-S60）',
          pptRef: 'PPT 13 · S54-S60',
          code: `#include <mutex>
#include <condition_variable>
#include <queue>
#include <functional>
#include <vector>
#include <thread>
using namespace std;

class SimplePool {
    vector<thread> workers;
    queue<function<void()>> tasks;
    mutex mtx;                                // 保护任务队列 tasks 与 stop 标志的互斥锁
    condition_variable cv;                    // 队列空时休眠，新任务入队时唤醒工人线程
    bool stop = false;

public:
    void enqueue(function<void()> task) {
        {
            lock_guard<mutex> lk(mtx);        // RAII 自动加锁：离开此花括号作用域必自动解锁！
            tasks.push(move(task));
        }                                     // 缩小临界区：先解锁再通知，避免工人醒来立刻撞锁
        cv.notify_one();                      // 唤醒一个等待中的工作线程
    }

    void workerLoop() {
        while (true) {
            function<void()> task;
            {
                unique_lock<mutex> lk(mtx);   // condition_variable 必须配 unique_lock（中途会临时解锁）
                cv.wait(lk, [this] {          // 谓词保护：同时解决虚假唤醒！队列非空或停机才醒
                    return stop || !tasks.empty();
                });
                if (stop && tasks.empty()) return; // 确认停机且任务清零才安全退出线程
                task = move(tasks.front());
                tasks.pop();
            }                                 // 走出临界区：尽早释放互斥锁
            task();                           // 在无锁状态下并发执行耗时任务！
        }
    }
};`
        },
        {
          type: 'trap',
          title: '并发同步四大高频失分点（PPT 13 · S54-S60）',
          body: '① 工程代码用 lock_guard<mutex> 或 unique_lock<mutex> 托管加解锁，不要裸写 mtx.lock()/unlock()，防止分支提前 return 造成永久死锁；② condition_variable::wait 必须配合 unique_lock 且尽量带 lambda 谓词防虚假唤醒；③ 取出任务后必须在“临界区花括号之外”执行 task()，否则锁一直不放，线程池退化成单线程排队；④ std::future<T> 可对接异步任务在主线程调用 .get() 阻塞获取计算返回值。'
        }
      ],
      microExercises: [
        {
          id: 'ch10-ex-3',
          title: '随堂补全 · 线程池入队保护与条件变量唤醒防线',
          prompt: '补全线程安全队列入队时的 RAII 自动互斥锁，以及工作线程等待任务时的条件变量谓词判断。',
          codeTemplate: `void pushTask(function<void()> job) {
    {{blank1}} lock(mtx);                    // RAII 自动加解锁
    tasks.push(move(job));
    cv.notify_one();
}

// 工作线程阻塞等待（直到需要停止 stop==true 或队列非空）：
cv.wait(ulock, [&] { return {{blank2}}; });`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '互斥锁守卫类型',
              answer: 'lock_guard<mutex>',
              acceptableAnswers: ['std::lock_guard<std::mutex>', 'unique_lock<mutex>', 'std::unique_lock<std::mutex>'],
              hint: '普通作用域自动加解锁优先使用 std::lock_guard<std::mutex>'
            },
            {
              id: 'blank2',
              placeholder: '唤醒继续执行条件',
              answer: 'stop || !tasks.empty()',
              acceptableAnswers: ['!tasks.empty() || stop'],
              hint: '要么收到停机信号 stop，要么任务队列里还有任务（非空）'
            }
          ],
          explanation: 'lock_guard<mutex> 保证离开作用域必释放锁；cv.wait 配合条件谓词 stop || !tasks.empty() 可精确拦截系统虚假唤醒。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch10-chk-1',
      statement: '牢记 RS-232 单端全双工 ~15m、RS-485 差分半双工 ~1200m；以及 9600,N,8,1 每字节 10 bit 的含义',
      examTip: '算实际每秒字节数必须除以 10（1起始+8数据+1停止）'
    },
    {
      id: 'ch10-chk-2',
      statement: '清楚 std::thread 离开作用域前未调用 join() 或 detach() 必定触发程序崩溃',
      examTip: 'join() 等子线程完，detach() 后台跑'
    },
    {
      id: 'ch10-chk-3',
      statement: '默写线程池工作函数记住三要诀：unique_lock 配 cv.wait 带谓词、走出临界区后再执行 task()、先解锁再 notify',
      examTip: '若锁着互斥量执行 task() 会导致全部工作线程串行卡死'
    }
  ]
};
