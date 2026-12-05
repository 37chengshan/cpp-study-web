import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent, type MutableRefObject } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  Eye,
  EyeOff,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CloudSyncStatus } from '../../types';
import { useAnimatedModal } from './useAnimatedModal';

export interface CloudSyncDraft {
  importText: string;
  showPasteBox: boolean;
}

interface CloudSyncModalProps {
  open: boolean;
  onClose: () => void;
  onExited: () => void;
  draft: MutableRefObject<CloudSyncDraft>;
  syncStatus: CloudSyncStatus;
  passphraseSet: boolean;
  passphrase: string;
  onPassphraseChange: (value: string) => void;
  onConnect: (passphrase: string) => Promise<{ ok: boolean; message: string }>;
  onDisconnect: () => void;
  onSyncNow: () => Promise<{ ok: boolean; message: string }>;
  onExportJson: () => string;
  onImportJson: (raw: string) => { ok: true } | { ok: false; error: string };
  onResetProgress: () => void;
}

export function CloudSyncModal({
  open,
  onClose,
  onExited,
  draft,
  syncStatus,
  passphraseSet,
  passphrase,
  onPassphraseChange,
  onConnect,
  onDisconnect,
  onSyncNow,
  onExportJson,
  onImportJson,
  onResetProgress,
}: CloudSyncModalProps) {
  const [showPass, setShowPass] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [importText, setImportText] = useState(draft.current.importText);
  const [showPasteBox, setShowPasteBox] = useState(draft.current.showPasteBox);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [confirmReset, setConfirmReset] = useState(false);
  const mounted = useRef(false);
  const backupFileRef = useRef<HTMLInputElement>(null);
  const { rendered, dialogProps, panelRef } = useAnimatedModal(open, onClose);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    draft.current = { importText, showPasteBox };
  }, [draft, importText, showPasteBox]);

  useEffect(() => {
    if (!rendered && !busy) onExited();
  }, [rendered, busy, onExited]);

  useEffect(() => {
    if (!open) return;
    setSyncMsg(null);
    setBackupMsg(null);
    setConfirmReset(false);
    setShowPass(false);
  }, [open]);

  if (!rendered) return null;

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    const submitted = passphrase.trim();
    if (submitted.length < 6) {
      setSyncMsg({ ok: false, text: '同步口令建议至少 6 个字符，便于安全区分。' });
      return;
    }
    await runSync(() => onConnect(submitted));
  };

  const runSync = async (operation: CloudSyncModalProps['onSyncNow']) => {
    setBusy(true);
    try {
      const result = await operation();
      if (mounted.current) setSyncMsg({ ok: result.ok, text: result.message });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const handleExportDownload = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const today = new Date().toISOString().slice(0, 10);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `cpp-study-backup-${today}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setBackupMsg({
      ok: true,
      text: `已导出本地备份文件 cpp-study-backup-${today}.json。`,
    });
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const res = onImportJson(content);
      setBackupMsg(
        res.ok
          ? { ok: true, text: `已从 ${file.name} 合并恢复学习进度，保留本地已有记录。` }
          : { ok: false, text: res.error }
      );
    } catch {
      setBackupMsg({ ok: false, text: '读取所选文件失败，请确认是有效的 UTF-8 JSON。' });
    } finally {
      e.target.value = '';
    }
  };

  const handleImportPaste = () => {
    const res = onImportJson(importText);
    if (res.ok) {
      setBackupMsg({ ok: true, text: '已合并恢复粘贴的 JSON 备份，保留本地已有记录。' });
      setImportText('');
      setShowPasteBox(false);
    } else {
      setBackupMsg({ ok: false, text: res.error });
    }
  };

  return (
    <dialog
      className="modal-backdrop"
      aria-label="云端同步与本地备份"
      {...dialogProps}
    >
      <div ref={panelRef} className="modal-panel">
        <div className="modal-header">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            {syncStatus.configured ? (
              <Cloud size={18} style={{ color: 'var(--accent)' }} />
            ) : (
              <CloudOff size={18} style={{ color: 'var(--muted)' }} />
            )}
            <h2 style={{ fontSize: 20 }}>进度持久化与多设备同步</h2>
          </div>
          <button
            data-modal-initial-focus
            type="button"
            className="btn-ghost"
            style={{ minHeight: 32, padding: '4px 10px' }}
            onClick={onClose}
            aria-label="关闭同步弹窗"
          >
            <X size={16} />
          </button>
        </div>

        {/* Section 1: Supabase Cloud Sync */}
        <section className="sync-section-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 8,
            }}
          >
            <h3 style={{ fontSize: 17 }}>Supabase 个人口令云同步</h3>
            <span
              className={`tag-pill ${
                syncStatus.state === 'synced'
                  ? 'is-success'
                  : syncStatus.state === 'error'
                    ? 'is-danger'
                    : ''
              }`}
            >
              {!syncStatus.configured
                ? '本地模式'
                : syncStatus.connected
                  ? '已连接云端'
                  : '待输入口令'}
            </span>
          </div>

          {!syncStatus.configured ? (
            <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: 0, lineHeight: 1.65 }}>
              当前未配置 <code>VITE_SUPABASE_URL</code> 与{' '}
              <code>VITE_SUPABASE_ANON_KEY</code>，网页已自动运行在零报错本地存储模式（所有章节打卡、草稿、错题本与模拟卷记录均保存在浏览器{' '}
              <code>localStorage</code>）。若需跨手机/平板同步，请按仓库{' '}
              <code>supabase/schema.sql</code> 建表并在部署平台填入这两个环境变量。
            </p>
          ) : syncStatus.connected || passphraseSet ? (
            <div>
              <p style={{ fontSize: 13.5, color: 'var(--muted)', marginBottom: 10 }}>
                已启用口令哈希云同步（免注册账号）。
                {syncStatus.lastSyncedAt &&
                  ` 最近同步：${new Date(syncStatus.lastSyncedAt).toLocaleString('zh-CN')}`}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}
                  disabled={busy}
                  onClick={() => runSync(onSyncNow)}
                >
                  <RefreshCw size={14} /> {busy ? '同步中...' : '立即双向同步'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}
                  onClick={() => {
                    onDisconnect();
                    setSyncMsg({ ok: true, text: '已断开云端自动同步，本地进度保留不变。' });
                  }}
                >
                  断开 / 更换口令
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConnect}>
              <p style={{ fontSize: 13.5, color: 'var(--muted)', marginBottom: 10 }}>
                免注册账号：输入你的专属同步口令（经 SHA-256 派生成云端键），在电脑和 iPad 上填同一口令即可合并学习进度。
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: '1 1 220px' }}>
                  <input
                    aria-label="个人云同步口令"
                    type={showPass ? 'text' : 'password'}
                    className="text-input"
                    style={{ width: '100%', paddingRight: 36 }}
                    value={passphrase}
                    placeholder="输入 6 位以上同步口令"
                    onChange={(e) => onPassphraseChange(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{
                      position: 'absolute',
                      right: 4,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      minHeight: 28,
                      padding: '2px 6px',
                    }}
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? '隐藏口令' : '显示口令'}
                  >
                    {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ minHeight: 38, padding: '7px 16px', fontSize: 13.5 }}
                  disabled={busy}
                >
                  {busy ? '连接中...' : '连接并同步'}
                </button>
              </div>
            </form>
          )}

          {syncMsg && (
            <div className={`feedback-banner ${syncMsg.ok ? 'is-success' : 'is-error'}`}>
              {syncMsg.text}
            </div>
          )}
        </section>

        {/* Section 2: Local JSON Backup */}
        <section className="sync-section-card">
          <h3 style={{ fontSize: 17, marginBottom: 6 }}>本地 JSON 备份与迁移</h3>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', marginBottom: 12 }}>
            考前清理浏览器缓存或更换设备前，可随时导出整套复习档案或导入合并。
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}
              onClick={handleExportDownload}
            >
              <Download size={14} /> 导出 JSON 备份
            </button>

            <button
              type="button"
              className="btn-secondary"
              style={{ minHeight: 36, padding: '7px 14px', fontSize: 13.5 }}
              onClick={() => backupFileRef.current?.click()}
            >
              <Upload size={14} /> 从文件导入
            </button>
            <input
              ref={backupFileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              hidden
            />

            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 36, padding: '7px 12px', fontSize: 13.5 }}
              onClick={() => setShowPasteBox((v) => !v)}
            >
              {showPasteBox ? '收起文本导入' : '粘贴 JSON 导入'}
            </button>
          </div>

          {showPasteBox && (
            <div style={{ marginTop: 12 }}>
              <textarea
                className="code-draft-area"
                aria-label="备份 JSON 文本"
                style={{ minHeight: 110 }}
                value={importText}
                placeholder='在此粘贴备份 JSON 文本（{"schema":"cpp-study-web-backup",...}）'
                onChange={(e) => setImportText(e.target.value)}
              />
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ minHeight: 34, padding: '6px 14px', fontSize: 13 }}
                  onClick={handleImportPaste}
                >
                  确认导入并合并
                </button>
              </div>
            </div>
          )}

          {backupMsg && (
            <div className={`feedback-banner ${backupMsg.ok ? 'is-success' : 'is-error'}`}>
              {backupMsg.text}
            </div>
          )}
        </section>

        {/* Section 3: Reset */}
        <section className="sync-section-card" style={{ marginBottom: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h3 style={{ fontSize: 16 }}>重置全部本地进度</h3>
              <p style={{ fontSize: 13, color: 'var(--muted)', margin: '2px 0 0' }}>
                清空已勾选小节、错题本、草稿与模拟卷记录（不影响导出的 JSON 文件）。
              </p>
              {syncStatus.connected && (
                <p style={{ fontSize: 12.5, color: 'var(--warn)', margin: '4px 0 0' }}>
                  提示：云端同步按集合并集保留已学记录；若需彻底清空云端合并恢复，请先点击上方“断开 / 更换口令”。
                </p>
              )}
            </div>

            {!confirmReset ? (
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 34, padding: '6px 14px', fontSize: 13 }}
                onClick={() => setConfirmReset(true)}
              >
                <Trash2 size={14} /> 清空进度
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{
                    minHeight: 34,
                    padding: '6px 14px',
                    fontSize: 13,
                    backgroundColor: 'var(--danger)',
                    borderColor: 'var(--danger)',
                  }}
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    setBackupMsg({ ok: true, text: '已重置全部本地复习进度。' });
                  }}
                >
                  确认清空
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ minHeight: 34, padding: '6px 12px', fontSize: 13 }}
                  onClick={() => setConfirmReset(false)}
                >
                  取消
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </dialog>
  );
}
