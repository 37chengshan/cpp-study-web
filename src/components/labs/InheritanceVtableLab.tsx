import { LabFlight, useLabMotion } from './LabMotion';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { useState } from 'react';
import { SkipBack, SkipForward, RotateCcw } from 'lucide-react';

type LabTab = 'timeline' | 'vtable';
type SensorKind = 'TempSensor' | 'HumiditySensor' | 'PM25Sensor';

const TIMELINE_STEPS = [
  { stage: 'point-ctor', label: '1. 基类 Point(x, y) 构造', desc: '创建 Cylinder 对象时从继承树最顶端 Point 底座开始初始化坐标。' },
  { stage: 'circle-ctor', label: '2. 中间类 Circle(r) 构造', desc: '接着初始化 Circle 层的 radius，Point 部分已经就绪可用。' },
  { stage: 'cyl-ctor', label: '3. 派生类 Cylinder(h) 构造', desc: '最后执行最外层 Cylinder 构造函数体设置 height，完整对象诞生！' },
  { stage: 'cyl-dtor', label: '4. 派生类 ~Cylinder() 析构', desc: '离开作用域触发析构，严格按栈逆序从最外层 Cylinder 开始拆除。' },
  { stage: 'circle-dtor', label: '5. 中间类 ~Circle() 析构', desc: '紧接着销毁 Circle 层资源。' },
  { stage: 'point-dtor', label: '6. 基类 ~Point() 析构', desc: '最后拆除基类 Point 底座，三层构造函数与析构函数镜像闭合。' },
];

const SENSOR_PROFILES: Record<SensorKind, { vtableLabel: string; addr: string; implText: string; alarmText: string }> = {
  TempSensor: {
    vtableLabel: 'TempSensor_vtable',
    addr: '0x0040A100',
    implText: '[TEMP] T01 当前值: 39.2℃',
    alarmText: '高温告警!',
  },
  HumiditySensor: {
    vtableLabel: 'HumiditySensor_vtable',
    addr: '0x0040B240',
    implText: '[HUMI] H02 当前值: 18.0%',
    alarmText: '低湿告警!',
  },
  PM25Sensor: {
    vtableLabel: 'PM25Sensor_vtable',
    addr: '0x0040C380',
    implText: '[PM2.5] P03 当前值: 92 μg/m³',
    alarmText: '超限告警!',
  },
};

