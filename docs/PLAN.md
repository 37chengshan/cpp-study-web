# 《测控软件设计基础（C++）》期末备考交互学习网站 — 需求与架构方案（PLAN.md）

> 本文档为本项目阶段 A（规划与拍板）的唯一契约基准。总指挥（Gemini / Antigravity）与后台工程/终审工作者（Codex / GPT）在阶段 B 开发与终审期间均须严格对照本文档执行。

---

## 1. 项目定位与备考目标

- **目标场景**：距离闭卷期末考试 **20 天**，考题形式为 **选择题 + 6~8 道程序实现类大题**（平时 50% + 期末卷面 50%）。
- **学习者画像**：已掌握基础语法与流程控制，需要跳过 `if / for / 基础数组` 入门语法、不刻意对比 C 与 C++，直接按清晰、独立、由浅入深的逻辑把 C++ 核心机制、工程模块与闭卷考法讲透、练会。
- **课程资料基准**：严格以本地 `F:\c++学习\大二上PPT` 下全部 **19 份原生 `.pptx` 课件**（约 925 页）为知识与真题来源。开发阶段通过原生 OpenXML（UTF-8 XML + 关键内嵌图片核查）解析课件，确保文字、C++ 尖括号/符号（`< > & * ::`）、代码与图表 100% 准确无乱码；课件里的典型例题、课堂练习与隐藏真题全部结构化收录并标注来源 PPT 与页码。
- **行文风格红线**：
  - 结论先行、直接下判断，禁用防御性套话（严禁出现“值得注意的是”“一般来说”“通常情况下”“某种程度上”“从严格意义上讲”“并非绝对”“视具体情况而定”）；
  - 涉及标准差异或未定义行为时，直接写死确切条件（如“C++11 起支持”“此处触发未定义行为，闭卷直接判错”）；
  - 每个抽象概念开篇先给 1~2 句精准“人话”或生活类比点透“为什么需要它”，再展开严谨语法与考法；
  - 深度融入课件自带的 **“工业环境监测站多路传感器（`Sensor` / `MeasVal`）”** 贯通案例，降低迁移成本；
  - **顺着老师思维链组织内容**：以“真实测控场景痛点 → 旧方案卡点 → 新机制破局 → 关键代码与闭卷考法”的推演脉络展开各章，不写成干巴巴的语法字典；代码只在课件课堂省略的关键机制或语法边界处适度补实，不堆砌无谓样板；
  - **克制、高信息密度的后置行尾注释**：在关键语句后方用简洁 `//` 注明底层动作或考场陷阱（如断链顺序、虚析构作用、自赋值防护、锁生命周期），禁止无意义废话注释，兼顾信息量与排版美感。

---

## 2. 12 章备考体系与详略映射（统一“章 → 节”展开结构）

首页采用**简约大气的书卷开头 + 12 张统一结构的“章 → 节”可展开板块**。点击任意章节平滑展开小节列表，点击小节进入专注学习页；每章标注原 PPT 来源编号、考情星级、精讲/速记属性、预计用时、核心题型与主线一句话。

| 章号 | 章节标题 | 对应原 PPT | 定位与星级 | 小节分支（点击展开进入） | 配套交互/实验 |
|---|---|---|---|---|---|
| 第 1 章 | 指针、引用与 `const` 权限 | 2.2 | 核心精讲 ★★★★★ | 1.1 地址、指针、二级指针与 `void*`<br>1.2 引用机制与 `*`/`&` 上下文多义性<br>1.3 `const` 权限防线（常量指针 vs 指针常量） | 指针内存追踪实验 + 代码补全 |
| 第 2 章 | 函数机制、递归、函数指针与模板 | 3(递归), 4.0, 4.1 | 核心精讲 ★★★★★ | 2.1 三种传参机制与返回局部指针悬垂陷阱<br>2.2 递归原理与调用栈（Fibonacci 迭代 vs 递归）<br>2.3 函数指针与回调架构（`f4`/`f5`/`f6`、`compute`/`evaluate`）<br>2.4 内联函数、重载规则与 `template<typename T>` | 递归调用栈压栈/弹栈实验 + 代码追踪 |
| 第 3 章 | 内存分区、作用域、数组退化与动态分配 | 5存储, 5数组 | 核心精讲 ★★★★★ | 3.1 内存四区、`static`/`extern` 与块作用域遮蔽<br>3.2 数组退化、指针数组 vs 数组指针与二维数组地址<br>3.3 `new`/`delete` 堆内存管理与 C 字符串 `'\0'` | 堆内存分配释放/泄漏实验 + 代码追踪 |
| 第 4 章 | 结构体与链表实战 | 6 | 核心精讲 ★★★★★（大题高频） | 4.1 结构体布局、`.`/`->` 访问与结构数组<br>4.2 单链表构建、遍历与增删指针重连<br>4.3 经典大题：约瑟夫环循环链表与栈/队列/树概念 | 单链表重连 & 约瑟夫环动画 + 代码补全 |
| 第 5 章 | 类、对象与深浅拷贝 | 2.1, 7 | 核心精讲 ★★★★★（大题必考） | 5.1 封装与 `Sensor` 类、`class` vs `struct`、`this` 指针<br>5.2 构造/析构、初始化列表与构造重载<br>5.3 拷贝构造与深拷贝 vs 浅拷贝（例 6-13 → 例 6-14）<br>5.4 `const` 常成员、`static` 静态成员、`friend` 友元与类包含 | 深浅拷贝双重释放对比动画 + 代码追踪 |
| 第 6 章 | 运算符重载 | 8 | 核心精讲 ★★★★☆（大题常考） | 6.1 重载规则与 `MeasVal` 测量值建模<br>6.2 成员函数重载 vs 友元函数重载（`TriCoor`/`Complex`/`<<`）<br>6.3 前置 `++` 与后置 `++(int)` 哑元机制（`Increase`） | 代码单步追踪 + 代码补全 |
| 第 7 章 | 继承与类层次设计 | 9 | 核心精讲 ★★★★★（大题高频） | 7.1 `public`/`protected`/`private` 继承权限矩阵<br>7.2 构造/析构时序与 `Point → Circle → Cylinder` 实战<br>7.3 同名隐藏、`static` 继承、多继承与菱形虚基类 | 继承构造/析构时间轴动画 + 代码补全 |
| 第 8 章 | 虚函数与运行时多态 | 10 | 核心精讲 ★★★★★（压轴大题） | 8.1 静态联编 vs 动态联编、`virtual` 与 `vptr`/`vtable`<br>8.2 虚析构防泄漏、纯虚函数 `= 0` 与抽象类<br>8.3 压轴实战：`Sensor` 巡检 `inspectAll` 与 `Employee` 工资系统 | `vptr`/`vtable` 多态派发追踪实验 |
| 第 9 章 | C++ 文件流操作 | 12 | 核心精讲 ★★★★☆ | 9.1 文本（ASCII）vs 二进制存储差异与 STL 面片案例<br>9.2 `ifstream`/`ofstream`/`fstream` 与文本/二进制块读写<br>9.3 随机读写指针（`seekg`/`seekp`/`tellg`/`tellp`）与 `eof()` 避坑 | 代码补全 + 读写指针定位演练 |
| 第 10 章 | 多线程同步、线程池与串口速记 | 13 | 精讲+速记 ★★★★☆ | 10.1 【紧凑速记】串口原理、RS-232/422/485 与异步帧格式<br>10.2 【核心精讲】进程/线程、竞态条件、`join()` vs `detach()`<br>10.3 【核心精讲】`std::mutex`、条件变量与线程池架构 + `future` | 互斥锁抢占 & 线程池调度动画 |
| 第 11 章 | 网络分层速记与 Socket 通信 | 14 | 精讲+速记 ★★★★☆ | 11.1 【紧凑速记】TCP/IP 分层、设备协议、IP 分类与子网计算<br>11.2 【核心精讲】TCP 三次握手、TCP vs UDP 与端口寻址<br>11.3 【核心精讲】Socket Server/Client 通信全流程与核心 API | TCP 三次握手 & Socket 流程动画 |
| 第 12 章 | Windows 消息速记与数据库 / SQL | 11, 15 | 精讲+速记 ★★★★☆ | 12.1 【紧凑速记】Windows 事件驱动、`tagMSG`、消息循环与 MFC<br>12.2 【紧凑速记】关系模型术语与 E-R 图（选课 M:N / 授课 1:N）<br>12.3 【核心精讲】SQL 语句精讲（DDL/DML、`SELECT`/`WHERE`/`LIKE`/`INSERT`/`UPDATE`/`DELETE`） | SQL 速写补全 + E-R 关系拆解 |

