import { LabFlight, useLabMotion } from './LabMotion';
import { estimateDisplayWidth } from '../../engine/format';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { useEffect, useState } from 'react';
import { SkipBack, SkipForward, RotateCcw, Play, Pause } from 'lucide-react';

type NetProto = 'tcp' | 'udp';

interface NetStep {
  title: string;
  serverState: string;
  clientState: string;
  packetLabel: string;
  direction: 'none' | 'c2s' | 's2c' | 'both';
  apiLine: string;
  desc: string;
}

const TCP_STEPS: NetStep[] = [
  {
    title: '1. Server 初始化监听套接字',
    serverState: 'socket → bind(8888) → listen',
    clientState: '未连接 (IDLE)',
    packetLabel: 'slisten 就绪',
    direction: 'none',
    apiLine: 'SOCKET slisten = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP); bind(...); listen(slisten, 5);',
    desc: '服务端调用 socket → bind(htons(8888)) → listen 守在 8888 端口，随后阻塞在 accept() 等待来电。',
  },
  {
    title: '2. 第一次握手 (SYN)',
    serverState: 'LISTEN (阻塞于 accept)',
    clientState: 'SYN_SENT (connect)',
    packetLabel: 'SYN (seq=x)',
    direction: 'c2s',
    apiLine: 'connect(sclient, (sockaddr*)&serAddr, sizeof(serAddr));',
    desc: '客户端调用 connect() 向服务器发送 SYN 同步报文，请求建立可靠连接。',
  },
  {
    title: '3. 第二次握手 (SYN + ACK)',
    serverState: 'SYN_RCVD',
    clientState: 'SYN_SENT',
    packetLabel: 'SYN+ACK (ack=x+1)',
    direction: 's2c',
    apiLine: '// 操作系统内核协议栈自动完成 SYN+ACK 确认回复',
    desc: '服务器内核收到 SYN，回发 SYN+ACK 确认自己收发能力正常。',
  },
  {
    title: '4. 第三次握手 (ACK) & accept 返回 sClient',
    serverState: 'ESTABLISHED · 生成新 sClient!',
    clientState: 'ESTABLISHED',
    packetLabel: 'ACK (ack=y+1)',
    direction: 'c2s',
    apiLine: 'SOCKET sClient = accept(slisten, (sockaddr*)&remoteAddr, &len);',
    desc: '客户端回发最终 ACK 完成三次握手！服务端 accept() 苏醒并专门返回一个新套接字 sClient 与该客户通信。',
  },
  {
    title: '5. 业务数据收发 (send / recv)',
    serverState: 'recv(sClient, ...)',
    clientState: 'send(sclient, ...)',
    packetLabel: '"TEMP=26.5\\n" ⇄ "ACK"',
    direction: 'both',
    apiLine: 'send(sclient, data, len, 0);   // 对端使用 recv(sClient, buf, 255, 0);',
    desc: '切记服务端必须向 accept() 返回的 sClient 调用 recv/send，而不是监听句柄 slisten！',
  },
  {
    title: '6. 关闭套接字释放连接',
    serverState: 'closesocket(sClient/slisten)',
    clientState: 'closesocket(sclient)',
    packetLabel: 'FIN ⇄ ACK (四次挥手)',
    direction: 'both',
    apiLine: 'closesocket(sClient); closesocket(sclient);',
    desc: '通信结束关闭连接与监听套接字，完成四次挥手释放系统句柄。',
  },
];

