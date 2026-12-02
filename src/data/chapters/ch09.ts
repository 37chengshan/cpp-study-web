import type { Chapter } from '../../types';

export const ch09: Chapter = {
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
    {
      id: 'ch09-1',
      chapterId: 'ch09',
      order: 1,
      title: '9.1 文本文件（ASCII）vs 二进制存储差异与 STL 面片案例',
      mode: 'core',
      estimatedMinutes: 12,
      analogy: '存整数 5678 时，文本文件就像用中文手抄在纸上写了“五六七八”四个汉字（占 4 个字节，记事本打开能看懂）；二进制文件则是直接把内存里的 2 字节补码芯片快照拍下来存盘（占 2 个字节，省空间且不用翻译）。',
      problemContext: '测控与三维建模常遇到海量网格 STL 文件或高频采集波形。ASCII 文本格式存储数字既占空间又要在读写时反复做字符串与浮点转换，而二进制文件直接用定长 50 字节记录一个三角面片，加载速度快出一个量级。',
      blocks: [
        {
          type: 'table',
          title: '文本文件 vs 二进制文件核心差异（PPT 12 · S12-S25, S41-S42）',
          headers: ['对比指标', '文本文件（ASCII 文件）', '二进制文件（ios::binary）'],
          rows: [
            ['数据编码方式', '每个字节放 1 个 ASCII 字符（数字按十进制字符展开）', '直接按变量在内存中的原始二进制位存盘，零格式转换'],
            ['整数 5678 占用', '4 字节（\'5\',\'6\',\'7\',\'8\' 的 ASCII 码）', '按 16 位 short 占 2 字节（0x162E），32 位 int 占 4 字节'],
            ['小数 314159 / 浮点', '转为字符串 \'3\'\'1\'\'4\'... 占 6 字节且浮点可能丢精度', '定长 4 字节 int 或 8 字节 double，无转换精度损失'],
            ['跨平台换行符差异', 'Windows 写 \\n 自动变成 \\r\\n（占 2 字节），干扰字节偏移', '原样读写 \\n 不做任何字节转换，是随机存取(seekg)前提'],
            ['工业 STL 三角面片', 'ASCII STL 用 solid / facet normal / vertex 纯文本逐行描述', '二进制 STL 每个面片固定 50B（法向量12B+三顶点36B+属性2B）']
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch09-ex-1',
          title: '随堂补全 · 二进制 vs 文本存储字节判断',
          prompt: '补全程序把整数 314159 按原始内存字节写入磁盘而不转换成字符文本，文件体积恒为 4 字节。',
          codeTemplate: `ofstream out("raw.dat", {{blank1}});
int val = 314159;
out.write({{blank2}}&val, sizeof(int));   // 直接搬运内存 4 字节`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '二进制写打开标志',
              answer: 'ios::binary',
              acceptableAnswers: ['ios::out | ios::binary', 'ofstream::binary'],
              hint: 'ofstream 默认已有 ios::out，必须加上 ios::binary 才关闭文本转换'
            },
            {
              id: 'blank2',
              placeholder: 'write 第 1 参数指针强转',
              answer: '(const char*)',
              acceptableAnswers: ['(char*)', 'reinterpret_cast<const char*>'],
              hint: 'write 第一参数固定接收 const char*，需把 &val（int*）强转为字符指针'
            }
          ],
          explanation: 'ofstream::write(const char* buf, streamsize n) 要求字节流指针类型，必须显式把 int* 转为 const char*。'
        }
      ]
    },
    {
      id: 'ch09-2',
      chapterId: 'ch09',
      order: 2,
      title: '9.2 文件流类体系、打开方式与文本/二进制块读写',
      mode: 'core',
      estimatedMinutes: 14,
      analogy: 'ifstream 是只进不出的收货通道，ofstream 是只出不进的发货通道，fstream 则是双向车道。三者都在析构函数里自带“离开自动关门”，但主动写 close() 才能在紧接着重新打开读取前把缓冲区立刻刷进磁盘。',
      problemContext: '很多同学刚用 ofstream 写完数据，没调 close() 就立刻用 ifstream 去读，结果文件为空或内容不全；或者写二进制结构体数组时误用 << 插入器，把指针地址写成了字符文本。',
      blocks: [
        {
          type: 'table',
          title: '常用文件打开模式常量（PPT 12 · S43）',
          headers: ['打开模式标志', '含义与作用', '闭卷高频组合注意事项'],
          rows: [
            ['ios::in', '以只读方式打开（ifstream 默认）', '文件不存在时打开失败（流状态变 falsy）'],
            ['ios::out', '以写入方式打开（ofstream 默认）', '默认等价附加 trunc：若文件已存在则直接清空原内容！'],
            ['ios::app', '追加模式（每次写强制定位到文件末尾）', '日志记录必用；保留旧内容不断追加'],
            ['ios::ate', '打开后初始位置移到末尾，但后续可用 seek 跳转写别处', '不要与 app 混淆：app 永远只能追加到末尾'],
            ['ios::trunc', '打开前先清空原文件全部内容', '同时读写 fstream 若文件不存在需配合 trunc 才能新建'],
            ['ios::binary', '以二进制字节流打开，禁用文本换行与 EOF 特殊解释', '凡用 read/write 块读写必加 ios::binary']
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: '文本格式化读写 vs 二进制块读写对比（PPT 12 · S48-S54）',
          pptRef: 'PPT 12 · S48-S54',
          code: `#include <iostream>
#include <fstream>
using namespace std;

int main() {
    // 1. 文本写入与读取
    ofstream ost("sample.txt");              // 缺省 ios::out | ios::trunc 文本模式
    if (!ost) return 1;                      // 打开文件必须判空失败！
    ost << 20 << '\n' << 30.5 << '\n';
    ost.close();                             // 立刻刷盘并释放句柄，后面才能立刻读

    ifstream ist("sample.txt");
    int n = 0; double d = 0.0;
    ist >> n >> d;
    ist.close();

    // 2. 二进制整型数组整块写入与读回
    int a[5] = {10, 20, 30, 40, 50}, b[5] = {0};
    ofstream ouF("data.bin", ios::binary);
    ouF.write(reinterpret_cast<const char*>(a), sizeof(a)); // 一次写入 5 * 4 = 20 字节
    ouF.close();

    ifstream inF("data.bin", ios::binary);
    inF.read(reinterpret_cast<char*>(b), sizeof(b));        // 一次读满 20 字节还原到 b
    inF.close();
    return 0;
}`
        }
      ],
      microExercises: [
        {
          id: 'ch09-ex-2',
          title: '随堂补全 · 补齐追加日志模式与批量二进制读取',
          prompt: '向传感器日志文件尾部追加一行记录（不覆盖旧记录），并从二进制文件中安全读入一个结构体对象。',
          codeTemplate: `ofstream logFile("sensor.log", {{blank1}});  // 保留历史内容并追加写入
logFile << "T01=26.4\\n";

struct Record { int id; double val; } rec;
ifstream binIn("rec.bin", ios::binary);
if ({{blank2}}) {                              // 检查文件成功打开
    binIn.read((char*)&rec, sizeof(Record));
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '追加模式标志',
              answer: 'ios::app',
              acceptableAnswers: ['ios::out | ios::app', 'std::ios::app'],
              hint: '使用 append 追加模式，保留文件已有内容'
            },
            {
              id: 'blank2',
              placeholder: '判断流打开成功',
              answer: 'binIn.is_open()',
              acceptableAnswers: ['binIn', '!!binIn', '!binIn.fail()'],
              hint: '直接判断流对象 binIn 或调用 binIn.is_open()'
            }
          ],
          explanation: 'ios::app 防止历史日志被默认清空；二进制读取前必须校验 binIn.is_open() 或 if (binIn)。'
        }
      ]
    },
    {
      id: 'ch09-3',
      chapterId: 'ch09',
      order: 3,
      title: '9.3 随机读写指针（seekg/seekp）与 eof() 陷阱',
      mode: 'core',
      estimatedMinutes: 14,
      analogy: '流指针就像磁带的读写磁头：顺序读写只是傻傻从头播放到尾；seekg / seekp 则允许按字节算准刻度，直接把磁头快进或倒回到第 K 条定长记录精准读写。',
      problemContext: '存了 1000 条定长传感器二进制记录后，想直接跳读第 500 条或测出整个文件有多大，不需要从第 1 条傻傻读起。此外循环读文件时直接写 while (!in.eof()) 会导致最后一条数据被多处理一遍。',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: 'seekg/tellg 精准跳读与文件大小测定（PPT 12 · S55-S58）',
          pptRef: 'PPT 12 · S55-S58',
          code: `// g = get（输入读指针：seekg / tellg）；p = put（输出写指针：seekp / tellp）
// 三大基准原点：ios::beg（文件头）、ios::cur（当前位置）、ios::end（文件尾）

ifstream fin("data.bin", ios::binary);
fin.seekg(0, ios::end);                    // 读指针直接跳到文件末尾
long fileSize = static_cast<long>(fin.tellg()); // 获取当前字节偏移即文件总大小
int count = fileSize / sizeof(int);

// 精准跳到下标为 3 的第 4 个整型位置读取
fin.seekg(static_cast<streamoff>(3 * sizeof(int)), ios::beg);
int target = 0;
fin.read(reinterpret_cast<char*>(&target), sizeof(int));`
        },
        {
          type: 'trap',
          title: '高频读文件死穴：绝不用 while (!in.eof()) 控制读循环！',
          body: 'eofbit 标志位只有在尝试读取并且撞上文件尾失败之后才会被置 1，提前并不会预知文件尾！如果写 while (!fin.eof()) { fin >> x; sum += x; }，当读完最后一个有效数字时 eof() 依然返回 false，循环再次进入，本次 fin >> x 失败不改写 x，结果把最后一个数又多加了一次！正确写法是直接把读取表达式放进条件：while (fin >> x) 或 while (fin.read((char*)&r, sizeof(r)))。'
        }
      ],
      microExercises: [
        {
          id: 'ch09-ex-3',
          title: '随堂补全 · 随机指针跳读第 k 个定长数据及正确读循环',
          prompt: '把二进制输入流读指针定位到文件开头起第 4 个 double 元素，并用安全条件循环读完剩余全部元素。',
          codeTemplate: `double v = 0.0;
fin.seekg({{blank1}}, ios::beg);              // 跳过前 4 个 double 定位到第 5 个
while ({{blank2}}) {                          // 只有真正读成功才进入循环体，杜绝末尾重复一次
    cout << v << endl;
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '字节偏移量表达式',
              answer: '4 * sizeof(double)',
              acceptableAnswers: ['sizeof(double) * 4', '(streamoff)(4 * sizeof(double))'],
              hint: '前 4 个 double 一共占据 4 * sizeof(double) 个字节'
            },
            {
              id: 'blank2',
              placeholder: '安全二进制读取条件',
              answer: 'fin.read((char*)&v, sizeof(double))',
              acceptableAnswers: ['fin.read(reinterpret_cast<char*>(&v), sizeof(double))', 'fin.read((char*)&v, sizeof(v))'],
              hint: '把 fin.read(...) 本身作为 while 循环判断条件'
            }
          ],
          explanation: '输入流用 seekg（记忆 get），跳字节数用 索引 * sizeof(类型)；把 read(...) 直接放入 while 条件可确保读失败后立刻退出循环，不重复处理尾记录。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch09-chk-1',
      statement: '会算文本与二进制存储字节差异（如 5678 文本占 4 字节 ASCII，16位二进制仅 2 字节）',
      examTip: '选择题常考 ASCII 编码体积与字节转换差异'
    },
    {
      id: 'ch09-chk-2',
      statement: '牢记 seekg/tellg 属于输入流(get)、seekp/tellp 属于输出流(put)，且三大基准是 beg/cur/end',
      examTip: '千万别把 read 流错写成 seekp'
    },
    {
      id: 'ch09-chk-3',
      statement: '能一眼揪出 while (!fin.eof()) { fin >> x; } 会导致尾记录多处理一次的经典 Bug',
      examTip: '改错大题直接改成 while (fin >> x) 或先 read 再 if(fin)'
    }
  ]
};