*(注：第 0 讲总体介绍、第 1 讲面向对象导论与第 3 讲基础 `if/for` 已按备考需求精简消化，不单占重复章节。)*

---

## 3. 核心交互与功能模块清单

### P0（核心必做 — 首版完整交付）
1. **简约大气的首页与统一“章 → 节”目录**：
   - 首屏（1280×800 无滚动可见核心区）：课程标题、20 天倒计时与总体进度（衬线 `font-weight: 300` 大号等宽数字）、2 个核心胶囊主动作（`继续上次学习` / `进入自测刷题`）；
   - 下方承接《20 天复习打卡路线图》概览条与 12 章统一可展开目录板块，点击章标题平滑展开小节列表，显示每节完成度与考情标签。
2. **专注学习页（章节阅读 + 渐进代码补全 + 内嵌实验室）**：
   - 可折叠左侧章/节目录、章顶信息栏（PPT 来源、考情星级、预计用时、主线一句话）；
   - 生活类比引语块（`3px` 陶土橙左竖线）、醒目克制的「笔试高频陷阱」块、带一键复制的语法高亮代码块；
   - **随堂「代码补全小练习」**：每章穿插 2~4 处关键语句挖空填空（支持即时校验 + **「一键填充答案」**，不卡阅读节奏）；
   - 章末 **「1 分钟闭卷自检勾选清单」**（勾选带温润正向微反馈）与直通本章刷题入口。
3. **7 大 SVG / Canvas 动态可视化实验室 + 通用代码单步执行追踪器（章节内嵌 + 顶部“交互实验室”总览双入口）**：
   - ① `PointerMemoryLab`：指针地址箭头平滑移动、`&a`/`*p`/二级指针、`const` 权限防线、`new`/`delete` 堆内存分配释放与泄漏演示；
   - ② `DeepShallowCopyLab`：浅拷贝双对象共指同一堆块 → 析构双重释放崩溃 vs 深拷贝独立克隆动画；
   - ③ `LinkedListJosephusLab`：单链表头插/后插/前插/删除的指针重连动画 + 约瑟夫环（可调 `n=8, i=1, d=3`）逐个报数出列动画；
   - ④ `RecursionStackLab`：`Fibonacci(n)` 递归调用栈逐层压栈、触底返回与弹栈值回传可视化；
   - ⑤ `InheritanceVtableLab`：继承构造/析构时间轴逐级点亮 + `Sensor` 多态 `vptr`/`vtable` 动态派发路径随所选子类实时跳转；
   - ⑥ `ConcurrencyPoolLab`：`std::mutex` 互斥锁抢占/阻塞等待演示 + 线程池任务队列取任务执行流转；
   - ⑦ `TcpSocketLab`：TCP 三次握手时序流转 + Server/Client Socket API 状态机联动；
   - ⑧ `CodeExecutionTracer`：支持**播放、暂停、单步前进/回退、倍速**的代码追踪器，代码当前行平滑高亮、右侧变量/内存实时跳变反馈、控制台逐行输出，覆盖多道 PPT 经典读程序例题。
