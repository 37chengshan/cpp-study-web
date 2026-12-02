import type { Chapter } from '../../types';

export const ch03: Chapter = {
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
    {
      id: 'ch03-1',
      chapterId: 'ch03',
      order: 1,
      title: '3.1 内存四区、static/extern 与块作用域遮蔽',
      mode: 'core',
      estimatedMinutes: 15,
      analogy: '栈区像在快餐窗口点套餐——吃完走人桌面自动收走；全局/静态区是食堂常驻打饭大叔——开张就在、打烊才撤；堆区则是租用自助厨房——锅碗瓢盆自己申请也必须自己刷完归还。',
      problemContext: '函数里写一个普通局部变量 int a = 0; 每次调用都被重新清零；想统计一个传感器采样函数累计被调用了多少次，又不想把它丢到全局让全程序任意篡改，必须分清四块内存区的生死周期。',
      tracerIds: ['tracer-static-scope'],
      blocks: [
        {
          type: 'table',
          title: 'C++ 程序四大内存区域对照（PPT 5存储 · S2-S4）',
          headers: ['内存区域', '存放内容', '生命周期', '代表写法'],
          rows: [
            ['代码区 (Code)', '编译后的只读机器指令与函数体', '程序全程存在', 'void func() { ... }'],
            ['全局/静态数据区', '全局变量、static 变量、字符串常量', '程序启动分配，结束释放（只初始化一次）', 'int g = 0; static int b = 1;'],
            ['栈区 (Stack)', '局部变量、函数参数、返回地址', '进入作用域压栈，离开大括号自动弹出销毁', 'int a = 0; double buf[4];'],
            ['堆区 (Heap)', '程序员运行时主动申请的动态内存', 'new 诞生，必须配对 delete 才会释放', 'int* p = new int[n];']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '例 3-24 局部 static 持久性 & 全局作用域符 :: & 块遮蔽（PPT 5存储 · S5-S11）',
          pptRef: 'PPT 5存储 · S5-S11',
          code: `#include <iostream>
using namespace std;

int x = 100;                         // 全局变量，存放在全局数据区

int func() {
    int a = 0;                       // 自动变量：每次进入 func() 都重新初始化为 0
    static int b = 1;                // 静态局部变量：仅首次执行初始化为 1，离开函数不销毁
    a++;
    b++;
    cout << "auto a = " << a << ", static b = " << b << endl;
    return a + b;
}

int main() {
    func();                          // 输出 auto a = 1, static b = 2，返回 3
    func();                          // 输出 auto a = 1, static b = 3，返回 4

    int x = 256;                     // 局部 x 遮蔽全局 x
    cout << "global = " << ::x       // 作用域分辨符 :: 访问被遮蔽的全局 x (100)
         << ", local = " << x << endl;

    int a = 1;
    {
        int a = 1;                   // 内层语句块允许同名，暂时遮蔽外层 a
        a++;                         // 改的是内层 a -> 2
    }                                // 内层 a 销毁，外层 a 仍为 1
    // int a = 2;                    // 编译错误 C2374：同一块作用域内禁止重定义同名变量
    return 0;
}`
        },
        {
          type: 'list',
          title: '命名空间（namespace）与头文件组织规则（PPT 5存储 · S13-S20）',
          items: [
            '使用命名空间三种写法：using namespace std;（全部引入）、using std::cin;（按需引入，推荐）、std::cout（每次显式加前缀）；',
            '.h 头文件只放函数/类声明与 #ifndef / #define / #endif 防重包含守卫，绝不放函数定义或全局变量定义；.cpp 文件放实现体；',
            '遵循最低权限原则：能用局部 static 就不要放全局变量，避免模块间状态耦合。'
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch03-ex-1',
          title: '随堂补全 · 持久化采样计数与访问被遮蔽的全局变量',
          prompt: '让 sampleCount 跨次调用保持累加不归零，并打印被局部变量遮蔽的全局变量 threshold。',
          codeTemplate: `int threshold = 80;

int nextSampleId() {
    {{blank1}} int sampleCount = 0;   // 仅首次调用初始化为 0
    return ++sampleCount;
}

void printThresholds() {
    int threshold = 50;
    cout << "local=" << threshold << ", global=" << {{blank2}} << endl;
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '静态存储类关键字',
              answer: 'static',
              hint: '局部静态变量存储在全局数据区，离开函数不释放'
            },
            {
              id: 'blank2',
              placeholder: '全局作用域访问写法',
              answer: '::threshold',
              acceptableAnswers: [':: threshold'],
              hint: '在变量名前加作用域分辨符 :: 穿透局部遮蔽读取全局变量'
            }
          ],
          explanation: 'static 让局部变量获得全程生命周期；::threshold 显式指定全局作用域，绕过同名的局部变量。'
        }
      ]
    },
    {
      id: 'ch03-2',
      chapterId: 'ch03',
      order: 2,
      title: '3.2 数组退化、指针数组 vs 数组指针与二维数组地址',
      mode: 'core',
      estimatedMinutes: 18,
      analogy: '指针数组是一排“存放门牌号的小盒子”（元素全是指向 int 的指针）；数组指针则是“一个专门指向整排固定座位的大门牌”（加 1 就整排跨越 N 个元素）。',
      problemContext: '一旦把二维传感器矩阵传给函数或者用指针遍历二维表，很多同学把 int (*b)[4] 写成 int *b[4]，或者把二维数组名直接赋给 int *p，结果编译器当场报错或步长跨错。',
      blocks: [
        {
          type: 'paragraph',
          text: '一维数组名 a 在绝大多数表达式中退化为首元素地址 &a[0]（类型 int*），但数组名本身是不可修改的左值地址常量——写 a++ 直接编译报错！若要指针步进遍历数组，必须另立指针变量 for (p = a; p < a + 5; p++)。'
        },
        {
          type: 'table',
          title: '指针数组 vs 数组指针与二维数组地址阶梯（PPT 5数组 · S14-S29）',
          headers: ['表达式/声明', '本质含义与类型', '加 1 跨过多少字节（设 int 为 4B）'],
          rows: [
            ['int* a[4]', '指针数组：含 4 个 int* 指针元素的数组（[] 优先级高于 *）', 'a + 1 跨过 1 个指针（4B/8B）'],
            ['int (*b)[4]', '数组指针：1 个指针，指向含 4 个 int 的一维数组，需写 b = &c;', 'b + 1 跨过整行 4 个 int（16B）'],
            ['int a[3][5] 中的 a / a+1', '行指针（二维地址，类型 int (*)[5]）', '跨过一整行 5 个 int（20B）'],
            ['*a / *(a+1) / a[1]', '解引用行指针，降维成第 0/1 行首元素地址（类型 int*）', '*(a+1)+2 跨过该行内 2 个 int（8B）'],
            ['*(*(a+i)+j) / *(a[i]+j)', '对元素地址解引用，直接取出第 i 行 j 列元素值 a[i][j]', '值类型为 int']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '二维数组三级地址辨析与指针数组实战（PPT 5数组 · S17-S29）',
          pptRef: 'PPT 5数组 · S17-S29',
          code: `#include <iostream>
using namespace std;

int main() {
    int c[4] = {1, 2, 3, 4};
    int* pa[4];                      // 指针数组：4 个格子分别存放 4 个地址
    for (int i = 0; i < 4; i++) pa[i] = &c[i];

    int (*pb)[4] = &c;               // 数组指针：必须取整个一维数组的地址 &c
    cout << *pa[1] << " "            // 输出 2
         << (*pb)[2] << endl;        // *pb == c，因此 (*pb)[2] == c[2] == 3

    int a[3][5] = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15};
    // int* p = a;                   // 编译错误！a 类型是 int (*)[5]，不能赋给 int*
    // int* p = a[0][0];             // 编译错误！a[0][0] 是整型值 1，不是地址
    int* p = *a;                     // 正确：*a 等价于 a[0] 等价于 &a[0][0]，类型为 int*
    for (; p < *a + 15; p++) cout << *p << " ";  // 一级指针按连续内存线性扫完 15 个元素
    return 0;
}`
        }
      ],
      microExercises: [
        {
          id: 'ch03-ex-2',
          title: '随堂补全 · 正确绑定数组指针与线性扫描二维矩阵',
          prompt: '补全数组指针声明与合法初始化，并通过等价指针表达式访问第 1 行第 2 列元素。',
          codeTemplate: `int row[4] = {10, 20, 30, 40};
{{blank1}} = &row;                  // 声明指向 4 元整型数组的指针 pArr
cout << (*pArr)[3] << endl;              // 输出 40

int mat[2][4] = {{1, 2, 3, 4}, {5, 6, 7, 8}};
int* linear = {{blank2}};                // 取第 0 行第 0 列元素地址给一级指针
cout << *(*(mat + 1) + 2) << endl;       // 输出 7`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '声明数组指针 pArr',
              answer: 'int (*pArr)[4]',
              acceptableAnswers: ['int(*pArr)[4]', 'int (* pArr)[4]'],
              hint: '括号必须把 *pArr 包在一起，后面再写 [4]，否则就变成指针数组'
            },
            {
              id: 'blank2',
              placeholder: '一级指针初始化地址',
              answer: '&mat[0][0]',
              acceptableAnswers: ['*mat', 'mat[0]'],
              hint: '*mat、mat[0] 或 &mat[0][0] 类型均为 int*'
            }
          ],
          explanation: '数组指针必须把变量名写进括号内部：int (*pArr)[4] = &row;；线性扫描二维数组时用 *mat 或 &mat[0][0] 把行指针降维为 int*。'
        }
      ]
    },
    {
      id: 'ch03-3',
      chapterId: 'ch03',
      order: 3,
      title: '3.3 new/delete 堆内存管理与 C 字符串 \\0 陷阱',
      mode: 'core',
      estimatedMinutes: 17,
      analogy: '用 p++ 遍历完动态数组后再 delete[] p，就像拆迁队顺着巷子走到了尽头空地才喊“拆整条街”——不仅拆不掉原来的楼，还会当场崩坏内存账本。',
      problemContext: '传感器采样长度往往在运行时才能确定，需要在堆区用 new[] 申请变长数组，并在子函数里把这块堆地址安全带回主调函数；此外处理串口文本帧时，C 风格字符数组漏掉结束符 \\0 会直接打印出大片内存垃圾。',
      labId: 'pointer-memory',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: '动态数组防泄漏、指针引用传参 vs 返回堆指针（PPT 5数组 · S34-S39）',
          pptRef: 'PPT 5数组 · S34-S39',
          code: `#include <iostream>
using namespace std;

// 方式 A：传“指针的引用” int*& pa，才能把函数内 new 出的堆首地址带回实参 ary
void App(int*& pa, int len) {
    pa = new int[len];               // 写到 pa 上就是直接写回外部实参 ary
    if (pa == nullptr) return;
    for (int i = 0; i < len; i++) pa[i] = 0;
}

// 方式 B：直接返回堆地址（允许返回，因为 new 在堆区，函数结束不销毁！）
int* Array(int n) {
    int* p = new int[n];
    for (int i = 0; i < n; i++) p[i] = 100 + i;
    return p;                        // p 自身是局部指针会销毁，但堆块活着且地址已复制带出
}

int main() {
    int* p = Array(5);
    for (int* t = p; t < p + 5; t++) {   // 必须另用游标 t 遍历，严禁直接 p++ 移动首地址
        cout << *t << " ";
    }
    delete[] p;                      // new[] 必须配对 delete[]，且传入原始首地址
    p = nullptr;                     // 释放后立即置空，杜绝野指针再次误用
    return 0;
}`
        },
        {
          type: 'trap',
          title: '高频坑双杀：子函数传 int* pa 无法带回 new 地址 & 字符数组缺 \\0（PPT 5数组 · S37, S41-S46）',
          body: '① 若把 void App(int*& pa, int n) 写成传指针值 void App(int* pa, int n)，函数里 pa = new int[n] 只改了形参副本，外部实参 ary 依然是 NULL，同时那块堆内存永远泄漏！② char ca[5] = {\'a\',\'b\',\'c\',\'d\',\'e\'}; 逐字符初始化且长度正好占满 5 字节，没有空位自动补 \'\\0\'，执行 cout << ca; 会一直越界向后打印垃圾字节直到碰巧遇到内存 0；而串常量初始化 char str[] = "Student"; 会自动在末尾追加 \'\\0\'，占用 8 字节。'
        }
      ],
      microExercises: [
        {
          id: 'ch03-ex-3',
          title: '随堂补全 · 传指针引用申请堆数组并规范释放',
          prompt: '修复函数签名使实参 buf 真正收到堆内存首地址，并在使用完毕后正确释放数组内存。',
          codeTemplate: `void allocSamples({{blank1}} pa, int n) {
    pa = new double[n];
}

int main() {
    double* buf = nullptr;
    allocSamples(buf, 8);
    buf[0] = 25.4;
    {{blank2}} buf;                  // 配对释放堆数组
    buf = nullptr;
    return 0;
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '指针的引用形参类型',
              answer: 'double*&',
              acceptableAnswers: ['double *&', 'double* &', 'double * &'],
              hint: '函数内部对 pa 重新赋值指向堆区，形参必须是 double 指针的引用'
            },
            {
              id: 'blank2',
              placeholder: '数组释放运算符',
              answer: 'delete[]',
              acceptableAnswers: ['delete []'],
              hint: '用 new[] 分配的数组必须带中括号释放'
            }
          ],
          explanation: 'double*& pa 允许修改实参指针 buf 本身；凡是 new Type[n] 申请的连续数组必须使用 delete[] 释放，不能漏掉 []。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch03-chk-1',
      statement: '能手推局部 static 变量多次调用只初始化一次、值持续累积的结果（例 3-24）',
      examTip: 'static 局部变量的初始化语句仅在第一次经过时生效'
    },
    {
      id: 'ch03-chk-2',
      statement: '分清指针数组 int* a[4] 与数组指针 int (*b)[4]，知道 b 只能接 &c 而不能接 c',
      examTip: '数组名加取址符 &c 才代表整个数组的地址'
    },
    {
      id: 'ch03-chk-3',
      statement: '对于 int a[3][5]，能秒判 p = a 非法，*(*(a+i)+j) 才是合法元素值',
      examTip: '行地址、列首地址、元素值三层不可混用'
    },
    {
      id: 'ch03-chk-4',
      statement: '牢记 new[] 配对 delete[]，遍历不破坏首地址指针，子函数改指针须用 *& 或返回值',
      examTip: 'char s[5]={\'a\',\'b\',\'c\',\'d\',\'e\'} 无 \\0，cout<<s 必乱码越界'
    }
  ]
};