const UDP_STEPS: NetStep[] = [
  {
    title: '1. 双方各自创建 SOCK_DGRAM 套接字',
    serverState: 'socket(SOCK_DGRAM) → bind(8888)',
    clientState: 'socket(SOCK_DGRAM)',
    packetLabel: '无需 listen / connect',
    direction: 'none',
    apiLine: 'SOCKET s = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP); bind(...);',
    desc: 'UDP 无连接，接收端仅需 socket + bind 即可等待收包；发送端连 bind 也可省略。',
  },
  {
    title: '2. 直接向指定 IP+Port 投递数据报',
    serverState: 'recvfrom(s, buf, ...)',
    clientState: 'sendto(s, data, ..., &serAddr)',
    packetLabel: 'UDP 数据报 (直接投递)',
    direction: 'c2s',
    apiLine: 'sendto(s, msg, len, 0, (sockaddr*)&serAddr, sizeof(serAddr));',
    desc: '无需三次握手直接发包，延迟极低但操作系统不保证送达与顺序。',
  },
  {
    title: '3. 直接关闭套接字',
    serverState: 'closesocket(s)',
    clientState: 'closesocket(s)',
    packetLabel: '释放本地句柄',
    direction: 'none',
    apiLine: 'closesocket(s);',
    desc: '无连接拆除流程，双方直接释放本地套接字资源结束通信。',
  },
];