4. **沉浸式闭卷刷题、大题采分点自评、错题本与全真模拟卷**：
   - **全局「闭卷模式」一键开关**：开启后全站隐藏答案与解析，默认折叠、顺滑展开；
   - **选择题**：选项可在提交前更改或撤销，提交后自动判分、展示逐项解析，支持单题重做，标注 PPT 原题出处或变式题标签；
   - **程序实现类大题（仿闭卷手写 + 采分点自评）**：等宽缩进默写区 + 分级思路提示 + 展开标准答案 + **逐条采分点勾选清单**（如“判空边界”“释放旧堆内存”“基类虚析构”），按采分点自动算分；单题重做清空当前草稿和自评；
   - **多维筛选与独立错题本**：按章节、题型（选择 / 编程大题）、来源（课件原题 / 高频变式）、考情星级、掌握状态实时筛选，提供纯净无答案自测视图。日常刷题由用户决定是否入本，单题移出不清除答题记录；
   - **考前全真模拟卷（2 套）**：按真实考卷结构（选择题 + 6~8 道大题）组卷，支持计时、交卷采分汇总与错题一键入本。
5. **20 天复习打卡路线图 + Local-First & Supabase 自动云同步**：
   - 完整 20 天冲刺排期（Day 1–12 吃透 C++ 核心与实验室，Day 13–16 攻克文件/并发/Socket/SQL 与速记模块，Day 17–20 模拟卷 + 错题清零），支持自定义考试日期；
   - 本地 `localStorage` 实时零延迟保存（离线或未配置云端时 100% 正常可用）；
   - **Supabase 极简“个人同步口令”自动云同步**：输入自定义口令后前端 SHA-256 派生 `sync_key` 与云端同步记录，电脑/iPad/手机打开同一网址即可自动拉取/合并最新进度；保留一键导出/导入 JSON 备份兜底；
   - 提供即开即用的 `supabase/schema.sql` 与 `.env.example`（绝不硬编码任何密钥）。
6. **阅读体验与全局快捷能力**：
   - 日间（默认）/ 夜间护眼平滑切换；
   - 全局即时搜索（快捷键 `Ctrl/Cmd + K`），支持搜知识点、关键词、题号、原 PPT 编号。

---

## 4. 视觉美学与设计规范（融合 Claude 书卷样板 + Hallmark / Impeccable / Web-Design-Engineer）

严格遵循用户提供的 `Claude 风格字体搭配示范.html` 及设计 skill 底线要求：

- **克制色板（100% CSS Token 化，严禁在业务样式里写裸色值）**：
  - 日间默认：`--bg: #FAF9F5`、`--card: #F0EEE6`、`--ink: #2B2A27`、`--muted: #6B6860`、`--line: #E1DED3`、`--accent: #C6613F`（辅色 `#D97757`）、语义反馈采用低饱和暖鼠尾草绿 `#3D6B4F` 与暖赭红 `#B24334`；
  - 夜间护眼：`--bg: #1F1E1B`、`--card: #2A2925`、`--ink: #ECEAE3`、`--muted: #A5A297`、`--line: #3A3833`、`--accent: #E0896A`、语义反馈 `#73A887` / `#E07A6A`；
  - **陶土橙克制面积**：仅用于链接、激活态、焦点环、动画当前焦点、引语 `3px` 左竖线与极小标签，绝不大面积铺色，拒绝霓虹与蓝紫渐变。
