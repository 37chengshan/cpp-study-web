import type { Chapter } from '../../types';

export const ch05: Chapter = {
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
    {
      id: 'ch05-1',
      chapterId: 'ch05',
      order: 1,
      title: '5.1 封装与 Sensor 类、class vs struct、this 指针',
      mode: 'core',
      estimatedMinutes: 13,
      analogy: '结构体像把零件摊在开放式货架上，谁路过都能伸手乱调；类则像把传感器芯片封进铝壳，只留几个带校准校验的接线柱对外通信。',
      problemContext: '工业环境监测机柜里有多路传感器，若继续用结构体 + 全局函数，外部代码可以直接把温度量程改成负数导致系统误报。把属性 private 化并用成员函数把关入口，才是工程级防线。',
      blocks: [
        {
          type: 'table',
          title: 'class 与 struct 的核心差异及访问权限',
          headers: ['关键字 / 成员', '默认访问权限', '常见用途定位'],
          rows: [
            ['struct', '默认 public（若无继承控制，继承也默认 public）', '纯数据打包载体（如链表节点、坐标点）'],
            ['class', '默认 private（默认继承也为 private）', '完整面向对象抽象，数据私有、接口公有']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '工业传感器 Sensor 封装与隐式 this 指针揭秘（PPT 7 · S26, S73-S75）',
          pptRef: 'PPT 7 · S26, S73-S75',
          code: `#include <iostream>
#include <string>
using namespace std;

class Sensor {
private:                             // 外部不能直接篡改量程和当前值
    string id;
    double rangeMin, rangeMax, curValue;
public:
    Sensor(string sid, double rMin, double rMax)
        : id(sid), rangeMin(rMin), rangeMax(rMax), curValue(0) {}

    bool setValue(double val) {      // 编译器隐式改写为 (Sensor* const this, double val)
        if (val >= rangeMin && val <= rangeMax) {
            this->curValue = val;    // this 指向当前调用该函数的具体对象（如 temp 或 co2）
            return true;
        }
        return false;                // 越界采样直接拒收，保证内部状态合法
    }
    double getValue() const { return curValue; }
};`
        }
      ],
      microExercises: [
        {
          id: 'ch05-ex-1',
          title: '随堂补全 · 区分重名形参与当前对象成员的 this 写法',
          prompt: '当形参与私有成员同名时，通过 this 指针精准给当前对象的数据成员赋值，并确保返回当前对象自身引用。',
          codeTemplate: `class Point2D {
    int x, y;
public:
    Point2D& moveTo(int x, int y) {
        {{blank1}} = x;              // 用 this 区分成员 x 与形参 x
        this->y = y;
        return {{blank2}};           // 返回当前对象自身引用以支持链式调用
    }
};`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '给成员变量 x 赋值',
              answer: 'this->x',
              acceptableAnswers: ['(*this).x'],
              hint: 'this 是指向当前对象的指针，用箭头运算符访问成员 x'
            },
            {
              id: 'blank2',
              placeholder: '解引用当前对象指针',
              answer: '*this',
              acceptableAnswers: ['* this'],
              hint: '函数返回类型是 Point2D&，必须对指针 this 解引用'
            }
          ],
          explanation: '每个非静态成员函数都隐含一个类型为 ClassName* const 的 this 指针；*this 表示调用该函数的对象本身。'
        }
      ]
    },
    {
      id: 'ch05-2',
      chapterId: 'ch05',
      order: 2,
      title: '5.2 构造/析构函数、初始化列表与构造重载',
      mode: 'core',
      estimatedMinutes: 14,
      analogy: '构造函数是新房交房前的精装施工队（自动进场），析构函数则是租约到期后的拆迁清场队（离场自动把堆内存还掉）；初始化列表则是还没进屋砌墙前直接把承重柱灌注好。',
      problemContext: '普通成员在构造函数体里先默认出生再赋值，但遇到 const 常量成员、引用成员或没有默认构造的成员对象时，进入构造函数大括号就已经太晚了——必须在初始化列表里当场定型。',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: '初始化列表与构造/析构自动调用顺序（PPT 7 · S32-S38）',
          pptRef: 'PPT 7 · S32-S38',
          code: `class Date {
private:
    int year, month, day;
public:
    Date() : year(2026), month(1), day(1) {}            // 无参构造与带参构造构成重载
    Date(int y, int m, int d) : year(y), month(m), day(d) {
        cout << year << "/" << month << "/" << day << " init\\n";
    }
    ~Date() {                                            // 析构无参数、无返回值、不能重载
        cout << year << " destroyed\\n";                 // 局部对象先构造的后析构（FILO 栈序）
    }
};

void test() {
    Date d1;                 // 调用无参构造 Date()
    Date d2(2026, 12, 2);    // 调用三参构造 Date(int, int, int)
}                            // 离开 test() 时自动先析构 d2，再析构 d1`
        },
        {
          type: 'trap',
          title: '构造初始化列表两大死规（必考选择）',
          body: '① 类中只要自己定义了任意带参构造函数，编译器就不再自动生成默认无参构造，此时写 Date d; 直接编译报错（除非显式补写 Date() 或给全参数配默认值）。② 类内含 const 数据成员、引用成员、或无默认构造的成员对象时，唯一合法的初始化地点是构造函数的成员初始化列表，在函数体内写 = 赋值必报错。③ 初始化列表的实际执行顺序严格按成员变量在类内声明的先后顺序，与冒号后面写的顺序无关。'
        }
      ],
      microExercises: [
        {
          id: 'ch05-ex-2',
          title: '随堂补全 · 用初始化列表初始化 const 学号成员',
          prompt: '补全 Student 构造函数的初始化列表，在进入函数体前把只读常量成员 code 初始化为 num。',
          codeTemplate: `class Student {
    const int code;
    int score;
public:
    Student(int num, int s) {{blank1}} {
        // code = num;   // 若写在这里直接编译报错
    }
    {{blank2}} {}        // 声明该类的析构函数
};`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '成员初始化列表',
              answer: ': code(num), score(s)',
              acceptableAnswers: [':code(num), score(s)', ': code(num),score(s)', ': code( num ), score( s )'],
              hint: '在参数列表圆括号后写冒号，依次用 member(arg) 形式初始化成员'
            },
            {
              id: 'blank2',
              placeholder: '析构函数声明',
              answer: '~Student()',
              acceptableAnswers: ['~Student( )'],
              hint: '波浪线加类名、无参数、无返回值类型'
            }
          ],
          explanation: 'const 成员只能初始化不能赋值，必须写在构造函数的成员初始化列表 `: code(num)` 中；析构函数签名固定为 `~类名()`。'
        }
      ]
    },
    {
      id: 'ch05-3',
      chapterId: 'ch05',
      order: 3,
      title: '5.3 拷贝构造与深拷贝 vs 浅拷贝（例 6-13 → 例 6-14）',
      mode: 'core',
      estimatedMinutes: 20,
      analogy: '浅拷贝只把家里保险箱钥匙复制了一把给新住户，两人共用同一个箱子——先搬走的人把箱子炸毁，后搬走的人再按钥匙去炸一次直接当场引爆；深拷贝则是自己花钱另买一个一模一样的箱子并复制里面所有东西，互不干扰。',
      problemContext: '一旦类里带有指针成员并在构造函数里 new 了堆内存（如动态字符串 name 类、动态传感器历史缓冲区），编译器默认生成的浅拷贝构造函数只会逐字节把指针地址值复制一份，导致两个对象析构时对同一块堆地址执行两次 delete[] 触发严重崩溃！',
      labId: 'deep-shallow-copy',
      tracerIds: ['tracer-deep-copy'],
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: 'PPT 例 6-13 崩溃根因与例 6-14 深拷贝完整修复方案（PPT 7 · S42-S51）',
          pptRef: 'PPT 7 · S42-S51',
          code: `#include <iostream>
#include <cstring>
using namespace std;

class Name {
protected:
    char* pname;
    int size;
public:
    Name(const char* pn) {
        size = static_cast<int>(strlen(pn));
        pname = new char[size + 1];        // 申请独立堆块，+1 为 '\0' 留位
        strcpy(pname, pn);
    }

    // 修复 1：自定义深拷贝构造函数（必须写 const 引用，禁止值传参！）
    Name(const Name& obj) {
        size = obj.size;
        pname = new char[size + 1];        // 核心：新对象自己另开一块堆内存
        strcpy(pname, obj.pname);          // 再把源对象堆区的内容逐字节拷进来
    }

    // 修复 2（闭卷大题加分项）：同步重载赋值运算符 operator=
    Name& operator=(const Name& rhs) {
        if (this == &rhs) return *this;    // 必须自赋值检查，防止把自己先 delete 掉！
        delete[] pname;                    // 释放左操作数原有堆内存，防止泄漏
        size = rhs.size;
        pname = new char[size + 1];
        strcpy(pname, rhs.pname);
        return *this;
    }

    ~Name() {
        delete[] pname;                    // 各自拥有独立堆块，互不冲突释放
        pname = nullptr;
        size = 0;
    }
};

int main() {
    Name obj1("NoName");
    Name obj2 = obj1;    // 调用拷贝构造函数 Name(const Name&)，各自持有独立堆块！
    return 0;            // 离开时先 ~obj2 再 ~obj1，安全零崩溃
}`
        },
        {
          type: 'list',
          title: '拷贝构造函数被自动调用的 3 大闭卷必考时机（PPT 7 · S54）',
          items: [
            '用已有对象初始化新创建对象：Name obj2(obj1); 或 Name obj2 = obj1;（注意：若先定义 Name obj2; 再写 obj2 = obj1; 调用的是赋值运算符 operator=，不是拷贝构造！）；',
            '函数形参为类的值对象时（非引用/非指针）：void f(Name obj); 实参传 obj1 触发拷贝构造；',
            '函数按值返回局部类对象时（未发生返回值优化语义下）：Name makeName(); 返回时用局部对象构造临时副本。'
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch05-ex-3',
          title: '随堂补全 · 补全深拷贝构造函数与赋值自检防线',
          prompt: '补全深拷贝构造函数的形参签名、堆内存独立申请语句，以及赋值运算符防止自赋值毁数据的保护语句。',
          codeTemplate: `class Buffer {
    char* data;
    int len;
public:
    Buffer({{blank1}} src) {         // 深拷贝构造形参
        len = src.len;
        data = {{blank2}};           // 申请独立字符数组内存（留出结束符位）
        strcpy(data, src.data);
    }
    Buffer& operator=(const Buffer& rhs) {
        {{blank3}} return *this;     // 自赋值防护，直接返回
        delete[] data;
        len = rhs.len;
        data = new char[len + 1];
        strcpy(data, rhs.data);
        return *this;
    }
};`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '拷贝构造常引用形参类型',
              answer: 'const Buffer&',
              acceptableAnswers: ['const Buffer &', 'Buffer const&'],
              hint: '必须带引用 & 防止无穷递归调用拷贝构造，带 const 支持拷贝常对象与右值'
            },
            {
              id: 'blank2',
              placeholder: '动态申请 char 数组',
              answer: 'new char[len + 1]',
              acceptableAnswers: ['new char[src.len + 1]'],
              hint: '根据长度 len 申请包含结束符的字符堆空间'
            },
            {
              id: 'blank3',
              placeholder: '自赋值判断条件',
              answer: 'if (this == &rhs)',
              acceptableAnswers: ['if(this==&rhs)', 'if (this == & rhs)'],
              hint: '比较当前对象地址 this 是否等于右侧对象地址 &rhs'
            }
          ],
          explanation: '深拷贝三步曲：const T& 形参 + 申请独立堆内存 + 拷贝内容；赋值重载多一步 if (this == &rhs) 和 delete[] 旧空间。'
        }
      ]
    },
    {
      id: 'ch05-4',
      chapterId: 'ch05',
      order: 4,
      title: '5.4 常成员、static 静态成员、friend 友元与类包含',
      mode: 'core',
      estimatedMinutes: 13,
      analogy: '普通成员是每位住户家里的电表，各家算各家的；static 静态成员是整栋楼大厅里的公共水表——全楼共享同一块读数，大楼还没住人之前它就已经挂在门口；friend 则是物业特批的备用钥匙，只认指定门牌、绝不转借第三人。',
      problemContext: '需要统计系统里总共创建过多少路传感器（static）、保护只读配置不被成员函数误改（const）、或者让外部几何算法快速访问两个 Point 的私有坐标（friend），同时通过类组合（has-a）用现有类拼出更复杂模块。',
      blocks: [
        {
          type: 'table',
          title: '类的四大高频特殊成员规则速览（PPT 7 · S56-S72）',
          headers: ['特性', '语法规则', '考场直接判错的违例场景'],
          rows: [
            ['const 常成员函数', 'void show() const;（const 写在括号后）', '函数内修改非 mutable 数据成员，或常对象 const T t; 调用非 const 成员函数'],
            ['static 数据成员', '类内声明 static int count;，类外写 int Text::count = 0;', '忘记在类外定义初始化（链接报 undefined reference），或写 int count = 0 漏类名::'],
            ['static 成员函数', '属于整个类而非某对象，无 this 指针', '在 static 函数里直接访问非 static 普通成员变量（PPT S65 例题报错）'],
            ['friend 友元', 'friend double Distance(Point&, Point&);', '误以为友元可传递（A 认 B、B 认 C，但 C 不是 A 的友元！且友元是单向的）'],
            ['类的包含 (has-a)', '类内含其他类成员 p1, p2', '成员类没有无参构造时，外层构造函数没在初始化列表中写 : p1(xp1), p2(xp2)']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: 'static 静态成员类外初始化与无 this 陷阱（PPT 7 · S62-S65）',
          pptRef: 'PPT 7 · S62-S65',
          code: `class Counter {
public:
    static int count;                // 静态数据成员：全类所有对象共享同一份静态区变量
    int num = 100;                   // 普通数据成员：每个对象各持一份

    static int getCount() {
        // return num;               // 编译错误！静态成员函数没有 this 指针，无法访问非静态成员 num
        return count;                // 正确：只访问静态成员
    }
};
int Counter::count = 0;              // 必须在类外定义并初始化（不加 static 关键字）`
        }
      ],
      microExercises: [
        {
          id: 'ch05-ex-4',
          title: '随堂补全 · static 成员变量类外定义与常成员函数修饰',
          prompt: '补全传感器静态总数 activeCount 的类外初始化语句，以及允许常对象调用的只读成员函数后缀。',
          codeTemplate: `class NodeSensor {
    int id;
public:
    static int activeCount;
    NodeSensor(int i) : id(i) { activeCount++; }
    int getId() {{blank1}} { return id; }   // 声明为常成员函数，允许常对象调用
};

// 在类外定义并初始化静态数据成员为 0（注意勿加 static）：
{{blank2}};`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '常成员函数后缀',
              answer: 'const',
              hint: '把 const 写在参数列表圆括号与函数体大括号之间'
            },
            {
              id: 'blank2',
              placeholder: '静态成员类外定义',
              answer: 'int NodeSensor::activeCount = 0',
              acceptableAnswers: ['int NodeSensor::activeCount=0'],
              hint: '格式为 类型 类名::静态成员名 = 初始值'
            }
          ],
          explanation: '常成员函数把 const 放在函数头末尾；静态成员必须在类外加上类名作用域进行唯一一次存储空间分配与初始化。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch05-chk-1',
      statement: '见到类内部带指针并 new 分配堆内存时，必写“析构 + 深拷贝构造 + operator=（含自赋值判断）”三件套',
      examTip: '漏写深拷贝必导致默认浅拷贝双重 delete[] 崩溃（例 6-13）'
    },
    {
      id: 'ch05-chk-2',
      statement: '清楚写出拷贝构造函数标准头 ClassName(const ClassName&)，明白不写 & 为何无穷递归',
      examTip: '值传递会再次触发拷贝构造，死循环爆栈'
    },
    {
      id: 'ch05-chk-3',
      statement: '记住静态成员变量必须在类外初始化且不带 static，静态成员函数无 this 指针不能访问普通成员',
      examTip: '常出选择找错题：static int fun() { return num; } 必报错'
    },
    {
      id: 'ch05-chk-4',
      statement: '常对象（const T obj;）只能调用带 const 后缀的常成员函数；友元单向且不可传递',
      examTip: 'const 对象调用非 const 成员函数直接编译报错'
    }
  ]
};
