import type { Chapter } from '../../types';

export const ch01: Chapter = {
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
    {
      id: 'ch01-1',
      chapterId: 'ch01',
      order: 1,
      title: '1.1 地址、指针、二级指针与 void*',
      mode: 'core',
      estimatedMinutes: 16,
      analogy: '变量名像写给快递员的收件人姓名，内存地址才是真实的楼栋门牌号；指针就是一张专门抄写别人门牌号的便签纸。',
      problemContext: '测控系统需要把温度、湿度、CO₂ 等多路不同字节长度的传感器数据汇总到同一模块处理。只靠普通变量名无法跨越函数边界原地修改数据，也无法统一接管未知类型的原始字节缓冲区，因此必须直接操作内存地址。',
      labId: 'pointer-memory',
      tracerIds: ['tracer-pointer-const'],
      blocks: [
        {
          type: 'flow',
          title: '老师课堂推演脉络：从数据三元组到指针层级',
          steps: [
            { label: 'Step 1 · 变量的内存三要素', detail: '每个变量在内存中都有唯一绑定：<名字, 类型, 首地址>。类型决定占用字节数（char 1B、int 4B、double 8B）以及二进制位如何解释。' },
            { label: 'Step 2 · 取址(&)与间址(*)', detail: '用 &a 拿到变量 a 的首地址；把这个地址存进指针变量 int *p = &a; 之后，*p 就等价于直接读写 a 所在的那块内存。' },
            { label: 'Step 3 · 二级指针(**)', detail: '指针变量 p 自己也占内存、也有门牌号 &p。存下“指针变量地址”的指针就是二级指针 int **q = &p;，用于间接修改指针本身的指向。' },
            { label: 'Step 4 · 无类型指针(void*)', detail: 'void *vp = &a; 只记录首地址不绑定字节宽度，充当“万能地址容器”，解引用前必须先强转回具体类型的指针。' }
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '一级指针、二级指针与 void* 类型强转（PPT 2.2 · S19-S23）',
          pptRef: 'PPT 2.2 · S19-S23',
          code: `#include <iostream>
using namespace std;

int main() {
    int i = 65;                      // 在栈上分配 4 字节整型，二进制对应 'A'
    int* p1 = &i;                    // p1 存储变量 i 的首地址
    int** p2 = &p1;                  // p2 存储指针变量 p1 自身的地址，**p2 == 65
    // p2 = &i;                      // 编译错误：类型不匹配，int** 不能接收 int* 地址

    void* vp = &i;                   // void* 可接收任意对象地址，丢弃类型宽度信息
    cout << *(int*)vp << endl;       // 强转为 int* 后按 4 字节读取，输出 65
    cout << *(char*)vp << endl;      // 小端序下强转为 char* 读首字节 65，输出 'A'
    // cout << *vp << endl;          // 编译错误：void* 未知目标字节数，禁止直接解引用
    return 0;
}`
        },
        {
          type: 'trap',
          title: '闭卷高频陷阱：二级指针错接普通地址 & void* 直接解引用',
          body: '考题常故意写 int **p2 = &i; 或直接解引用 *vp、*i。结论很死：几级指针就必须接比它低一级的地址；对非指针变量 *i 或无类型指针 *vp 解引用，编译器当场报错，选择题直接判语法错误。',
          wrongCode: `int i = 3;
int** p2 = &i;     // 错：&i 类型是 int*，不是 int**
void* vp = &i;
cout << *vp;       // 错：void* 禁止直接解引用或做 vp++ 算术运算`,
          rightCode: `int i = 3;
int* p1 = &i;
int** p2 = &p1;    // 对：&p1 类型正好是 int**
void* vp = &i;
int* ip = (int*)vp;
cout << *ip;       // 对：强转回具体指针后再解引用`
        }
      ],
      microExercises: [
        {
          id: 'ch01-ex-1',
          title: '随堂补全 · 二级指针与 void* 安全解引用',
          prompt: '补全下面代码中的两个空，使 p2 指向指针 p1，并通过 void* 指针正确读出整型值 65。',
          codeTemplate: `int val = 65;
int* p1 = &val;
int** p2 = {{blank1}};
void* vp = &val;
cout << **p2 << " " << *({{blank2}})vp << endl;`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '取 p1 地址',
              answer: '&p1',
              acceptableAnswers: ['& p1'],
              hint: 'p2 是二级指针，必须存放一级指针变量自己的地址'
            },
            {
              id: 'blank2',
              placeholder: '目标指针类型',
              answer: 'int*',
              acceptableAnswers: ['int *'],
              hint: '先把 void* 转回指向 int 的指针类型，外层 * 才能解引用'
            }
          ],
          explanation: '二级指针 p2 存放一级指针 p1 的地址（&p1），解引用两次 **p2 得到 val；void* 必须先强制转换为 int* 再通过外层 * 读取 4 字节整型。'
        }
      ]
    },
    {
      id: 'ch01-2',
      chapterId: 'ch01',
      order: 2,
      title: '1.2 引用机制与 * / & 的上下文多义性',
      mode: 'core',
      estimatedMinutes: 14,
      analogy: '如果说指针是另开一张写着门牌号的纸条（自己也要占空间），引用就是给同一个房间在门口多挂一块牌子——名字多了，门后还是那间屋。',
      problemContext: 'C++ 函数传参如果想修改实参或者避免拷贝大对象，用指针会充斥大量 * 和 & 符号且可能传入空指针；引用让“按地址访问”拥有和普通变量名完全一致的书写直觉。',
      blocks: [
        {
          type: 'paragraph',
          text: '声明 int &ra = a; 后，ra 与 a 共享完全相同的内存单元（&ra 与 &a 输出结果严格相等）。引用在声明时必须立即初始化绑定合法对象，一旦绑定终身不可改绑其他变量；没有“空引用”，也没有“引用的数组”。'
        },
        {
          type: 'table',
          title: '指针与引用的闭卷核心区别（PPT 2.2 · S26-S28）',
          headers: ['对比维度', '指针（int* pa = &a;）', '引用（int& ra = a;）'],
          rows: [
            ['是否占独立内存', '占独立内存（4B/8B），&pa != &a', '不独立占用户可见地址，&ra == &a'],
            ['定义时必须初始化', '不强制（但未初始化为野指针，极危险）', '必须初始化绑定，否则直接编译报错'],
            ['能否为空（nullptr）', '可以置为 nullptr / NULL', '绝不能为空，必须绑定真实对象'],
            ['中途能否改指他人', '可以随时重新赋值 pa = &b;', '终身从一而终，ra = b 只是把 b 的值赋给 a']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '运算符的多义性读程序经典题（PPT 2.2 · S32）',
          pptRef: 'PPT 2.2 · S32',
          code: `#include <iostream>
using namespace std;

int main() {
    int a = 5;
    int& ra = a;          // 声明语境中的 &：定义引用，ra 是 a 的别名
    int* p = &a;          // 声明中的 * 定义指针；表达式中的 & 取变量 a 地址
    a = ra * 4;           // 乘法语境中的 *：a = 5 * 4 = 20，此时 ra 同步为 20
    *p = 5 * *p;          // 第1个 * 解引用作左值，第2个 * 乘法，第3个 * 解引用作右值：*p = 5 * 20 = 100
    cout << a << " " << ra << " " << *p << endl;  // 三者访问同一块内存，全部输出 100
    return 0;
}`
        },
        {
          type: 'trap',
          title: '辨析口诀：看清 * 和 & 站在“定义声明里”还是“执行语句里”',
          body: '紧跟在数据类型后面（int* p / int& r）属于类型修饰符，分别代表“这是指针”“这是引用”；出现在执行表达式中（&a / *p / a * b）则按“取地址 / 间接解引用 / 乘法”解释。读程序题写 *p = 5 * *p; 时从右往左看清一元 * 优先级高于二元乘法。'
        }
      ],
      microExercises: [
        {
          id: 'ch01-ex-2',
          title: '随堂补全 · 用引用改写别名同步修改',
          prompt: '为传感器读数 rawVal 建立引用别名 alias，并通过引用和指针联动将结果更新为 120。',
          codeTemplate: `int rawVal = 30;
{{blank1}} = rawVal;
int* ptr = &rawVal;
alias = alias * 2;        // rawVal 变为 60
*ptr = {{blank2}};        // 再翻倍变为 120`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '声明整型引用',
              answer: 'int& alias',
              acceptableAnswers: ['int &alias', 'int & alias'],
              hint: '在变量名前用 int& 声明引用别名并绑定 rawVal'
            },
            {
              id: 'blank2',
              placeholder: '通过指针把当前值乘 2',
              answer: '*ptr * 2',
              acceptableAnswers: ['2 * *ptr', 'rawVal * 2', 'alias * 2'],
              hint: '左值 *ptr 读出来也是当前值 60，乘以 2 即得 120'
            }
          ],
          explanation: 'alias 与 rawVal 绑定同一内存地址，alias *= 2 后 rawVal 变为 60，再通过 *ptr = *ptr * 2 写入同一地址，最终三者同为 120。'
        }
      ]
    },
    {
      id: 'ch01-3',
      chapterId: 'ch01',
      order: 3,
      title: '1.3 const 权限防线（常量指针 vs 指针常量）',
      mode: 'core',
      estimatedMinutes: 15,
      analogy: 'const 就是给访问路径上的某一步贴上封条：封条贴在“门牌号纸条”上，你就不能换地址；封条贴在“门锁”上，你就不能进屋改东西。',
      problemContext: '函数接收传感器配置字符串或只读校准表时，既要传指针避免大内存拷贝，又要防止函数内部手误篡改原始配置。同时相比 #define 宏替换，const 拥有严格的类型检查与作用域边界。',
      blocks: [
        {
          type: 'paragraph',
          text: '判别 const 与指针组合的唯一铁律是“从右向左读，const 修饰紧邻它左侧的成分；如果左侧没有东西，就修饰右侧的类型”：const int* p 与 int const* p 完全等价（const 在 * 左边），限制 *p 只读；int* const p（const 在 * 右边）限制指针变量 p 本身只读。'
        },
        {
          type: 'table',
          title: 'const 指针四象限与合法性对照表（PPT 2.2 · S36-S42）',
          headers: ['写法', '谁被锁定为只读', '能否改指向（p = &b）', '能否改目标（*p = 99）'],
          rows: [
            ['const int* p 或 int const* p', '间址访问目标 *p', '可以', '禁止（编译报错）'],
            ['int* const p', '指针变量 p 本身（必须初始化）', '禁止（编译报错）', '可以'],
            ['const int* const p', '指针 p 与目标 *p 双重只读', '禁止', '禁止'],
            ['const int& r = x', '通过引用 r 改值', '引用天生不可重绑定', '禁止']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '例 1-13 与指针常量编译陷阱逐行判决（PPT 2.2 · S38-S42）',
          pptRef: 'PPT 2.2 · S38-S42',
          code: `#include <iostream>
using namespace std;

int main() {
    const int A = 78, B = 25;
    int c = 13;

    const int* pi = &A;    // 指向常量的指针：允许指向常对象或普通变量
    // *pi = 56;           // 错：*pi 为只读视图，不能通过间址修改目标
    pi = &B;               // 对：指针本身不是 const，可以换指 B
    pi = &c;               // 对：允许用 const int* 指向普通 int 变量（权限缩小合法）
    // *pi = 99;           // 错：即便指向普通变量 c，仍禁止通过 *pi 写入
    c = 99;                // 对：c 自己是非 const 变量，直接修改后 *pi 读出 99

    int maxVal = 10, b = 99;
    int* const pmax = &maxVal;  // 指针常量：定义时必须初始化
    *pmax = 1000;               // 对：目标 maxVal 可通过 *pmax 修改为 1000
    // pmax = &b;               // 错：pmax 本身是 const，不能改指向
    int* p = pmax;              // 对：把顶层 const 地址值拷贝给同类型普通指针 p 合法
    return 0;
}`
        },
        {
          type: 'trap',
          title: '用 const / inline 代替 #define（PPT 2.2 · S53-S56）',
          body: '#define 只做预编译纯文本替换，没有类型检查。PPT 经典陷阱 #define GET_MAX(a,b) ((a)>(b)?(a):(b)) 中，调用 GET_MAX(++a, b) 在 a=5, b=0 时条件成立后三目分支再算一次 ++a，导致 a 被自增 2 次；而调用 GET_MAX(++a, b+10) 时条件不成立，a 只自增 1 次。考试遇宏展开题必须手写文本替换后再算值，工程代码一律改用 const 常量和 inline 函数模板。'
        }
      ],
      microExercises: [
        {
          id: 'ch01-ex-3',
          title: '随堂补全 · 精准写出只读目标指针与只读自身指针',
          prompt: '按注释权限要求补全两行指针声明（必须能通过编译并锁死对应权限）。',
          codeTemplate: `int sensorMax = 100;
const int sensorMin = 0;

// 1. 允许后续改指 sensorMax，但绝不允许通过 pRead 修改值：
{{blank1}} pRead = &sensorMin;
pRead = &sensorMax;

// 2. 死锁在 sensorMax 上不许换目标，但允许通过 pFixed 修改 sensorMax 的值：
{{blank2}} pFixed = &sensorMax;
*pFixed = 120;`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '指向常量的指针类型',
              answer: 'const int*',
              acceptableAnswers: ['const int *', 'int const*', 'int const *'],
              hint: 'const 放在 * 左侧，锁住解引用目标 *pRead'
            },
            {
              id: 'blank2',
              placeholder: '指针常量类型',
              answer: 'int* const',
              acceptableAnswers: ['int *const', 'int * const'],
              hint: 'const 放在 * 右侧，锁住指针本身的地址不变'
            }
          ],
          explanation: 'const 在 * 左边（const int*）限制不能通过指针改值；const 在 * 右边（int* const）限制指针不能再指向别的变量。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch01-chk-1',
      statement: '看到 int** p2 时，能立刻判断 p2 = &i 非法、p2 = &p1 合法',
      examTip: '选择题常混考多级指针赋值类型不匹配'
    },
    {
      id: 'ch01-chk-2',
      statement: '知道 void* 可以存任何对象地址，但解引用前必须强转为具体指针类型',
      examTip: '*(int*)vp 合法；*vp 直接编译报错'
    },
    {
      id: 'ch01-chk-3',
      statement: '能背出 const int* p 与 int* const p 的权限差异，并看懂例 1-13 中 c = 99 合法而 *pi = 99 非法',
      examTip: '左定值，右定向；权限可以缩小不能放大'
    },
    {
      id: 'ch01-chk-4',
      statement: '遇 #define 带参数宏（含 ++a）会先逐字文本替换再判断自增次数',
      examTip: '不要心算传参，宏不是函数！'
    }
  ]
};