- **中英分轨字体与中文排版铁律**：
  - `--serif: "Newsreader", "Noto Serif SC", "Songti SC", "SimSun", Georgia, serif`
  - `--sans: "Inter", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
  - `--mono: "JetBrains Mono", ui-monospace, "Noto Sans SC", monospace`
  - 使用 `@fontsource` 本地打包 `Newsreader`、`Inter`、`JetBrains Mono`，配合国内稳定字体回退，确保无代理环境也加载顺滑；
  - 标题 `font-weight: 400`，中文副题与强调一律正体 `font-weight: 500`（**严禁中文机械斜体**），大号进度/倒计时数字采用衬线体 `font-weight: 300` + `lining-nums tabular-nums`；
  - 正文 `16px` / 行高 `1.82`；代码块 `13.5px` / 行高 `1.7` / 圆角 `10px` 置于 `--card`；正文阅读宽度 `720px–780px`，交互实验室与代码追踪器平滑扩宽至 `1040px–1120px`。
- **控件、动效与工艺底线**：
  - `999px` 胶囊按钮（主按钮 `--ink` 底配 `--bg` 字，次按钮透明底配 `1px solid var(--line)`），所有交互元素带瞬时 `:focus-visible`（`2px solid var(--accent); outline-offset: 3px`）；
  - 严禁使用 Emoji 充当 UI 图标（统一使用 `lucide-react` 1.5px 细线图标或原生 SVG）；严禁卡片套卡片、严禁 `transition: all`；所有动画基于 `transform` / `opacity` / SVG 属性并完整响应 `prefers-reduced-motion: reduce`；`html, body` 使用 `overflow-x: clip`；完整适配桌面、iPad 与手机视口。

---

## 5. 技术栈、在线部署与前后端目录边界

### 技术栈
- **前端框架**：Vite + React 18 + TypeScript（strict 模式）+ React Router v6
- **样式**：原生现代 CSS（CSS Variables + 模块化组件样式，零 Tailwind 冗余覆盖，严格遵循 Token 体系）
- **图标与字体**：`lucide-react`、`@fontsource/newsreader`、`@fontsource/inter`、`@fontsource/jetbrains-mono`
- **云端同步**：`@supabase/supabase-js`（按需懒初始化，无环境变量时自动降级纯本地模式）
- **测试**：Vitest
- **在线托管就绪**：内置 `vercel.json` 与 `public/_redirects`（Cloudflare Pages），支持直接绑定私有 GitHub 仓库免费部署永久 HTTPS 网址，SPA 深链接刷新不 404。

### 目录隔离边界（防止 Gemini 与 Codex 并行冲突）

1. **共享接口契约（脚手架阶段率先冻结，并行期只读对齐）**：
   - `src/types/course.ts` — 章节、小节、代码补全练习、代码追踪场景、自检项类型定义
   - `src/types/quiz.ts` — 选择题、编程大题（含分级提示与采分点）、全真模拟卷、筛选条件与掌握状态类型定义
   - `src/types/progress.ts` — 20 天打卡状态、错题本记录、自检勾选、云同步载荷与同步状态类型定义

2. **总指挥 Gemini（Antigravity）负责目录**：
   - `src/styles/`（Design Tokens、日夜主题、排版与动效规范）
   - `src/data/chapters/`（12 章完整精讲与速记内容、PPT 核对提取结果、代码补全小练习、代码单步追踪脚本）
   - `src/components/layout/`（顶栏、可折叠侧边目录、搜索面板 `Cmd/Ctrl+K`、闭卷开关、云同步弹窗）
   - `src/components/study/`（章节展开卡片、正文渲染、引语块、陷阱提示块、代码补全小练习、自检清单）
   - `src/components/labs/`（7 大 SVG/Canvas 交互可视化实验室 + 通用 `CodeExecutionTracer`）
   - `src/components/quiz/`（刷题视图、选择题卡、编程大题默写区+采分点自评、错题本、模拟卷界面）
   - `src/pages/`、`src/App.tsx`、`src/main.tsx`

3. **后台工程与终审 Codex（GPT）负责目录（通过 Orca 编排在隔离环境派发）**：
   - `src/engine/`（题库检索与多维筛选、选择题判题、大题采分点计分、错题本优先级/二刷调度、20 天学习路线引擎、JSON 备份导入导出校验）
   - `src/store/`（`localStorage` 持久化状态层、React Store Hook `useStudyStore`、Supabase 个人口令 SHA-256 派生与双向合并云同步模块 `supabaseSync.ts`）
   - `src/data/questions/`（基于 19 份 PPT 挖掘的结构化全量题库：选择原题/变式题 + 编程实现大题含采分点 + 2 套全真模拟卷，以及数据完整性校验脚本）
   - `src/data/roadmap.ts`（20 天复习计划数据）
   - `supabase/schema.sql`（Supabase 云同步建表与权限 SQL）与 `.env.example`
   - `tests/`（Vitest 自动化单元测试套件：涵盖所有引擎逻辑、持久化与云同步合并/降级、全量题库与章节数据完整性校验）

---

## 6. 关键数据结构契约摘要

- **Chapter / Section (`src/types/course.ts`)**：
  - `Chapter`: `{ id, order, title, subtitle, pptSources: string[], mode: 'core' | 'compact' | 'mixed', examWeight: 1|2|3|4|5, estimatedMinutes, coreQuestionTypes: string[], thesis: string, sections: Section[], checklist: SelfCheckItem[] }`
  - `Section`: `{ id, chapterId, order, title, mode, analogy, blocks: ContentBlock[], microExercises: CodeFillExercise[], labId?: LabId, tracerIds?: string[] }`
  - `CodeFillExercise`: `{ id, title, prompt, codeTemplate, blanks: { id, answer, acceptableAnswers?: string[], hint }[], explanation }`
- **Question / MockPaper (`src/types/quiz.ts`)**：
  - `ChoiceQuestion`: `{ id, type: 'choice', chapterId, title, stem, code?: string, options: [string, string, string, string], answerIndex: 0|1|2|3, explanation, sourceTag: 'ppt-original' | 'exam-variant', pptRef?: string, stars: 1|2|3|4|5 }`
  - `CodingQuestion`: `{ id, type: 'coding', chapterId, title, stem, starterCode?: string, hints: string[], modelAnswer: string, explanation: string, rubric: { id, text, points }[], pitfalls: string[], sourceTag, pptRef?: string, stars }`
  - `MockExamPaper`: `{ id, title, durationMinutes, choiceIds: string[], codingIds: string[] }`
- **Progress / Sync (`src/types/progress.ts`)**：
  - `StudyProgressState`: `{ version, updatedAt, examDate, completedSectionIds, checklistDoneIds, completedExerciseIds, questionRecords: Record<string, { status: 'unseen'|'mastered'|'mistake'|'review', wrongCount, lastSelectedOption?, lastDraft?, checkedRubricIds?, lastAnsweredAt, mistakeBook?: { checked, updatedAt } }>, completedDays: number[], mockExamHistory: MockExamAttempt[] }`。错题本收录独立按时间戳合并；旧记录缺少该字段时保留原有收录状态。
  - 云同步表 `study_sync_records (sync_key text primary key, payload jsonb not null, updated_at timestamptz not null)`，按 `updatedAt` 结合集合并集/最新答题记录做无损合并。

---

## 7. 协作流程与验收标准清单

### 开发与终审流程
1. **阶段 B-1（PPT 全量解析与脚手架）**：编写原生 OpenXML 脚本提取 19 份 PPT 全部文本、代码及关键图页索引，初始化 Vite + React + TS 项目并冻结 `src/types/` 契约。
2. **阶段 B-2（并行开发）**：Gemini 负责设计系统、12 章内容、前端界面、代码补全练习、7 大 SVG/Canvas 实验室与代码追踪器；同时通过 Orca 编排派发 Codex 完成 `src/engine/`、`src/store/`（含 Supabase 同步）、`src/data/questions/`、`supabase/schema.sql` 与 `tests/`。Codex 后台工程与终审按用户指定优先使用 `gpt-6.2-sol`（`--effort ultra`），若本机 Codex CLI 未识别该模型则回退至已缓存最新 `gpt-6.1-sol`（`--effort ultra`）。
3. **阶段 B-3（联调与终审，严格最多 2 轮）**：整合前后端逻辑，跑通构建、Vitest 全量单测和 Playwright 浏览器多端自检，派发 Codex 终审工作者对照下方清单逐项核查（最多 2 轮）。
4. **阶段 C（交付与上线）**：启动本地预览供你验收；等你确认满意并授权后，再执行提交/推送并协助一步绑定 Vercel 或 Cloudflare Pages 生成在线网址。

### 可勾选验收标准清单
- [ ] **内容完整且零乱码**：覆盖 19 份 PPT 核心与速记考点（12 章统一“章 → 节”展开结构），无乱码、无 C++ `< > &` 符号丢失，无防御性空洞套话，每章配人话类比导读、高频陷阱与 1 分钟自检清单。
- [ ] **渐进代码补全**：每章正文内嵌代码补全小练习，支持即时判定与「一键填充答案」，不阻断学习流程。
- [ ] **动态可视化实验室**：7 大核心机制 SVG/Canvas 交互实验室 + 可播放/暂停/单步前进回退的代码执行追踪器全部可流畅交互，且同时支持章节内嵌与实验室总览页访问。
- [ ] **闭卷刷题、采分点自评与模拟卷**：选择题自动判分、程序实现大题支持闭卷默写/分级提示/标答与逐条采分点勾选自评；支持全局「闭卷模式」、多维筛选、独立错题本与 2 套全真模拟卷，PPT 课件原题清晰标注来源页码。
- [ ] **20 天路线图与双模持久化**：支持自定义考试日期与 20 天打卡进度展示；本地 `localStorage` 零延迟持久化 + JSON 导入导出备份 + Supabase 个人同步口令云同步（含 `supabase/schema.sql` 与 `.env.example`，无硬编码密钥，未配置时零报错降级）。
- [ ] **Claude 书卷美学与多端适配**：严格还原奶油暖纸底/浅暖沙卡片/深褐灰字/克制陶土橙色板与日夜平滑切换、中英分轨字体（中文无机械斜体）、`999px` 胶囊按钮，桌面/iPad/手机均无横向溢出与排版错乱，所有交互满足可访问性与减少动态偏好。
- [ ] **工程质量与终审通过**：`npm run build` 零错误、`npm test`（Vitest 全量测试与数据校验）全部通过、静态托管路由配置（Vercel / Cloudflare Pages）就绪，通过 Codex 终审（≤ 2 轮）。

---

## 8. 全局像素桌宠与 Tweaks 面板扩展

> 已于交互预览 `tweaks-pets-mockup-7a4c.html` 获用户拍板通过，由 Codex（GPT）按下列契约一次性落地实现：

### 1. 四只像素桌宠与风格基准
- 对齐 GitHub 开源项目 `RMvdesi/obsidian-prism`（`dual-mascot-rig.js`）的 **16×10 纯方块无黑描边像素语法**（暗面阴影、1×2 竖瞳、柔和道具中间调）：
  - `crab`：**Claude 小螃蟹**（橙色，默认出场）；
  - `cat`：**Gemini 哈基米**（薰衣草紫，晃耳摇尾，点击冒爱心，久停盘卧打盹）；
  - `dragon`：**GPT 小白龙**（雪白冰蓝，双角像素翼与龙尾，浅色模式下加柔和投影对比，点击触发像素火苗 `dragonFlame`）；
  - `whale`：**DeepSeek 小鲸鱼**（蔚蓝白肚，侧鳍摇尾，无腿浮游，点击触发头顶像素喷水 `whaleSpout`）；
  - `off`：关闭桌宠。
- 全部色值统一沉淀到 `src/styles/tokens.css`（例如 `--pet-*` 变量，日/夜主题按需微调投影）；业务 `.ts/.tsx/.css` 中严禁出现任何裸 `#hex` 色值，Canvas 读取时通过 `getComputedStyle(document.documentElement)` 并使用 CSS 标准英文颜色名回退。

