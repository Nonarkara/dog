import {useMeterDeltas} from './MeterDeltas';
import {nextStep,STEP_LABEL,type StepAct} from '../domain/nextStep';
import {CloudSaveStatus} from './CloudSaveStatus';
import {downloadOwnedBackup} from '../utils/downloadOwnedBackup';
import {playMode} from '../utils/playMode';
import {PushOffer} from './PushOffer';
import {HOMES,isHome,type HomeId} from './homeScenes';
import {ownsHome,HOME_PRICES,gameState} from '../domain/companionGame';
import {growthLabel,CHARACTER_TEXT,wishFor,WISH_SHORT} from '../domain/life';
import {recordSources} from '../utils/recordProvenance';
import { dailyLife } from '../domain/dailyLife';
import React, {useLayoutEffect,useRef,useState} from 'react';
import {Utensils, Battery, Droplets, Broom, Smile, Heart, Activity, Clock} from 'lucide-react';
import type { DogProfile } from '../types/dog';
import type { PetState } from '../domain/types';
import {Help} from './Help';
import { happiness, readiness, temperament } from '../domain/pet';
import { minutes } from '../domain/attention';
import {illustrationFor,ILLUSTRATIONS} from '../data/dogIllustrations';
import {PhotoBooth} from './PhotoBooth';
import {Camera,ShoppingBag,Stethoscope} from 'lucide-react';
import {VitalsModal} from './VitalsModal';
import {THEME_CHOICES} from '../data/dogThemes';
import {Noticed} from './Noticed';
import {answerAsk,askFor,askReply,chronotype,findings,ownerDay} from '../domain/rhythm';
import {memoryState,readRhythm,updateRhythm} from '../utils/rhythmStore';

interface CarePanelProps {
  dog: DogProfile;
  petState: PetState;
  detailView?:boolean;
  extras?:React.ReactNode;
  onPantry?:()=>void;
  onNotice?:(message:string)=>void;
  onHome?:(home:HomeId)=>void;
  onPalette?:(palette:string)=>void;
  /** The one control beside the one next thing: feed, walk, bed, medicine... */
  onAct?:(act:StepAct)=>void;
  /** An action is playing out; the step button waits instead of silently doing nothing. */
  busy?:boolean;
}

type MeterKey = 'fullness' | 'energy' | 'hygiene' | 'happiness' | 'trust' | 'arousal';

interface Meter {
  key: MeterKey;
  label: string;
  value: number;
  /** What a LOW value means for this meter — some run out, some run high. */
  lowMeans: string;
  /** True when the number is the wrong way round (arousal is a band, not a tank). */
  inverted?: boolean;
}

const LOW_THRESHOLD = 30;

/**
 * THE CARE READOUT.
 *
 * Six numbers, all of them derived from one state: what the body needs, what
 * the relationship is worth, and how the animal is doing right now.
 *
 * "Happiness" is not stored anywhere — it is computed from the other five,
 * because a number kept in two places drifts and the reader ends up looking
 * at two truths.
 */
