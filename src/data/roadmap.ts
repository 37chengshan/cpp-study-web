import type { RoadmapDay } from '../types';

export const ROADMAP_DAYS: RoadmapDay[] = [
  {
    day: 1, phase: 'foundation', phaseLabel: '核心基础', chapterIds: ['ch01'], recommendedLabId: 'pointer-memory',
    title: '指针与 const 权限', focus: '通过地址追踪区分变量、指针槽位和间接访问权限。', estimatedMinutes: 65,
    tasks: ['追踪 p → p1 → value 三层关系并标出每个表达式的类型', '闭卷写出二级指针交换与两种 const 指针声明', '核对本章自检项'],
  },
  {
    day: 2, phase: 'foundation', phaseLabel: '核心基础', chapterIds: ['ch02'], recommendedLabId: 'recursion-stack',
    title: '递归、回调与模板', focus: '手推栈帧、阅读函数指针声明并实现泛型比较。', estimatedMinutes: 75,
    tasks: ['逐层跟踪 Fibonacci(5) 的调用和返回', '默写 compute / evaluate 分发与 compare 模板', '用一道读程序题检查局部地址的生存期'],
  },
  {
    day: 3, phase: 'foundation', phaseLabel: '核心基础', chapterIds: ['ch03'], recommendedLabId: 'pointer-memory',
    title: '数组、堆内存与字符串', focus: '用存储期、行指针和字符串边界做三道小推演。', estimatedMinutes: 65,
    tasks: ['对照 static 局部与自动变量的两次调用结果', '画出二维数组 a + 1 和 *a + 1 的偏移', '闭卷写 new[] / delete[] 配对与 C 字符串拼接'],
  },
  {
    day: 4, phase: 'foundation', phaseLabel: '核心基础', chapterIds: ['ch04'], recommendedLabId: 'linked-list-josephus',
    title: '结构体与单链表', focus: '画出每次插入和删除涉及的链接，跑通约瑟夫环。', estimatedMinutes: 80,
    tasks: ['在实验室分别操作头插、前插、后插和删头', '手写按值删除，核对空表、唯一结点和未命中情况', '手工追踪 n=8、start=1、step=3 的出列序列'],
  },
  {
    day: 5, phase: 'oop-core', phaseLabel: '面向对象', chapterIds: ['ch05'], recommendedLabId: 'deep-shallow-copy',
    title: 'Sensor 封装与拷贝', focus: '把量程和对象所有权落到构造、赋值、析构。', estimatedMinutes: 80,
    tasks: ['写出含构造初始化列表、告警和静态计数的 Sensor', '对照两份堆资源的释放过程', '闭卷复现例 6-13 到例 6-14 的修订'],
  },
  {
    day: 6, phase: 'oop-core', phaseLabel: '面向对象', chapterIds: ['ch06'],
    title: '运算符重载', focus: '写准形参、返回值和对象是否被修改。', estimatedMinutes: 60,
    tasks: ['比较 MeasVal 的 + 与 Complex 的 +=', '手写可链式使用的 <<', '用 Increase 的两条赋值语句追踪前置和后置 ++'],
  },
  {
    day: 7, phase: 'oop-core', phaseLabel: '面向对象', chapterIds: ['ch07'], recommendedLabId: 'inheritance-vtable',
    title: '继承构造与菱形结构', focus: '让构造顺序、继承权限和共享虚基类逐一对应。', estimatedMinutes: 75,
    tasks: ['画出 Point → Circle → Cylinder 的构造和析构顺序', '闭卷重写三层初始化列表与流输出', '把普通菱形改成虚基类，并指出由谁初始化共享基类'],
  },
  {
    day: 8, phase: 'oop-core', phaseLabel: '面向对象', chapterIds: ['ch08'], recommendedLabId: 'inheritance-vtable',
    title: '虚函数与异质对象', focus: '用基类接口完成巡检和发薪，再正确释放对象。', estimatedMinutes: 85,
    tasks: ['查看虚调用怎样从基类指针到派生实现', '默写带虚析构的 Sensor 和 inspectAll', '按数组和链表两种方式销毁 Employee 对象'],
  },
  {
    day: 9, phase: 'engineering', phaseLabel: '工程模块', chapterIds: ['ch09'],
    title: '文本流与二进制文件', focus: '用流状态判断记录是否完整，并实现随机读。', estimatedMinutes: 65,
    tasks: ['对照同一个整数的文本和二进制表示', '默写 read / write 循环并解释 EOF 与截断的区别', '用 seekg 从二进制文件读取指定序号'],
  },
  {
    day: 10, phase: 'engineering', phaseLabel: '工程模块', chapterIds: ['ch10'], recommendedLabId: 'concurrency-pool',
    title: '线程同步与串口', focus: '把锁的生存期和调度谓词写对，回顾串口字符帧。', estimatedMinutes: 75,
    tasks: ['画出含校验位的 8 位异步串口字符帧', '比较 RS-232 与两线 RS-485 的电气传输方式', '手写锁内取任务、锁外执行的 workerLoop'],
  },
  {
    day: 11, phase: 'engineering', phaseLabel: '工程模块', chapterIds: ['ch11'], recommendedLabId: 'tcp-socket',
    title: 'TCP/IP 分层和 Socket', focus: '从端点寻址推到监听、连接和收发。', estimatedMinutes: 70,
    tasks: ['手算课件 IPv4 示例的网络地址与广播地址', '在实验室逐步对照三次握手和服务端 API', '写出收发循环并处理短写、对端关闭和错误'],
  },
  {
    day: 12, phase: 'engineering', phaseLabel: '工程模块', chapterIds: ['ch12'],
    title: 'Windows 消息、E-R 和 SQL', focus: '在事件派发和关系表上各做一轮闭卷速写。', estimatedMinutes: 65,
    tasks: ['从 tagMSG 中指出消息编号和参数，写出 GetMessage 的三类结果', '画选课 M:N 与授课 1:N 并落为表结构', '闭卷写一组 DISTINCT、LIKE 和按联合键增删改语句'],
  },
  {
    day: 13, phase: 'oop-core', phaseLabel: '专题强化', chapterIds: ['ch04', 'ch05'], recommendedLabId: 'linked-list-josephus',
    title: '链表断链与独占资源', focus: '在纸面写全链表边界和深拷贝的异常路径。', estimatedMinutes: 95,
    tasks: ['限时写单链表四种修改和约瑟夫环', '默写 Name 的拷贝构造、赋值与析构', '按采分点自评，重做重连顺序和数组释放相关错题'],
  },
  {
    day: 14, phase: 'oop-core', phaseLabel: '专题强化', chapterIds: ['ch06', 'ch07', 'ch08'], recommendedLabId: 'inheritance-vtable',
    title: '多态压轴与构造时序', focus: '用新增类型验证接口扩展，再用虚析构验证销毁。', estimatedMinutes: 95,
    tasks: ['分别默写 Sensor 巡检和 Employee 发薪', '补写虚基类构造以及三种可链式运算符', '对照采分点修正覆盖签名和抽象类数组错误'],
  },
  {
    day: 15, phase: 'engineering', phaseLabel: '专题强化', chapterIds: ['ch09', 'ch10'], recommendedLabId: 'concurrency-pool',
    title: '文件流与线程池综合', focus: '追踪失败状态、等待条件与任务锁边界。', estimatedMinutes: 85,
    tasks: ['限时写文本和二进制读写、随机定位', '写出停止时耗尽队列的工作循环', '口述 eof、fail、互斥锁、条件变量和串口帧边界'],
  },
  {
    day: 16, phase: 'engineering', phaseLabel: '专题强化', chapterIds: ['ch10', 'ch11', 'ch12'], recommendedLabId: 'tcp-socket',
    title: 'Socket、SQL 与速记专题', focus: '用短题巩固串口、网络分层、Windows 消息与 E-R 图。', estimatedMinutes: 90,
    tasks: ['默写 TCP 服务端的 API 顺序和错误收尾', '按联合主键写 SQL 增删改，补一条 JOIN', '快速复盘串口引脚、IPv4 掩码、tagMSG 和两种 E-R 基数'],
  },
  {
    day: 17, phase: 'sprint', phaseLabel: '考前冲刺', chapterIds: ['ch01', 'ch02', 'ch04', 'ch05', 'ch08', 'ch09'],
    mockPaperId: 'mock-1', title: '闭卷限时模拟一', focus: '按 120 分钟完整作答，交卷后核对每条编程采分点。', estimatedMinutes: 145,
    tasks: ['完成全真模拟卷一', '将错题归入错题本或待二刷', '记录卡住最久的程序题和具体卡点'],
  },
  {
    day: 18, phase: 'sprint', phaseLabel: '考前冲刺', chapterIds: ['ch05', 'ch06', 'ch07', 'ch10', 'ch11', 'ch12'],
    mockPaperId: 'mock-2', title: '闭卷限时模拟二', focus: '按 120 分钟完成工程与面向对象综合题。', estimatedMinutes: 145,
    tasks: ['完成全真模拟卷二', '比较两份卷子的得分项和耗时', '重新默写所有漏掉的关键语句'],
  },
  {
    day: 19, phase: 'sprint', phaseLabel: '考前冲刺', chapterIds: ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'ch07', 'ch08', 'ch09', 'ch10', 'ch11', 'ch12'],
    title: '错题清零', focus: '按错题优先级二刷，复答后用采分点确认掌握。', estimatedMinutes: 90,
    tasks: ['先重做两套模拟卷中失分最多的题', '按错题本优先级完成剩余错题和待二刷题', '为每道仍未掌握的题写一句需要修正的判断'],
  },
  {
    day: 20, phase: 'sprint', phaseLabel: '考前冲刺', chapterIds: ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'ch07', 'ch08', 'ch09', 'ch10', 'ch11', 'ch12'],
    title: '十二章 1 分钟自检总盘点', focus: '每章用一分钟闭卷核对，再把关键签名与边界集中默写。', estimatedMinutes: 45,
    tasks: ['逐章完成 1 分钟自检清单', '闭卷速写断链次序、Rule of Three、虚析构、wait 谓词和 SQL 联合键', '核对仍未完成的自检项'],
  },
];
