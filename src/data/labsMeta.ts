import type { ChapterId, LabId } from '../types';

export interface LabMeta {
  id: LabId;
  chapterId: ChapterId;
  title: string;
  subtitle: string;
  examFocus: string;
  guideLine: string;
}

export const LABS_META: LabMeta[] = [
  {
    id: 'pointer-memory',
    chapterId: 'ch01',
    title: '指针地址、const 权限与堆内存实验室',
    subtitle: '直观观察地址箭头重定向、const 权限拦截与 new/delete 堆泄漏过程',
    examFocus: '对应第 1、3 章核心考点（例 1-13 / 动态数组销毁前移位泄漏）',
    guideLine: '单步执行指针赋值、const 写入测试与堆内存分配释放，实时查看内存单元数值与悬空警报。'
  },
  {
    id: 'recursion-stack',
    chapterId: 'ch02',
    title: '递归调用栈压栈 / 弹栈可视化实验室',
    subtitle: '以 Fibonacci(n) 演练函数栈帧逐层压入、基准触底与结果逐层回传',
    examFocus: '对应第 2 章（PPT 3 递归三要素与 FILO 调用栈原理）',
    guideLine: '调节递归阶数 n=3..5 并单步推进，看清栈帧深度如何变化以及重叠子问题重复计算代价。'
  },
  {
    id: 'linked-list-josephus',
    chapterId: 'ch04',
    title: '单链表指针重连 & 约瑟夫环循环链表实验室',
    subtitle: '演练表头/p后/删除重连，以及可调参数的约瑟夫环报数出列全过程',
    examFocus: '对应第 4 章大题必考点（PPT 6 单链表重连顺序与 Jonse 大题）',
    guideLine: '切换“单链表操作 / 约瑟夫环”模式，设置 n、起点 i、间隔 d，逐步跟踪前驱 q 与游标 p 报数出列。'
  },
  {
    id: 'deep-shallow-copy',
    chapterId: 'ch05',
    title: '浅拷贝双重释放崩溃 vs 深拷贝独立克隆实验室',
    subtitle: '同屏对比 PPT 例 6-13 默认浅拷贝崩溃瞬间与例 6-14 深拷贝独立堆区保护',
    examFocus: '对应第 5 章大题必考点（例 6-13 → 例 6-14 深拷贝构造与 operator=）',
    guideLine: '切换浅拷贝与深拷贝模式播放构造到析构全过程，亲眼见证第二次 delete[] 为何炸毁同一地址。'
  },
  {
    id: 'inheritance-vtable',
    chapterId: 'ch08',
    title: '继承构造析构时间轴 & vptr/vtable 多态派发实验室',
    subtitle: '按时间轴点亮三层继承构造顺序，并实时切换 Sensor 子类观察虚表跳转',
    examFocus: '对应第 7、8 章核心与压轴大题（Point→Circle→Cylinder 与 Sensor 巡检）',
    guideLine: '点击切换 Base* 指针指向的具体传感器子类，观察非虚静态联编与 virtual 动态查表的分叉路径。'
  },
  {
    id: 'concurrency-pool',
    chapterId: 'ch10',
    title: '互斥锁抢占 & 线程池任务队列调度实验室',
    subtitle: '模拟 std::mutex 加锁阻塞等待、任务入队唤醒与工作线程并发出队执行',
    examFocus: '对应第 10 章（PPT 13 lock_guard 临界区、condition_variable 与线程池循环）',
    guideLine: '向线程池投递采集任务或触发锁竞争，实时查看任务队列、互斥锁持有者与各线程状态流转。'
  },
  {
    id: 'tcp-socket',
    chapterId: 'ch11',
    title: 'TCP 三次握手 & Socket Server/Client 状态机实验室',
    subtitle: '演示 SYN / SYN+ACK / ACK 报文往返，以及 listen → accept → recv API 联动',
    examFocus: '对应第 11 章（PPT 14 网络通信三次握手与 Winsock API 顺序大题）',
    guideLine: '逐步驱动客户端与服务端状态推进，观察三次握手报文与 sClient 独立通信套接字如何建立。'
  }
];

export function getLabMetaById(id: LabId): LabMeta | undefined {
  return LABS_META.find((lab) => lab.id === id);
}