function since(at: number | undefined): string {
  if (!at) return 'never';
  const mins = Math.max(0, Math.round((Date.now() - at) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.round(days / 30)}mo ago`;
}

/** A clock time, for the hour a thing happened. */
function clockTime(at: number | null | undefined): string {
  if (!at) return '—';
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function CompactCareCue({text, tone, action, onAction, busy}: {
  text: string;
  tone: string;
  action?: StepAct;
  onAction?: (action: StepAct) => void;
  busy: boolean;
}) {
  const copy = useRef<HTMLParagraphElement>(null);
  const textBlock = useRef<HTMLSpanElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [clipped, setClipped] = useState(false);

  useLayoutEffect(() => {
    const paragraph = copy.current;
    const block = textBlock.current;
    if (!paragraph || !block) return;
    const measure = () => setClipped(paragraph.clientHeight > 0 && block.offsetHeight > paragraph.clientHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(paragraph);
    observer.observe(block);
    measure();
    return () => observer.disconnect();
  }, [text]);

  return <div className="care-cue">
    <p ref={copy} className={tone} data-clipped={clipped}><span ref={textBlock}>{text}</span></p>
    <button ref={opener} type="button" hidden={!clipped} className="btn-quiet care-cue-open"
      aria-haspopup="dialog" onClick={() => {
        dialog.current?.showModal();
        close.current?.focus();
      }}>Read note</button>
    <dialog ref={dialog} className="care-details-dialog care-cue-dialog" aria-label="Care note"
      onClose={() => opener.current?.focus()}>
      <p className={tone}>{text}</p>
      <div className="care-cue-actions">
        {action && onAction && <button type="button" className="care-step-btn" disabled={busy} onClick={() => {
          dialog.current?.close();
          onAction(action);
        }}>{STEP_LABEL[action]}</button>}
        <button type="button" className="btn-quiet" ref={close} onClick={() => dialog.current?.close()}>Close note</button>
      </div>
    </dialog>
  </div>;
}

export const CarePanel: React.FC<CarePanelProps> = ({ dog, petState, detailView=false, extras, onPantry, onNotice, onHome, onPalette, onAct, busy=false }) => {
  const deltas=useMeterDeltas(petState,dog.id);
  const details=useRef<HTMLDialogElement>(null);
  const [backupNote,setBackupNote]=useState('');
  const [booth,setBooth]=useState(false);
  const [vitalsOpen,setVitalsOpen]=useState(false);
  /* The details copy is mounted only while the dialog is open.
     It used to live in the DOM from the start, so the page carried two
     care consoles: every meter, every line, twice. Six bars read as
     twelve, and a screen reader could meet the console twice. */
  const [detailsOpen,setDetailsOpen]=useState(false);
  // Choosing a room you do not own only proposes it: buying takes one more, deliberate tap,
  // so arrowing through the list with a keyboard can never spend coins.
  const [roomOffer,setRoomOffer]=useState<HomeId|null>(null);
  // An offer belongs to one dog and one look at the details; it never carries over.
  React.useEffect(()=>{setRoomOffer(null);},[dog.id,detailsOpen]);
  // The home screen offers the notebook only once the dog has something to say.
  const chrono=React.useMemo(()=>detailView?chronotype(readRhythm(),Date.now()):null,[detailView]);
  const hasNoticed=React.useMemo(()=>!detailView&&findings(readRhythm(),Date.now()).length>0,[detailView,detailsOpen,petState.together?.todaySec]);
  const isSick = petState.sick ?? false;
  const poops = (petState.poopCount ?? 0)+dailyLife(petState).peeCount;
  const disciplineVal = Math.round(petState.discipline ?? 60);

  const meters: Meter[] = [
    /* lowMeans words render inside the value slot of a 49px-wide meter cell,
       so they stay short: a long word would wrap and change the care
       console's height, reflowing the whole cockpit below it. */
    { key: 'fullness', label: 'Fullness', value: petState.needs.hunger, lowMeans: 'empty' },
    { key: 'energy', label: 'Energy', value: petState.needs.energy, lowMeans: 'tired' },
    { key: 'hygiene', label: 'Hygiene', value: petState.needs.hygiene, lowMeans: 'dirty' },
    { key: 'happiness', label: 'Happiness', value: happiness(petState), lowMeans: isSick ? 'sick' : 'low' },
    { key: 'trust', label: 'Trust', value: petState.trust, lowMeans: 'wary' },
    { key: 'arousal', label: 'Arousal', value: petState.arousal, lowMeans: 'flat', inverted: true },
  ];

  const ready = readiness(petState);
  const asleep = petState.sleep?.asleep ?? false;

  const CARE_LOG = [
    { key: 'fed', label: 'Fed', at: dog.tamagotchi?.lastFed },
    { key: 'played', label: 'Played', at: dog.tamagotchi?.lastPlayed },
    { key: 'walked', label: 'Walked', at: dog.tamagotchi?.lastWalked },
    { key: 'groomed', label: 'Groomed', at: dog.tamagotchi?.lastGroomed },
  ];

  /** One sentence, one control (domain/nextStep.ts). */
  const step=nextStep(petState,dog.name,Date.now(),!!illustrationFor(dog));
  const stepTone=step.why==='call'||isSick?'text-accent':'text-zinc-200';
  // ONE QUESTION A DAY: only in the idle slot of the home panel (the quiet-time offer is the idle advice, tagged a need only for its button), only with the dog awake; a need, call or wish takes the slot back at once. Ignoring it is the skip.
  const [askTick,setAskTick]=useState(0),minuteNow=Math.floor(Date.now()/60000);
  const ask=React.useMemo(()=>detailView||!(step.why==='idle'||step.act==='settle')||petState.sleep?.asleep||memoryState()!=='ok'?null:askFor(readRhythm(),Date.now()),[detailView,step.why,step.act,petState.sleep?.asleep,askTick,minuteNow]);
  const answer=(value:number)=>{
    if(!ask)return;
    const at=Date.now();updateRhythm(r=>answerAsk(r,ask.id,value,at));
    setAskTick(n=>n+1);
    // The dog speaks only if the answer was kept.
    if(readRhythm().days[ownerDay(at)]?.ask?.[ask.id]===value)onNotice?.(askReply(ask.id,value,dog.name));
  };

  // Only the main console participates in the workspace grid and its measurements.
  return (
    <section className={`panel ${detailView?'':'region-care'} care-console h-full ${detailView?'care-detail-view':''} ${extras?'care-console--extras':''}`} aria-label="Care">
      <header className="panel-head">
        <div className="flex min-w-0 items-center gap-1.5">
          <h2 className="label text-zinc-300">Care</h2>
          {!detailView&&playMode()==='own'&&<CloudSaveStatus/>}
          <Help label="How care works" text="Six bars: food, energy, clean, happiness, trust, excitement. A red bar needs you. The line under Now says the one thing to do next."/>
          {hasNoticed&&<button type="button" className="btn-quiet care-noticed" onClick={()=>{setDetailsOpen(true);details.current?.showModal();}}>Noticed ›</button>}
          <span className="care-identity text-[11px] text-zinc-500">
            {dog.name} / {dog.breed}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!detailView&&<PushOffer name={dog.name} answered={petState.careLog?.answered??0} detail={false} onNotice={onNotice}/>}
          {!detailView&&onPantry&&<button type="button" className="btn-quiet care-pantry-toggle" aria-label="Open food pantry" title="Pantry" onClick={onPantry}><ShoppingBag size={16} aria-hidden="true"/></button>}
          {detailView&&<button type="button" className="care-vitals-toggle btn-quiet text-[11px] px-1.5" aria-label={`Inspect ${dog.name} game vitals`} title="Game vitals" onClick={()=>setVitalsOpen(true)}><Stethoscope size={14} className="text-accent inline mr-1" aria-hidden="true"/>Vitals</button>}
          {!detailView&&<button type="button" className="care-details-toggle btn-quiet" aria-label="History and care details" onClick={()=>{setDetailsOpen(true);details.current?.showModal();}}><span className="care-details-long">History &amp; details ↗</span><span className="care-details-short" aria-hidden="true">Details ↗</span></button>}
          {!detailView&&<button type="button" className="btn-quiet care-photo-toggle" aria-label={`Take a photo with ${dog.name}`} title={`Photo with ${dog.name}`} onClick={()=>setBooth(true)}><Camera size={16} aria-hidden="true"/></button>}
        </div>
      </header>

      <div className="panel-body care-body @container">
        {detailView&&<Noticed name={dog.name}/>}
        {/* The meters follow the width the panel was given */}
        <div className="care-meter-grid">
          {meters.map((m) => {
            const isLow = m.inverted
              ? m.value > 75 || m.value < 20
              : m.value < LOW_THRESHOLD;
            const value = Math.round(m.value);
            const warningLabel=m.inverted&&m.value>75?'Wired':m.lowMeans;
            return (
              <div key={m.key} className="care-meter care-meter-reading min-w-0" data-moved={deltas[m.key]?(deltas[m.key]>0?'up':'down'):undefined}>
                <div className="care-meter-symbols">
                  <span className="meter-symbol" title={m.label}>{React.createElement(({fullness:Utensils,energy:Battery,hygiene:Droplets,happiness:Smile,trust:Heart,arousal:Activity})[m.key],{size:18,'aria-hidden':true})}<span className="sr-only">{m.label}</span></span>
                </div>
                {/* Detailed care spells out warnings. The compact row keeps its
                    numbers, and the accessible meter gives both. */}
                <div className="care-meter-value flex items-baseline gap-1">
                  {deltas[m.key] ? (
                    <span className="data care-meter-delta" aria-live="polite">{deltas[m.key]>0?'+':'−'}{Math.abs(deltas[m.key])}<span className="sr-only"> {m.label}</span></span>
                  ) : isLow && detailView ? (
                    <span className="label care-meter-warning text-rose-400">{warningLabel}</span>
                  ) : (
                    <>
                      <span className={`data text-[17px] leading-none ${isLow ? 'text-rose-400' : 'text-zinc-100'}`} title={isLow ? warningLabel : undefined}>{value}</span>
                      <span className="data text-[10px] leading-none text-faint">%</span>
                    </>
                  )}
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={value}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${m.label}, ${value} percent${isLow ? `, ${warningLabel}` : ''}`}
                  className="h-1 w-full overflow-hidden bg-zinc-900"
                >
                  <div
                    className={`h-full ${isLow ? 'bg-rose-500' : 'bg-accent'}`}
                    style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

                {extras}

        {/* The sentence: advice, health, discipline and time together */}
        <div className="care-now border-hairline-t">
          <p className="label">Now</p>
          <div className={ask?'care-step care-ask':'care-step'} data-why={ask?'idle':step.why} role={ask?'group':undefined} aria-label={ask?'One question':undefined} aria-live={ask?undefined:'polite'} aria-busy={busy||undefined}>
            {ask
              ? <><p className="care-ask-q text-zinc-200">{ask.text}</p>{ask.answers.map(([label,value])=><button key={label} type="button" className="care-step-btn care-ask-btn" onClick={()=>answer(value)}>{label}</button>)}</>
              : detailView
              ? <p className={`text-[12px] leading-snug ${stepTone}`}>{step.text}</p>
              : <CompactCareCue text={step.text} tone={stepTone} action={step.act} onAction={onAct} busy={busy}/>}
            {!ask&&step.act&&onAct&&<button type="button" className="care-step-btn" disabled={busy} aria-busy={busy||undefined} onClick={()=>onAct(step.act!)} aria-label={`${STEP_LABEL[step.act]} ${dog.name} now`}>{STEP_LABEL[step.act]}</button>}
          </div>
          <p className="care-summary text-[11px] text-faint mt-1">
            <span className="data">Ready {Math.round(ready * 100)}%</span>
            <span className="data" title="Virtual calm-practice score; not a real-dog assessment">Calm {disciplineVal}%</span>
            <span>{temperament(petState)}</span>
            {isSick ? <span>Sick</span> : poops > 0 ? <span>{poops} mess</span> : null}
          </p>
          <p className="care-together data text-[10px] text-zinc-300 mt-1" title="Counted only while this page is in front of you and you are using it">
            Today {minutes(petState.together?.todaySec ?? 0)} · {petState.together?.streak ?? 0}-day streak ·{' '}
            Total {minutes(petState.together?.totalSec ?? 0)}
            {(()=>{const w=wishFor(petState,Date.now());return <> · Wish: {WISH_SHORT[w.kind]}{w.done?' ✓':''}</>;})()}
          </p>
          {detailView&&<PushOffer name={dog.name} answered={petState.careLog?.answered??0} detail/>}
        </div>

        {detailView&&playMode()==='own'&&<div className="owned-diary"><p>{growthLabel(petState)}{petState.character&&chrono?` · ${chrono.label}`:''} · your {dog.name}</p><p>{petState.character?`${dog.name} grew up ${CHARACTER_TEXT[petState.character.name]}`:'One minute of active attention on a new day helps your puppy grow. How you raise your puppy decides who your dog becomes.'}</p><button type="button" className="btn-quiet" onClick={()=>{try{downloadOwnedBackup(dog.name);setBackupNote('Backup downloaded. Restore it from the mode screen.');}catch{setBackupNote('Could not create a complete backup yet. Please try again.');}}}>Export your dog ↗</button>{backupNote&&<p role="status">{backupNote}</p>}</div>}
        {detailView&&onHome&&<div className="home-pick"><label>Home <select aria-label="Home" value={roomOffer??(isHome(petState.home)?petState.home:'house')} onChange={e=>{const id=e.target.value as HomeId;if(ownsHome(petState,id)){setRoomOffer(null);onHome(id);}else setRoomOffer(id);}}>{HOMES.map(h=><option key={h.id} value={h.id}>{ownsHome(petState,h.id)?h.label:`${h.label} · ${HOME_PRICES[h.id]} coins`}</option>)}</select></label>
          {roomOffer&&(()=>{const price=HOME_PRICES[roomOffer],coins=Math.floor(gameState(petState).coins),short=price-coins;return <><button type="button" className="btn-accent" data-buy-room disabled={busy||short>0} onClick={()=>{onHome(roomOffer);setRoomOffer(null);}}>{short>0?`Need ${short} more coins`:`Buy · ${price} coins`}</button><button type="button" className="btn-quiet" onClick={()=>setRoomOffer(null)}>Cancel</button></>;})()}
          <p className="home-coins" role="status">{Math.floor(gameState(petState).coins)} paw coins{roomOffer?'':'. Rooms you buy are kept.'}</p></div>}
        {detailView&&onPalette&&<label className="home-pick">Palette <select value={dog.avatarConfig.palette||dog.id} onChange={e=>onPalette(e.target.value)}>{THEME_CHOICES.map(t=><option key={t.id} value={t.id}>{t.name} · {t.plate}</option>)}</select></label>}
        {/* THE CARE LOG */}
        <div className="care-history border-hairline-t">
          <p className="label">Last</p>
          <dl className="care-history-times mt-1">
            {CARE_LOG.map((row) => (
              <div key={row.key} className="flex items-baseline justify-between gap-1 min-w-0">
                <dt className="label truncate" title={row.label}>{React.createElement(({fed:Utensils,played:Smile,walked:Activity,groomed:Broom})[row.key]||Clock,{size:14,'aria-hidden':true})}<span className="sr-only">{row.label}</span></dt>
                <dd className="data text-[10px] text-zinc-300 shrink-0">{since(row.at)}</dd>
              </div>
            ))}
          </dl>
          <p className="care-health data text-[10px] text-faint mt-1 flex flex-wrap items-center justify-between gap-x-2">
            <span className="truncate">
              {asleep
                ? `Asleep since ${clockTime(petState.sleep?.fellAsleepAt)}`
                : petState.sleep?.wakeCount
                  ? `Awake · woken ${petState.sleep.wakeCount}× tonight`
                  : 'Awake'}
            </span>
            <span className="text-zinc-400 shrink-0 ml-2">
              {dog.weightKg > 0 ? recordSources(dog).fields.includes('weightKg')?'Weight example':`${dog.weightKg} kg owner/imported` : 'Virtual companion'}
              {isSick ? ' · Game: sick' : poops > 0 ? ` · Game: ${poops} mess` : ' · Game: well'}
            </span>
          </p>
        </div>
      </div>
      {!detailView&&<dialog ref={details} className="care-details-dialog" aria-label={`${dog.name} care details`} onClose={()=>setDetailsOpen(false)} onClick={e=>{if(e.target===e.currentTarget)details.current?.close();}}>
        {detailsOpen&&<>
        <button type="button" className="btn-quiet care-details-close" onClick={()=>details.current?.close()}>Close ×</button>
        <CarePanel dog={dog} petState={petState} detailView onHome={onHome} onPalette={onPalette}/>
        </>}
      </dialog>}
      {booth&&<PhotoBooth dog={dog} artUrl={ILLUSTRATIONS[dog.id]??''} onClose={()=>setBooth(false)}/>}
      {vitalsOpen&&<VitalsModal dog={dog} petState={petState} onClose={()=>setVitalsOpen(false)}/>}
    </section>
  );
};
