import type { Chapter } from '../../types';

export const ch06: Chapter = {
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
    {
      id: 'ch06-1',
      chapterId: 'ch06',
      order: 1,
      title: '6.1 重载规则与 MeasVal 测量值融合建模',
      mode: 'core',
      estimatedMinutes: 13,
      analogy: 'string 能写 s1 + s2 拼字符串，并不是电脑天生懂字符串加法，而是标准库悄悄给 + 号写了一段连接代码；运算符重载就是让我们自己的测量值类 MeasVal 也能像实数一样写 a + b。',
      problemContext: '测控数据融合时，每个测量值包含“物理量数值 + 测量误差”（如 25.6 ± 0.3℃）。如果写成 MeasVal res = a.add(b).sub(c); 晦涩难读；通过重载 + 和 - 运算符，直接还原数学公式 MeasVal res = a + b;，同时自动完成误差相加传递。',
      blocks: [
        {
          type: 'list',
          title: '运算符重载“四不变”与 5 个绝对禁区（PPT 8 · S15）',
          items: [
            '四不变铁律：① 不改变原运算符优先级；② 不改变结合性；③ 不改变所需操作数个数（单目还是单目、双目还是双目）；④ 不能自己捏造不存在的新运算符（如 **）。',
            '绝对禁止重载的 5 个运算符：成员访问 . 、成员指针访问 .* 、作用域分辨 :: 、条件三目 ?: 、长度计算 sizeof（考试选择题高频！）。',
            '必须至少有一个操作数是自定义类或枚举类型，不能把 int + int 改写成减法。'
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: 'MeasVal 测量值与误差传递运算符重载（PPT 8 · S2-S4, S44）',
          pptRef: 'PPT 8 · S2-S4, S44',
          code: `#include <iostream>
using namespace std;

class MeasVal {
private:
    double value;
    double err;
public:
    MeasVal(double v = 0.0, double e = 0.0) : value(v), err(e) {}

    // 测量相加与相减，真值分别加减，测量不确定度/误差一律相加
    MeasVal operator+(const MeasVal& other) const {
        return MeasVal(value + other.value, err + other.err);
    }
    MeasVal operator-(const MeasVal& other) const {
        return MeasVal(value - other.value, err + other.err);
    }
    void show() const { cout << value << " ± " << err << endl; }
};`
        }
      ],
      microExercises: [
        {
          id: 'ch06-ex-1',
          title: '随堂补全 · 为 MeasVal 实现复合赋值运算符 +=',
          prompt: '补全 MeasVal 的成员函数 operator+=（改变当前对象自身并支持连续运算，误差直接累加）。',
          codeTemplate: `{{blank1}} MeasVal::operator+=(const MeasVal& rhs) {
    value += rhs.value;
    err += rhs.err;
    return {{blank2}};               // 返回当前对象自身引用
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '返回自身引用类型',
              answer: 'MeasVal&',
              acceptableAnswers: ['MeasVal &'],
              hint: '+= 修改当前对象自身状态并允许链式调用 (a += b) += c，应返回自身引用'
            },
            {
              id: 'blank2',
              placeholder: '返回当前对象',
              answer: '*this',
              acceptableAnswers: ['* this'],
              hint: '成员函数里对 this 解引用即当前对象'
            }
          ],
          explanation: '复合赋值运算符（+=、=、前置++）修改调用对象本身，返回值类型应为 ClassName& 并 return *this。'
        }
      ]
    },
    {
      id: 'ch06-2',
      chapterId: 'ch06',
      order: 2,
      title: '6.2 成员函数重载 vs 友元函数重载（TriCoor / Complex / <<）',
      mode: 'core',
      estimatedMinutes: 17,
      analogy: '成员函数就像请客时自己坐在主位（左操作数是 *this），只能你喊别人 z + 27；碰到 27 + z 或者 cout << z 这种对方坐在主位的情况，只能把运算符做成公共圆桌（友元函数），双方凭参数平起平坐入座。',
      problemContext: '为什么 Complex z(2,3); 写 z + 27 能编译，换成 27 + z 就当场报错？为什么 cout << obj 永远不能写成类的成员函数？吃透参数个数与左操作数隐式转换规则就能彻底答对所有重载选型题。',
      blocks: [
        {
          type: 'table',
          title: '成员函数重载 vs 友元函数重载对照（PPT 8 · S21-S36）',
          headers: ['对比维度', '成员函数重载', '友元函数重载'],
          rows: [
            ['是否拥有 this 指针', '有（左操作数就是 *this）', '无（所有操作数都必须放进形参表）'],
            ['双目运算符形参个数', '1 个显式参数（右侧操作数）', '2 个显式参数（左、右操作数顺序入参）'],
            ['单目运算符形参个数', '0 个显式参数（操作数即 *this）', '1 个显式参数（要改变对象必须用引用 T&）'],
            ['何时必须用它', '必须写为成员的运算符：=、[]、()、->', '左操作数非本类或需隐式转换：27 + z、cout << z']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: 'Complex 友元重载解决 27 + z 与 ostream& << 流输出（PPT 8 · S27-S32）',
          pptRef: 'PPT 8 · S27-S32',
          code: `#include <iostream>
using namespace std;

class Complex {
    double real, imag;
public:
    Complex(double r = 0, double i = 0) : real(r), imag(i) {}

    // 若写成员 Complex operator+(const Complex&); 只能算 z + 27 -> z.operator+(Complex(27))
    // 写成 27 + z 会尝试找 27.operator+(z)，27 是 int 没有成员函数直接报错！
    friend Complex operator+(const Complex& c1, const Complex& c2);
    friend ostream& operator<<(ostream& out, const Complex& c);
};

Complex operator+(const Complex& c1, const Complex& c2) {
    return Complex(c1.real + c2.real, c1.imag + c2.imag); // c1 和 c2 都能触发隐式构造转换
}

// 流输出左操作数是 cout (ostream)，绝对不能写成 Complex 成员函数
ostream& operator<<(ostream& out, const Complex& c) {
    out << "(" << c.real << ", " << c.imag << "i)";
    return out;                                           // 必须返回 ostream& 以支持链式 cout << a << b
}`
        },
        {
          type: 'trap',
          title: '友元重载一元自增的传值大坑（PPT 8 · S35-S36）',
          body: '如果用友元函数重载修改对象自身的运算符（如 ++ 或 +=），形参写成 friend TriCoor operator++(TriCoor opl) 按值传递时，函数里改动的全是拷贝副本 opl，调用完毕原对象纹丝不动！必须写成引用形参：friend TriCoor& operator++(TriCoor& opl);。'
        }
      ],
      microExercises: [
        {
          id: 'ch06-ex-2',
          title: '随堂补全 · 友元重载流输出运算符 <<',
          prompt: '补全全局友元输出流运算符的参数签名与返回语句，使其支持连续输出 cout << p1 << endl;。',
          codeTemplate: `class TriCoor {
    int x, y, z;
public:
    TriCoor(int a = 0, int b = 0, int c = 0) : x(a), y(b), z(c) {}
    friend ostream& operator<<({{blank1}}, const TriCoor& t);
};

ostream& operator<<(ostream& os, const TriCoor& t) {
    os << "[" << t.x << ", " << t.y << ", " << t.z << "]";
    return {{blank2}};
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '输出流引用参数',
              answer: 'ostream&',
              acceptableAnswers: ['ostream &', 'std::ostream&', 'std::ostream &', 'ostream& os'],
              hint: 'ostream 对象禁止拷贝，第一个形参必须是输出流引用'
            },
            {
              id: 'blank2',
              placeholder: '返回流对象引用',
              answer: 'os',
              hint: '把传入的输出流引用 os 原样返回，以支持链式 <<'
            }
          ],
          explanation: 'ostream 不可复制，必须用 ostream& 接管并原样 return os;；由于左操作数是 cout 而非 TriCoor，只能作为友元/非成员函数重载。'
        }
      ]
    },
    {
      id: 'ch06-3',
      chapterId: 'ch06',
      order: 3,
      title: '6.3 前置 ++ 与后置 ++(int) 哑元机制（Increase）',
      mode: 'core',
      estimatedMinutes: 15,
      analogy: '前置 ++n 是“先给自己加 1 分再把新成绩单递出去”；后置 n++ 则是“先拿张便利贴记下原来的旧分数，再给自己加 1，最后把写着旧分数的便利贴交出去”。那个多出来的 (int) 参数就是专门告诉编译器哪个是便利贴版本的暗号。',
      problemContext: '前置 ++ 和后置 ++ 用的是同一个符号 ++，只写 operator++ 编译器分不清谁先加谁后加。C++ 约定给后置版本的参数表硬塞一个仅作占位标志的 int 哑元（调用时不需传参，系统自动填 0）。',
      tracerIds: ['tracer-inc-overload'],
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: 'Increase 类成员版本前后置 ++ 与返回值差异（PPT 8 · S38-S43）',
          pptRef: 'PPT 8 · S38-S43',
          code: `#include <iostream>
using namespace std;

class Increase {
private:
    unsigned value;
public:
    Increase(unsigned v = 0) : value(v) {}

    // 1. 前置 ++n：先自增自身，返回 *this 引用（不产生副本，支持 ++(++n)）
    Increase& operator++() {
        value++;
        return *this;
    }

    // 2. 后置 n++：形参 int 为哑元区分标记，先存旧副本再自增，只能按值返回旧副本
    Increase operator++(int) {
        Increase temp(*this);        // 拍下自增前的旧快照
        value++;                     // 对象自身加 1
        return temp;                 // 绝不能返回局部 temp 的引用！按值返回旧值
    }

    void display() const { cout << value << '\n'; }
};

int main() {
    Increase a, b, n;                // 初始 n.value == 0
    a = n++;                         // 后置：a 收到旧值 0，n 变为 1
    b = ++n;                         // 前置：n 先变为 2，b 收到新值 2
    // 最终结果：n=2, a=0, b=2
    return 0;
}`
        }
      ],
      microExercises: [
        {
          id: 'ch06-ex-3',
          title: '随堂补全 · 友元方式区分前置 ++ 与后置 ++',
          prompt: '用友元函数方式补全类 Counter 的前置 ++ 与后置 ++ 函数签名及后置返回值。',
          codeTemplate: `class Counter {
    int val;
public:
    Counter(int v = 0) : val(v) {}
    friend Counter& operator++({{blank1}});         // 前置：必须传引用
    friend Counter operator++(Counter& c, {{blank2}}); // 后置：增加哑元区分
};

Counter operator++(Counter& c, int) {
    Counter old(c);
    c.val++;
    return {{blank3}};                              // 返回加之前的旧副本
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '前置友元参数类型',
              answer: 'Counter&',
              acceptableAnswers: ['Counter &', 'Counter& c', 'Counter &c'],
              hint: '友元没有 this 指针，要改变源对象必须传非常量引用'
            },
            {
              id: 'blank2',
              placeholder: '后置哑元标记类型',
              answer: 'int',
              hint: 'C++ 规定用 int 占位哑元专门标记后置 ++ / --'
            },
            {
              id: 'blank3',
              placeholder: '返回自增前副本',
              answer: 'old',
              hint: '把保存了自增前状态的局部副本 old 返回出去'
            }
          ],
          explanation: '前置友元签名 operator++(T&) 返回 T&；后置友元签名 operator++(T&, int) 先保存 old 再自增并返回 old 值拷贝。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch06-chk-1',
      statement: '背死 5 个不能重载的运算符（. 、.* 、:: 、?: 、sizeof）以及重载四不变原则',
      examTip: '选择题几乎每年都出一道运算符重载限制题'
    },
    {
      id: 'ch06-chk-2',
      statement: '清楚为何 =、[]、()、-> 只能做成员重载，而 27 + obj 与 cout << obj 必须做友元/非成员重载',
      examTip: '成员函数左操作数不触发隐式构造转换，友元两个参数均可转换'
    },
    {
      id: 'ch06-chk-3',
      statement: '能手写前置 ++（无哑元、返回引用 *this）与后置 ++（带 int 哑元、先存旧副本再自增、按值返回）',
      examTip: '成员版本单目 0 参/1 哑元，友元版本单目 1 参/2 参（第2个为 int）'
    }
  ]
};
