/**
 * WHAT THE DOG NOTICED — the dog's field notebook.
 * Design read: one week drawn as a strip chart, then the plain sentences it supports. Reference: a tide table. Grid: column.
 * Everything here is read from the memory on this device (src/domain/rhythm.ts); nothing is sent anywhere.
 */
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {chronoEvidence, chronotype, evidence, findings, recentRecorded, MIN_DAYS, SAMPLE_NOW, SAMPLE_RHYTHM, setAsks, weekGrid} from '../domain/rhythm';
import {forgetDiary} from '../utils/diaryStore';
import {forgetRhythm, memoryState, readRhythm, updateRhythm} from '../utils/rhythmStore';

const SCALE = ['04', '10', '16', '22'] as const;

const TEXT = {
  en: {
    remembers: 'I keep a note of when you visit, for how long, the care you give, your answers, your real dog\u2019s log, and minutes on the move if Walk together is on. It stays in this browser for 8 weeks and goes into the backup file you download. The daily readings for the charts below are kept here for 4 weeks and are not in the backup file. I do not send any of this to the server. Two exceptions: the bedtime and wake time you set for the dog are already saved with your settings and sync when you sign in. And if reminders are on, the server keeps the times of your next reminders so it can send them. I move those times to an hour you are usually around, so over a few weeks they show roughly when that is.',
    forget: 'Forget everything', sure: 'Forget everything I noticed about your days? This cannot be undone.', yes: 'Yes, forget', keep: 'Keep it',
    done: 'Forgotten. I start again from today.', other: 'ไทย',
  },
  th: {
    remembers: 'ผมจดบันทึกว่าคุณมาตอนไหน นานแค่ไหน ดูแลน้องอย่างไร คำตอบของคุณ บันทึกของน้องหมาตัวจริง และจำนวนนาทีที่เคลื่อนไหว หากเปิด “Walk together” (เดินด้วยกัน) เก็บไว้ในเบราว์เซอร์นี้ 8 สัปดาห์ และอยู่ในไฟล์สำรองที่คุณดาวน์โหลด ส่วนค่ารายวันของกราฟด้านล่างเก็บไว้ที่นี่ 4 สัปดาห์ และไม่อยู่ในไฟล์สำรอง ผมไม่ส่งข้อมูลเหล่านี้ขึ้นเซิร์ฟเวอร์ ข้อยกเว้นสองข้อ: เวลานอนและเวลาตื่นที่คุณตั้งให้น้องถูกบันทึกกับการตั้งค่าอื่นของคุณอยู่แล้ว และซิงก์เมื่อคุณลงชื่อเข้าใช้ และถ้าเปิดการแจ้งเตือนไว้ เซิร์ฟเวอร์จะเก็บเวลาของการแจ้งเตือนครั้งถัดไปไว้เพื่อส่งให้คุณ ผมเลื่อนเวลานั้นไปยังชั่วโมงที่คุณมักจะแวะมา ดังนั้นเมื่อผ่านไปหลายสัปดาห์ เวลาเหล่านั้นจะบอกได้คร่าว ๆ ว่าคุณมักมาช่วงไหน',
    forget: 'ลืมทุกอย่าง', sure: 'ให้ผมลืมทุกอย่างที่สังเกตเห็นเกี่ยวกับวันของคุณไหม ย้อนกลับไม่ได้', yes: 'ลืมเลย', keep: 'เก็บไว้',
    done: 'ลืมแล้ว ผมเริ่มใหม่ตั้งแต่วันนี้', other: 'English',
  },
} as const;