### 2. Tweaks 面板交互与精确列对齐
- 在 `TweaksPanel.tsx` 的「粒子」行下方增加第 5 行：**左侧标签「桌宠」**，右侧按钮组 `.tweaks-pets`（`gap: 8px`，与「主色」行右边缘齐平）：
  - 第 0 枚（最左）：无色透明细框小圆圈 `×`（`22×22px`，`pet: 'off'`）；
  - 第 1~4 枚：`crab` / `cat` / `dragon` / `whale`（每枚 `22×22px`，`gap: 8px`），**水平中心必须与第一行「主色」4 个圆圈逐列垂直对齐（偏差 `<= 0.5px`）**。
- 全站同一时刻最多只存在 **1 只** 桌宠；选中的 `TweaksState.pet` 持久化在 `localStorage`（默认 `'crab'`）。
- 鼠标在桌宠本体（`[data-pixel-pet-entity="true"]`）按下/拖动/点击时，不得触发 `TweaksPanel` 的“点击外部关闭面板”逻辑。

### 3. 物理运动、任意横线落脚与 Tweaks 顶起适配
- **默认落点与 Tweaks 顶起/回落**：
  - 初次进入网站时，默认桌宠（`crab`）居中停靠在右下角 `Tweaks` 按钮（`.tweaks-trigger`）顶部横线上。
  - 点击展开 `Tweaks` 面板（`.tweaks-drawer`）时，若桌宠在 `.tweaks-trigger` 上或处于展开面板遮挡区域，自动向上轻弹抛物线并**被挤上打开后的面板顶部横线**；收起面板时，从面板顶边自由落回 `.tweaks-trigger` 顶边。
- **任意网页框图横线停靠 + 自由落底兜底**：
  - 扫描当前路由中可见卡片/实验框/题目卡/路线图卡/分割线/页脚/`.tweaks-trigger`/`.tweaks-drawer` 等顶部横线，并在最底端保留 `window.innerHeight` **窗口底部横线** 兜底。
  - 支持指针自由拖动（`< 5px` 轻点触发对应物种招牌动作；`>= 5px` 拎起呈垂腿悬空姿态并带轻微速度倾角），松手后呈重力惯性下落，扫过宽度充足且可见不被遮挡的横线即稳稳落脚；拖放到窄小/不合适/悬空位置时，自然一路自由掉落到底部窗口横线上，绝不悬空卡死。
  - 停在网页滚动文档卡片上的桌宠随页面滚动跟随宿主卡片；当宿主卡片滚出安全视口区域、折叠消失或切换路由卸载时，自动脱离并向下方可用横线或窗口底边自由落体。
  - 在宽横线（`>= 120px`）上可偶尔在横线安全边界内左右慢步溜达、到边折返不掉落；在窄 `Tweaks` 按钮上保持原地待机/卖萌。
