import type { CodeTracerScene } from '../types';

export const CODE_TRACER_SCENES: CodeTracerScene[] = [
  {
    id: 'tracer-pointer-const',
    chapterId: 'ch01',
    title: '指针、引用别名与 * / & 多义性单步追踪',
    subtitle: '对应 PPT 2.2 · S32 & S38：看清别名联动修改与 const int* 只读防线',
    pptRef: 'PPT 2.2 · S32, S38',
    code: `int a = 5;
int& ra = a;
int* p = &a;
a = ra * 4;
*p = 5 * *p;
const int* cp = &a;
a = *cp + 10;
cout << a << " " << ra << " " << *cp << endl;`,
    steps: [
      {
        line: 1,
        highlightTag: '栈区分配',
        explanation: '在栈上开辟整型变量 a 并写入初始值 5。',
        variables: [{ name: 'a', value: '5', address: '0x66FDF4', changed: true }]
      },
      {
        line: 2,
        highlightTag: '绑定别名',
        explanation: '声明引用 ra 绑定 a，ra 不另占独立地址，&ra 与 &a 完全一致。',
        variables: [
          { name: 'a', value: '5', address: '0x66FDF4' },
          { name: 'ra (alias)', value: '5', address: '0x66FDF4', changed: true }
        ]
      },
      {
        line: 3,
        highlightTag: '指针取址',
        explanation: '指针变量 p 在独立地址存放了 a 的门牌号 0x66FDF4，*p 指向 a。',
        variables: [
          { name: 'a / ra', value: '5', address: '0x66FDF4' },
          { name: 'p', value: '0x66FDF4', address: '0x66FDE8', changed: true },
          { name: '*p', value: '5', address: '-> 0x66FDF4', changed: true }
        ]
      },
      {
        line: 4,
        highlightTag: '乘法算术',
        explanation: 'ra * 4 中 * 是乘法运算符：5 * 4 = 20 写回 a，ra 与 *p 同步变成 20。',
        variables: [
          { name: 'a / ra', value: '20', address: '0x66FDF4', changed: true },
          { name: 'p', value: '0x66FDF4', address: '0x66FDE8' },
          { name: '*p', value: '20', address: '-> 0x66FDF4', changed: true }
        ]
      },
      {
        line: 5,
        highlightTag: '一元间址',
        explanation: '右侧 *p 读出 20，5 * 20 = 100 通过左侧 *p 写入 0x66FDF4，三者同为 100。',
        variables: [
          { name: 'a / ra', value: '100', address: '0x66FDF4', changed: true },
          { name: 'p', value: '0x66FDF4', address: '0x66FDE8' },
          { name: '*p', value: '100', address: '-> 0x66FDF4', changed: true }
        ]
      },
      {
        line: 6,
        highlightTag: '只读视图',
        explanation: 'const int* cp 指向普通变量 a（权限缩小合法）：禁止写 *cp=...，但可读。',
        variables: [
          { name: 'a / ra', value: '100', address: '0x66FDF4' },
          { name: 'cp (const int*)', value: '0x66FDF4', address: '0x66FDE0', changed: true },
          { name: '*cp (只读)', value: '100', address: '-> 0x66FDF4', changed: true }
        ]
      },
      {
        line: 7,
        highlightTag: '非const直接改',
        explanation: '变量 a 本身不是 const，通过 a 直接写入 100 + 10 = 110 合法，*cp 看到 110。',
        variables: [
          { name: 'a / ra', value: '110', address: '0x66FDF4', changed: true },
          { name: 'cp', value: '0x66FDF4', address: '0x66FDE0' },
          { name: '*cp', value: '110', address: '-> 0x66FDF4', changed: true }
        ]
      },
      {
        line: 8,
        highlightTag: '标准输出',
        explanation: 'a、ra、*cp 访问的都是同一内存单元 0x66FDF4，全部打印 110。',
        variables: [
          { name: 'a / ra', value: '110', address: '0x66FDF4' },
          { name: '*cp', value: '110', address: '-> 0x66FDF4' }
        ],
        output: '110 110 110'
      }
    ]
  },
  {
    id: 'tracer-func-ptr',
    chapterId: 'ch02',
    title: '函数指针 select/evaluate 运行时回调追踪',
    subtitle: '对应 PPT 4.1 · S12：看清指针变量如何动态接管不同算法入口',
    pptRef: 'PPT 4.1 · S12',
    code: `int add(int x, int y) { return x + y; }
int sub(int x, int y) { return x - y; }
typedef int (*fptOpe)(int, int);
fptOpe select(char op) {
    return (op == '+') ? add : sub;
}
int evaluate(char op, int a, int b) {
    fptOpe fp = select(op);
    return fp(a, b);
}
int main() {
    cout << evaluate('+', 6, 4) << " ";
    cout << evaluate('-', 6, 4) << endl;
}`,
    steps: [
      {
        line: 12,
        highlightTag: '入口调用',
        explanation: 'main 首先传入操作符 \'+\'、操作数 6 和 4 调用 evaluate。',
        variables: [
          { name: 'op', value: "'+'", changed: true },
          { name: 'a', value: '6', changed: true },
          { name: 'b', value: '4', changed: true }
        ]
      },
      {
        line: 8,
        highlightTag: '筛选函数地址',
        explanation: '进入 evaluate，调用 select(\'+\') 请求返回匹配算法的函数入口地址。',
        variables: [
          { name: 'op', value: "'+'" },
          { name: 'fp', value: '(待返回)', changed: true }
        ]
      },
      {
        line: 5,
        highlightTag: '返回 add 入口',
        explanation: 'op == \'+\' 成立，select 把代码区函数 add 的入口地址返回给 fp。',
        variables: [
          { name: 'op', value: "'+'" },
          { name: 'fp', value: 'add (0x00401120)', changed: true }
        ]
      },
      {
        line: 9,
        highlightTag: '回调 add(6,4)',
        explanation: '执行 fp(a, b) 跳转进入第 1 行 add(6, 4)，计算 6 + 4 = 10 并输出。',
        variables: [
          { name: 'fp', value: 'add (0x00401120)' },
          { name: '返回值', value: '10', changed: true }
        ],
        output: '10 '
      },
      {
        line: 13,
        highlightTag: '切换操作符',
        explanation: 'main 第二次传入 \'-\'、6、4 调用 evaluate，运行时准备重新绑定函数指针。',
        variables: [
          { name: 'op', value: "'-'", changed: true },
          { name: 'a', value: '6' },
          { name: 'b', value: '4' }
        ]
      },
      {
        line: 5,
        highlightTag: '返回 sub 入口',
        explanation: 'select 判断 op != \'+\'，将代码区 sub 入口地址绑定到 fp。',
        variables: [
          { name: 'op', value: "'-'" },
          { name: 'fp', value: 'sub (0x00401140)', changed: true }
        ]
      },
      {
        line: 9,
        highlightTag: '回调 sub(6,4)',
        explanation: '同一句 return fp(a, b); 运行时跳转执行 sub(6, 4)，计算 6 - 4 = 2 并输出。',
        variables: [
          { name: 'fp', value: 'sub (0x00401140)' },
          { name: '返回值', value: '2', changed: true }
        ],
        output: '2'
      }
    ]
  },
  {
    id: 'tracer-static-scope',
    chapterId: 'ch03',
    title: '自动变量 vs static 静态局部变量（例 3-24）',
    subtitle: '对应 PPT 5存储 · S6 & S7：栈区反复重置 vs 全局数据区仅初始化一次',
    pptRef: 'PPT 5存储 · S6-S7',
    code: `int x = 10;
int func() {
    int a = 0;
    static int b = 1;
    a++;
    b++;
    return a + b;
}
int main() {
    int x = 256;
    cout << func() << " ";
    cout << func() << " " << ::x << endl;
}`,
    steps: [
      {
        line: 1,
        highlightTag: '程序启动',
        explanation: '全局数据区先分配并初始化全局变量 x = 10，以及等待首次执行初始化的静态槽 b。',
        variables: [{ name: '::x (全局区)', value: '10', changed: true }]
      },
      {
        line: 10,
        highlightTag: '局部遮蔽',
        explanation: '进入 main 栈帧创建局部 x = 256，它会遮蔽全局 ::x。',
        variables: [
          { name: '::x (全局区)', value: '10' },
          { name: 'main::x (栈区)', value: '256', changed: true }
        ]
      },
      {
        line: 4,
        highlightTag: '第1次进 func',
        explanation: '第 1 次调用 func()：栈区创建自动变量 a = 0；静态区首次初始化 b = 1。',
        variables: [
          { name: 'a (栈区)', value: '0', changed: true },
          { name: 'b (static全局区)', value: '1', changed: true }
        ]
      },
      {
        line: 7,
        highlightTag: '第1次返回',
        explanation: '执行 a++、b++ 后，a=1，b=2，返回 1 + 2 = 3；离开时栈变量 a 销毁，b 保留值 2！',
        variables: [
          { name: 'a (即将销毁)', value: '1', changed: true },
          { name: 'b (持久保留)', value: '2', changed: true }
        ],
        output: '3 '
      },
      {
        line: 3,
        highlightTag: '第2次进 func',
        explanation: '第 2 次调用 func()：a 重新在栈上分配初始化为 0；第 4 行 static 初始化被直接跳过！',
        variables: [
          { name: 'a (新建栈区)', value: '0', changed: true },
          { name: 'b (延续上次)', value: '2' }
        ]
      },
      {
        line: 7,
        highlightTag: '第2次返回',
        explanation: '执行 a++、b++ 后，a=1，b 累增到 3，返回 1 + 3 = 4 并输出。',
        variables: [
          { name: 'a (即将销毁)', value: '1', changed: true },
          { name: 'b (持久保留)', value: '3', changed: true }
        ],
        output: '4 '
      },
      {
        line: 12,
        highlightTag: '作用域分辨符',
        explanation: '::x 显式穿透 main 的局部遮蔽读取全局 ::x，输出 10。',
        variables: [
          { name: '::x (全局区)', value: '10' },
          { name: 'main::x (栈区)', value: '256' }
        ],
        output: '10'
      }
    ]
  },
  {
    id: 'tracer-linked-list',
    chapterId: 'ch04',
    title: '单链表后插重连与节点删除追踪',
    subtitle: '对应 PPT 6 · S39 & S43：验证“先牵新线、后断旧线”的指针不丢失铁律',
    pptRef: 'PPT 6 · S39, S43',
    code: `Node* p = new Node{10, nullptr};
Node* tail = new Node{30, nullptr};
p->next = tail;
Node* s = new Node{20, nullptr};
s->next = p->next;
p->next = s;
Node* del = p->next;
p->next = del->next;
delete del;
cout << p->data << "->" << p->next->data << endl;`,
    steps: [
      {
        line: 3,
        highlightTag: '初始两节点',
        explanation: '链表已串好 10 -> 30 -> nullptr，p 指向 10，tail 指向 30。',
        variables: [
          { name: '链表状态', value: '[10] -> [30] -> NULL', changed: true },
          { name: 'p->next', value: '[30]', changed: true }
        ]
      },
      {
        line: 4,
        highlightTag: '生成新节点 s',
        explanation: '堆区申请孤立新节点 s（data = 20, next = nullptr），准备插入到 p 之后。',
        variables: [
          { name: '链表状态', value: '[10] -> [30] -> NULL' },
          { name: 's', value: '[20 | NULL]', changed: true }
        ]
      },
      {
        line: 5,
        highlightTag: '第1步牵新线',
        explanation: '关键步骤！先把 p 原后继 [30] 抄进 s->next，确保 [30] 绝不会失联。',
        variables: [
          { name: 's->next', value: '[30]', changed: true },
          { name: 'p->next', value: '[30]' }
        ]
      },
      {
        line: 6,
        highlightTag: '第2步接上链',
        explanation: '再改 p->next = s，完成 10 -> 20 -> 30 -> NULL 的无损插入。',
        variables: [
          { name: 'p->next', value: '[20]', changed: true },
          { name: '链表状态', value: '[10] -> [20] -> [30] -> NULL', changed: true }
        ]
      },
      {
        line: 7,
        highlightTag: '锁定待删节点',
        explanation: '用临时指针 del 抓住待删节点 [20]，方便后面绕过并释放。',
        variables: [
          { name: 'del', value: '[20]', changed: true },
          { name: 'del->next', value: '[30]' }
        ]
      },
      {
        line: 8,
        highlightTag: '绕过重连',
        explanation: '让 p->next 直接跨过 del 指向 del->next ([30])，必须先接通链条再释放！',
        variables: [
          { name: 'p->next', value: '[30]', changed: true },
          { name: '链表状态', value: '[10] -> [30] -> NULL', changed: true }
        ]
      },
      {
        line: 9,
        highlightTag: '安全释放',
        explanation: '节点 [20] 已从链表安全摘除，此时 delete del 归还堆内存不会产生野指针断链。',
        variables: [
          { name: 'del', value: '(已 delete 释放)', changed: true },
          { name: '链表状态', value: '[10] -> [30] -> NULL' }
        ]
      },
      {
        line: 10,
        highlightTag: '验证输出',
        explanation: '从 p 遍历到 p->next 读取完整无损的数据，输出 10->30。',
        variables: [{ name: 'p->data / p->next->data', value: '10 / 30' }],
        output: '10->30'
      }
    ]
  },
  {
    id: 'tracer-deep-copy',
    chapterId: 'ch05',
    title: '深拷贝构造独立克隆 vs 析构（例 6-14）',
    subtitle: '对应 PPT 7 · S48：验证 Obj2 开辟独立堆地址，析构互不踩踏',
    pptRef: 'PPT 7 · S48',
    code: `class Name {
    char* pname;
public:
    Name(const char* pn) {
        pname = new char[strlen(pn)+1];
        strcpy(pname, pn);
    }
    Name(const Name& obj) {
        pname = new char[strlen(obj.pname)+1];
        strcpy(pname, obj.pname);
    }
    ~Name() { cout << "Free:" << pname << " "; delete[] pname; }
};
int main() {
    Name obj1("NoName");
    Name obj2 = obj1;
}`,
    steps: [
      {
        line: 15,
        highlightTag: '构造 obj1',
        explanation: '执行 Name("NoName")，在堆区地址 0x2010 分配 7 字节并写入 "NoName"。',
        variables: [
          { name: 'obj1.pname', value: '0x2010 ("NoName")', changed: true }
        ]
      },
      {
        line: 16,
        highlightTag: '触发拷贝构造',
        explanation: '定义并初始化 Name obj2 = obj1;（注意不是赋值 =），自动进入第 8 行拷贝构造函数。',
        variables: [
          { name: 'obj1.pname', value: '0x2010 ("NoName")' },
          { name: 'obj2', value: '(构造中)', changed: true }
        ]
      },
      {
        line: 9,
        highlightTag: '开辟独立堆区',
        explanation: '深拷贝关键动作！obj2 自己申请全新堆块 0x3080，与 obj1 的 0x2010 完全隔离。',
        variables: [
          { name: 'obj1.pname', value: '0x2010 ("NoName")' },
          { name: 'obj2.pname', value: '0x3080 (未初始化)', changed: true }
        ]
      },
      {
        line: 10,
        highlightTag: '拷贝堆内容',
        explanation: 'strcpy 把 "NoName" 逐字符拷贝到 0x3080，至此两对象互不干扰。',
        variables: [
          { name: 'obj1.pname', value: '0x2010 ("NoName")' },
          { name: 'obj2.pname', value: '0x3080 ("NoName")', changed: true }
        ]
      },
      {
        line: 12,
        highlightTag: '先析构 obj2',
        explanation: 'main 结束按栈逆序先析构 obj2，安全释放堆块 0x3080，不影响 obj1。',
        variables: [
          { name: 'obj1.pname', value: '0x2010 ("NoName")' },
          { name: 'obj2.pname', value: '0x3080 (已释放)', changed: true }
        ],
        output: 'Free:NoName '
      },
      {
        line: 12,
        highlightTag: '再析构 obj1',
        explanation: '随后析构 obj1，释放属于自己的 0x2010，全程无双重释放崩溃！',
        variables: [
          { name: 'obj1.pname', value: '0x2010 (已释放)', changed: true },
          { name: 'obj2.pname', value: '0x3080 (已释放)' }
        ],
        output: 'Free:NoName '
      }
    ]
  },
  {
    id: 'tracer-inc-overload',
    chapterId: 'ch06',
    title: '前置 ++ 与后置 ++(int) 哑元执行追踪（Increase）',
    subtitle: '对应 PPT 8 · S38-S41：手推 n++ 返回旧副本、++n 返回自增后引用',
    pptRef: 'PPT 8 · S38-S41',
    code: `class Increase {
    unsigned val = 0;
public:
    Increase& operator++() { val++; return *this; }
    Increase operator++(int) {
        Increase temp(*this);
        val++;
        return temp;
    }
    unsigned get() const { return val; }
};
int main() {
    Increase a, b, n;
    a = n++;
    b = ++n;
    cout << n.get() << " " << a.get() << " " << b.get() << endl;
}`,
    steps: [
      {
        line: 13,
        highlightTag: '默认构造',
        explanation: '对象 a、b、n 的私有成员 val 均初始化为 0。',
        variables: [
          { name: 'n.val', value: '0', changed: true },
          { name: 'a.val', value: '0', changed: true },
          { name: 'b.val', value: '0', changed: true }
        ]
      },
      {
        line: 6,
        highlightTag: '调用后置 n++',
        explanation: 'a = n++; 匹配含 int 哑元的 operator++(int)：先备份临时快照 temp(val=0)。',
        variables: [
          { name: 'n.val', value: '0' },
          { name: 'temp.val (快照)', value: '0', changed: true }
        ]
      },
      {
        line: 7,
        highlightTag: 'n 自身加 1',
        explanation: '执行 val++，n.val 变成 1；但快照 temp.val 仍然保持旧值 0。',
        variables: [
          { name: 'n.val', value: '1', changed: true },
          { name: 'temp.val (快照)', value: '0' }
        ]
      },
      {
        line: 8,
        highlightTag: '返回旧值赋给 a',
        explanation: 'return temp; 把旧值 0 赋给 a，因此此时 n=1，a=0。',
        variables: [
          { name: 'n.val', value: '1' },
          { name: 'a.val', value: '0', changed: true },
          { name: 'b.val', value: '0' }
        ]
      },
      {
        line: 4,
        highlightTag: '调用前置 ++n',
        explanation: 'b = ++n; 匹配无参成员 operator++()：先让 n.val 自增成 2，直接返回 *this 引用。',
        variables: [
          { name: 'n.val', value: '2', changed: true },
          { name: 'a.val', value: '0' },
          { name: 'b.val', value: '2', changed: true }
        ]
      },
      {
        line: 16,
        highlightTag: '最终打印',
        explanation: '分别读取 n、a、b 当前值，输出 2 0 2。',
        variables: [
          { name: 'n.val', value: '2' },
          { name: 'a.val', value: '0' },
          { name: 'b.val', value: '2' }
        ],
        output: '2 0 2'
      }
    ]
  },
  {
    id: 'tracer-inherit-order',
    chapterId: 'ch07',
    title: '继承体系构造（基→成员→派）与逆序析构追踪',
    subtitle: '对应 PPT 9 · S34-S35：精确追踪基类、内嵌成员对象与派生类的进出场次序',
    pptRef: 'PPT 9 · S34-S35',
    code: `struct Base {
    Base() { cout << "Base+ "; }
    ~Base() { cout << "Base- "; }
};
struct Part {
    Part() { cout << "Part+ "; }
    ~Part() { cout << "Part- "; }
};
class Child : public Base {
    Part member;
public:
    Child() { cout << "Child+ "; }
    ~Child() { cout << "Child- "; }
};
int main() {
    Child c;
}`,
    steps: [
      {
        line: 16,
        highlightTag: '实例化 Child',
        explanation: 'main 开始创建派生类对象 c，按 C++ 规则先构造地基（直接基类 Base）。',
        variables: [{ name: '构造阶段', value: '准备构造 Child c', changed: true }]
      },
      {
        line: 2,
        highlightTag: '1. 基类构造',
        explanation: '首先执行基类构造函数 Base()，输出 Base+ 。',
        variables: [{ name: '构造阶段', value: 'Base 构造完成', changed: true }],
        output: 'Base+ '
      },
      {
        line: 6,
        highlightTag: '2. 成员对象构造',
        explanation: '基类完毕后，按类内声明顺序构造数据成员 Part member，输出 Part+ 。',
        variables: [{ name: '构造阶段', value: 'Part 构造完成', changed: true }],
        output: 'Part+ '
      },
      {
        line: 12,
        highlightTag: '3. 派生类构造体',
        explanation: '最后才进入派生类 Child() 的函数体，输出 Child+ 。',
        variables: [{ name: '构造阶段', value: 'Child c 构建完毕', changed: true }],
        output: 'Child+ '
      },
      {
        line: 13,
        highlightTag: '4. 派生类先析构',
        explanation: '离开 main 作用域销毁 c，析构严格与构造逆序：先执行 ~Child() 输出 Child- 。',
        variables: [{ name: '析构阶段', value: '执行 ~Child()', changed: true }],
        output: 'Child- '
      },
      {
        line: 7,
        highlightTag: '5. 成员对象析构',
        explanation: '紧接着销毁内嵌成员 member，执行 ~Part() 输出 Part- 。',
        variables: [{ name: '析构阶段', value: '执行 ~Part()', changed: true }],
        output: 'Part- '
      },
      {
        line: 3,
        highlightTag: '6. 基类最后析构',
        explanation: '最后拆除基类部分，执行 ~Base() 输出 Base- ，与构造输出完全镜像对称。',
        variables: [{ name: '析构阶段', value: '全部销毁完毕', changed: true }],
        output: 'Base- '
      }
    ]
  },
  {
    id: 'tracer-virtual-dispatch',
    chapterId: 'ch08',
    title: '静态联编 vs virtual 动态多态派发追踪',
    subtitle: '对应 PPT 10 · S39 & S42：同一基类指针 p，非虚看静态类型、虚函数查 vtable',
    pptRef: 'PPT 10 · S39, S42',
    code: `class Base {
public:
    virtual void who() { cout << "Base "; }
    void tag() { cout << "BTag "; }
};
class Derived : public Base {
public:
    void who() override { cout << "Derived "; }
    void tag() { cout << "DTag "; }
};
int main() {
    Base b;
    Derived d;
    Base* p = &d;
    p->who();
    p->tag();
    p = &b;
    p->who();
}`,
    steps: [
      {
        line: 12,
        highlightTag: '对象 b 建立',
        explanation: '栈上构造基类对象 b，其隐藏虚指针 b.vptr 指向 Base_vtable ([&Base::who])。',
        variables: [
          { name: 'b.vptr', value: '-> Base_vtable', changed: true }
        ]
      },
      {
        line: 13,
        highlightTag: '对象 d 建立',
        explanation: '构造派生类对象 d，其 d.vptr 指向 Derived_vtable ([&Derived::who])。',
        variables: [
          { name: 'b.vptr', value: '-> Base_vtable' },
          { name: 'd.vptr', value: '-> Derived_vtable', changed: true }
        ]
      },
      {
        line: 14,
        highlightTag: '基类指针指向子类',
        explanation: 'p 的静态类型永远是 Base*，当前动态指向对象 d。',
        variables: [
          { name: 'p (静态类型 Base*)', value: '&d (动态类型 Derived)', changed: true }
        ]
      },
      {
        line: 15,
        highlightTag: '动态联编 who()',
        explanation: 'who() 是 virtual 虚函数！运行时通过 p->vptr 查 Derived_vtable 跳转到第 8 行，输出 Derived。',
        variables: [
          { name: 'p->who() 查找路径', value: 'd.vptr -> Derived::who', changed: true }
        ],
        output: 'Derived '
      },
      {
        line: 16,
        highlightTag: '静态联编 tag()',
        explanation: '陷阱！tag() 没有加 virtual，编译器编译期直接按 p 的静态类型 Base* 绑定到第 4 行 Base::tag！',
        variables: [
          { name: 'p->tag() 绑定路径', value: '静态类型 Base* -> Base::tag', changed: true }
        ],
        output: 'BTag '
      },
      {
        line: 17,
        highlightTag: '指针改指 b',
        explanation: '同一指针 p 重新指向基类对象 b，运行时动态目标变为 Base。',
        variables: [
          { name: 'p (静态类型 Base*)', value: '&b (动态类型 Base)', changed: true }
        ]
      },
      {
        line: 18,
        highlightTag: '再次动态派发',
        explanation: '通过 b.vptr 查 Base_vtable，跳转到第 3 行输出 Base。',
        variables: [
          { name: 'p->who() 查找路径', value: 'b.vptr -> Base::who', changed: true }
        ],
        output: 'Base '
      }
    ]
  }
];

export function getTracerById(id: string): CodeTracerScene | undefined {
  return CODE_TRACER_SCENES.find((t) => t.id === id);
}