export const Noticed: React.FC<{name: string}> = ({name}) => {
  const [sample, setSample] = useState(false);
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<'en' | 'th'>('en');
  const [confirm, setConfirm] = useState(false);
  const [forgotten, setForgotten] = useState(false);
  const [tick, setTick] = useState(0);
  // Read when the notebook opens and again after a forget; the memory is not live-updating while you read it.
  const state = useMemo(() => memoryState(), [tick]);
  const mem = useMemo(() => sample ? SAMPLE_RHYTHM : readRhythm(), [sample, tick]);
  const now = sample ? SAMPLE_NOW : Date.now();
  const found = useMemo(() => findings(mem, now), [mem, now]);
  const chrono = useMemo(() => chronotype(mem, now), [mem, now]);
  const rows = useMemo(() => weekGrid(mem, now), [mem, now]);
  const recorded = useMemo(() => recentRecorded(mem, now), [mem, now]);
  // A blank chart has nothing to say: until a cell has something in it, the words alone carry the state.
  const drawn = rows.some(r => r.levels.some(Boolean));
  const showGrid = sample || state === 'ok' || state === 'empty';
  const t = TEXT[lang];
  const forgetBtn = useRef<HTMLButtonElement>(null), said = useRef<HTMLParagraphElement>(null);
  const [back, setBack] = useState(false);
  // Keyboard focus follows the answer: Keep it returns to the Forget button, Yes moves to the line that says it is done.
  useEffect(() => { if (back && !confirm) { forgetBtn.current?.focus(); setBack(false); } }, [back, confirm]);
  useEffect(() => { if (forgotten) said.current?.focus(); }, [forgotten]);
  const forget = () => { forgetRhythm(); forgetDiary(); setConfirm(false); setForgotten(true); setSample(false); setTick(n => n + 1); };
  const forgetControl = confirm
    ? <p className="noticed-confirm" role="alertdialog" aria-label={t.forget} lang={lang}><span>{t.sure}</span> <button type="button" className="btn-quiet" onClick={forget}>{t.yes}</button> <button type="button" className="btn-quiet" autoFocus onClick={() => { setConfirm(false); setBack(true); }}>{t.keep}</button></p>
    : <button type="button" className="btn-quiet" lang={lang} ref={forgetBtn} onClick={() => { setForgotten(false); setConfirm(true); }}>{t.forget}</button>;

  return <section className="noticed" aria-label={`What ${name} noticed`}>
    <h3 className="label">Noticed</h3>
    {!sample && state === 'unreadable' && <div className="noticed-note"><p className="text-[12px]">{name}&rsquo;s memory in this browser cannot be read, so nothing new is being learned.</p>{forgetControl}</div>}
    {!sample && state === 'unavailable' && <p className="noticed-note text-[12px]">This browser is not keeping the memory, so nothing can be learned here.</p>}
    <div className={sample ? 'noticed-sheet is-sample' : 'noticed-sheet'}>
    {sample && <p className="noticed-sample label" role="status">SAMPLE OWNER · not your data</p>}
    {showGrid && drawn && <div className="noticed-grid" role="group" aria-label="The last seven days, hour by hour">
      {rows.map(r => <div key={r.key} className="noticed-row" role="img" aria-label={r.said}>
        <span className="noticed-day text-[11px]" aria-hidden="true">{r.short}</span>
        {r.levels.map((l, i) => { const hour = (4 + i) % 24; return <i key={hour} data-l={l} data-g={i % 6 === 0 ? '' : undefined} aria-hidden="true" />; })}
      </div>)}
      <div className="noticed-scale text-[11px]" aria-hidden="true">{SCALE.map((h, i) => <span key={h} style={{gridColumn: `${2 + i * 6} / span 6`}}>{h}</span>)}</div>
    </div>}
    {showGrid && (found.length
      ? <ul className="noticed-list">{[...found.map(f => ({ id: f.id, text: f.text, chip: evidence(f), early: f.early })), ...(chrono ? [{ id: 'chrono', text: chrono.line, chip: chronoEvidence(chrono), early: false }] : [])].map(f => <li key={f.id} data-chrono={f.id === 'chrono' ? '' : undefined}><span className="text-[12px]">{f.text}</span> <span className="data text-[11px] text-faint"><span>{f.chip}{f.early ? ' ·' : ''}</span>{f.early && <> <span>early guess</span></>}</span></li>)}</ul>
      : <p className="text-[12px]">{recorded > 0 ? `Learning your days. First guess after ${MIN_DAYS} days: day ${Math.min(MIN_DAYS, recorded)} of ${MIN_DAYS}.` : `Learning your days. First guess after ${MIN_DAYS} days.`}</p>)}
    </div>
    <div className="noticed-controls text-[12px]">
      {!sample && (state === 'ok' || state === 'empty') && <label className="follow-hours noticed-asks"><input type="checkbox" checked={mem.asks !== false} onClick={() => { updateRhythm(r => setAsks(r, r.asks === false)); setTick(n => n + 1); }} onChange={() => {}} /><span className="follow-box" aria-hidden="true" /><span>Ask me one question a day</span></label>}
      {state !== 'unreadable' || sample ? <button type="button" className="btn-quiet" aria-pressed={sample} onClick={() => setSample(s => !s)}>{sample ? 'Back to my days' : 'See an example week'}</button> : null}
      <button type="button" className="btn-quiet" aria-expanded={open} aria-controls="noticed-remembers" onClick={() => setOpen(o => !o)}>{`What ${name} remembers`} {open ? '▾' : '›'}</button>
    </div>
    {open && <div id="noticed-remembers" className="noticed-remembers" lang={lang}>
      {lang === 'th' ? <p className="text-[12px]" lang="th">{t.remembers}</p> : <p className="text-[12px]" lang="en">{t.remembers}</p>}
      <div className="noticed-controls text-[12px]">
        <button type="button" className="btn-quiet" lang={lang === 'en' ? 'th' : 'en'} onClick={() => setLang(l => l === 'en' ? 'th' : 'en')}>{t.other}</button>
        {state !== 'unreadable' && forgetControl}
      </div>
    </div>}
    {forgotten && <p className="text-[12px]" role="status" lang={lang} ref={said} tabIndex={-1}>{t.done}</p>}
  </section>;
};
