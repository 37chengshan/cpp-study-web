import type { Chapter } from '../../types';

export const ch02: Chapter = {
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
    {
      id: 'ch02-1',
      chapterId: 'ch02',
      order: 1,
      title: '2.1 三种传参机制与返回局部指针陷阱',
      mode: 'core',
      estimatedMinutes: 14,
      analogy: '值传递是复印一份文件送过去（涂改复印件不影响原件）；指针传递是把原件保险柜钥匙交出去；引用传递是直接让对方进房间看原件。',
      problemContext: '测控算法函数常需要同时输出多个结果，或避免复制大体积结构体。传值太慢还改不了外部变量，但直接从函数里返回一个栈上局部变量的地址又会让外部拿到“刚被拆除的房屋门牌”。',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: '引用传参 vs 值传参地址对比（PPT 4.0 · S7）',
          pptRef: 'PPT 4.0 · S7',
          code: `#include <iostream>
using namespace std;

void anonym0(const int& ref) {       // 引用传参：ref 是实参别名，不开辟新副本
    cout << "anonym0: " << &ref << endl;  // 地址与 main 中的 val 完全一致
}
void anonym1(const int ref) {        // 值传递：在栈帧上复制生成临时变量 ref
    cout << "anonym1: " << &ref << endl;  // 新栈帧局部变量地址，与 val 不同
}
int main() {
    int val = 10;
    cout << "main:    " << &val << endl;
    anonym0(val);                    // 输出地址 == &val
    anonym1(val);                    // 输出地址 != &val
    return 0;
}`
        },
        {
          type: 'trap',
          title: '致命闭卷坑：绝不返回非静态局部变量的地址或引用（PPT 4.0 · S10-S14）',
          body: 'PPT 对比了 maxPoint(int* x, int* y) 与 f1Warning()。maxPoint 返回的是外部传入的指针 x 或 y，它们对应的实参活在 main 栈帧里，函数结束后依然有效；而 f1Warning() 里 int temp = 100; return &temp; 返回的是栈帧局部变量地址，函数一旦 return，temp 所在栈空间立即失效，外部 *f1Warning() 读取已释放内存触发未定义行为，闭卷考试直接判错！',
          wrongCode: `int* f1Warning() {
    int temp = 100;     // 栈上局部变量，函数返回即销毁
    return &temp;       // 错：返回悬垂指针（MSVC 报 warning C4172）
}`,
          rightCode: `int* maxPoint(int* x, int* y) {
    return (*x > *y) ? x : y;   // 对：返回的指针来自调用方外部空间，生命周期安全
}`
        }
      ],
      microExercises: [
        {
          id: 'ch02-ex-1',
          title: '随堂补全 · 零拷贝只读引用参数与安全返回较大值地址',
          prompt: '补全函数参数，使 swapValues 能直接修改调用方的两个变量，而 printSquare 不产生拷贝且禁止修改原值。',
          codeTemplate: `void swapValues({{blank1}} a, {{blank1}} b) {
    int t = a; a = b; b = t;
}
void printSquare({{blank2}} v) {
    cout << v * v << endl;
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '可修改实参的引用类型',
              answer: 'int&',
              acceptableAnswers: ['int &'],
              hint: '函数内部直接用 a 和 b 交换，必须使用非常量引用传参'
            },
            {
              id: 'blank2',
              placeholder: '只读引用类型',
              answer: 'const int&',
              acceptableAnswers: ['const int &', 'int const&', 'int const &'],
              hint: '既要不复制副本又要防止误改原数据，用常引用'
            }
          ],
          explanation: 'int& 允许函数原地交换两个实参的值；const int& 既保留引用传参的零拷贝优势，又通过 const 禁止函数内修改实参。'
        }
      ]
    },
    {
      id: 'ch02-2',
      chapterId: 'ch02',
      order: 2,
      title: '2.2 递归原理与调用栈（Fibonacci 迭代 vs 递归）',
      mode: 'core',
      estimatedMinutes: 12,
      analogy: '递归就像套娃拆箱：每拆开一个大盒子发现里面还套着小盒子，就把大盒子先摆到桌角叠高（压栈），拆到最里层最小那个（终止条件）再一层层盖回来（弹栈）。',
      problemContext: '遇到像 Fibonacci 数列 F(n) = F(n-1) + F(n-2) 或二叉树遍历这类“问题结构自相似”的任务时，循环需要手动维护状态变量，递归直接把数学定义翻译成代码；但若忘写终止条件或盲目深递归，栈空间会迅速溢出崩溃。',
      labId: 'recursion-stack',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: 'Fibonacci 递归与循环版本对照（PPT 3 · S15-S22）',
          pptRef: 'PPT 3 · S15-S22',
          code: `// 递归版本：贴合数学定义，但存在大量重复子问题与栈帧开销
int Fibonacci(int n) {
    if (n <= 2) return 1;                      // 必须有明确终止条件（基准情形）
    return Fibonacci(n - 1) + Fibonacci(n - 2); // 规模严格缩小，否则栈溢出崩溃
}

// 迭代版本：O(n) 时间、O(1) 空间，工程上算大 n 必须用迭代
long FibIter(int n) {
    if (n <= 2) return 1;
    long a = 1, b = 1, f = 1;
    for (int i = 3; i <= n; i++) {
        f = a + b;
        a = b;                                 // 窗口右移一步
        b = f;
    }
    return f;
}`
        },
        {
          type: 'list',
          title: '递归函数合法运行的 3 条铁律（PPT 3 · S22）',
          items: [
            '递归形式：函数体内直接或间接调用自身，表达规模更小的同类子问题；',
            '规模收敛：每次递归调用的参数必须严格向终止边界逼近；',
            '终止条件（基准情形）：不满足继续拆解的最小输入直接 return，依赖运行栈（FILO 先进后出）逐层回传。'
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch02-ex-2',
          title: '随堂补全 · 补齐递归终止条件与递推归约',
          prompt: '补全计算正整数阶乘 n! 的递归函数（约定 0! = 1, 1! = 1）。',
          codeTemplate: `long factorial(int n) {
    if ({{blank1}}) return 1;       // 基准终止条件
    return n * {{blank2}};          // 向规模 n - 1 收敛
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '终止边界判断',
              answer: 'n <= 1',
              acceptableAnswers: ['n == 0 || n == 1', 'n <= 0 || n == 1', 'n < 2'],
              hint: '当 n 为 0 或 1 时停止往下调用'
            },
            {
              id: 'blank2',
              placeholder: '缩小规模的递归调用',
              answer: 'factorial(n - 1)',
              acceptableAnswers: ['factorial( n - 1 )'],
              hint: '调用自身计算 (n - 1)! 即可'
            }
          ],
          explanation: '缺少 n <= 1 的终止分支会引发无限压栈直至栈溢出；n - 1 保证参数单调递减收敛到基准情形。'
        }
      ]
    },
    {
      id: 'ch02-3',
      chapterId: 'ch02',
      order: 3,
      title: '2.3 函数指针与回调架构（compute / evaluate）',
      mode: 'core',
      estimatedMinutes: 16,
      analogy: '普通函数调用是“自己出门按名字找张三修电脑”；函数指针是“留一张工单槽位，谁当班就把谁的工牌插进去，到点直接按统一流程呼叫工位”。',
      problemContext: '上位机收到传感器告警或鼠标点击消息时，主框架在编译阶段根本不知道用户想绑定哪种滤波算法或响应函数。只有把函数入口地址存进指针并当参数传来传去，才能做到“框架代码不变，运行时按需插拔功能”。',
      tracerIds: ['tracer-func-ptr'],
      blocks: [
        {
          type: 'flow',
          title: '老师 PPT 4.1 架构演进：为什么不用死板 switch 而用函数指针？',
          steps: [
            { label: 'Step 1 · 不带括号的函数名就是入口地址', detail: 'simple()、(&simple)()、(*&simple)() 三者等价，都能触发调用；函数在代码区也有确定首地址。' },
            { label: 'Step 2 · 剥洋葱看穿三种易混声明', detail: 'int* f4(); 是返回指针的函数；int (*f5)(); 是函数指针；int* (*f6)(); 是指向“返回 int* 的函数”的指针。核心看 * 和函数名有没有被括号捆在一起！' },
            { label: 'Step 3 · typedef 定义函数指针别名', detail: 'typedef int (*fptOpe)(int, int); 把晦涩的指针签名包成简洁类型名 fptOpe，方便作为参数和返回值。' },
            { label: 'Step 4 · 回调分发与二级封装', detail: '先用 compute(fptOpe ope, int a, int b) 统一调度传进来的运算函数；再写 select(char op) 返回对应函数指针，形成 evaluate 分发架构。' }
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '传函数指针 + 返回函数指针架构（PPT 4.1 · S9-S12）',
          pptRef: 'PPT 4.1 · S9-S12',
          code: `#include <iostream>
using namespace std;

int add(int num1, int num2) { return num1 + num2; }
int sub(int num1, int num2) { return num1 - num2; }

typedef int (*fptOpe)(int, int);      // 定义函数指针类型：接收两 int 返回 int

int compute(fptOpe ope, int a, int b) {
    return ope(a, b);                 // 运行时通过指针回调真实算法，与具体运算解耦
}

fptOpe select(char opcode) {          // 返回函数指针的工厂分发函数
    switch (opcode) {
        case '+': return add;         // 函数名隐式退化为入口地址
        case '-': return sub;
        default:  return nullptr;     // 未知操作符返回空指针，避免悬空调用
    }
}

int evaluate(char opcode, int a, int b) {
    fptOpe fp = select(opcode);
    return fp ? fp(a, b) : 0;         // 调用前判空，防止空函数指针崩溃
}`
        },
        {
          type: 'trap',
          title: '必考优先级辩析：() 的结合力强于 *',
          body: 'int* f4() 中 f4 先和右侧 () 结合，说明 f4 本质是函数，返回值是 int*；只有加上括号 int (*f5)() 强行把 * 和 f5 绑在一起，f5 才是指针，指向无参返回 int 的函数。选择题把这两者并列放一起考时，记住“有括号抱住 *name 才是函数指针”。'
        }
      ],
      microExercises: [
        {
          id: 'ch02-ex-3',
          title: '随堂补全 · 声明函数指针并完成运行时回调切换',
          prompt: '补全函数指针类型声明与 compute 回调调用。',
          codeTemplate: `int add(int x, int y) { return x + y; }
int mul(int x, int y) { return x * y; }

int compute({{blank1}}, int a, int b) {
    return op(a, b);
}

int main() {
    cout << compute({{blank2}}, 3, 4) << endl;   // 运行乘法回调输出 12
    return 0;
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '函数指针形参 op',
              answer: 'int (*op)(int, int)',
              acceptableAnswers: ['int (*op)(int,int)', 'int(*op)(int,int)', 'int(*op)(int, int)'],
              hint: '括号把 *op 捆在一起，后接参数表 (int, int)，前面写返回类型 int'
            },
            {
              id: 'blank2',
              placeholder: '传入乘法函数地址',
              answer: 'mul',
              acceptableAnswers: ['&mul'],
              hint: '函数名不带括号即代表该函数的入口地址'
            }
          ],
          explanation: 'int (*op)(int, int) 声明了一个指向“两 int 参数、返回 int”的函数指针 op；实参传 mul（或 &mul）即可在运行时回调乘法。'
        }
      ]
    },
    {
      id: 'ch02-4',
      chapterId: 'ch02',
      order: 4,
      title: '2.4 内联函数、重载规则与 template<typename T>',
      mode: 'core',
      estimatedMinutes: 13,
      analogy: '重载是同姓同名的不同工种专家（按你递过去的参数认人）；模板则是一张通用模具，编译时遇到 int 就浇出 int 版、遇到 double 就浇出 double 版。',
      problemContext: '测控平台需要对 int、double、string 等多种数值执行大小比较 compare。写成 compareInt、compareDouble 名字零散；重载写多份函数体又完全重复。C++ 先用函数重载统一名字，再用模板彻底消除重复代码。',
      blocks: [
        {
          type: 'table',
          title: 'inline、函数重载与模板的核心约束（PPT 4.0 · S33-S39 & 4.1 · S13-S17）',
          headers: ['机制', '核心规则', '考试直接判错的违例写法'],
          rows: [
            ['inline 内联函数', '编译期把短小函数体（1~5行）原地展开省去压栈开销', '含复杂循环/switch 或递归调用（编译器拒绝内联）'],
            ['函数重载 (Overload)', '同一作用域同名，形参个数、类型或顺序必须至少一项不同', '仅返回值类型不同：int f(int); 与 double f(int); 报错！'],
            ['函数模板 (Template)', 'template <typename T> 编译期按实参类型自动实例化函数', '两个实参类型不一致却只用单一模板参数 T（如 compare(2, 3.5) 推导歧义）']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '从多版本重载演进到通用函数模板（PPT 4.1 · S15-S17）',
          pptRef: 'PPT 4.1 · S15-S17',
          code: `template <typename T>              // 声明类型参数 T，编译器按调用类型生成具体版本
int compare(const T& v1, const T& v2) {
    if (v1 < v2) return -1;        // 要求类型 T 支持 < 运算符
    if (v2 < v1) return 1;
    return 0;
}

int main() {
    int a = 2, b = 3;
    float x = 2.2f, y = 3.3f;
    compare(a, b);                 // 自动类型推导：生成 compare<int>
    compare<float>(x, y);          // 显式指定类型：强制按 float 实例化
    // compare(a, x);              // 编译错误：T 同时被推导为 int 与 float，产生二义性
    return 0;
}`
        }
      ],
      microExercises: [
        {
          id: 'ch02-ex-4',
          title: '随堂补全 · 编写通用最小值函数模板',
          prompt: '补全模板头与参数表，使 getMin 同时支持 int、double 等可比较类型且传参无多余拷贝。',
          codeTemplate: `{{blank1}}
const T& getMin({{blank2}} a, {{blank2}} b) {
    return (a < b) ? a : b;
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '模板声明前缀',
              answer: 'template <typename T>',
              acceptableAnswers: ['template<typename T>', 'template <class T>', 'template<class T>'],
              hint: '用 template <typename T> 引入泛型类型名 T'
            },
            {
              id: 'blank2',
              placeholder: '只读引用形参类型',
              answer: 'const T&',
              acceptableAnswers: ['const T &', 'T const&', 'T const &'],
              hint: '用 const T& 避免大对象拷贝同时禁止修改实参'
            }
          ],
          explanation: 'template <typename T> 启动泛型定义，const T& 参数与 const T& 返回值兼顾了性能与只读安全（前提是传入实参非临时右值，否则返回值可直接写 T）。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch02-chk-1',
      statement: '遇到函数返回 &localVar 时能零犹豫直接判定为悬垂指针错误',
      examTip: '栈局部变量随函数返回销毁，绝不能返回其地址或引用'
    },
    {
      id: 'ch02-chk-2',
      statement: '能一眼分清 int* f4()（返回指针的函数）和 int (*f5)()（函数指针）',
      examTip: '关键看 * 和函数名是否被小括号括在同一层'
    },
    {
      id: 'ch02-chk-3',
      statement: '牢记“仅返回值类型不同不能构成函数重载”，编译器报二义性错',
      examTip: '判定重载只看函数名与形参列表（个数/类型/顺序）'
    },
    {
      id: 'ch02-chk-4',
      statement: '写函数模板时能注意单参数 T 遇到 compare(int, double) 会推导失败，需显式写 compare<double>',
      examTip: '模板自动推导不会帮你做隐式跨类型转换'
    }
  ]
};
