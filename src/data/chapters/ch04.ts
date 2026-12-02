import type { Chapter } from '../../types';

export const ch04: Chapter = {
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
    {
      id: 'ch04-1',
      chapterId: 'ch04',
      order: 1,
      title: '4.1 结构体定义、内存分布与 . / -> 访问',
      mode: 'core',
      estimatedMinutes: 12,
      analogy: '记录一条采样信息时，分开建 4 个并行数组就像把同一个病人的姓名、体温、心电图分别塞进 4 个不同的抽屉；结构体就是给每人建一个独立档案袋，所有资料装在一起不串行。',
      problemContext: '工业环境监测设备每次采集都要记录传感器 ID（字符串）、类型（int）、采样值（double）和时间戳。若用多个独立数组并行存放，删掉一条干扰数据时很容易漏删其中一列导致彻底错位。',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: '结构体类型定义与点(.) / 箭头(->) 访问（PPT 6 · S7-S18）',
          pptRef: 'PPT 6 · S7-S18',
          code: `#include <iostream>
using namespace std;

struct SensorRecord {                // 把不同类型成员打包为自定义复合类型
    char id[16];                     // 传感器编号
    int type;                        // 1:温度 2:湿度 3:CO2
    double value;                    // 采样物理量
};                                   // 结构体定义末尾分号绝不能漏！

int main() {
    SensorRecord rec = {"T-01", 1, 25.6};
    SensorRecord* ptr = &rec;        // 结构指针存首地址，自身只占 4B/8B

    rec.value = 26.1;                // 结构变量访问成员用点运算符 .
    ptr->type = 2;                   // 结构指针访问成员用箭头 ->（等价于 (*ptr).type）

    SensorRecord logs[10];           // 结构数组：批量存储 10 条采集记录
    logs[0].value = 24.8;
    return 0;
}`
        },
        {
          type: 'trap',
          title: '高频细节：struct 定义漏分号 & sizeof(指针) 陷阱（PPT 6 · S10-S11）',
          body: 'PPT S10-S11 特意对比了 sizeof(worker1) 与 sizeof(Emp)：结构变量本身的大小是各成员占用字节之和（加内存对齐填充），而指向它的结构指针 Emp 无论结构体多大，本身大小永远只是一个机器字长的地址（32 位系统 4 字节，64 位系统 8 字节）！手写定义 struct 结束大括号后面的分号 ; 也绝对不能忘。'
        }
      ],
      microExercises: [
        {
          id: 'ch04-ex-1',
          title: '随堂补全 · 指针方式安全访问结构体成员',
          prompt: '补全结构指针声明与通过箭头运算符写入采样数值的语句。',
          codeTemplate: `struct NodeData {
    int id;
    double temp;
};

NodeData rec = {101, 22.5};
{{blank1}} p = &rec;
{{blank2}} = 26.8;                   // 通过结构指针修改 temp 成员`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '结构体指针类型',
              answer: 'NodeData*',
              acceptableAnswers: ['NodeData *', 'struct NodeData*', 'struct NodeData *'],
              hint: 'C++ 中定义结构体变量或指针时可直接用结构体名 NodeData 加 *'
            },
            {
              id: 'blank2',
              placeholder: '指针访问 temp 成员',
              answer: 'p->temp',
              acceptableAnswers: ['(*p).temp'],
              hint: '结构指针访问成员使用箭头运算符 ->'
            }
          ],
          explanation: '结构变量用 rec.temp，结构指针用 p->temp（或 (*p).temp，注意括号不能省因为 . 优先级高于 *）。'
        }
      ]
    },
    {
      id: 'ch04-2',
      chapterId: 'ch04',
      order: 2,
      title: '4.2 单链表构建、遍历与增删指针重连',
      mode: 'core',
      estimatedMinutes: 22,
      analogy: '单链表是一场寻宝接力赛：每个节点口袋里除了自己的数据，只塞着下一站的纸条地址。插入新人必须先把后面那站的地址抄给新人，再把上一站的纸条改成新人；顺序一反，整条后半段队伍当场失联！',
      problemContext: '传感器持续上报数据，需要随时把受干扰的异常记录从中间删掉，同时总条数未知。数组在中间删元素必须成片搬移元素（O(n)）且固定容量容易越界；链表靠 next 指针动态串联离散节点，中间增删只需改 2 根指针线。',
      labId: 'linked-list-josephus',
      tracerIds: ['tracer-linked-list'],
      blocks: [
        {
          type: 'table',
          title: '数组 vs 链表核心操作效率对比（PPT 6 · S23）',
          headers: ['操作 / 特性', '顺序数组', '动态单链表'],
          rows: [
            ['内存排布', '必须连续一整块', '节点分散在堆区，靠 next 链接'],
            ['随机按序号读取', 'O(1) 直接下标定位', 'O(n) 必须从 head 逐个往后找'],
            ['已知位置中间插入/删除', 'O(n) 需要大面积移动后续元素', 'O(1) 直接修改 next 指针重连'],
            ['容量与越界风险', '大小预先固定，易溢出越界', '按需 new 节点，无固定容量上限']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '尾插法建表、遍历与 5 种指针重连模板（PPT 6 · S31-S43）',
          pptRef: 'PPT 6 · S31-S43',
          code: `struct Node {
    int data;
    Node* next;                      // 指向后继同类型结点的指针
};

// 1. 尾插法创建含 n 个结点的单链表（1..n）
Node* CreateList(int n) {
    if (n <= 0) return nullptr;
    Node* head = new Node{1, nullptr};  // 首结点单独生成，head 始终钉在表头不动
    Node* p = head;                  // p 充当游标，始终跟踪当前链表尾结点
    for (int i = 2; i <= n; i++) {
        Node* s = new Node{i, nullptr};
        p->next = s;                 // 新结点挂到当前尾结点后面
        p = s;                       // 尾游标后移到新结点
    }
    return head;
}

// 2. 表头插入 *s：先连后继，再改 head
void insertFront(Node*& head, Node* s) {
    s->next = head;                  // 注意传入 Node*& 才能真正更新调用方 head
    head = s;
}

// 3. 在 *p 之后插入 *s（核心顺序铁律）
void insertAfter(Node* p, Node* s) {
    s->next = p->next;               // 必须先保住原后继 p->next！顺序绝对不能反
    p->next = s;
}

// 4. 在 *p 之前插入 *s（需提供前驱 q）
void insertBefore(Node* q, Node* p, Node* s) {
    s->next = p;
    q->next = s;
}

// 5. 删除前驱 q 后面的结点 *p
void deleteAfter(Node* q, Node* p) {
    q->next = p->next;               // 先跨过 *p 把链子接好
    delete p;                        // 再释放 *p 的堆内存，顺序反转即产生野指针访问！
}`
        },
        {
          type: 'trap',
          title: '单链表大题两大 0 分禁区：写反重连顺序 & 遍历丢判空',
          body: '① 在 *p 后插 *s 时如果先写 p->next = s; 再写 s->next = p->next;，此时 p->next 已经被覆盖成 s 自己，结果 s->next = s 直接连成死循环！② PPT S34/S36 写的 while (p->next != NULL) 一旦遇到空表 head == nullptr 就会当场空指针崩溃；写循环遍历链表优先写 while (p != nullptr) { ... p = p->next; }，天然兼容空链表与单结点表。'
        }
      ],
      microExercises: [
        {
          id: 'ch04-ex-2',
          title: '随堂补全 · 正确顺序完成 *p 后插结点与安全删结点',
          prompt: '补全 *p 之后插入新结点 *s 的第 1 步，以及删除 *p（前驱为 *q）的断链语句。',
          codeTemplate: `// 在结点 *p 之后插入新结点 *s（严防断链失联）
{{blank1}}
p->next = s;

// 删除由前驱 q 指向的结点 *p
{{blank2}}
delete p;`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '先保住原后继链',
              answer: 's->next = p->next;',
              acceptableAnswers: ['s->next=p->next;', 's -> next = p -> next ;'],
              hint: '修改 p->next 之前，先把 p 原来指着的后继地址存进 s->next'
            },
            {
              id: 'blank2',
              placeholder: '前驱跳过 p 直连后继',
              answer: 'q->next = p->next;',
              acceptableAnswers: ['q->next=p->next;', 'q -> next = p -> next ;'],
              hint: '先让前驱 q 的 next 绕过 p 指向 p->next，之后才能安全 delete p'
            }
          ],
          explanation: '链表操作的核心原则就是“先牵新线、保住后继，再改旧线或 delete 节点”。'
        }
      ]
    },
    {
      id: 'ch04-3',
      chapterId: 'ch04',
      order: 3,
      title: '4.3 约瑟夫环循环链表大题与栈/队列/树速览',
      mode: 'core',
      estimatedMinutes: 21,
      analogy: '约瑟夫环就像一圈人围坐报数：报数指针每走一步，背后必须紧跟着一个“收尾影卫” q 帮着善后；走满 interval 步的人一出列，影卫就立刻把缺口补上，循环往复直到最后一人独立成环。',
      problemContext: '这是《测控软件设计基础》闭卷大题的常客：n 个人围成环，从第 i 个人起由 1 至 d 报数，报到 d 者出列直至环空。核心考验“尾首相连构环”与“双指针同步步进删节点”的指针操控基本功。',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: '约瑟夫环（Jonse）完整建环与报数出列实现（PPT 6 · S48-S53 精校版）',
          pptRef: 'PPT 6 · S48-S53',
          code: `#include <iostream>
using namespace std;

struct Jonse {
    int code;
    Jonse* next;
};

// 1. 建立含 n 个结点的单向循环链表（编号 1..n）
Jonse* Create(int n) {
    if (n <= 0) return nullptr;
    Jonse* h = new Jonse{1, nullptr};
    Jonse* p = h;
    for (int i = 2; i <= n; i++) {
        p->next = new Jonse{i, nullptr};
        p = p->next;
    }
    p->next = h;                     // 关键：尾结点 next 指回首结点 h，形成闭环
    return h;
}

// 2. 从第 i 个人开始，每报数到 d 出列（例 n=8, i=1, d=3 -> 3 6 1 5 2 8 4 7）
void Out(Jonse* h, int i, int d) {
    if (h == nullptr || d <= 0) return;
    Jonse* p = h;
    Jonse* q = h;
    while (q->next != h) q = q->next;  // 找 h 的前驱作为紧随其后的“影卫 q”

    for (int k = 1; k < i; k++) {      // 定位到第 i 个起点，q 与 p 同步前行保持紧邻
        q = p;
        p = p->next;
    }

    while (p != p->next) {             // 环中至少还有 2 个结点时循环
        for (int k = 1; k < d; k++) {  // 当前节点算第 1 声，再往后走 d-1 步即报到 d
            q = p;
            p = p->next;
        }
        cout << p->code << '\t';       // 出列打印
        q->next = p->next;             // 从环中摘除 p
        delete p;                      // 释放当前节点堆内存
        p = q->next;                   // p 移向下一个继续从 1 报数的节点
    }
    cout << p->code << endl;           // 输出最后独立成环的结点
    delete p;                          // 释放最后一个结点，保证零内存泄漏
    p = nullptr;
}`
        },
        {
          type: 'table',
          title: '数据结构三大基础模型概念速记（PPT 6 · S55-S57）',
          headers: ['结构', '核心存取规则', '典型应用场景'],
          rows: [
            ['栈 (Stack)', '先进后出 / 后进先出 (FILO / LIFO)，仅栈顶进出', '函数递归调用栈、括号匹配、表达式求值'],
            ['队列 (Queue)', '先进先出 (FIFO)，队尾入、队头出', '线程池任务队列、串口/网络接收缓冲区'],
            ['树 (Tree)', '一对多层次非线性结构，由根、分支与叶节点组成', '目录系统、表达式树、数据库索引（B+树）']
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch04-ex-3',
          title: '随堂补全 · 约瑟夫环闭环、循环终止条件与安全出列',
          prompt: '补全循环链表最后首尾闭合的一行、循环判断环未只剩 1 人的条件，以及删除出列节点后的指针重置。',
          codeTemplate: `// 1. 建表收尾：让尾结点 p 指向头结点 h 形成圆环
{{blank1}}

// 2. 只要环中节点数大于 1 就继续报数淘汰：
while ({{blank2}}) {
    for (int k = 1; k < d; k++) { q = p; p = p->next; }
    q->next = p->next;
    delete p;
    {{blank3}}                       // p 指向下一轮从 1 开始报数的起点
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '尾首闭合语句',
              answer: 'p->next = h;',
              acceptableAnswers: ['p->next=h;', 'p -> next = h ;'],
              hint: '把最后一个节点 p 的 next 赋值为头节点指针 h'
            },
            {
              id: 'blank2',
              placeholder: '环中节点不止一个的条件',
              answer: 'p != p->next',
              acceptableAnswers: ['p->next != p', 'p!=p->next', 'q != p'],
              hint: '循环链表只剩最后一个节点时，它的 next 会指向自己'
            },
            {
              id: 'blank3',
              placeholder: '出列后移动 p 到下一起点',
              answer: 'p = q->next;',
              acceptableAnswers: ['p=q->next;', 'p = q -> next ;'],
              hint: '刚刚已让 q->next 接上了 p 的原后继，所以 p 从 q->next 重新出发'
            }
          ],
          explanation: '当只剩最后一个结点时，p->next == p（即不满足 p != p->next）跳出主循环，单独输出并 delete 即可避免对空环继续访问。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch04-chk-1',
      statement: 'struct 定义结束大括号后不漏分号；能分清 sizeof(结构体变量) 与 sizeof(结构指针)',
      examTip: '指针永远只占 1 个地址长度（4B/8B），与结构体成员多少无关'
    },
    {
      id: 'ch04-chk-2',
      statement: '手写单链表插入 *s 时，必须“先接 s->next，再改前驱 next”，写反直接零分',
      examTip: '删除节点同理：先绕开节点重连 q->next = p->next，再 delete p'
    },
    {
      id: 'ch04-chk-3',
      statement: '能默写约瑟夫环 Create(n) 与 Out(h, i, d)，说清为何先找前驱 q 以及为何内层循环 k < d',
      examTip: '手推 n=8, i=1, d=3 第一轮报 1,2,3（移动 d-1=2 步），出列 3'
    },
    {
      id: 'ch04-chk-4',
      statement: '记住栈是 FILO（后进先出）、队列是 FIFO（先进先出）',
      examTip: '选择题概念必考点'
    }
  ]
};
