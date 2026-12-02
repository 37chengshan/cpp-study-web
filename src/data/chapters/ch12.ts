import type { Chapter } from '../../types';

export const ch12: Chapter = {
  id: 'ch12',
  order: 12,
  title: 'Windows 消息速记与数据库 / SQL',
  subtitle: '事件驱动消息循环、E-R 关系模型与高频 SQL 实战语句',
  pptSources: ['11windows编程基础.pptx', '15数据库.pptx'],
  mode: 'mixed',
  examWeight: 4,
  estimatedMinutes: 45,
  coreQuestionTypes: ['Windows 消息机制与 tagMSG 选择题', 'E-R 图联系基数选择题（选课/授课）', 'SQL 增删改查手写/填空大题'],
  thesis: 'Windows 程序靠消息队列驱动窗口过程运转；关系数据库用二维表存数据、用 E-R 图理清实体联系，再靠声明式 SQL 语句精准增删改查。',
  sections: [
    {
      id: 'ch12-1',
      chapterId: 'ch12',
      order: 1,
      title: '12.1 【紧凑速记】Windows 事件驱动、tagMSG 与 MFC 要点',
      mode: 'compact',
      estimatedMinutes: 12,
      analogy: '普通控制台程序像写死菜单的点菜机器人，一步步从上往下走到头就关门；Windows 图形程序则是守在服务台前的接线员——循环盯着消息邮箱（GetMessage），鼠标点一下或键盘敲一下就分拣转交对应窗口（DispatchMessage → WndProc）去响应，直到收到下班指令 WM_QUIT 才收工。',
      problemContext: '本节是选择题和概念简答高发区，重点抓住事件/消息驱动模型、MSG 结构体字段、消息循环三剑客的先后作用、以及 WinMain / WndProc 与 MFC 三大视图的概念区分。',
      blocks: [
        {
          type: 'code',
          language: 'cpp',
          title: 'Windows 核心消息结构体 tagMSG 与经典消息循环（PPT 11 · S11, S13, S39-S43）',
          pptRef: 'PPT 11 · S11, S13, S39-S43',
          code: `#define WM_PAINT 0x000F
#define WM_QUIT  0x0012

typedef struct tagMSG {
    HWND   hwnd;       // 接收该消息的目标窗口句柄
    UINT   message;    // 消息编号标识符（如 WM_LBUTTONDOWN、WM_DESTROY）
    WPARAM wParam;     // 附加参数 1（如按键虚拟键码、控制键标志）
    LPARAM lParam;     // 附加参数 2（如鼠标点击坐标）
    DWORD  time;       // 消息投递时间
    POINT  pt;         // 消息发生时鼠标在屏幕坐标的位置
} MSG;

// Win32 消息泵（Message Loop）：程序生命心脏
int messageLoop() {
    MSG msg;
    while (GetMessage(&msg, NULL, 0, 0)) {   // 取不到消息则阻塞，只有取到 WM_QUIT 才返回 0 退出循环！
        TranslateMessage(&msg);              // 把键盘按下/抬起虚拟键翻译成字符消息 WM_CHAR
        DispatchMessage(&msg);               // 把消息精准派发给对应窗口的回调函数 WndProc 处理
    }
    return static_cast<int>(msg.wParam);
}`
        },
        {
          type: 'list',
          title: 'Win32 四步启动链与 MFC 速记要点（PPT 11 · S25-S47）',
          items: [
            'Win32 源程序主体是入口函数 WinMain 和窗口回调函数 WndProc；启动主线：登记窗口类(RegisterClassEx) → 创建显示窗口(CreateWindowEx / ShowWindow) → 进入消息循环(messageLoop) → 回调 WndProc（窗口关闭收到 WM_DESTROY 时发 PostQuitMessage(0) 投递 WM_QUIT 结束循环）；',
            'MFC（Microsoft Foundation Classes）用 C++ 类封装了繁琐的 Win32 API，核心工程有三大视图：类视图、资源视图、文件视图；对话框初始化重写 OnInitDialog()（对应 WM_INITDIALOG），公用文件对话框调用 CFileDialog f(TRUE, ...); f.DoModal();（TRUE 为打开，FALSE 为另存为）；',
            '现代界面演进：Qt+C++（跨平台界面库）、MVVM（Model-View-ViewModel 前后端分离模式）。'
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch12-ex-1',
          title: '随堂补全 · Windows 消息循环三步骤顺序',
          prompt: '补全 Win32 标准消息循环的取消息、译消息、派发消息核心 API 调用。',
          codeTemplate: `MSG msg;
while ({{blank1}}(&msg, NULL, 0, 0)) {   // 遇到 WM_QUIT 返回 0 退出循环
    TranslateMessage(&msg);              // 转换键盘按键消息
    {{blank2}}(&msg);                    // 派发给窗口过程 WndProc 处理
}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '从队列取消息函数',
              answer: 'GetMessage',
              hint: '从当前线程消息队列阻塞获取一条消息'
            },
            {
              id: 'blank2',
              placeholder: '分发消息给窗口回调',
              answer: 'DispatchMessage',
              hint: '把 msg 投送给对应 hwnd 注册的 WndProc 回调函数'
            }
          ],
          explanation: '消息循环固定三步：GetMessage → TranslateMessage → DispatchMessage；唯有 GetMessage 读到 WM_QUIT 时才返回 0 退出 while。'
        }
      ]
    },
    {
      id: 'ch12-2',
      chapterId: 'ch12',
      order: 2,
      title: '12.2 【紧凑速记】关系模型术语与 E-R 图（PPT 原题）',
      mode: 'compact',
      estimatedMinutes: 11,
      analogy: '关系数据库就是装在一个保险柜（DBMS）里的一叠互相关联的二维 Excel 表格（关系）；表格每一行是一位实体记录（元组），每一列是一个具体字段特征（属性），靠唯一身份证号（主码）和跨表引用号（外码）互相勾连。',
      problemContext: 'PPT 第 15 章第 10~12 页直接给出了高频考试原题场景：选课系统（多对多 M:N）与授课系统（一对多 1:N）的 E-R 联系判断，以及关系模型基本术语和 ADO 数据库访问三对象。',
      blocks: [
        {
          type: 'list',
          title: '关系数据库核心术语与 PPT E-R 真题原例（PPT 15 · S4-S19, S32）',
          items: [
            '关系模型概念：二维表称为关系（Relation），表的一行叫记录/元组（Tuple），一列叫属性/字段（Attribute），能唯一确定一行记录的属性叫主码/主键；',
            '数据库系统（DBS）5 大组成：数据库(DB)、数据库管理系统(DBMS)、应用程序、数据库管理员(DBA)、用户；',
            'E-R 图图例约定：矩形表示实体集（如学生、课程），椭圆表示属性（如学号、姓名），菱形表示联系（如选课、讲授）；',
            '【PPT 15 · S11 原题】选课系统：一门课程同时有若干学生选修，而一个学生可以同时选修多门课程 → 课程与学生之间是多对多联系（M:N）；',
            '【PPT 15 · S12 原题】授课系统：一门课程可由若干教师讲授、使用若干本参考书，而每个教师只讲授一门课程、每本参考书只供一门课程使用 → 课程与教师（1:N）、课程与参考书（1:N）均为一对多联系；',
            'NoSQL 含义：Not Only SQL（非关系型数据库）；VC/C++ 访问数据库技术包括 ODBC、DAO、OLE DB、ADO，其中 ADO 三大核心对象是 Connection（建连与事务）、Command（执行 SQL 命令）、Recordset（游标操作查询结果集）。'
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch12-ex-2',
          title: '随堂补全 · E-R 联系基数与 ADO 核心对象识别',
          prompt: '补全 PPT 原题场景的实体联系基数，以及 ADO 中负责承载和操作查询返回记录集的对象名。',
          codeTemplate: `// 1. 一台监测网关下挂多个传感器，每个传感器仅归属一台网关：网关与传感器联系为 {{blank1}}
// 2. 一个学生选多门课，一门课有多个学生选：学生与课程联系为 {{blank2}}
// 3. ADO 中负责建立连接的是 Connection，执行增删改命令的是 Command，遍历查询结果行的是 {{blank3}}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '一对多表示',
              answer: '1:N',
              acceptableAnswers: ['1:n', '1对多', '一对多'],
              hint: '从网关到传感器是一对多关系'
            },
            {
              id: 'blank2',
              placeholder: '多对多表示',
              answer: 'M:N',
              acceptableAnswers: ['m:n', '多对多', 'N:M'],
              hint: '双方互为多个，即多对多联系'
            },
            {
              id: 'blank3',
              placeholder: 'ADO 结果集对象',
              answer: 'Recordset',
              acceptableAnswers: ['_RecordsetPtr'],
              hint: '对应单词“记录集”'
            }
          ],
          explanation: '一对多记作 1:N，多对多记作 M:N（建表时 M:N 必须拆出独立中间关联表）；ADO 查询记录集对象名为 Recordset。'
        }
      ]
    },
    {
      id: 'ch12-3',
      chapterId: 'ch12',
      order: 3,
      title: '12.3 SQL 核心语句精讲（DDL/DML 与增删改查实战）',
      mode: 'core',
      estimatedMinutes: 22,
      analogy: 'C++ 是命令式语言，你要手把手教计算机先循环几步再比较；SQL 是声明式语言，你只需用英语说清楚“我要 Persons 表里住在 Beijing 且姓 Carter 的人的地址”，数据库引擎自己决定怎么索引扫描把它取出来。',
      problemContext: '无论试卷考选择还是考最后一道数据库应用编程，SQL 增删改查语句书写都是硬通货。务必把 SELECT/DISTINCT/WHERE/LIKE/ORDER BY 与 INSERT/UPDATE/DELETE 语法字字写准，尤其不能漏写 UPDATE/DELETE 的 WHERE 条件！',
      blocks: [
        {
          type: 'table',
          title: 'DDL vs DML 语句总表（PPT 15 · S27-S30）',
          headers: ['分类', '核心关键字', '典型写法与考试必记要点'],
          rows: [
            ['DDL（数据定义）', 'CREATE / ALTER / DROP', 'CREATE TABLE 创建表结构、ALTER TABLE 改列定义、DROP TABLE 直接删表（含数据）'],
            ['DML 查 (SELECT)', 'SELECT [DISTINCT] ... FROM ... WHERE ... ORDER BY', 'DISTINCT 去除重复值；ORDER BY col DESC 降序 / ASC 升序（默认升序）'],
            ['DML 模糊 (LIKE)', 'LIKE \'模式串\'', '% 匹配任意 0~N 个字符（\'N%\' 开头，\'%g\' 结尾，\'%lon%\' 包含）；_ 匹配单个字符'],
            ['DML 增 (INSERT)', 'INSERT INTO 表名 VALUES (值1, 值2, ...)', '或者指定列名 INSERT INTO 表(列1, 列2) VALUES (v1, v2)；字符串值加单引号 \'\''],
            ['DML 改 (UPDATE)', 'UPDATE 表名 SET 列=新值 WHERE 条件', '必须写 WHERE 限定哪几行！漏写会把全表所有行全部改写'],
            ['DML 删 (DELETE)', 'DELETE FROM 表名 WHERE 条件', '只删符合条件的记录行，表结构还在（区别于 DROP TABLE 整表抹除）']
          ]
        },
        {
          type: 'code',
          language: 'sql',
          title: 'PPT 第 15 章 SQL 高频实战句式集锦（PPT 15 · S28-S30, S35-S36）',
          pptRef: 'PPT 15 · S28-S30',
          code: `-- 1. 去重查询所有不重复的公司名
SELECT DISTINCT Company FROM Orders;

-- 2. 复合条件筛选（AND 优先级高于 OR，有 OR 时务必打括号！）
SELECT * FROM Persons
WHERE (FirstName = 'Thomas' OR FirstName = 'William') AND LastName = 'Carter';

-- 3. 模糊匹配（LIKE + 通配符 %）
SELECT * FROM Persons WHERE City LIKE 'N%';     -- 找出所有以 N 开头的城市（如 New York）
SELECT * FROM Persons WHERE City LIKE '%lon%';  -- 找出所有包含 lon 子串的城市（如 London）

-- 4. 别名 AS 与排序 ORDER BY
SELECT sno AS 学号, sname AS 姓名 FROM student
WHERE sno LIKE '%2025%' ORDER BY sno DESC;

-- 5. 插入、更新与按条件删除
INSERT INTO Persons VALUES ('Gates', 'Bill', 'Xuanwumen 10', 'Beijing');
UPDATE Persons SET Address = 'Zhongshan 23', City = 'Nanjing' WHERE LastName = 'Wilson';
DELETE FROM Persons WHERE LastName = 'Wilson';`
        },
        {
          type: 'trap',
          title: 'SQL 手写必扣分三大失误',
          body: '① 字符串字面量用单引号 \'Beijing\'，不要受 C++ 习惯影响写成双引号 "Beijing"；② 写 UPDATE 或 DELETE 语句忘了加 WHERE 子句，考试直接扣掉全部分值（灾难级误操作）；③ 查询条件里同时出现 OR 和 AND 没用小括号括起 OR 子句，导致先算 AND 后算 OR 逻辑全错。'
        }
      ],
      microExercises: [
        {
          id: 'ch12-ex-3',
          title: '随堂补全 · 精准写出 SQL 模糊查询、更新与删除条件',
          prompt: '补全下面 3 条针对传感器台账表 Sensors(sid, loc, status, val) 的标准 SQL 语句。',
          codeTemplate: `-- 1. 查询所有位置 loc 以 "Lab" 开头的传感器（去重展示 loc）
SELECT {{blank1}} loc FROM Sensors WHERE loc {{blank2}} 'Lab%';

-- 2. 把编号为 'S01' 的传感器状态更新为 'ALARM'
UPDATE Sensors {{blank3}} status = 'ALARM' WHERE sid = 'S01';`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '查询去重关键字',
              answer: 'DISTINCT',
              acceptableAnswers: ['distinct'],
              hint: '去除查询结果中重复行的 SQL 关键字'
            },
            {
              id: 'blank2',
              placeholder: '模糊匹配关键字',
              answer: 'LIKE',
              acceptableAnswers: ['like'],
              hint: '配合通配符 % 做字符串前缀匹配的关键字'
            },
            {
              id: 'blank3',
              placeholder: 'UPDATE 赋值关键字',
              answer: 'SET',
              acceptableAnswers: ['set'],
              hint: 'UPDATE 表名 之后用什么关键字指定要修改的列与新值'
            }
          ],
          explanation: 'SELECT DISTINCT 去重、WHERE ... LIKE 配合 % 做通配模糊匹配、UPDATE 表名 SET 列=值 WHERE 条件，是闭卷 SQL 最高频三大句型。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch12-chk-1',
      statement: '清楚 Windows tagMSG 6 字段及消息循环 GetMessage → TranslateMessage → DispatchMessage 的作用，知道遇到 WM_QUIT 才返回 0 退出',
      examTip: '消息驱动核心概念选择题常客'
    },
    {
      id: 'ch12-chk-2',
      statement: '牢记 PPT 原题：选课系统学生与课程是 M:N、授课系统课程与教师/参考书是 1:N；ADO 三大对象是 Connection/Command/Recordset',
      examTip: 'E-R 图椭圆代表属性、矩形代表实体、菱形代表联系'
    },
    {
      id: 'ch12-chk-3',
      statement: '手写 SQL 保证字符串打单引号 \'\'、UPDATE/DELETE 必带 WHERE、OR 与 AND 混用必打括号',
      examTip: '区分 DELETE FROM 删除行与 DROP TABLE 彻底删除表定义'
    }
  ]
};