export function TcpSocketLab() {
  const [proto, setProto] = useState<NetProto>('tcp');
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const steps = proto === 'tcp' ? TCP_STEPS : UDP_STEPS;
  const step = steps[Math.min(idx, steps.length - 1)];

  useEffect(() => {
    if (!playing) return;
    if (idx >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setIdx(idx + 1), 1450);
    return () => window.clearTimeout(timer);
  }, [idx, playing, steps.length]);

  const sequence = step.apiLine.split(/(?<=;)\s+(?=\S)/);
  const statusLabel = (value: string) => estimateDisplayWidth(value) > 24 ? { textLength: 164, lengthAdjust: 'spacingAndGlyphs' as const } : {};
  const protocolLabel = proto === 'udp' ? 'UDP' : idx === 1 ? 'SYN' : idx === 2 ? 'SYN+ACK' : idx === 3 ? 'ACK' : idx === 4 ? 'DATA' : 'FIN';
  const motion = useLabMotion(`${proto}:${idx}`);

  return (
    <div className="lab-frame" ref={motion}>
      <div className="lab-header">
        <div>
          <h3 className="lab-title">TCP 三次握手 & Socket 通信流程实验室</h3>
          <p className="lab-subtitle">覆盖第 11 章 TCP vs UDP 区别、Server/Client 核心 API 与 sClient 区分</p>
        </div>
        <SegmentedTabs style={{ marginBottom: 0 }}>
          <button type="button" className={`lab-tab-btn ${proto === 'tcp' ? 'is-active' : ''}`} onClick={() => { setProto('tcp'); setIdx(0); setPlaying(false); }}>
            TCP (SOCK_STREAM)
          </button>
          <button type="button" className={`lab-tab-btn ${proto === 'udp' ? 'is-active' : ''}`} onClick={() => { setProto('udp'); setIdx(0); setPlaying(false); }}>
            UDP (SOCK_DGRAM)
          </button>
        </SegmentedTabs>
      </div>

      <div className="lab-controls">
        <button type="button" className="lab-ctrl-btn" onClick={() => { if (idx >= steps.length - 1) setIdx(0); setPlaying(!playing); }}>
          {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? '暂停' : '自动播放'}
        </button>
        <button type="button" className="lab-ctrl-btn" disabled={idx === 0} onClick={() => { setPlaying(false); setIdx((i) => Math.max(0, i - 1)); }}>
          <SkipBack size={14} /> 上一步
        </button>
        <button type="button" className="lab-ctrl-btn is-accent" disabled={idx >= steps.length - 1} onClick={() => { setPlaying(false); setIdx((i) => Math.min(steps.length - 1, i + 1)); }}>
          下一步 <SkipForward size={14} />
        </button>
        <button type="button" className="lab-ctrl-btn" onClick={() => { setPlaying(false); setIdx(0); }}>
          <RotateCcw size={14} /> 重置
        </button>
        <span className="tag-pill mono-num">阶段 {idx + 1}/{steps.length}</span>
      </div>

      <div className="lab-canvas">
        <svg viewBox="0 0 640 222" className="lab-svg" role="img" aria-label="Socket 客户端与服务端交互状态图">
          <defs>
            <marker id="ts-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)" />
            </marker>
          </defs>

          {/* Client Box */}
          <rect x="22" y="28" width="186" height="106" rx="10" fill="var(--bg)" stroke="var(--line-strong)" strokeWidth="1.6" />
          <text x="115" y="54" textAnchor="middle" fontSize="14" fontWeight="500" fill="var(--ink)">Client (上位机发送端)</text>
          <text x="115" y="84" textAnchor="middle" fontSize="12" fontFamily="var(--mono)" fill="var(--accent)" data-lab-object="client-state" {...statusLabel(step.clientState)}>{step.clientState}</text>
          <text x="115" y="110" textAnchor="middle" fontSize="11.5" fontFamily="var(--mono)" fill="var(--muted)">
            {proto === 'tcp' ? 'HANDLE: sclient' : 'HANDLE: s (无连接)'}
          </text>

          {/* Server Box */}
          <rect x="432" y="28" width="186" height="106" rx="10" fill="var(--bg)" stroke="var(--accent)" strokeWidth="1.6" />
          <text x="525" y="54" textAnchor="middle" fontSize="14" fontWeight="500" fill="var(--ink)">Server (Port 8888)</text>
          <text x="525" y="84" textAnchor="middle" fontSize="11.5" fontFamily="var(--mono)" fill="var(--accent)" data-lab-object="server-state" {...statusLabel(step.serverState)}>{step.serverState}</text>
          <text x="525" y="110" textAnchor="middle" fontSize="10.5" fontFamily="var(--mono)" fill="var(--muted)">
            {proto === 'tcp' ? 'slisten → accept → sClient' : 'recvfrom / sendto'}
          </text>

          {/* Packet Arrow */}
          <text x="320" y="62" textAnchor="middle" fontSize="12.5" fontFamily="var(--mono)" fontWeight="500" fill="var(--accent)">
            {step.packetLabel}
          </text>
          {step.direction === 'c2s' && (
            <path data-lab-link d="M 212 84 L 424 84" fill="none" stroke="var(--accent)" strokeWidth="2.4" markerEnd="url(#ts-arrow)" />
          )}
          {step.direction === 's2c' && (
            <path data-lab-link d="M 424 84 L 212 84" fill="none" stroke="var(--accent)" strokeWidth="2.4" markerEnd="url(#ts-arrow)" />
          )}
          {step.direction === 'both' && (
            <>
              <path data-lab-link d="M 212 78 L 424 78" fill="none" stroke="var(--accent)" strokeWidth="2" markerEnd="url(#ts-arrow)" />
              <path data-lab-link d="M 424 96 L 212 96" fill="none" stroke="var(--success)" strokeWidth="2" markerEnd="url(#ts-arrow)" />
            </>
          )}

          {step.direction !== 'none' && (step.direction === 'both' ? ['c2s', 's2c'] : [step.direction]).map((direction) => {
            const outgoing = direction === 'c2s';
            const y = step.direction === 'both' ? (outgoing ? 78 : 102) : 84;
            const label = outgoing || step.direction !== 'both' ? protocolLabel : 'ACK';
            return (
              <LabFlight key={direction} route={`M ${outgoing ? 242 : 398} ${y} L ${outgoing ? 398 : 242} ${y}`} animationKey={`${proto}:${idx}`}>
                <rect x="-29" y="-10" width="58" height="20" rx="9" fill={outgoing ? 'var(--accent-fill)' : 'var(--success)'} />
                <text y="4" textAnchor="middle" fontSize="10" fontFamily="var(--mono)" fill={outgoing ? 'var(--on-accent)' : 'var(--semantic-ink)'}>{label}</text>
              </LabFlight>
            );
          })}
          <rect x="22" y="148" width="596" height="62" rx="8" fill="var(--bg)" stroke="var(--line)" />
          <text x="36" y="165" fontSize="11" fontFamily="var(--mono)" fill="var(--ink)">
            {sequence.map((line, lineIndex) => (
              <tspan key={lineIndex} x="36" dy={lineIndex ? 16 : 0} textLength={estimateDisplayWidth(line) > 80 ? 568 : undefined} lengthAdjust="spacingAndGlyphs">{line}</tspan>
            ))}
          </text>
        </svg>
      </div>

      <div className="lab-caption">
        <strong>{step.title}</strong>：{step.desc}
      </div>
    </div>
  );
}
