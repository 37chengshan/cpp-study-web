import type { SupabaseClient } from '@supabase/supabase-js';
import { parseProgressState } from '../engine/progress';
import type { CloudSyncStatus, StudyProgressState } from '../types';

export const SYNC_PASSPHRASE_KEY = 'cpp-study-web:sync-passphrase';
export const SYNC_KEY_STORAGE_KEY = 'cpp-study-web:sync-key';

export function isDerivedSyncKey(value: string): boolean {
  return /^[0-9a-f]{64}$/i.test(value.trim());
}

function readConfiguration() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !key || /YOUR_(?:PROJECT_ID|SUPABASE_ANON_KEY)/i.test(url + key)) return null;

  try {
    const protocol = new URL(url).protocol;
    return protocol === 'https:' || protocol === 'http:' ? { url, key } : null;
  } catch {
    return null;
  }
}

let clientPromise: Promise<SupabaseClient> | undefined;

function getClient(): Promise<SupabaseClient> {
  const config = readConfiguration();
  if (!config) return Promise.reject(new Error('尚未配置云同步'));
  clientPromise ??= import('@supabase/supabase-js')
    .then(({ createClient }) => createClient(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }))
    .catch((error: unknown) => {
      clientPromise = undefined;
      throw error;
    });
  return clientPromise;
}

export function getInitialSyncStatus(): CloudSyncStatus {
  const configured = readConfiguration() !== null;
  return { configured, connected: false, state: configured ? 'disconnected' : 'unconfigured' };
}

export async function deriveSyncKey(passphrase: string): Promise<string> {
  const trimmed = passphrase.trim();
  if (!trimmed) throw new Error('请输入个人同步口令');
  const input = 'cpp-study-web::sync-v1::' + trimmed;

  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  if (import.meta.env.SSR || import.meta.env.MODE === 'test') {
    const moduleName = 'node:crypto';
    const { createHash } = await import(/* @vite-ignore */ moduleName);
    return createHash('sha256').update(input, 'utf8').digest('hex');
  }
  throw new Error('当前环境无法派生同步密钥，请通过 HTTPS 打开网站后重试');
}

export async function pullProgress(
  syncKey: string, signal: AbortSignal,
): Promise<{ state: StudyProgressState; updatedAt: string } | null> {
  const client = await getClient();
  const { data, error } = await client.rpc('get_study_sync_record', { p_sync_key: syncKey }).abortSignal(signal);
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('远程进度格式无效');
  if (data.length === 0) return null;
  const { payload, updated_at } = data[0];
  if (typeof updated_at !== 'string' || !Number.isFinite(Date.parse(updated_at))) {
    throw new Error('远程同步版本无效');
  }
  return { state: parseProgressState(payload), updatedAt: updated_at };
}

export async function pushProgress(
  syncKey: string, state: StudyProgressState, expectedUpdatedAt: string | null, signal: AbortSignal,
): Promise<boolean> {
  const client = await getClient();
  const { error } = await client.rpc('upsert_study_sync_record', {
    p_sync_key: syncKey, p_payload: { ...state, _syncExpectedUpdatedAt: expectedUpdatedAt },
  }).abortSignal(signal);
  if (error?.code === '40001') return false;
  if (error) throw error;
  return true;
}