- **非阻塞与动效关闭适配**：
  - 桌宠外层叠加容器强制 `pointer-events: none`（仅桌宠本体 `pointer-events: auto`），不遮挡正文按钮/做题点击；`prefersReducedMotion()` 或 `Tweaks -> 动效 关` 时停止连续 `rAF` 帧循环，但保留可见、面板切换与拖拽即时落位（`pet === 'off'` 时完全 0 `rAF`）。

### 4. 目录与验收分工
- **Codex 允许修改/新增**：`src/styles/tokens.css`、`src/styles/app.css`、`src/styles/pets.css`、`src/utils/tweaks.ts`、`src/pets/`、`src/components/pets/`、`src/components/layout/TweaksPanel.tsx`、`src/App.tsx`、`src/main.tsx`、`tests/pixelPets.test.ts`。
- **禁止修改**：`GEMINI.md`、`AGENTS.md`、`src/data/*`、`src/pages/*`、`src/components/home/*`、`src/components/labs/*`、`src/components/quiz/*`、`src/components/study/*`。
- **交付验证**：`src/styles/tokens.css` 之外 0 裸 `#hex`、CSS 0 处 `transition: all`、`npm test` 全部通过（含 `tests/pixelPets.test.ts`）、`vite build` 双 base 均通过，并通过 Chrome 多视口实测与 1 轮 Codex 终审。

---

## 9. 像素代码可视化开屏加载动画

> 已于交互预览 `opening-loader-s2-final-5a9c.html` 对齐全部 7 项细节并获用户拍板开工，由 Codex（GPT）落地实现并经多轮独立审查验收：

### 1. 响应式形态与零跳过角标
- 复用 `tokens.css` 同底暖纸/夜读色板与纸面质感（`tokens.css` 之外 0 裸 `#hex`、CSS 0 处 `transition: all`），自动适配浅/深双主题与 4 种主色。
- **电脑端（`>= 640px`）**：横向窗口卡片，4 个像素记忆槽 `1×4` 一字横排。
- **手机端（`< 640px`）**：竖向长方体卡片，4 个记忆槽采用 **`2×2` 宫格**。
- 界面**不显示**任何跳过提示框 / 跳过角标。

### 2. 5 行 C++ 代码与散落淡入排齐动效
- 卡片顶部标题栏为 `boot.cpp · C++复习系统`（手机端紧凑显示 `boot.cpp`）+ 右侧动态指针读数 `p = 0x7ff0`..`0x7ffc`。
- 展示 5 行精炼 C++ 代码：
  - `01` `#include <cpp_study.hpp>`
  - `02` `Pet* p = &mem[0];`
  - `03` `while (!page.ready()) ++p;`
  - `04` `dock(*p, ui::tweaks);`
  - `05` `return 0;`
- 打开网页加载时，5 行代码的词元以**零散漂浮淡入**形式进入卡片，随后顺滑收拢并整齐排布在对应 `01`–`05` 行号之后。

### 3. 四槽像素宠、标签与同帧同步高亮
- 直接复用 `src/pets/sprites.ts` 像素精灵与渲染器（零精灵重复），4 个槽位依次为：
  - `0x7ff0`：橙色小螃蟹 — `章节`
  - `0x7ff4`：紫色哈基米 — `实验`
  - `0x7ff8`：白色小白龙 — `题库`
  - `0x7ffc`：蓝色小鲸鱼 — **`吃白饭`**
- 指针 `*p` 扫描经过或选中槽位时，**橙色边框、槽位底色、顶部 `*p` 标签与下方橙色文字必须同帧同步切换**（不出现边框缓动滞后于文字变色的错位）。

### 4. 底栏状态与真实页面加载同步门禁
- 卡片底栏左侧展示 **`✓ 字体`** 与 **`✓ 页面就绪`**，右侧展示扫描状态（`WHILE (!READY)` → `SEEKING PET...` → 具体目标宠信息 `*p → 0x7ff0 · 小螃蟹` / `*p → 0x7ff4 · 哈基米` / `*p → 0x7ff8 · 小白龙` / `*p → 0x7ffc · 吃白饭`）。
- 开屏遮罩覆盖在顶层期间，底层真实页面（路由组件、`document.fonts.ready`、首页 `HeroParticleCanvas` 首帧）在后台并行加载与绘制完成；
- 扫描采用“先快后稳”节奏：未就绪前以 `250 → 210 → 175ms` 递进持续循环跳动；页面就绪后按剩余步数平分固定 `~760ms` 预算，**禁止瞬移跳转**，按 `(idx + 1) % 4` 顺次自然移动到目标桌宠槽位，微停 `330ms` 锁定并依次触发 `04 dock(*p, ui::tweaks);` 与 `05 return 0;`（`350ms`），再进入两拍退场（附 `2400ms` 极端弱网兜底超时，确保绝不卡死）。
- 首页 `PinyinHeading` 在开屏淡出触发时同步启动，保障幕布散去时底层页面已自然加载就绪。

