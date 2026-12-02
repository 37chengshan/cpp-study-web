import type { Chapter } from '../../types';

export const ch08: Chapter = {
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
    {
      id: 'ch08-1',
      chapterId: 'ch08',
      order: 1,
      title: '8.1 静态联编 vs 动态联编、virtual 与 vptr/vtable',
      mode: 'core',
      estimatedMinutes: 18,
      analogy: '没加 virtual 的基类指针就像只看信封外壳不看里面是谁，不管你寄给温度、湿度还是 CO₂，邮差按信封名统统送到总台处理（静态联编）；加上 virtual 后对象里藏了一张专属通信名片 vptr，信送到门口按名片表 vtable 当场查清楚真实身份，精准递进对应子类的处理车间（动态联编）。',
      problemContext: '多态产生前如果写 inspectAll(TemperatureSensor* t[], ..., HumiditySensor* h[], ...)，每新增一个 PM2.5 传感器就要修改巡检函数签名、增加循环、全部重编；在课件 Bird 求偶展示例题里同样如此，3 种鸟就要写 3 个 compareCourtship 重载，5 种鸟直接膨胀成 C(5,2)=10 个函数！但若仅把基类指针指向子类对象而基类成员函数没写 virtual，p->who() 仍然死板调用基类函数，多态完全不触发！',
      labId: 'inheritance-vtable',
      tracerIds: ['tracer-virtual-dispatch'],
      blocks: [
        {
          type: 'table',
          title: '课件初识多态典型例题：Bird / compareCourtship 组合爆炸破局（PPT 10 · S11-S18）',
          headers: ['实现思路', '接口签名 / 函数个数', '新增第 6 种鸟时的代价'],
          rows: [
            ['无统一基类（函数重载穷举）', '3 种鸟需 3 个 compareCourtship；5 种鸟膨胀为 C(5,2)=10 个重载', '每增 1 种鸟必须新增 N 个两两组合函数，系统彻底不可维护'],
            ['Bird 统一基类 + 虚函数多态', '仅 1 个接口 compareCourtship(Bird* b1, Bird* b2) 内部调用 b1->courtship()', '新增子类零改动 compareCourtship，运行时按各自实际实例动态派发']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '加不加 virtual 的天壤之别（PPT 10 · S37-S39, S42-S43）',
          pptRef: 'PPT 10 · S37-S43',
          code: `#include <iostream>
using namespace std;

class Base {
protected:
    char x;
public:
    Base(char xx) : x(xx) {}
    virtual void who() { cout << "Base: " << x << "\n"; }  // 关键：加 virtual 才建虚函数表
    void f() { cout << "Base::f\n"; }                     // 非虚函数永远走静态联编
};

class First_d : public Base {
protected:
    char y;
public:
    First_d(char xx, char yy) : Base(xx), y(yy) {}
    void who() override {                                 // 三同覆盖，自动延续虚特性
        cout << "First_d: " << x << ", " << y << "\n";
    }
    void who(int n) { cout << "overload " << n << "\n"; } // 参数不同：变成重载隐藏，丢失多态
    // char who() { return x; }                           // 编译错误！仅返回值不同违反覆盖规则
    void f() { cout << "First_d::f\n"; }                  // 父类非虚，子类只是名字隐藏
};

int main() {
    Base B_obj('A');
    First_d F_obj('T', 'O');
    Base* p = &F_obj;                // 基类指针指向派生类对象
    p->who();                        // 动态联编：查 F_obj 的 vptr->vtable，输出 First_d: T, O
    p->f();                          // 静态联编：Base::f 非虚，只看 p 静态类型调 Base::f
    return 0;
}`
        },
        {
          type: 'list',
          title: '触发运行时动态多态的 4 个缺一不可条件（PPT 10 · S51）',
          items: [
            '1. 存在公有继承关系（派生类继承基类接口）；',
            '2. 基类中对应成员函数用 virtual 声明为虚函数；',
            '3. 派生类严格按照“函数名、参数类型/个数/顺序、const 修饰、返回类型完全相同”规则重写该函数；',
            '4. 必须通过【基类指针】或【基类引用】调用虚函数（如果用派生类值切片传给 Base obj; obj.who(); 会发生对象切片，失去多态退化回 Base::who()！）。'
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch08-ex-1',
          title: '随堂补全 · 激活基类指针多态与覆盖检查',
          prompt: '补全基类方法使运行时通过 Base* bp 精确派发到 Derived::alert，并加上 C++11 覆盖检查关键字确保签名一致。',
          codeTemplate: `class BaseDevice {
public:
    {{blank1}} void alert() { cout << "Base alert\\n"; }
};

class GasSensor : public BaseDevice {
public:
    void alert() {{blank2}} { cout << "CO2 超限告警!\\n"; }
};`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '虚函数关键字',
              answer: 'virtual',
              hint: '在基类函数前加上触发动态联编的关键字'
            },
            {
              id: 'blank2',
              placeholder: 'C++11 重写检查说明符',
              answer: 'override',
              hint: '写在参数括号后，让编译器帮我们查明函数名和参数是否严格匹配基类虚函数'
            }
          ],
          explanation: '基类写 virtual 建立 vtable 入口；派生类加 override（C++11 起支持）可在编译期杜绝因手误漏参数导致的“伪覆盖”。'
        }
      ]
    },
    {
      id: 'ch08-2',
      chapterId: 'ch08',
      order: 2,
      title: '8.2 虚析构防泄漏、纯虚函数 = 0 与抽象类',
      mode: 'core',
      estimatedMinutes: 18,
      analogy: '用基类指针删掉堆上的派生类对象，如果基类析构没加 virtual，拆迁队就只会看门牌拆掉 1 楼基类外壳，2 楼派生类里申请的内存全留在原地发霉泄漏；纯虚函数则是基类定下的“行业强制标准”，基类自己交不出白卷也不许别人拿这个空壳当实体用，逼着每个子类必须拿出真实实现。',
      problemContext: '多态体系用基类指针统一 new 出各类派生类对象存进数组或链表，最后循环 delete p[i]; 释放时必须执行派生类析构函数；同时抽象接口基类如 Sensor 或 Shape 本身并不存在一个叫“通用形状”的具体实体，必须禁止直接实例化抽象类对象。',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: '虚析构防泄漏 + 纯虚函数抽象类四大禁令（PPT 10 · S44-S50）',
          pptRef: 'PPT 10 · S44-S50',
          code: `class A {
public:
    virtual ~A() { cout << "A::~A() called.\n"; } // 多态基类必写虚析构！
};
class B : public A {
    int* buf = new int[100];
public:
    ~B() override { delete[] buf; cout << "B::~B() called.\n"; }
};

// 纯虚函数 = 0，拥有至少一个纯虚函数的类就是“抽象类”
class Shape {
public:
    virtual double area() const = 0;  // 纯虚函数：强制所有派生类重写，基类本身只定义接口
    virtual ~Shape() {}
};

int main() {
    A* ap = new B;
    delete ap;     // 因 ~A() 是虚函数：先调 ~B() 释 buf，再调 ~A()，零泄漏！
                   // 若 ~A() 非虚，delete ap 只调 ~A()，~B() 根本不执行！

    // Shape s;    // 错！抽象类禁止实例化对象
    // void g(Shape s);  // 错！抽象类不能做函数值传参或值返回类型
    Shape* sp;     // 对！允许定义抽象类的指针（Shape& 引用也合法）
    return 0;
}`
        },
        {
          type: 'trap',
          title: '闭卷秒杀题：构造函数绝不能是虚函数，析构函数多态必虚',
          body: '构造对象时，虚指针 vptr 还没彻底立好、派生类子结构尚未成型，所以 C++ 语法严禁构造函数写 virtual（写必编译错）；而析构对象时整个派生类已存在，凡是有继承且可能被“基类指针 delete 派生类对象”的基类，析构函数必须写成 virtual ~Base() {}。'
        }
      ],
      microExercises: [
        {
          id: 'ch08-ex-2',
          title: '随堂补全 · 声明抽象接口与安全虚析构',
          prompt: '补全抽象类接口函数纯虚声明，以及多态删除基类指针时不发生内存泄漏的析构函数头。',
          codeTemplate: `class AbstractTask {
public:
    virtual void execute() {{blank1}};   // 声明为纯虚函数，强制子类实现
    {{blank2}} ~AbstractTask() {}        // 确保通过基类指针 delete 时先触发子类析构
};`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '纯虚函数标记',
              answer: '= 0',
              acceptableAnswers: ['=0'],
              hint: '在虚函数签名后直接赋值 0 即定义为纯虚函数'
            },
            {
              id: 'blank2',
              placeholder: '虚析构修饰符',
              answer: 'virtual',
              hint: '用虚析构让 delete basePtr 走动态联编寻找真实子类析构函数'
            }
          ],
          explanation: '= 0 让 AbstractTask 成为不可直接创建对象的抽象基类；virtual ~AbstractTask() 确保多态析构先子类后基类完整回收。'
        }
      ]
    },
    {
      id: 'ch08-3',
      chapterId: 'ch08',
      order: 3,
      title: '8.3 压轴实战：Sensor 巡检与 Employee 工资系统',
      mode: 'core',
      estimatedMinutes: 24,
      analogy: '巡检员拿着一份统一的“点检表（Sensor* sensors[]）”挨个房间打钩。哪天车间新装了一批 PM2.5 设备，只要设备自己按照统一规格书实现 showInfo() 和 isAlarm()，巡检员的作业流程连一个字都不用修改！',
      problemContext: '本节对应全课程压轴 15~20 分大题的最高标准模板：抽象基类定义纯虚接口 + 虚析构；具体子类各自重写实现；业务驱动函数（inspectAll / 工资计算链表）只依赖基类指针数组或异质链表运行，遵循“依赖倒置与开闭原则”。',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: '压轴真题模板一：Sensor 多态巡检系统（PPT 10 · S69-S74）',
          pptRef: 'PPT 10 · S69-S74',
          code: `#include <iostream>
#include <string>
using namespace std;

class Sensor {
protected:
    string id;
    double rangeMin, rangeMax, curValue;
public:
    Sensor(string sid, double rMin, double rMax)
        : id(sid), rangeMin(rMin), rangeMax(rMax), curValue(0) {}
    virtual ~Sensor() { cout << "[释放] " << id << endl; }

    bool setValue(double v) {
        if (v >= rangeMin && v <= rangeMax) { curValue = v; return true; }
        return false;
    }
    virtual bool isAlarm() const = 0;         // 纯虚：每种传感器告警阈值规则各自实现
    virtual void showInfo() const = 0;        // 纯虚：展示格式各自实现
};

// 扩展新设备：新增 PM25Sensor 类，巡检驱动函数 inspectAll 零改动
class PM25Sensor : public Sensor {
public:
    PM25Sensor(string sid, double rMin, double rMax) : Sensor(sid, rMin, rMax) {}
    bool isAlarm() const override { return curValue > 75; }
    void showInfo() const override {
        cout << "[PM2.5] " << id << " 当前值: " << curValue << " μg/m³ ";
    }
};

// 巡检驱动函数：只认基类 Sensor* 数组，扩展零修改
void inspectAll(Sensor* sensors[], int n) {
    int alarmCnt = 0;
    for (int i = 0; i < n; i++) {
        sensors[i]->showInfo();               // 动态绑定到实际派生类版本
        if (sensors[i]->isAlarm()) {
            cout << "告警!" << endl;
            alarmCnt++;
        } else {
            cout << "正常" << endl;
        }
    }
    cout << "本次巡检共 " << alarmCnt << " 路告警" << endl;
}`
        },
        {
          type: 'code',
          language: 'cpp',
          title: '压轴真题模板二：Employee 抽象基类与异质链表（PPT 10 · S57-S68）',
          pptRef: 'PPT 10 · S57-S68',
          code: `class Employee {
public:
    Employee* next;                  // 链表指针放在抽象基类里，串联不同派生员工（异质链表）
    Employee(long num, const char* nm);
    virtual ~Employee();             // 虚析构：链表销毁 delete ptr 时正确释放派生类
    virtual double earnings() const = 0;  // 纯虚：月薪算法随工种而异
    virtual void print() const = 0;
protected:
    long number;
    char* name;
};

// 遍历与释放异质链表（切记先存 next 再 delete 当前节点！）
void cleanupEmployees(Employee* head) {
    while (head != nullptr) {
        Employee* nxt = head->next;  // 先保存后继地址
        delete head;                 // 通过虚析构正确销毁 Manager / HourlyWorker / PieceWorker
        head = nxt;
    }
}`
        }
      ],
      microExercises: [
        {
          id: 'ch08-ex-3',
          title: '随堂补全 · 完成多态巡检循环与基类释放防漏',
          prompt: '补全 Sensor 多态巡检函数 inspectAll 的指针数组参数类型，以及安全回收传感器指针数组的循环代码。',
          codeTemplate: `void inspectAll({{blank1}}, int n) {
    for (int i = 0; i < n; i++) {
        sensors[i]->showInfo();
        if (sensors[i]->isAlarm()) cout << "[ALARM]\\n";
    }
}

void releaseSensors(Sensor* sensors[], int n) {
    for (int i = 0; i < n; i++) {
        {{blank2}} sensors[i];       // 经虚析构安全销毁每路派生类传感器对象
        sensors[i] = nullptr;
    }
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '基类指针数组形参（含变量名 sensors）',
              answer: 'Sensor* sensors[]',
              acceptableAnswers: ['Sensor *sensors[]', 'Sensor** sensors', 'Sensor **sensors', 'Sensor * sensors[]'],
              hint: '形参表里写指针数组，元素类型是基类指针 Sensor*，参数名 sensors'
            },
            {
              id: 'blank2',
              placeholder: '逐一销毁堆对象运算符',
              answer: 'delete',
              hint: 'sensors[i] 是单个 new 出来的传感器对象指针，不能加 []'
            }
          ],
          explanation: '在 C++ 函数形参表里，`Sensor* sensors[]` 与 `Sensor** sensors` 等价，使巡检函数通过基类指针在运行时多态派发至各类传感器实现。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch08-chk-1',
      statement: '会判断静态联编与动态联编输出差异：基类有 virtual 且通过基类指针/引用调用才会动态绑定子类',
      examTip: '若传值发生对象切片，依然调基类版本'
    },
    {
      id: 'ch08-chk-2',
      statement: '牢记抽象类（含纯虚函数 = 0）不能实例化对象、不能传值参数和返回，但允许定义抽象类指针和引用',
      examTip: '选择题必考抽象类合法语句判断'
    },
    {
      id: 'ch08-chk-3',
      statement: '多态基类必写 virtual ~Base() {}，构造函数绝对禁止写 virtual',
      examTip: 'delete basePtr 时无虚析构会导致派生类资源泄漏'
    },
    {
      id: 'ch08-chk-4',
      statement: '能独立默写 Sensor 抽象基类、PM25Sensor 派生重写及 inspectAll 巡检与安全 delete 释放代码',
      examTip: '压轴编程大题高频 15~20 分母题'
    }
  ]
};
