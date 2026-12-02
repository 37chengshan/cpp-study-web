import type { Chapter } from '../../types';

export const ch11: Chapter = {
  id: 'ch11',
  order: 11,
  title: '网络分层速记与 Socket 通信',
  subtitle: 'TCP/IP 分层与 IP 子网计算速记、三次握手与 Socket API',
  pptSources: ['14网络通信.pptx'],
  mode: 'mixed',
  examWeight: 4,
  estimatedMinutes: 50,
  coreQuestionTypes: ['协议分层与 IP 子网计算选择题', 'TCP vs UDP 对比简答/选择', 'Socket Server/Client 步骤排序或代码填空大题'],
  thesis: 'IP 地址帮你找到全网哪台主机，端口号锁定这台主机里的哪个进程；Socket 把复杂的操作系统协议栈打包成 connect / listen / send / recv 五个清晰接口。',
  sections: [
    {
      id: 'ch11-1',
      chapterId: 'ch11',
      order: 1,
      title: '11.1 【紧凑速记】TCP/IP 分层、IP 分类与子网计算',
      mode: 'compact',
      estimatedMinutes: 14,
      analogy: '发快递分层打包：写信内容是应用层，贴“务必签收还是平邮”标签是传输层（TCP/UDP），贴寄收件人省市地址是网络层（IP），装上同城货车按车牌调度是链路层（MAC），变成公路沥青电信号跑出去是物理层。',
      problemContext: '本节是闭卷选择题的高频得分矿区：分层架构与常见设备（交换机 vs 路由器）、A/B/C 类 IP 首字节范围、子网掩码按位与计算网络地址、端口号范围和网络排错命令。',
      blocks: [
        {
          type: 'table',
          title: 'TCP/IP 协议栈与核心设备/协议速记（PPT 14 · S14-S33）',
          headers: ['层次', '核心寻址与工作单元', '典型硬件 / 常见协议'],
          rows: [
            ['应用层', '直接服务应用程序报文格式', 'HTTP(80)、FTP(21)、SMTP(25)、DNS(53 域名解析)'],
            ['传输层', '进程级端到端寻址：IP + 端口号（Segment）', 'TCP（面向连接可靠）、UDP（无连接高效）'],
            ['网络层 (网际层)', '主机级路由寻址：IP 地址（Packet/数据包）', '路由器（Router）、IP、ICMP（ping 协议）、ARP'],
            ['数据链路层', '局域网物理地址：MAC 48位地址（Frame/帧）', '二层交换机（Switch）、网桥、以太网/PPP'],
            ['物理层', '原始比特流 0/1 与电平转换', '网卡物理口、双绞线、光纤、中继器/集线器(Hub)']
          ]
        },
        {
          type: 'table',
          title: 'IPv4 地址分类与常用诊断命令速记（PPT 14 · S34-S50）',
          headers: ['类别 / 命令', '首字节十进制范围 / 用途', '默认子网掩码与核心规则'],
          rows: [
            ['A 类地址', '1 ~ 126（二进制 0 开头；127.0.0.1 为本地回环测试）', '255.0.0.0 (/8)，网络位 8 位，主机位 24 位'],
            ['B 类地址', '128 ~ 191（二进制 10 开头）', '255.255.0.0 (/16)，网络位 16 位，主机位 16 位'],
            ['C 类地址', '192 ~ 223（二进制 110 开头）', '255.255.255.0 (/24)，单子网可用主机 2^8 - 2 = 254 台'],
            ['子网判断铁律', '网络号 = IP 地址 按位与(&) 子网掩码', '主机位全 0 是网络地址，全 1 是广播地址，二者不能分配给主机'],
            ['端口号范围', '16 位无符号整数 0 ~ 65535', '0~1023 为系统保留知名端口（HTTP=80），自编程序选 >= 1024'],
            ['常用诊断命令', 'ipconfig /all · ping · tracert · netstat -an', '查本机 MAC/IP · 测连通(ICMP) · 追踪路由跳数 · 查本机端口状态']
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch11-ex-1',
          title: '随堂补全 · 子网网络号与传输层唯一标识计算',
          prompt: '计算主机 IP 192.168.12.75 与掩码 255.255.255.224 所在子网的网络地址和可用主机数。',
          codeTemplate: `// 掩码尾字节 224 = 二进制 11100000 (保留 5 位主机位)
// IP 尾字节 75   = 二进制 01001011
// 按位与结果     = 二进制 01000000 = 64
// 1. 所在子网网络地址为：{{blank1}}
// 2. 该子网最多可分配给普通主机的 IP 个数：2^5 - 2 = {{blank2}}`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '网络地址',
              answer: '192.168.12.64',
              hint: '前三个字节掩码全 255 不变，第 4 字节 75 & 224 = 64'
            },
            {
              id: 'blank2',
              placeholder: '可用主机数量',
              answer: '30',
              hint: '32 减去全 0 网络地址和全 1 广播地址'
            }
          ],
          explanation: '网络地址 = IP & 掩码；有 h 个主机位时，每个子网可用主机数为 2^h - 2（扣除全 0 网络号和全 1 广播地址）。'
        }
      ]
    },
    {
      id: 'ch11-2',
      chapterId: 'ch11',
      order: 2,
      title: '11.2 TCP 三次握手、TCP vs UDP 与端口寻址',
      mode: 'core',
      estimatedMinutes: 14,
      analogy: 'TCP 像打双向电话：先喂一句确认听得清（SYN）、对方回喂一句我也听清了（SYN+ACK）、你再说好那开始讲（ACK），通完再正式说再见；UDP 则像大喇叭广播或寄平信明信片，填好地址直接扔进邮筒就管不了它到没到，胜在零前戏极速低延迟。',
      problemContext: '工业采集高频视频流或周期性丢一帧无关紧要的广播心跳常用 UDP；而传输重要控制指令、传感器校准参数与文件时，哪怕丢 1 字节或乱序也会铸成大错，必须选可靠面向连接的 TCP。',
      blocks: [
        {
          type: 'table',
          title: 'TCP vs UDP 传输层协议核心对比（PPT 14 · S52-S56）',
          headers: ['对比维度', 'TCP (Transmission Control Protocol)', 'UDP (User Datagram Protocol)'],
          rows: [
            ['是否建立连接', '面向连接（必须先三次握手建连，结束四次挥手）', '无连接（随时向目标 IP+Port sendto 发包）'],
            ['可靠性与顺序', '确认应答 ACK、超时重传、流量控制，绝不丢包乱序', '尽最大努力交付，可能丢包、乱序或重复'],
            ['传输形态与开销', '字节流（SOCK_STREAM），首部 20B，开销较大', '数据报（SOCK_DGRAM），首部 8B，极快低延迟'],
            ['Socket 类型枚举', 'socket(AF_INET, SOCK_STREAM, IPPROTO_TCP)', 'socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP)'],
            ['典型应用', '文件传输 FTP、网页 HTTP、工业参数可靠下发', 'DNS 查询、音视频推流、高频实时广播遥测']
          ]
        }
      ],
      microExercises: [
        {
          id: 'ch11-ex-2',
          title: '随堂补全 · TCP socket 参数与三次握手确认顺序',
          prompt: '补全创建一个 IPv4 TCP 套接字的函数参数。',
          codeTemplate: `// 创建 IPv4 面向字节流的 TCP 套接字：
SOCKET sock = socket({{blank1}}, {{blank2}}, IPPROTO_TCP);`,
          blanks: [
            {
              id: 'blank1',
              placeholder: 'IPv4 地址族宏',
              answer: 'AF_INET',
              acceptableAnswers: ['PF_INET'],
              hint: 'TCP/IPv4 地址族固定填 AF_INET'
            },
            {
              id: 'blank2',
              placeholder: '流式套接字类型',
              answer: 'SOCK_STREAM',
              hint: 'TCP 对应面向连接的字节流 SOCK_STREAM（UDP 才是 SOCK_DGRAM）'
            }
          ],
          explanation: 'AF_INET 指定 IPv4 地址族；SOCK_STREAM 指定可靠的面向连接字节流服务即 TCP。'
        }
      ]
    },
    {
      id: 'ch11-3',
      chapterId: 'ch11',
      order: 3,
      title: '11.3 Socket Server/Client 通信全流程与核心 API',
      mode: 'core',
      estimatedMinutes: 22,
      analogy: '服务端开店营业：先买部总机电话（socket）→ 绑定固定店铺电话号码（bind）→ 把总机调成等待来电铃响（listen）→ 每次有客户打进来，专门分出一部内线分机跟这个客户聊（accept 返回的新 sClient），总机继续守着门迎下一个客人。',
      problemContext: '这是《测控软件设计基础》通信编程大题的标准蓝本：常考“写出 TCP Server 与 Client 建立连接收发数据的步骤流程”或让你把 socket / bind / listen / accept / connect / recv / send 代码关键位置填完整。',
      labId: 'tcp-socket',
      blocks: [
        {
          type: 'flow',
          title: 'TCP vs UDP 服务端/客户端建连与收发唯一顺序（PPT 14 · S53, S56）',
          steps: [
            { label: 'TCP Server 流程', detail: '1. socket() 创建监听套接字 slisten → 2. bind() 绑定本地 IP 与端口(htons) → 3. listen() 开启监听队列 → 4. accept() 阻塞等待并返回一个专门通信的新套接字 sClient → 5. 用 sClient 调 recv/send 通信 → 6. closesocket() 关闭。' },
            { label: 'TCP Client 流程', detail: '1. socket() 创建套接字 → 2. connect() 发起三次握手连接服务器 IP+Port → 3. send/recv 收发数据 → 4. closesocket() 关闭（客户端不需要 bind 和 listen/accept！）。' },
            { label: 'UDP 极简流程', detail: 'Server：socket() → bind() → recvfrom() / sendto() → closesocket()；Client：socket() → sendto() / recvfrom() → closesocket()（全程无 listen / accept / connect）。' }
          ]
        },
        {
          type: 'code',
          language: 'cpp',
          title: 'Windows Socket (Winsock) TCP 服务器端核心模板（PPT 14 · S57-S59）',
          pptRef: 'PPT 14 · S57-S59',
          code: `// 1. 创建监听套接字（Windows 需先调用 WSAStartup 初始化 Winsock 库）
SOCKET slisten = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
if (slisten == INVALID_SOCKET) return -1;

// 2. 填充地址结构并绑定本地 IP 与端口（注意端口号必须用 htons 转网络大端序！）
sockaddr_in sin{};
sin.sin_family = AF_INET;
sin.sin_port = htons(8888);                      // Host TO Network Short，防大小端错乱
sin.sin_addr.S_un.S_addr = INADDR_ANY;           // 监听本机所有网卡 IP
if (bind(slisten, (sockaddr*)&sin, sizeof(sin)) == SOCKET_ERROR) return -1;

// 3. 启动监听（连接等待队列上限设为 5）
if (listen(slisten, 5) == SOCKET_ERROR) return -1;

// 4. 阻塞接受客户端连接，注意后续收发数据必须用返回的新套接字 sClient！
sockaddr_in remoteAddr{};
int addrLen = sizeof(remoteAddr);
SOCKET sClient = accept(slisten, (sockaddr*)&remoteAddr, &addrLen);
if (sClient != INVALID_SOCKET) {
    char buf[256] = {0};
    int ret = recv(sClient, buf, 255, 0);        // 必须传 sClient，传 slisten 收不到业务数据！
    send(sClient, "ACK", 3, 0);
    closesocket(sClient);
}
closesocket(slisten);`
        },
        {
          type: 'trap',
          title: 'Socket 大题两大 0 分常犯错',
          body: '① TCP 服务端拿到 accept() 返回的 sClient 后，写成了 recv(slisten, ...) —— 错！slisten 是只负责前台接待的监听套接字，真正跟客户端传数据的是 accept() 返回的 sClient；② 设置 sin.sin_port = 8888 漏写 htons(8888)，导致 x86 小端主机字节序和网络大端字节序反掉，客户端永远连不上！'
        }
      ],
      microExercises: [
        {
          id: 'ch11-ex-3',
          title: '随堂补全 · 完成 TCP Server 端口字节序转换与接收连接',
          prompt: '补全 TCP Server 绑定端口时的网络字节序转换、开启监听、以及接受连接后用于 recv 的正确套接字句柄。',
          codeTemplate: `sockaddr_in sin{};
sin.sin_family = AF_INET;
sin.sin_port = {{blank1}};                  // 端口 9000 转成网络字节序
sin.sin_addr.S_un.S_addr = INADDR_ANY;
bind(slisten, (sockaddr*)&sin, sizeof(sin));
{{blank2}}(slisten, 5);                     // 将套接字置为监听模式

SOCKET sClient = accept(slisten, (sockaddr*)&clientAddr, &len);
int bytes = recv({{blank3}}, buf, sizeof(buf), 0);  // 用新连接套接字接收数据`,
          blanks: [
            {
              id: 'blank1',
              placeholder: '端口号网络字节序转换',
              answer: 'htons(9000)',
              acceptableAnswers: ['htons( 9000 )'],
              hint: '16 位短整型主机序转网络序函数为 htons(...)'
            },
            {
              id: 'blank2',
              placeholder: '开启监听状态函数名',
              answer: 'listen',
              hint: 'bind 之后、accept 之前必须先开启监听'
            },
            {
              id: 'blank3',
              placeholder: 'recv 第 1 参数套接字句柄',
              answer: 'sClient',
              hint: '收发通信数据用的是 accept 新返回的连接套接字，不是 slisten'
            }
          ],
          explanation: 'TCP Server 标准顺序 socket → bind(用 htons) → listen → accept 返回 sClient → recv/send(sClient) → closesocket。'
        }
      ]
    }
  ],
  checklist: [
    {
      id: 'ch11-chk-1',
      statement: '看到 IP 地址能立刻报出 A/B/C 类范围（1-126 / 128-191 / 192-223），并算对 IP & 掩码网络号与 2^h - 2 主机数',
      examTip: '记得扣除全 0 网络地址和全 1 广播地址，最后减 2'
    },
    {
      id: 'ch11-chk-2',
      statement: '清楚 UDP 无连接用 SOCK_DGRAM + sendto/recvfrom，不用 listen/accept/connect',
      examTip: 'TCP 才是 SOCK_STREAM'
    },
    {
      id: 'ch11-chk-3',
      statement: '能完整默写 TCP Server 五部曲（socket → bind → listen → accept → recv/send）及 Client 三部曲（socket → connect → send/recv）',
      examTip: '务必记住端口用 htons()，且 recv/send 传 accept 返回的新套接字 sClient'
    }
  ]
};