### 5. 两拍退场、贴合贝塞尔弧线落位、彩蛋与关闭桌宠策略
- 退场拆成两拍：先做约 `135ms` 起跳蓄力（目标宠微下蹲压扁再弹起，未选中 3 只桌宠同步眨眼并下沉 `1px` 目送），约 `95ms` 后幕布再开始慢速丝滑淡出（`1050ms cubic-bezier(0.4, 0, 0.2, 1)`）；同时桌宠中心与身后短拖尾虚线由**同一条低张力二次贝塞尔曲线**精确驱动，沿曲线贴合飞向真实 `.tweaks-trigger`（或已展开抽屉）顶边停靠位置（约 `960ms`，飞行末段带轻盈回正与微过冲并稳落于 `0°`、拖尾随落地同步消散）。
- 落地瞬间无缝交接给 `PixelPetStage`（0px 跳变），触发 `.tweaks-trigger` 微压回弹，并在桌宠头顶短暂浮现 `return 0;`（约 `1050ms`）后销毁开屏节点与全部定时器/`rAF`。
- 若用户此前把桌宠设为 `× 关闭`（`pet === 'off'`），开屏动画**保持不变**，仍由 **橙色小螃蟹** 走完落位至 `Tweaks` 上并激活为 `crab`（用户如需关闭可手动再次点 `×`）；若此前已选中 `crab` / `cat` / `dragon` / `whale`，则由对应桌宠落位。

### 6. 播放频率、偏好与目录边界
- **每次打开或刷新浏览器标签页都会播放一遍**（站内路由切换不重播）。
- 系统 `prefers-reduced-motion: reduce` 或 `Tweaks -> 动效 关` 时直接跳过开屏（0 阻塞、0 `rAF`）。
- **Codex 允许修改/新增**：`src/utils/bootSplash.ts`、`src/components/layout/BootSplash.tsx`、`src/styles/bootSplash.css`、`src/styles/app.css`、`src/main.tsx`、`src/App.tsx`、`src/components/pets/PixelPetStage.tsx`、`src/pets/physics.ts`、`src/components/home/HeroParticleCanvas.tsx`、`src/components/home/PinyinHeading.tsx`、`tests/bootSplash.test.ts`、`tests/pixelPets.test.ts`（保留现有 `src/pages/HomePage.tsx` 标题改动不回退）。
- **禁止修改**：`GEMINI.md`、`AGENTS.md`、`src/data/*`。

---

## 10. 桌宠备考伴侣联动与纯 Web Audio 清透微音效

> 已获用户回复「确认开工」拍板执行：将像素桌宠升级为具备情绪、徽章与作息彩蛋的备考伴侣，并接入默认开启（可随时点击铃铛静音）、纯代码合成的 Claude 风格清透微音效及顶栏居中改版。

### 1. 桌宠情景联动、成长小徽章与深夜彩蛋
- **刷题即时情绪联动**：
  - 连续答对 **3 题**（3 的倍数）或消灭一道错题（错题重做答对、大题自评达掌握或移出错题本）时，桌宠原地欢呼并上浮物种专属像素气泡（`crab: return 0;`、`cat: ++mastery;`、`dragon: 0 leaks!`、`whale: 吃白饭 +1`）；
  - 答错题时，桌宠轻微左右晃头（约 `420ms`）并冒出 `nullptr?` 气泡；短时间连续作答仅平滑替换最新气泡，绝不叠屏或遮挡点击（`pointer-events: none` + 贴边自适应对齐）。
- **知识点「成长小徽章」（通关章节解锁，可随时佩戴/卸下）**：
  - 通关第 1 章全部小节 → 解锁 **`*p` 指针小标**（`pointer`）；
  - 通关第 8 章全部小节 → 解锁 **`vptr` 小皇冠**（`vptr`）；
  - 通关第 10 章全部小节 → 解锁 **`mutex` 小锁**（`mutex`）；
  - 在 `Tweaks` 面板「桌宠」行下方增加「徽章」切换行，未解锁时置灰锁定并悬停提示解锁条件，已解锁状态与选用徽章随 `TweaksState.petBadge` 持久化。
- **深夜彩蛋（本地时间 `22:00 – 05:00`）**：
  - 夜间打开网页时桌宠自动戴上像素小睡帽（未戴 `vptr` 皇冠时），静止约 `4.5s` 后进入打盹 `zZ` 帧；每次标签页会话首次落位自动轻浮 `sleep(8h); // 明天再战`（约 `2.8s` 消散）。
- **严格零退化约束**：保持 `prefers-reduced-motion: reduce` 与 `Tweaks -> 动效 关` 以及静置空闲态 **0 `rAF`** 约束。

### 2. 纯 Web Audio 清透微音效、顶栏静音铃铛与首行居中
- **纯 Web Audio 合成引擎（`src/utils/sound.ts`）**：
  - 零外部音频资源，全代码合成温润正弦/轻泛音经低通柔化与软包络输出，默认开启（`TweaksState.sound = 'on'`），随时可静音关闭；
  - 内置防吵冷却节流（`60–90ms`），不给悬停和滚动配音，仅覆盖：开启试听叮声 `enable`、导航/实验切换 `nav`、勾选/打卡/补全过关 `check`、答对 3 级递升音高 `correct` / `streak`（第 1 题 `C5→E5`、第 2 题 `E5→G5`、第 3 题及后续连对保持 `E5→G5→C6` 直到答错归位）、答错 `error`、浅拷贝崩溃 `crash`、开屏步进 `bootStep` 与落地收尾 `bootReturn`；
  - 浏览器无 `AudioContext` 或处于自动播放锁定态时静默降级、零报错。
- **顶栏居中与等大正圆静音铃铛**：
  - 在「主题黑白切换（月亮/太阳）」旁紧邻放置等大等距的正圆静音铃铛按钮（桌面 `34×34px`、小屏 `32×32px`：默认开启状态呈常规未高亮 `<Bell />`，点击静音后高亮为斜杠 `<BellOff />`），与 `Tweaks` 面板新增的「声音 开 / 关」双向同步；
  - 桌面端（`>= 901px`）`.topbar-inner` 整体水平居中（左右留白对称，中屏 `901–1220px` 自动精简次级文字，全视口 `320px–1440px` 无换行错位与横向溢出）。

