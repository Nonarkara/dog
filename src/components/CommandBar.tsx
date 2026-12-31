import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Broom,
  CircleHelp,
  Footprints,
  HandHeart,
  Moon,
  Pill,
  Stethoscope,
  SlidersHorizontal,
  Utensils,
  Volleyball,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { DogProfile } from '../types/dog';
import type { PetState } from '../domain/types';
import type { Interaction } from '../domain/pet';
import { dailyLife } from '../domain/dailyLife';
import { sickCause } from '../domain/pet';
import { VitalsModal } from './VitalsModal';

export type CareAction = Interaction;

interface CommandBarProps {
  compactPreview?: boolean;
  labelsVisible: boolean;
  onToggleLabels: () => void;
  dog: DogProfile;
  petState: PetState;
  isInteracting: boolean;
  pendingAction: CareAction | null;
  onInteract: (action: CareAction) => void;
  onCommunicate: (cue: string) => void;
  onBed: () => void;
  onOpenVitals?: () => void;
}

/**
 * TAMAGOTCHI PHYSICAL AFFORDANCES:
 *
 * 5 fundamental care actions + Medicine (when sick) + Bed (sleep).
 * All actions are direct, 1-tap accessible, and never hidden behind an auto-selector.
 * When the pet has an urgent need (hunger, mess, low energy), that specific action
 * carries the Tamagotchi "Attention" call highlight.
 */
const BASE_ACTIONS = [
  { action: 'feed', label: 'Feed', icon: Utensils, key: '1' },
  { action: 'pet', label: 'Pet', icon: HandHeart, key: '2' },
  { action: 'play', label: 'Play', icon: Volleyball, key: '3' },
  { action: 'walk', label: 'Park walk', icon: Footprints, key: '4' },
  { action: 'groom', label: 'Clean', icon: Broom, key: '5' },
] satisfies { action: CareAction; label: string; icon: LucideIcon; key: string }[];

const GERUND: Record<CareAction, string> = {
  pet: 'Petting',
  feed: 'Feeding',
  groom: 'Cleaning',
  walk: 'Walking',
  play: 'Playing with',
  medicine: 'Giving medicine to',
  clean: 'Cleaning up after',
  settle: 'Watching',
  rewardCalm: 'Rewarding',
  scold: 'Correcting',
};

