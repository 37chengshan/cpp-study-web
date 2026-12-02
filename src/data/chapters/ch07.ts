import type { Chapter } from '../../types';

export const ch07: Chapter = {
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
    {
      id: 'ch07-1',
      chapterId: 'ch07',
      order: 1,
      title: '7.1 public / protected / private 继承权限矩阵',
      mode: 'core',
      estimatedMinutes: 15,
      analogy: '基类资产分成三种：private 是老人保险箱密码（子女自己也打不开），protected 是家族内部秘方（子孙能继承用，外人不能碰），public 是门面招牌（谁都能看）。继承方式决定了家族规矩：公有继承照旧开放，私有继承把所有拿来的秘方和招牌全锁进自己保险箱。',
      problemContext: '环境监测平台有温度、湿度、CO₂ 三类传感器，编号、量程、setValue 校验、showInfo 完全一致。把公共部分写死三遍一旦改校验逻辑就会漏改；抽取成基类 Sensor 后，必须准确控制不同继承方式下外部对象和孙子类的访问边界。',
      blocks: [
        {
          type: 'table',
          title: '三种继承方式下的成员权限变换矩阵（PPT 9 · S23-S31）',
          headers: ['基类原访问权限', 'public 继承（最常用）', 'protected 继承', 'private 继承'],
          rows: [
            ['public 成员', '在派生类中仍为 public（类外对象可访问）', '降级为 protected（类外不可访问，孙子类可访问）', '降级为 private（类外与孙子类均不可访问）'],
            ['protected 成员', '在派生类中仍为 protected（类内/子类可访，类外不可）', '在派生类中仍为 protected', '降级为 private'],
            ['private 成员', '不可直接访问（仅存在于内存中，只能经基类公有/保护接口间接操作）', '不可直接访问', '不可直接访问']
          ]
        },
        {
          type: 'trap',
          title: '高频细节陷阱：派生类里能访问谁的 protected？（PPT 9 · S31）',
          body: '基类的 private 成员哪怕用 public 继承，在派生类成员函数里也绝对不能直接写名字访问！而基类的 protected 成员，在派生类成员函数内部不仅可以直接写 this->int_pro，也可以通过同类型的派生类形参对象 obj.int_pro 修改；但在类外的 main() 函数里，任何对象都禁止直接访问 protected 成员（如 obj.int_pro = 8 编译报错）。'
        }
      ],
      microExercises: [
        {
          id: 'ch07-ex-1',
          title: '随堂补全 · 基类 protected 成员跨子类接口复用',
          prompt: '让 TempSensor 公有继承 Sensor，并在重载逻辑中复用基类的保护成员 curValue 做出高温告警判断。',
          codeTemplate: `class Sensor {
{{blank1}}:
    double curValue;
public:
    Sensor(double v) : curValue(v) {}
};

class TempSensor : {{blank2}} {
    double highLimit;
public:
    TempSensor(double v, double lim) : Sensor(v), highLimit(lim) {}
    bool isHighTemp() const { return curValue > highLimit; }
};`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '允许子类但禁止外部访问的权限字',
              answer: 'protected',
              hint: '要让派生类函数里可以直接写 curValue，又禁止 main 函数直接篡改它'
            },
            {
              id: 'blank2',
              placeholder: '公有继承声明',
              answer: 'public Sensor',
              hint: '派生类声明冒号后面写继承方式和基类名'
            }
          ],
          explanation: 'protected 向派生类开放同时向外界封闭；public 继承保证基类对外接口在派生类身上维持 public。'
        }
      ]
    },
    {
      id: 'ch07-2',
      chapterId: 'ch07',
      order: 2,
      title: '7.2 构造/析构时序与 Point → Circle → Cylinder 实战',
      mode: 'core',
      estimatedMinutes: 20,
      analogy: '盖三层楼先打基类 1 楼地基、再装本层的内嵌家电（成员对象）、最后粉刷派生类自己这层；拆楼顺序则严格倒过来，从顶楼拆回地基。',
      problemContext: '派生类不能直接把父类的私有或带参构造当普通函数在花括号里调（否则基类先默认构造完、再执行大括号体就错了或编译不过）；必须掌握派生类初始化列表和多层构造/析构执行链。',
      labId: 'inheritance-vtable',
      tracerIds: ['tracer-inherit-order'],
      blocks: [
        {
          type: 'flow',
          title: '派生类对象出生与销毁的唯一黄金顺序（PPT 9 · S34-S35, S73）',
          steps: [
            { label: '构造 第 1 步', detail: '按继承列表从左到右调用所有基类构造函数（虚基类更先执行，早于非虚基类）。' },
            { label: '构造 第 2 步', detail: '按成员变量在类内声明的顺序，依次调用各成员对象的构造函数（看声明顺序，不看初始化列表顺序！）。' },
            { label: '构造 第 3 步', detail: '最后执行派生类自己的构造函数花括号内部代码。' },
            { label: '析构顺序', detail: '与上述构造顺序严格完全相反：先派生类析构体 → 再成员对象析构 → 最后基类析构（栈后进先出）。' }
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: 'Point → Circle → Cylinder 三层继承与初始化列表大题（PPT 9 · S40-S46）',
          pptRef: 'PPT 9 · S40-S46',
          code: `#include <iostream>
#include <iomanip>
using namespace std;

class Point {
protected:
    int x, y;
public:
    Point(int a = 0, int b = 0) : x(a), y(b) {}
    void setPoint(int a, int b) { x = a; y = b; }
    friend ostream& operator<<(ostream& out, const Point& p) {
        return out << "[" << p.x << "," << p.y << "]";
    }
};

class Circle : public Point {
protected:
    double radius;
public:
    Circle(double r = 0.0, int a = 0, int b = 0)
        : Point(a, b) {                            // 必须显式把坐标参数喂给直接基类 Point 构造
        setRadius(r);
    }
    void setRadius(double r) { radius = (r >= 0 ? r : 0); }
    double area() const { return 3.14159 * radius * radius; }
};

class Cylinder : public Circle {
protected:
    double height;
public:
    Cylinder(double h = 0.0, double r = 0.0, int x = 0, int y = 0)
        : Circle(r, x, y) {                        // 只向直接基类 Circle 传参，不要越级写 Point(x,y)！
        setHeight(h);
    }
    void setHeight(double h) { height = (h >= 0 ? h : 0); }
    double area() const {                          // 同名隐藏了 Circle::area，用类名::显式调用基类版本
        return 2 * Circle::area() + 2 * 3.14159 * radius * height;
    }
    double volume() const { return Circle::area() * height; }
};`
        }
      ],
      microExercises: [
        {
          id: 'ch07-ex-2',
          title: '随堂补全 · 多层继承初始化列表与显式调用被隐藏的基类函数',
          prompt: '补全派生类 Cuboid 构造函数对直接基类 Rect 的初始化传参，以及表面积计算中避免递归死循环的基类函数限定名。',
          codeTemplate: `class Rect {
protected:
    double w, h;
public:
    Rect(double a, double b) : w(a), h(b) {}
    double area() const { return w * h; }
};

class Cuboid : public Rect {
    double depth;
public:
    Cuboid(double a, double b, double d) : {{blank1}}, depth(d) {}
    double area() const {
        return 2 * ({{blank2}} + w * depth + h * depth);  // 求总表面积
    }
};`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '初始化直接基类 Rect',
              answer: 'Rect(a, b)',
              acceptableAnswers: ['Rect( a, b )'],
              hint: '在冒号后调用直接基类的带参构造函数传给它 a 和 b'
            },
            {
              id: 'blank2',
              placeholder: '调用基类面积函数',
              answer: 'Rect::area()',
              acceptableAnswers: ['Rect::area( )'],
              hint: '直接写 area() 会调到 Cuboid::area() 引发无限递归，必须加基类作用域限定'
            }
          ],
          explanation: '派生类只能通过初始化列表初始化直接基类；重名函数内部若只写 area() 会无限递归自身，必须加上 Rect::。'
        }
      ]
    },
    {
      id: 'ch07-3',
      chapterId: 'ch07',
      order: 3,
      title: '7.3 同名隐藏、static 继承、多继承与菱形虚基类',
      mode: 'core',
      estimatedMinutes: 20,
      analogy: '如果爷爷 B 生了大伯 B1 和二叔 B2，最后孩子 C 同时继承了大伯和二叔的姓氏财产，普通多继承会让孩子身上背着两份一模一样的爷爷账本导致叫 c.b 时分不清找哪个爷爷；把大伯和二叔改签为 virtual public 虚继承后，全族公认只有唯一一份共享的爷爷账本。',
      problemContext: '多继承让一个类同时获得两套独立能力（如 DateType 与 TimeType 组合出 DateTimeType），但遇到共同祖先形成的菱形继承时，内存出现两份基类副本、基类构造函数被调两次且直接访问成员报二义性错（error C2385）。',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: '同名隐藏规则、static 私有继承限制与虚基类破局（PPT 9 · S48-S52, S63-S66）',
          pptRef: 'PPT 9 · S48-S52, S63-S66',
          code: `// 1. 同名隐藏（即使参数不同也照样屏蔽基类同名函数！）
class Base { public: int b = 2; void out() { cout << b << endl; } };
class Derived : public Base {
public:
    int b = 3;                       // 屏蔽 Base::b
    void show() {
        cout << b << " " << Base::b << endl;  // 分别输出 3 和 2
        Base::out();                          // 显式加类名:: 才能调基类版本
    }
};

// 2. 菱形继承二义性与 virtual public 虚基类去重
class B { public: int b = 10; };
class B1 : virtual public B { private: int b1 = 1; };  // 关键：在中间层加 virtual！
class B2 : virtual public B { private: int b2 = 2; };  // 注意不是在最底层 class C 上加
class C : public B1, public B2 { private: float d = 3.0f; };

int main() {
    C cc;
    cc.b = 99;                       // 合法！因虚继承，cc 内只存在唯一一份 B 子对象，无二义性
    // 注意：若未加 virtual，B 构造执行两次，写 cc.b 或 cc.B::b 直接报错 C2385
    return 0;
}`
        },
        {
          type: 'trap',
          title: '虚基类与 static 继承两大必考细节（PPT 9 · S51-S52, S65）',
          body: '① 虚基类关键字 virtual 加在中间派生类继承表上（class B1 : virtual public B），不加在祖先 B 上，也不加在底端汇合类 C 上；若虚基类 B 有带参构造，最远派生类 C 的初始化列表必须直接负责初始化虚基类 B(arg)，中间类 B1/B2 对 B 的调用会被忽略。② 若 D private 继承基类 B（含 public static int i），在 D 成员函数内部可以改写 i，但在类外 main() 里，B::i 和 B 类对象 x.i 合法，D 类对象 y.i 编译报错（因私有继承把 i 压成 D 的私有成员了）。'
        }
      ],
      microExercises: [
        {
          id: 'ch07-ex-3',
          title: '随堂补全 · 消除菱形继承二义性的虚继承写法',
          prompt: '改造中间类 CommDevice 和 SensorDevice，使汇合子类 SmartNode 对象只保留一份唯一 Device 基类子对象。',
          codeTemplate: `class Device { public: int id; Device(int i = 0) : id(i) {} };
class CommDevice : {{blank1}} Device {};
class SensorDevice : {{blank1}} Device {};

class SmartNode : public CommDevice, public SensorDevice {
public:
    SmartNode(int i) : {{blank2}}, CommDevice(), SensorDevice() {}
};`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '虚基类公有继承',
              answer: 'virtual public',
              acceptableAnswers: ['public virtual'],
              hint: '在中间两层继承基类 Device 时加上 virtual 关键字'
            },
            {
              id: 'blank2',
              placeholder: '最远派生类直接构造虚基类',
              answer: 'Device(i)',
              acceptableAnswers: ['Device( i )'],
              hint: '由最终汇合子类 SmartNode 直接向虚基类 Device 传递构造参数'
            }
          ],
          explanation: 'virtual public 让公共祖先在菱形汇合处合并为唯一子对象；最远派生类直接初始化虚基类避免两边重复构造冲突。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch07-chk-1',
      statement: '不管哪种继承方式，基类的 private 成员在派生类内部都绝对不可直接访问',
      examTip: '选择题如果出现派生类函数里直接写基类 private 变量，直接判编译错'
    },
    {
      id: 'ch07-chk-2',
      statement: '能背出派生类构造严格顺序：虚基类 → 非虚基类 → 成员对象（按类内声明序）→ 派生类体；析构严格逆序',
      examTip: '几乎必考一道构造与析构打印顺序读程序题'
    },
    {
      id: 'ch07-chk-3',
      statement: '菱形继承二义性解决是在中间两层写 virtual public 基类，而不是写到最终汇合类上',
      examTip: '且最远派生类初始化列表直接调用虚基类构造函数'
    },
    {
      id: 'ch07-chk-4',
      statement: '派生类同名函数会屏蔽基类同名函数（哪怕参数不同），必须写 基类名::函数() 调用被屏蔽版本',
      examTip: '注意重名只叫“隐藏/屏蔽”，不是重载（不在同一作用域）'
    }
  ]
};
