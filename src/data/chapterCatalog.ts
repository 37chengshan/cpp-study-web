import type { Chapter, ChapterId, Section } from '../types';

export type SectionCatalogEntry = Pick<Section,
  'id' | 'chapterId' | 'order' | 'title' | 'mode' | 'estimatedMinutes' | 'labId' | 'tracerIds'> & {
  microExerciseCount: number;
};

export type ChapterCatalogEntry = Omit<Chapter, 'sections' | 'checklist'> & {
  sections: SectionCatalogEntry[];
};

// Keep this metadata in sync with the full chapters. See tests/catalogConsistency.test.ts.
export const CHAPTER_CATALOG: ChapterCatalogEntry[] = [
  {
    id: 'ch01',
    order: 1,
    title: '指针、引用与 const 权限',
    subtitle: '地址访问的底层法则与只读权限防线',
    pptSources: ['2.2 程序设计基础-数据.pptx'],
    mode: 'core',
    examWeight: 5,
    estimatedMinutes: 45,
    coreQuestionTypes: ['选择题（内存与输出推演）', '读程序写结果', 'const 合法性判断', '指针改错/填空大题'],
    thesis: '指针把内存门牌号交到代码手里，引用给门牌号起别名，const 则决定这把钥匙只能看还是能改。',
    sections: [
      { id: 'ch01-1', chapterId: 'ch01', order: 1, title: '1.1 地址、指针、二级指针与 void*', mode: 'core', estimatedMinutes: 16, labId: 'pointer-memory', tracerIds: ['tracer-pointer-const'], microExerciseCount: 1 },
      { id: 'ch01-2', chapterId: 'ch01', order: 2, title: '1.2 引用机制与 * / & 的上下文多义性', mode: 'core', estimatedMinutes: 14, microExerciseCount: 1 },
      { id: 'ch01-3', chapterId: 'ch01', order: 3, title: '1.3 const 权限防线（常量指针 vs 指针常量）', mode: 'core', estimatedMinutes: 15, microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch02',
    order: 2,
    title: '函数机制、递归、函数指针与模板',
    subtitle: '参数传递、调用栈帧、运行时回调与泛型封装',
    pptSources: ['3.程序控制结构.pptx', '4.0函数.pptx', '4.1函数指针（应用）.pptx'],
    mode: 'core',
    examWeight: 5,
    estimatedMinutes: 55,
    coreQuestionTypes: ['传参地址对比读程序', '悬垂指针判错', '函数指针声明辨析', '回调/模板补全大题'],
    thesis: '函数接口解决数据怎么安全进出、递归靠栈自动回溯、函数指针实现运行时动态换算法、模板则消除重复代码。',
    sections: [
      { id: 'ch02-1', chapterId: 'ch02', order: 1, title: '2.1 三种传参机制与返回局部指针陷阱', mode: 'core', estimatedMinutes: 14, microExerciseCount: 1 },
      { id: 'ch02-2', chapterId: 'ch02', order: 2, title: '2.2 递归原理与调用栈（Fibonacci 迭代 vs 递归）', mode: 'core', estimatedMinutes: 12, labId: 'recursion-stack', microExerciseCount: 1 },
      { id: 'ch02-3', chapterId: 'ch02', order: 3, title: '2.3 函数指针与回调架构（compute / evaluate）', mode: 'core', estimatedMinutes: 16, tracerIds: ['tracer-func-ptr'], microExerciseCount: 1 },
      { id: 'ch02-4', chapterId: 'ch02', order: 4, title: '2.4 内联函数、重载规则与 template<typename T>', mode: 'core', estimatedMinutes: 13, microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch03',
    order: 3,
    title: '内存分区、作用域、数组退化与动态分配',
    subtitle: '四区生命周期、二维数组指针与 new/delete 防泄漏',
    pptSources: ['5存储与作用域（课上）.pptx', '5数组1（课上）.pptx'],
    mode: 'core',
    examWeight: 5,
    estimatedMinutes: 50,
    coreQuestionTypes: ['static/作用域读程序题', '数组指针与二维数组地址选择题', '动态数组与内存泄漏改错', 'C 字符串 \\0 边界题'],
    thesis: '数据住在哪块内存区决定了它活多久；而数组一旦传参或遇上多维指针，必须靠类型阶梯而非直觉去算步长。',
    sections: [
      { id: 'ch03-1', chapterId: 'ch03', order: 1, title: '3.1 内存四区、static/extern 与块作用域遮蔽', mode: 'core', estimatedMinutes: 15, tracerIds: ['tracer-static-scope'], microExerciseCount: 1 },
      { id: 'ch03-2', chapterId: 'ch03', order: 2, title: '3.2 数组退化、指针数组 vs 数组指针与二维数组地址', mode: 'core', estimatedMinutes: 18, microExerciseCount: 1 },
      { id: 'ch03-3', chapterId: 'ch03', order: 3, title: '3.3 new/delete 堆内存管理与 C 字符串 \\0 陷阱', mode: 'core', estimatedMinutes: 17, labId: 'pointer-memory', microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch04',
    order: 4,
    title: '结构体与链表实战',
    subtitle: '异构数据打包、单链表断链重连与约瑟夫环大题',
    pptSources: ['6类与对象_结构体与链表.pptx'],
    mode: 'core',
    examWeight: 5,
    estimatedMinutes: 55,
    coreQuestionTypes: ['单链表增删指针重连填空', '约瑟夫环循环链表实现大题', '结构体成员访问与 sizeof', '数据结构概念选择题'],
    thesis: '结构体把散乱字段打包成一条记录，链表则把死板的连续数组拆成靠指针串联的活节点——先接新线再断旧线，才不会把后续节点弄丢。',
    sections: [
      { id: 'ch04-1', chapterId: 'ch04', order: 1, title: '4.1 结构体定义、内存分布与 . / -> 访问', mode: 'core', estimatedMinutes: 12, microExerciseCount: 1 },
      { id: 'ch04-2', chapterId: 'ch04', order: 2, title: '4.2 单链表构建、遍历与增删指针重连', mode: 'core', estimatedMinutes: 22, labId: 'linked-list-josephus', tracerIds: ['tracer-linked-list'], microExerciseCount: 1 },
      { id: 'ch04-3', chapterId: 'ch04', order: 3, title: '4.3 约瑟夫环循环链表大题与栈/队列/树速览', mode: 'core', estimatedMinutes: 21, microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch05',
    order: 5,
    title: '类、对象与深浅拷贝',
    subtitle: 'Sensor 封装思维、构造析构顺序与深浅拷贝崩溃排查',
    pptSources: ['2.1面向对象设计基础-circle.pptx', '7.类与对象2 _类 (1).pptx'],
    mode: 'core',
    examWeight: 5,
    estimatedMinutes: 60,
    coreQuestionTypes: ['深浅拷贝修复大题（例 6-13/6-14）', 'Sensor 完整类设计大题', '构造析构/static/const 读程序题', 'friend/this 概念选择题'],
    thesis: '类把数据与操作锁进同一个保护壳，构造函数在出生时配齐资源，深拷贝保证每份堆内存各自独立，绝不共用同一块地基两次拆除。',
    sections: [
      { id: 'ch05-1', chapterId: 'ch05', order: 1, title: '5.1 封装与 Sensor 类、class vs struct、this 指针', mode: 'core', estimatedMinutes: 13, microExerciseCount: 1 },
      { id: 'ch05-2', chapterId: 'ch05', order: 2, title: '5.2 构造/析构函数、初始化列表与构造重载', mode: 'core', estimatedMinutes: 14, microExerciseCount: 1 },
      { id: 'ch05-3', chapterId: 'ch05', order: 3, title: '5.3 拷贝构造与深拷贝 vs 浅拷贝（例 6-13 → 例 6-14）', mode: 'core', estimatedMinutes: 20, labId: 'deep-shallow-copy', tracerIds: ['tracer-deep-copy'], microExerciseCount: 1 },
      { id: 'ch05-4', chapterId: 'ch05', order: 4, title: '5.4 常成员、static 静态成员、friend 友元与类包含', mode: 'core', estimatedMinutes: 13, microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch06',
    order: 6,
    title: '运算符重载',
    subtitle: 'MeasVal 融合算术、成员 vs 友元分工与前后置 ++',
    pptSources: ['8运算符重载 (1).pptx'],
    mode: 'core',
    examWeight: 4,
    estimatedMinutes: 45,
    coreQuestionTypes: ['运算符重载规则选择题', '成员 vs 友元重载填空/改错', '前后置 ++ 读程序题', '自定义类算术/输出实现大题'],
    thesis: '运算符重载本质上是把 a + b 翻译成 operator+ 函数调用；左边操作数是自己就用成员函数，左边是整数或 cout 就必须用友元函数。',
    sections: [
      { id: 'ch06-1', chapterId: 'ch06', order: 1, title: '6.1 重载规则与 MeasVal 测量值融合建模', mode: 'core', estimatedMinutes: 13, microExerciseCount: 1 },
      { id: 'ch06-2', chapterId: 'ch06', order: 2, title: '6.2 成员函数重载 vs 友元函数重载（TriCoor / Complex / <<）', mode: 'core', estimatedMinutes: 17, microExerciseCount: 1 },
      { id: 'ch06-3', chapterId: 'ch06', order: 3, title: '6.3 前置 ++ 与后置 ++(int) 哑元机制（Increase）', mode: 'core', estimatedMinutes: 15, tracerIds: ['tracer-inc-overload'], microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch07',
    order: 7,
    title: '继承与类层次设计',
    subtitle: '访问权限矩阵、构造析构顺序与菱形虚基类去重',
    pptSources: ['9继承.pptx'],
    mode: 'core',
    examWeight: 5,
    estimatedMinutes: 55,
    coreQuestionTypes: ['继承权限合法性选择题', '构造/析构执行顺序读程序', 'Point→Circle→Cylinder 继承实现大题', '菱形继承二义性与虚基类'],
    thesis: '继承抽出多类传感器共有的数据与接口，子类建设按“先基类、再成员、最后自己”盖楼，多路同源必须用 virtual public 合成唯一底座。',
    sections: [
      { id: 'ch07-1', chapterId: 'ch07', order: 1, title: '7.1 public / protected / private 继承权限矩阵', mode: 'core', estimatedMinutes: 15, microExerciseCount: 1 },
      { id: 'ch07-2', chapterId: 'ch07', order: 2, title: '7.2 构造/析构时序与 Point → Circle → Cylinder 实战', mode: 'core', estimatedMinutes: 20, labId: 'inheritance-vtable', tracerIds: ['tracer-inherit-order'], microExerciseCount: 1 },
      { id: 'ch07-3', chapterId: 'ch07', order: 3, title: '7.3 同名隐藏、static 继承、多继承与菱形虚基类', mode: 'core', estimatedMinutes: 20, microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch08',
    order: 8,
    title: '虚函数与运行时多态',
    subtitle: 'vptr/vtable 动态派发、虚析构、抽象类与 Sensor 巡检压轴',
    pptSources: ['10虚函数与多态.pptx'],
    mode: 'core',
    examWeight: 5,
    estimatedMinutes: 60,
    coreQuestionTypes: ['静态联编 vs 动态联编读程序', '虚函数覆盖三同及虚析构判错', 'Sensor 多态巡检压轴大题', 'Employee 抽象类工资系统大题'],
    thesis: '基类挂上 virtual 就给每个对象装了一张运行时路由表（vptr→vtable）；巡检框架只需认准基类指针，新增任何传感器都不改旧代码一字。',
    sections: [
      { id: 'ch08-1', chapterId: 'ch08', order: 1, title: '8.1 静态联编 vs 动态联编、virtual 与 vptr/vtable', mode: 'core', estimatedMinutes: 18, labId: 'inheritance-vtable', tracerIds: ['tracer-virtual-dispatch'], microExerciseCount: 1 },
      { id: 'ch08-2', chapterId: 'ch08', order: 2, title: '8.2 虚析构防泄漏、纯虚函数 = 0 与抽象类', mode: 'core', estimatedMinutes: 18, microExerciseCount: 1 },
      { id: 'ch08-3', chapterId: 'ch08', order: 3, title: '8.3 压轴实战：Sensor 巡检与 Employee 工资系统', mode: 'core', estimatedMinutes: 24, microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch09',
    order: 9,
    title: 'C++ 文件流操作',
    subtitle: '文本 vs 二进制底层差异、fstream 块读写与随机流指针定位',
    pptSources: ['12文件操作.pptx'],
    mode: 'core',
    examWeight: 4,
    estimatedMinutes: 40,
    coreQuestionTypes: ['文本 vs 二进制字节数计算选择题', '文件打开模式组合选择题', 'seekg/tellg 随机读写实现', 'eof() 末行重复陷阱改错'],
    thesis: '文件流只是连接内存和磁盘的字节管道；文本模式替你做字符翻译便于人看，二进制模式原封不动搬运内存字节，速度更快、精度不丢。',
    sections: [
      { id: 'ch09-1', chapterId: 'ch09', order: 1, title: '9.1 文本文件（ASCII）vs 二进制存储差异与 STL 面片案例', mode: 'core', estimatedMinutes: 12, microExerciseCount: 1 },
      { id: 'ch09-2', chapterId: 'ch09', order: 2, title: '9.2 文件流类体系、打开方式与文本/二进制块读写', mode: 'core', estimatedMinutes: 14, microExerciseCount: 1 },
      { id: 'ch09-3', chapterId: 'ch09', order: 3, title: '9.3 随机读写指针（seekg/seekp）与 eof() 陷阱', mode: 'core', estimatedMinutes: 14, microExerciseCount: 1 },
    ],
  },
  {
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
      { id: 'ch10-1', chapterId: 'ch10', order: 1, title: '10.1 【紧凑速记】串口通信、标准对比与异步帧格式', mode: 'compact', estimatedMinutes: 10, microExerciseCount: 1 },
      { id: 'ch10-2', chapterId: 'ch10', order: 2, title: '10.2 进程与线程、竞态条件、join() vs detach()', mode: 'core', estimatedMinutes: 14, microExerciseCount: 1 },
      { id: 'ch10-3', chapterId: 'ch10', order: 3, title: '10.3 std::mutex、条件变量与线程池架构', mode: 'core', estimatedMinutes: 21, labId: 'concurrency-pool', microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch11',
    order: 11,
    title: '网络分层速记与 Socket 通信',
    subtitle: 'TCP/IP 分层与 IP 子网计算速记、三次握手与 Socket API',
    pptSources: ['14网络通信.pptx'],
    mode: 'mixed',
    examWeight: 4,
    estimatedMinutes: 50,
    coreQuestionTypes: ['协议分层与 IP 子网计算选择题', 'TCP vs UDP 对比简答/选择', 'Socket Server/Client 步骤排序或代码填空大题'],
    thesis: 'IP 地址帮你找到全网哪台主机，端口号锁定这台主机里的哪个进程；Socket 把复杂的操作系统协议栈打包成 connect / listen / send / recv 五个清晰接口。',
    sections: [
      { id: 'ch11-1', chapterId: 'ch11', order: 1, title: '11.1 【紧凑速记】TCP/IP 分层、IP 分类与子网计算', mode: 'compact', estimatedMinutes: 14, microExerciseCount: 1 },
      { id: 'ch11-2', chapterId: 'ch11', order: 2, title: '11.2 TCP 三次握手、TCP vs UDP 与端口寻址', mode: 'core', estimatedMinutes: 14, microExerciseCount: 1 },
      { id: 'ch11-3', chapterId: 'ch11', order: 3, title: '11.3 Socket Server/Client 通信全流程与核心 API', mode: 'core', estimatedMinutes: 22, labId: 'tcp-socket', microExerciseCount: 1 },
    ],
  },
  {
    id: 'ch12',
    order: 12,
    title: 'Windows 消息速记与数据库 / SQL',
    subtitle: '事件驱动消息循环、E-R 关系模型与高频 SQL 实战语句',
    pptSources: ['11windows编程基础.pptx', '15数据库.pptx'],
    mode: 'mixed',
    examWeight: 4,
    estimatedMinutes: 45,
    coreQuestionTypes: ['Windows 消息机制与 tagMSG 选择题', 'E-R 图联系基数选择题（选课/授课）', 'SQL 增删改查手写/填空大题'],
    thesis: 'Windows 程序靠消息队列驱动窗口过程运转；关系数据库用二维表存数据、用 E-R 图理清实体联系，再靠声明式 SQL 语句精准增删改查。',
    sections: [
      { id: 'ch12-1', chapterId: 'ch12', order: 1, title: '12.1 【紧凑速记】Windows 事件驱动、tagMSG 与 MFC 要点', mode: 'compact', estimatedMinutes: 12, microExerciseCount: 1 },
      { id: 'ch12-2', chapterId: 'ch12', order: 2, title: '12.2 【紧凑速记】关系模型术语与 E-R 图（PPT 原题）', mode: 'compact', estimatedMinutes: 11, microExerciseCount: 1 },
      { id: 'ch12-3', chapterId: 'ch12', order: 3, title: '12.3 SQL 核心语句精讲（DDL/DML 与增删改查实战）', mode: 'core', estimatedMinutes: 22, microExerciseCount: 1 },
    ],
  },
];

const chaptersById = new Map<string, ChapterCatalogEntry>(
  CHAPTER_CATALOG.map((chapter) => [chapter.id, chapter]),
);
const orderedSections = CHAPTER_CATALOG.flatMap((chapter) =>
  chapter.sections.map((section) => ({ chapter, section })),
);
const sectionIndices = new Map(orderedSections.map(({ section }, index) => [section.id, index]));

export function getChapterCatalogEntry(id: string) {
  return chaptersById.get(id);
}

export function getAdjacentCatalogSections(sectionId: string) {
  const index = sectionIndices.get(sectionId);
  if (index === undefined) return {};
  return { prev: orderedSections[index - 1], next: orderedSections[index + 1] };
}

const chapterCache = new Map<ChapterId, Chapter>();
const pendingChapters = new Map<ChapterId, Promise<Chapter>>();

export function getCachedChapterById(id: ChapterId) {
  return chapterCache.get(id);
}

function importChapter(id: ChapterId): Promise<Chapter> {
  switch (id) {
    case 'ch01': return import('./chapters/ch01').then((module) => module.ch01);
    case 'ch02': return import('./chapters/ch02').then((module) => module.ch02);
    case 'ch03': return import('./chapters/ch03').then((module) => module.ch03);
    case 'ch04': return import('./chapters/ch04').then((module) => module.ch04);
    case 'ch05': return import('./chapters/ch05').then((module) => module.ch05);
    case 'ch06': return import('./chapters/ch06').then((module) => module.ch06);
    case 'ch07': return import('./chapters/ch07').then((module) => module.ch07);
    case 'ch08': return import('./chapters/ch08').then((module) => module.ch08);
    case 'ch09': return import('./chapters/ch09').then((module) => module.ch09);
    case 'ch10': return import('./chapters/ch10').then((module) => module.ch10);
    case 'ch11': return import('./chapters/ch11').then((module) => module.ch11);
    case 'ch12': return import('./chapters/ch12').then((module) => module.ch12);
  }
}

export function loadChapterById(id: ChapterId): Promise<Chapter> {
  const cached = chapterCache.get(id);
  if (cached) return Promise.resolve(cached);
  const pending = pendingChapters.get(id);
  if (pending) return pending;

  const loading = importChapter(id).then((chapter) => {
    chapterCache.set(id, chapter);
    return chapter;
  }).finally(() => pendingChapters.delete(id));
  pendingChapters.set(id, loading);
  return loading;
}