### 3. 目录与验收标准
- **新增/修改范围**：`docs/PLAN.md`、`src/styles/tokens.css`、`src/styles/app.css`、`src/styles/pets.css`、`src/types/store.ts`、`src/utils/tweaks.ts`、`src/utils/sound.ts`、`src/utils/petCompanion.ts`、`src/pets/sprites.ts`、`src/pets/stage.ts`、`src/components/pets/PixelPetStage.tsx`、`src/components/layout/TopNav.tsx`、`src/components/layout/TweaksPanel.tsx`、`src/components/layout/BootSplash.tsx`、`src/components/labs/DeepShallowCopyLab.tsx`、`src/store/StudyStoreContext.tsx`、`src/pages/LabsHubPage.tsx`、`src/pages/MockExamPage.tsx`、`src/App.tsx`、`tests/pixelPets.test.ts`、`tests/sound.test.ts`、`tests/petCompanion.test.ts`。
- **禁止修改**：`GEMINI.md`、`AGENTS.md`、`src/data/*`。
- **验收门禁**：`npm test` 与 `npx tsc --noEmit` 全通过、`src/styles/tokens.css` 外 0 裸 `#hex`、CSS 0 处 `transition: all`、双 base 构建仅静态预载 `vendor`、Chrome 多视口（`1440×900` / `1280×800` / `1024×768` / `390×844` / `320×568`）验证居中/等距/气泡/0 溢出，并通过 Codex 独立审计（≤ 2 轮）。

---

## 11. 零视觉/零功能变更的代码简化、性能优化与多轮严格复审

> Clean Base：`a9a2548`；已获用户回复「确认开工」授权：在不改变任何功能与所有前端视觉设计的前提下，大幅简化代码结构、提升流畅度并消除卡顿，核心重构与多轮（至多 3 轮）全端/手机端独立审查交由 GPT（Codex）执行；并在 `README.md` 目录说明中署名 **Claude** 贡献。

### 1. 红线约束（绝对不可违背）
- **功能 100% 不变**：全部路由、刷题自测、手写题草稿/自评、错题本、全真模拟卷、7 个交互实验室与代码追踪器、20 天路线、云同步与导入导出、像素桌宠（含徽章/气泡/深夜彩蛋）、纯 Web Audio 开关与三级连对音效、代码开屏动画与主题/配色/动效设置保持完全一致行为。
- **前端设计与视觉 100% 不变**：计算样式、间距、配色、字体、文案、气泡样式、圆角阴影、响度与包络音色、`Tweaks` 面板与移动端 2 行居中顶栏均不可视觉退化。
- **禁改文件**：`GEMINI.md`、`AGENTS.md`、`src/data/*` 严禁修改；严禁引入外部音频或未声明的第三方包；`src/styles/tokens.css` 外 0 裸 `#hex`；`src/styles/` 中 0 处 `transition: all`；0 敏感凭证。

### 2. 结构精简与性能提速范围
- **样式清理合并**：精简合并 [app.css](file:///D:/Projects/cpp-study-web/src/styles/app.css) 冗余/重复规则与断点，保持全部计算样式一致。
- **热点画布防卡顿**：重构 [HeroParticleCanvas.tsx](file:///D:/Projects/cpp-study-web/src/components/home/HeroParticleCanvas.tsx)，在画布移出视口（`IntersectionObserver`）或页面不可见（`visibilitychange`）时自动暂停 `rAF`；消除每帧高频临时对象 GC 分配，合理约束高分屏过度绘制并保留全部交互观感。
- **高频重渲染隔离与持久化减负**：
  - 将 [HomePage.tsx](file:///D:/Projects/cpp-study-web/src/pages/HomePage.tsx) 每秒刷新的倒计时抽离为独立叶子组件，避免每秒带动整页重绘；
  - 优化 [StudyStoreContext.tsx](file:///D:/Projects/cpp-study-web/src/store/StudyStoreContext.tsx) 中手写题草稿输入等高频更新的 `localStorage` 序列化与上下文重渲染开销（同步内存状态 API 及旧单测语义 100% 保持，需确保页面切换/卸载/失焦或 `flush` 时不丢草稿）。
- **大模块结构简化与主线程体检**：清理 [MockExamPage.tsx](file:///D:/Projects/cpp-study-web/src/pages/MockExamPage.tsx)、[SectionStudyPage.tsx](file:///D:/Projects/cpp-study-web/src/pages/SectionStudyPage.tsx)、[LinkedListJosephusLab.tsx](file:///D:/Projects/cpp-study-web/src/components/labs/LinkedListJosephusLab.tsx)、[PointerMemoryLab.tsx](file:///D:/Projects/cpp-study-web/src/components/labs/PointerMemoryLab.tsx)、[App.tsx](file:///D:/Projects/cpp-study-web/src/App.tsx)、[BootSplash.tsx](file:///D:/Projects/cpp-study-web/src/components/layout/BootSplash.tsx)、[stage.ts](file:///D:/Projects/cpp-study-web/src/pets/stage.ts) 等超长文件的重复逻辑与死代码；排查 scroll/resize 中潜在强制同步布局（layout thrashing），确保静态页面空闲 `0 rAF`、双路径构建仅静态预载 `vendor`。
- **`README.md` 署名补充**：完善仓库目录说明（补充 `src/`、`tests/`、`.github/`），并明确写上 **Claude** 的功劳（交替审计、动效设计与交互组件思路、温润排版与微音效灵感等）。

### 3. 多轮独立严格审查标准（最多 3 轮）
- **独立双工位**：Refactor Engineer（修改与自测）与 Independent Reviewer（只读审查 + Headless Chrome 实测）分离派发。
- **全页面 Chrome 核查（重中之重：手机端）**：在手机 `320×568`、`390×844`、`430×932` 与桌面 `1024×768`、`1280×800`、`1440×900`（浅/深色）逐一核查 `#/`、`#/study/ch01/ch01-1`、`#/labs`（7 个实验台 + 追踪器）、`#/quiz`、`#/mistakes`、`#/mock`、`#/roadmap` 及搜索/云同步/Tweaks 弹窗，确认无遮挡、无元素缺失、无空白或丢失页、无横向溢出、无控制台报错、离线视口 `HeroParticleCanvas` 暂停 `rAF` 且静态页空闲 `0 rAF`。