export const CommandBar: React.FC<CommandBarProps> = ({
  compactPreview = false,
  labelsVisible,
  onToggleLabels,
  dog,
  petState,
  isInteracting,
  pendingAction,
  onInteract,
  onBed,
  onOpenVitals,
}) => {
  const [showVitals, setShowVitals] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsToggle = useRef<HTMLButtonElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const collapsed = compactPreview && !toolsOpen;

  useEffect(() => {
    if (compactPreview && toolsOpen) tools.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [compactPreview, toolsOpen]);

  const closeTools = () => {
    setToolsOpen(false);
    toolsToggle.current?.focus();
  };
  const asleep = petState.sleep?.asleep ?? false;
  const isSick = petState.sick ?? false;
  const life = dailyLife(petState);
  const poops = (petState.poopCount ?? 0) + life.peeCount;
  const needsBed = !asleep && !isSick && petState.needs.energy < 25;
  const needsMedicine = isSick && sickCause(petState) !== 'mess';
  const needsWalk = life.bladder >= 70 || petState.call?.reason === 'tantrum';
  const urgent = {
    feed: !asleep && !isSick && petState.needs.hunger < 35,
    pet: !asleep && !isSick && petState.call?.reason === 'lonely',
    play: !asleep && !isSick && !needsBed && petState.call?.reason === 'bored',
    walk: !asleep && !isSick && needsWalk,
    groom: poops > 0 || (!asleep && !isSick && petState.needs.hygiene < 30),
  };

  const openVitals = useCallback(() => {
    if (onOpenVitals) onOpenVitals();
    else setShowVitals(true);
  }, [onOpenVitals]);

  // Keyboard shortcuts 1..5, 6 bed, M medicine, V vitals, ? labels
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (document.querySelector('dialog[open],.dog-chooser,.control-reference,[role="dialog"]')) return;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (isSick && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        onInteract('medicine');
        return;
      }
      if (e.key === '6') {
        if (!isInteracting) {
          e.preventDefault();
          onBed();
        }
        return;
      }
      if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        openVitals();
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        onToggleLabels();
        return;
      }

      const hit = BASE_ACTIONS.find((a) => a.key === e.key);
      if (!hit) return;
      e.preventDefault();
      if (hit.action === 'groom' && poops > 0) {
        onInteract('clean');
      } else {
        onInteract(hit.action);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onInteract, onBed, onToggleLabels, openVitals, isInteracting, isSick, poops]);

  return (
    <>
      {compactPreview && (
        <div className="care-tools-preview no-print">
          <button
            ref={toolsToggle}
            type="button"
            className="btn-quiet"
            aria-controls="care-command-tools"
            aria-expanded={toolsOpen}
            onClick={toolsOpen ? closeTools : () => setToolsOpen(true)}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            {toolsOpen ? 'Close care tools' : 'Care tools'}
          </button>
        </div>
      )}
      <div
        ref={tools}
        id="care-command-tools"
        hidden={collapsed}
        onKeyDown={event => {
          if (compactPreview && toolsOpen && event.key === 'Escape') {
            event.stopPropagation();
            closeTools();
          }
        }}
        className={`command-bar no-print icon-commands ${labelsVisible ? 'labels-visible' : ''}`}
        role="group"
        aria-label="Care controls"
      >
        <div className="flex items-center gap-1 shrink-0">
          {BASE_ACTIONS.map(({ action, label, icon: Icon, key }) => {
            const currentAction: CareAction = action === 'groom' && poops > 0 ? 'clean' : action;
            const currentLabel = action === 'groom' && poops > 0 ? `Clean (${poops})` : label;
            const CurrentIcon = action === 'groom' && poops > 0 ? Broom : Icon;
            const busy = isInteracting && pendingAction === currentAction;
            const isAttention = urgent[action];

            return (
              <button
                key={action}
                type="button"
                onClick={() => onInteract(currentAction)}
                disabled={isInteracting}
                aria-busy={busy || undefined}
                aria-label={busy ? `${GERUND[currentAction]} ${dog.name}` : `${currentLabel} ${dog.name}`}
                title={`${currentLabel} ${dog.name} (${key})${isAttention ? ' · Attention needed' : ''}`}
                className={[
                  'btn px-2 text-[11px] whitespace-nowrap min-w-[44px] min-h-[44px] h-[44px]',
                  busy ? 'btn-accent opacity-100' : 'btn-quiet border-hairline',
                  action === 'groom' && poops > 0
                    ? 'text-amber-400 border-amber-600/60'
                    : isAttention
                      ? 'border-amber-500/80 text-amber-300'
                      : '',
                ].join(' ')}
              >
                <CurrentIcon size={20} aria-hidden="true" />
                <span className="sr-only">{busy ? GERUND[currentAction] : currentLabel}</span>
                <span className="command-label" aria-hidden="true">{label}</span>
              </button>
            );
          })}

          {/* Medicine Emergency Action when Sick */}
          {isSick && (
            <button
              type="button"
              onClick={() => onInteract('medicine')}
              disabled={isInteracting}
              aria-label={`Meds: give ${dog.name} medicine`}
              title="Meds: give medicine (M)"
              className={`btn px-2.5 text-[11px] font-semibold whitespace-nowrap min-w-[44px] min-h-[44px] h-[44px] ${needsMedicine?'btn-accent':'btn-quiet border-hairline'}`}
            >
              <Pill size={20} aria-hidden="true" />
              <span className="command-label">Meds</span>
            </button>
          )}
        </div>

        {/* Clinical Vitals Inspection (Tamagotchi Status Screen / Button C) */}
        <button
          type="button"
          onClick={openVitals}
          className="btn btn-quiet border-hairline px-2 text-[11px] whitespace-nowrap shrink-0 min-w-[44px] min-h-[44px] h-[44px]"
          aria-label={`Inspect ${dog.name} game vitals`}
          title={`${dog.name} game vitals (V)`}
        >
          <Stethoscope size={20} aria-hidden="true" />
          <span className="command-label">Vitals</span>
        </button>

        {/* Bed control */}
        <button
          type="button"
          onClick={onBed}
          disabled={isInteracting}
          className={[
            'btn px-2 text-[11px] whitespace-nowrap shrink-0 min-w-[44px] min-h-[44px] h-[44px]',
            asleep ? 'btn-accent opacity-100' : 'btn-quiet border-hairline',
            needsBed ? 'border-amber-500/80 text-amber-300' : '',
          ].join(' ')}
          aria-label={`Bedtime and wake options for ${dog.name}`}
          title={asleep ? `${dog.name} is asleep · Bedtime options` : 'Bedtime and wake options (6)'}
        >
          <Moon size={20} aria-hidden="true" />
          <span className="command-label">Bed</span>
        </button>

        {/* Compact label reader: the phone has no hover and no `?` key. */}
        <button
          type="button"
          onClick={onToggleLabels}
          disabled={isInteracting}
          className={[
            'btn px-2 text-[11px] whitespace-nowrap shrink-0 min-w-[44px] min-h-[44px] h-[44px]',
            labelsVisible ? 'btn-accent opacity-100' : 'btn-quiet border-hairline',
          ].join(' ')}
          aria-label={`Help: show control labels for ${dog.name}`}
          aria-pressed={labelsVisible}
          title="Control labels"
        >
          <CircleHelp size={20} aria-hidden="true" />
          <span className="command-label">Help</span>
        </button>

      </div>

      {showVitals && (
        <VitalsModal dog={dog} petState={petState} onClose={() => setShowVitals(false)} />
      )}
    </>
  );
};

export function ControlLegend({ onClose }: { onClose: () => void }) {
  return (
    <section
      id="control-reference"
      className="panel region-care control-reference h-full"
      aria-label="Control labels"
    >
      <header className="panel-head flex items-center justify-between border-b border-[var(--border-dim)] px-2 py-1">
        <h2 className="label">Control labels</h2>
        <button type="button" className="btn-quiet" aria-label="Close control labels" onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <div className="panel-body control-legend p-2 space-y-1 text-[12px]">
        {BASE_ACTIONS.map(({ action, label, icon: Icon, key }) => (
          <span key={action} className="inline-flex items-center gap-1.5 mr-3">
            <Icon size={14} aria-hidden="true" />
            {label} ({key})
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 mr-3">
          <Moon size={14} aria-hidden="true" />
          Bed (6)
        </span>
        <span className="inline-flex items-center gap-1.5 mr-3">
          <Stethoscope size={14} aria-hidden="true" />
          Vitals (V)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Pill size={14} aria-hidden="true" />
          Meds (M)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CircleHelp size={14} aria-hidden="true" />
          Help (?)
        </span>
      </div>
    </section>
  );
}
