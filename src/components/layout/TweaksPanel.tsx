import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Lock, SlidersHorizontal, X } from 'lucide-react';
import { PET_LABELS } from '../../pets/sprites';
import type { ThemeMode } from '../../types';
import {
  getUnlockedPetBadges,
  PET_BADGE_META,
  resolveEffectivePetBadge,
} from '../../utils/petCompanion';
import { playSound } from '../../utils/sound';
import {
  applyTweaks,
  loadTweaks,
  TWEAKS_EVENT,
  TWEAKS_OPEN_EVENT,
  type AccentId,
  type ParticleDensity,
  type PetKind,
  type TweaksState,
} from '../../utils/tweaks';
import { PetMiniIcon } from '../pets/PetMiniIcon';

interface TweaksPanelProps {
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  completedSectionIds?: readonly string[];
}

const ACCENT_OPTIONS: Array<{ id: AccentId; label: string; className: string }> = [
  { id: 'vermilion', label: '朱红', className: 'is-vermilion' },
  { id: 'indigo', label: '靛青', className: 'is-indigo' },
  { id: 'pine', label: '松绿', className: 'is-pine' },
  { id: 'amber', label: '琥珀', className: 'is-amber' },
];
const PET_OPTIONS: PetKind[] = ['off', 'crab', 'cat', 'dragon', 'whale'];

export function TweaksPanel({
  theme,
  onSetTheme,
  completedSectionIds = [],
}: TweaksPanelProps) {
  const [open, setOpen] = useState(false);
  const [tweaks, setTweaks] = useState(loadTweaks);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const unlockedBadges = getUnlockedPetBadges(completedSectionIds);
  const effectiveBadge = resolveEffectivePetBadge(tweaks.petBadge, unlockedBadges);

  useLayoutEffect(() => {
    const onTweaks = (event: Event) => setTweaks((event as CustomEvent<TweaksState>).detail);
    window.addEventListener(TWEAKS_EVENT, onTweaks);
    return () => window.removeEventListener(TWEAKS_EVENT, onTweaks);
  }, []);

  useLayoutEffect(() => {
    window.dispatchEvent(new CustomEvent(TWEAKS_OPEN_EVENT, { detail: { open } }));
  }, [open]);

  const closePanel = useCallback((restoreFocus: boolean) => {
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePanel(true);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Element && target.closest('[data-pixel-pet-entity="true"]')) return;
      if (target instanceof Node && containerRef.current && !containerRef.current.contains(target)) {
        closePanel(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, closePanel]);

  const updateTweaks = (patch: Partial<TweaksState>) => {
    applyTweaks({ ...tweaks, ...patch });
  };

  return (
    <div className="tweaks-dock" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`tweaks-trigger ${open ? 'is-active' : ''}`}
        aria-expanded={open}
        aria-controls="tweaks-drawer"
        aria-label="外观与动效设置"
        title="外观与动效设置"
        onClick={() => (open ? closePanel(true) : setOpen(true))}
      >
        <SlidersHorizontal size={14} />
        <span className="mono-num">Tweaks</span>
      </button>

      <div
        id="tweaks-drawer"
        className={`tweaks-drawer ${open ? 'is-open' : ''}`}
        role="region"
        aria-label="外观与动效实时调节"
        aria-hidden={!open}
        hidden={!open}
      >
        <div className="tweaks-head">
          <span className="mono-num">TWEAKS · 实时</span>
          <button
            type="button"
            className="tweaks-close-btn"
            aria-label="关闭外观面板"
            onClick={() => closePanel(true)}
          >
            <X size={14} />
          </button>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">主色</span>
          <div className="tweaks-swatches" role="group" aria-label="主色调切换">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`tweaks-swatch ${opt.className}`}
                title={opt.label}
                aria-label={`主色：${opt.label}`}
                aria-pressed={tweaks.accent === opt.id}
                onClick={() => updateTweaks({ accent: opt.id })}
              />
            ))}
          </div>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">主题</span>
          <div className="tweaks-seg" role="group" aria-label="浅色深色切换">
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={theme === 'light'}
              onClick={() => onSetTheme('light')}
            >
              浅
            </button>
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={theme === 'dark'}
              onClick={() => onSetTheme('dark')}
            >
              深
            </button>
          </div>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">动效</span>
          <div className="tweaks-seg" role="group" aria-label="全局动效开关">
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={tweaks.motion === 'on'}
              onClick={() => updateTweaks({ motion: 'on' })}
            >
              开
            </button>
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={tweaks.motion === 'off'}
              onClick={() => updateTweaks({ motion: 'off' })}
            >
              关
            </button>
          </div>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">声音</span>
          <div className="tweaks-seg" role="group" aria-label="微音效开关">
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={tweaks.sound === 'on'}
              onClick={() => {
                updateTweaks({ sound: 'on' });
                playSound('enable');
              }}
            >
              开
            </button>
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={tweaks.sound === 'off'}
              onClick={() => updateTweaks({ sound: 'off' })}
            >
              关
            </button>
          </div>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">粒子</span>
          <div className="tweaks-seg" role="group" aria-label="首页粒子密度">
            {(
              [
                [0.7, '疏'],
                [1, '中'],
                [1.4, '密'],
              ] as Array<[ParticleDensity, string]>
            ).map(([val, label]) => (
              <button
                key={label}
                type="button"
                className="tweaks-seg-btn"
                aria-pressed={tweaks.density === val}
                onClick={() => updateTweaks({ density: val })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">桌宠</span>
          <div className="tweaks-pets" role="group" aria-label="桌宠切换">
            {PET_OPTIONS.map((kind) => (
              <button
                key={kind}
                type="button"
                className={`tweaks-pet-btn ${kind === 'off' ? 'is-off' : 'is-sprite'}`}
                title={PET_LABELS[kind]}
                aria-label={PET_LABELS[kind]}
                aria-pressed={tweaks.pet === kind}
                onClick={() => updateTweaks({ pet: kind })}
              >
                {kind === 'off' ? <X size={12} strokeWidth={1.5} aria-hidden="true" /> : <PetMiniIcon kind={kind} />}
              </button>
            ))}
          </div>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">徽章</span>
          <div className="tweaks-badges" role="group" aria-label="桌宠成长徽章">
            <button
              type="button"
              className="tweaks-badge-btn"
              aria-pressed={effectiveBadge === 'none'}
              onClick={() => {
                updateTweaks({ petBadge: 'none' });
                playSound('check');
              }}
            >
              无
            </button>
            {PET_BADGE_META.map((badge) => {
              const isUnlocked = unlockedBadges.has(badge.id);
              return (
                <button
                  key={badge.id}
                  type="button"
                  className={`tweaks-badge-btn ${isUnlocked ? '' : 'is-locked'}`}
                  disabled={!isUnlocked}
                  title={isUnlocked ? badge.label : badge.unlockHint}
                  aria-label={isUnlocked ? `${badge.label}徽章` : `${badge.label}（${badge.unlockHint}）`}
                  aria-pressed={effectiveBadge === badge.id}
                  onClick={() => {
                    updateTweaks({ petBadge: badge.id });
                    playSound('check');
                  }}
                >
                  {!isUnlocked && <Lock size={10} strokeWidth={1.7} aria-hidden="true" />}
                  <span>{badge.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