export function InheritanceVtableLab() {
  const [tab, setTab] = useState<LabTab>('vtable');
  const [tIdx, setTIdx] = useState(2);

  const [sensorKind, setSensorKind] = useState<SensorKind>('PM25Sensor');
  const [virtualOn, setVirtualOn] = useState(true);

  const activePoint = tIdx >= 0 && tIdx < 5;
  const activeCircle = tIdx >= 1 && tIdx < 4;
  const activeCyl = tIdx >= 2 && tIdx < 3;
  const profile = SENSOR_PROFILES[sensorKind];

  const motion = useLabMotion(`${tab}:${sensorKind}:${virtualOn}:${tIdx}`);

  return (
    <div className="lab-frame" ref={motion}>
      <div className="lab-header">
        <div>
          <h3 className="lab-title">继承构造时间轴 & vptr/vtable 多态动态派发实验室</h3>
          <p className="lab-subtitle">覆盖第 7~8 章三层构造析构对称顺序，以及 virtual 开关对基类指针调用的决定性影响</p>
        </div>
        <SegmentedTabs style={{ marginBottom: 0 }}>
          <button type="button" className={`lab-tab-btn ${tab === 'vtable' ? 'is-active' : ''}`} onClick={() => setTab('vtable')}>
            1. vptr / vtable 动态派发
          </button>
          <button type="button" className={`lab-tab-btn ${tab === 'timeline' ? 'is-active' : ''}`} onClick={() => setTab('timeline')}>
            2. Point→Circle→Cylinder 构造析构
          </button>
        </SegmentedTabs>
      </div>

      {tab === 'vtable' ? (
        <>
          <div className="lab-controls">
            <div className="lab-param-group">
              <span>Sensor* p 实际指向对象：</span>
              <select value={sensorKind} onChange={(e) => setSensorKind(e.target.value as SensorKind)}>
                <option value="TempSensor">new TempSensor(...)</option>
                <option value="HumiditySensor">new HumiditySensor(...)</option>
                <option value="PM25Sensor">new PM25Sensor(...)</option>
              </select>
            </div>
            <button
              type="button"
              className={`lab-ctrl-btn ${virtualOn ? 'is-accent' : ''}`}
              onClick={() => setVirtualOn((v) => !v)}
            >
              基类 showInfo/isAlarm: {virtualOn ? 'virtual 开启 (动态联编)' : '无 virtual (静态联编)'}
            </button>
          </div>

          <div className="lab-canvas">
            <svg viewBox="0 0 640 235" className="lab-svg" role="img" aria-label="虚指针与虚函数表多态跳转图">
              <defs>
                <marker id="iv-arrow-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)" />
                </marker>
                <marker id="iv-arrow-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--muted)" />
                </marker>
              </defs>

              {/* Base pointer p */}
              <rect x="20" y="76" width="144" height="72" rx="10" fill="var(--bg)" stroke="var(--ink)" strokeWidth="1.6" />
              <text x="34" y="100" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">基类指针 (静态类型)</text>
              <text x="34" y="128" fontSize="14.5" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">Sensor* p</text>

              {/* Concrete Derived Object */}
              <rect x="208" y="42" width="176" height="148" rx="10" fill="var(--bg)" stroke="var(--accent)" strokeWidth="1.7" />
              <text x="222" y="66" fontSize="12.5" fontFamily="var(--mono)" fontWeight="500" fill="var(--accent)">
                堆对象 ({sensorKind})
              </text>
              <rect x="220" y="80" width="152" height="44" rx="6" fill={virtualOn ? 'var(--accent-tint)' : 'var(--card)'} stroke={virtualOn ? 'var(--accent)' : 'var(--line)'} />
              <text x="230" y="106" fontSize="12.5" fontFamily="var(--mono)" fill="var(--ink)">
                {virtualOn ? 'vptr → 虚函数表' : '(无虚表指针 vptr)'}
              </text>
              <rect x="220" y="134" width="152" height="42" rx="6" fill="var(--card)" stroke="var(--line)" />
              <text x="230" y="160" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">
                id, range, curValue
              </text>

              {/* vtable / Target method */}
              <rect data-lab-object="dispatch-target"
                x="414"
                y="42"
                width="214"
                height="148"
                rx="10"
                fill={virtualOn ? 'var(--success-bg)' : 'var(--danger-bg)'}
                stroke={virtualOn ? 'var(--success)' : 'var(--danger)'}
                strokeWidth="1.6"
              />
              <text x="426" y="66" fontSize="12.5" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
                {virtualOn ? profile.vtableLabel : '编译期静态绑定 (Base)'}
              </text>
              <text x="426" y="100" fontSize="12.5" fontFamily="var(--mono)" fill="var(--ink)">
                {virtualOn ? `[0] ${sensorKind}::showInfo` : `[死绑] Sensor::showInfo`}
              </text>
              <text x="426" y="124" fontSize="12.5" fontFamily="var(--mono)" fill="var(--muted)">
                {virtualOn ? `入口: ${profile.addr}` : '忽略实际子类对象!'}
              </text>
              <text x="426" y="158" fontSize="12.5" fontFamily="var(--mono)" fill={virtualOn ? 'var(--success)' : 'var(--danger)'}>
                {virtualOn ? `→ ${profile.alarmText}` : '→ 仅输出基类默认'}
              </text>

              <path data-lab-link d="M 164 112 L 202 112" fill="none" stroke="var(--accent)" strokeWidth="2.2" markerEnd="url(#iv-arrow-accent)" />
              {virtualOn ? (
                <path data-lab-link d="M 372 102 L 409 102" fill="none" stroke="var(--accent)" strokeWidth="2.2" markerEnd="url(#iv-arrow-accent)" />
              ) : (
                <path data-lab-link d="M 164 90 C 260 12, 370 12, 409 88" fill="none" stroke="var(--muted)" strokeWidth="2" strokeDasharray="5 4" markerEnd="url(#iv-arrow-muted)" />
              )}
              {virtualOn && (
                <LabFlight route="M 160 112 L 202 112 Q 224 102 243 102 L 415 102 L 456 102 Q 466 102 468 117 L 468 154" animationKey={sensorKind}>
                  <circle r="5" fill="var(--accent)" stroke="var(--surface-paper)" strokeWidth="2" />
                </LabFlight>
              )}
            </svg>
          </div>

          <div className={`lab-caption ${virtualOn ? 'is-ok' : 'is-err'}`}>
            {virtualOn
              ? `动态联编生效：p->showInfo() 经对象内部的 vptr 查找 ${profile.vtableLabel}，输出「${profile.implText} · ${profile.alarmText}」。新增设备无需修改 inspectAll()。`
              : `静态联编陷阱：因基类函数未加 virtual，编译期直接按 p 的静态类型 Sensor* 锁死调用基类版本，完全无视实际指向的是 ${sensorKind}！`}
          </div>
        </>
      ) : (
        <>
          <div className="lab-controls">
            <button type="button" className="lab-ctrl-btn" disabled={tIdx === 0} onClick={() => setTIdx((i) => Math.max(0, i - 1))}>
              <SkipBack size={14} /> 上一步
            </button>
            <button type="button" className="lab-ctrl-btn is-accent" disabled={tIdx >= TIMELINE_STEPS.length - 1} onClick={() => setTIdx((i) => Math.min(TIMELINE_STEPS.length - 1, i + 1))}>
              下一步 <SkipForward size={14} />
            </button>
            <button type="button" className="lab-ctrl-btn" onClick={() => setTIdx(0)}>
              <RotateCcw size={14} /> 回到构造起点
            </button>
          </div>

          <div className="lab-canvas">
            <svg viewBox="0 0 640 215" className="lab-svg" role="img" aria-label="三层继承构造析构嵌套图">
              {/* Outer Cylinder */}
              <rect
                x="44"
                y="22"
                width="310"
                height="168"
                rx="14"
                opacity={activeCyl ? 1 : 0.25}
                fill={tIdx === 2 || tIdx === 3 ? 'var(--accent-tint)' : 'var(--bg)'}
                stroke={activeCyl ? 'var(--accent)' : 'var(--line)'}
                strokeWidth="1.8"
              />
              <text x="60" y="46" fontSize="13" fontFamily="var(--mono)" fill="var(--ink)">Cylinder (height)</text>

              {/* Middle Circle */}
              <rect
                x="68"
                y="58"
                width="262"
                height="116"
                rx="11"
                opacity={activeCircle ? 1 : 0.25}
                fill={tIdx === 1 || tIdx === 4 ? 'var(--accent-tint)' : 'var(--bg-elevated)'}
                stroke={activeCircle ? 'var(--accent)' : 'var(--line-strong)'}
                strokeWidth="1.6"
              />
              <text x="84" y="82" fontSize="13" fontFamily="var(--mono)" fill="var(--ink)">Circle (radius)</text>

              {/* Inner Point */}
              <rect
                x="94"
                y="96"
                width="210"
                height="62"
                rx="8"
                opacity={activePoint ? 1 : 0.25}
                fill={tIdx === 0 || tIdx === 5 ? 'var(--accent-tint)' : 'var(--card)'}
                stroke={activePoint ? 'var(--accent)' : 'var(--ink)'}
                strokeWidth="1.6"
              />
              <text x="112" y="132" fontSize="13.5" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">Point (x, y) 基类底座</text>

              {/* Timeline list */}
              {TIMELINE_STEPS.map((st, idx) => (
                <g key={st.stage} style={{ cursor: 'pointer' }} onClick={() => setTIdx(idx)}>
                  <circle cx="394" cy={34 + idx * 30} r="6" fill={idx === tIdx ? 'var(--accent)' : idx < tIdx ? 'var(--success)' : 'var(--line-strong)'} />
                  <text
                    x="410"
                    y={38 + idx * 30}
                    fontSize="12.5"
                    fontWeight={idx === tIdx ? '500' : '400'}
                    fill={idx === tIdx ? 'var(--accent)' : 'var(--ink)'}
                  >
                    {st.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="lab-caption">
            <strong>{TIMELINE_STEPS[tIdx].label}</strong>：{TIMELINE_STEPS[tIdx].desc}
          </div>
        </>
      )}
    </div>
  );
}
