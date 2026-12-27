import {growCompanion,growthStage} from './growth';
import {rescorlaWagner, rescorlaWagnerCompound, reinforceCue, extinguishCue, spontaneousRecovery} from './conditioning';
import {gameState,buyFood,takeMeal,fetchLearned,discoverTouch,socialize,completeParkWalk,TOUCH_PREFERENCES,moveHome,ownsHome,HOME_PRICES,DEFAULT_BEDTIME,BEDTIME_EARLIEST,BEDTIME_LATEST} from './companionGame';
import {DOG_BEHAVIOURS,behaviourPool,chooseBehaviour,startsSomething} from '../components/dogBehaviour';
import {lastDays,noteDay,readDays} from './diary';
import {keepsakes} from './keepsakes';
import {inPark,outAt} from './parkHours';
import {FRIEND_AT,CLOSE_FRIEND_AT,MEETING_GAP_MS,friendLevel} from './companionGame';
import {bowlLevel} from '../components/homeScenes';
import {newIdle,stepIdle,idlePool,idleWeight, type IdleContext} from '../components/fallbackIdle';
import {recordSources,recordExport} from '../utils/recordProvenance';
import {DEFAULT_DOGS} from '../data/defaultDogs';
import {TREES,CROWN,canopyAt,TREE_MAX} from './parkCanopy';
import {parkScenery} from '../components/parkScenery';
import {DOG_THEMES} from '../data/dogThemes';
import {depthScale,REFERENCE,touchFallback} from './parkDepth';
import {taughtWords,opensTomorrow,nextTeachable} from './capture';
import {earnTrust,chargeTrust,TRUST_REST_MS,NAP_WAKE_ENERGY} from './pet';
import {calmInteraction} from './calm';
import {finishParkOuting} from './parkOuting';
import {WEIGHT_CEILING_KG} from './pet';
import {createDetector,createOutingTally,vector,spread,sd,MOVE_SD,WALK_MIN_SEC,type Vec} from '../utils/motion';
import {grownCare,emptyRhythm,addActive,addOpen,addCare,answerAsk,logReal,unlogReal,logRealRep,setAsks,askFor,askReply,REAL_CAP,addMoved,ownerDay,validRhythm,WINDOW_DAYS,findings,weekGrid,recentDays,monthDay,clockText,evidence,recentRecorded,setFollow,markSaid,followHours,followCount,followOn,setMotion,MOVED_DAY_MIN,preferUsualHour,hasUsualHours,chronotype,chronoEvidence,rhythmGreeting,visitedEarlier,hoursSinceLastVisit,SAMPLE_RHYTHM,SAMPLE_NOW,type Rhythm,type RhythmDay,type Finding} from './rhythm';
/**
 * THE ENGINE'S OWN PROOF.
 *
 * A model that cannot be shown to fail is a model nobody can trust. These
 * checks are the same discipline as the spatial falsifier: each one plants a
 * defect, and the engine has to notice it.
 *
 *   node --experimental-strip-types src/domain/selftest.ts
 */

import { sickCause } from './pet';
import {nextStep,meterChanges} from './nextStep';
import {welcomeBack,whileAway,UNMET_NEED} from './absence';
import {wishFor as wishOf} from './life';
import { createPetState, decay, decayBehaviour, interact, observe, performChance, readiness, getBehaviour, happiness, communicate } from './pet';
import { applyRep, readinessToAdvance, recordRep, scheduleEffect, setCue, timingQuality, timingVerdict, nextApproximation, primaryCue } from './training';
import type { Behaviour, PetState } from './types';
import { dailyLife, dailyMood } from './dailyLife';
import { settleSleep, willSettle, isNightHour } from './pet';
import { coatColorAt } from './coat';
import { coax, maybeRunAway, COAX_PETS, RETURN_TRUST } from './runaway';
import { chooseActivity, type Activity } from './parkPersonality';
import { newRoomName, parseClient, validRoom, withinRate, RATE_LIMIT, WORLD } from './parkProtocol';
import { addTogether, answerCall, tickCall, CALL_FADES_MS } from './attention';
import { noseAccuracy, pickCup } from './nose';
import { CHARACTER_TEXT, characterOf, revealCharacter, logCare, wishFor, grantWish, birthday, outOfQuietHours, nextCallAt, WISH_TRUST } from './life';
import { captureOf, isUnlocked, lockedBehind, offerChance, pair, wrongMark, withCapture, LEARNED } from './capture';
import { dogResponds, newLesson, scoreTrial, practiceSession, endPracticeSession, STAGES, REAL_DOG, type Lesson } from './lesson';
import { computeCanineVitals } from './canineVitals';

let failures = 0;
let checks = 0;

function ok(label: string, condition: boolean, detail = ''): void {
  checks += 1;
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function near(a: number, b: number, tolerance = 1e-6): boolean {
  return Math.abs(a - b) <= tolerance;
}

console.log('\nTHE TIMING OF THE MARKER');
ok('a marker on time is worth the most', timingQuality(100) === 1);
ok('a marker at 500ms earns partial game timing credit', timingQuality(500) > 0 && timingQuality(500) < 1);
ok('a marker at 1000ms earns no game timing credit', timingQuality(1000) === 0);
ok('no marker at all teaches nothing', timingQuality(undefined) === 0);
ok('the verdict names the problem', timingVerdict(800).includes('late'));
/* The app tells the owner the window is 500ms. Past that window the marker
   predicts nothing, so the engine has to pay nothing either. A curve that
   still paid at 800ms while the panel said "far too late" was teaching the
   owner the wrong thing twice over. */
ok('a marker past the window teaches NOTHING', timingQuality(600) === 0);
ok('a marker just inside the window teaches a little', timingQuality(500) > 0);
ok(
  'the quality never rises as the marker gets later',
  timingQuality(100) >= timingQuality(300) && timingQuality(300) > timingQuality(500)
);

console.log('\nTHE SCHEDULE DECIDES WHO GETS PAID');
ok('every rep is paid for on a continuous schedule', scheduleEffect('continuous', 0).reinforced);
ok('only every third rep is paid for on a fixed ratio of three', !scheduleEffect('fixedRatio', 0).reinforced);
ok('the third rep of a fixed ratio is paid for', scheduleEffect('fixedRatio', 2).reinforced);
ok('an unpredictable schedule sometimes pays', scheduleEffect('variableRatio', 0, 0.1).reinforced);
ok('an unpredictable schedule sometimes does not', !scheduleEffect('variableRatio', 0, 0.9).reinforced);
/* An INTERVAL is a length of TIME. Implementing it as "every third rep" is a
   ratio wearing an interval's name, and it teaches the owner the wrong thing
   about the schedule they are on. */
ok('a fixed interval pays only once the interval has passed', !scheduleEffect('fixedInterval', 9, 0.1, 29_000).reinforced);
ok('a fixed interval pays after thirty seconds', scheduleEffect('fixedInterval', 9, 0.1, 30_000).reinforced);
ok('a variable interval gets likelier the longer you wait', !scheduleEffect('variableInterval', 0, 0.99, 0).reinforced);

console.log('\nONE REP, APPLIED');
const blank: Behaviour = {
  name: 'sit',
  strength: 0,
  reps: 0,
  performedReps: 0,
  repsSinceReinforcement: 0,
  rehearsals: 0,
  markerDelayMs: 0,
  schedule: 'continuous',
  cues: [],
  history: [],
};

const good = applyRep(blank, { behaviour: 'sit', real: true, performed: true, marked: true, delayMs: 100 });
ok('a real, well-timed, rewarded rep raises the strength', good.behaviour.strength > 0);
ok('a real rewarded rep counts as a rep', good.behaviour.reps === 1);
ok('the strength never passes one', good.behaviour.strength <= 1);

const late = applyRep(blank, { behaviour: 'sit', real: true, performed: true, marked: true, delayMs: 900 });
ok('a late marker raises it less than an on-time one', late.behaviour.strength < good.behaviour.strength);

const rehearsal = applyRep(blank, { behaviour: 'sit', real: false, performed: true, marked: true, delayMs: 100 });
ok('a rehearsal does NOT raise the strength', rehearsal.behaviour.strength === 0, `got ${rehearsal.behaviour.strength}`);
ok('a rehearsal does NOT count as a rep', rehearsal.behaviour.reps === 0);
ok('a rehearsal is still recorded as a rehearsal', rehearsal.behaviour.rehearsals === 1);

// Erosion is only visible on a behaviour that has something to erode, so
// these start from a trained one.
const trainedBase: Behaviour = { ...blank, strength: 0.5 };
const unmarked = applyRep(trainedBase, { behaviour: 'sit', real: true, performed: true, marked: false });
ok('a performed but unmarked rep erodes it', unmarked.behaviour.strength < 0.5, `got ${unmarked.behaviour.strength}`);
ok('a performed but unmarked rep is not a rep', unmarked.behaviour.reps === 0);

const failed = applyRep(trainedBase, { behaviour: 'sit', real: true, performed: false, marked: false });
ok('a failure erodes it more than an unmarked success', failed.behaviour.strength < unmarked.behaviour.strength);
ok('nothing erodes below zero', applyRep({ ...blank, strength: 0.01 }, { behaviour: 'sit', real: true, performed: false, marked: false }).behaviour.strength === 0);

console.log('\nDIMINISHING RETURNS');
let s: Behaviour = { ...blank };
for (let i = 0; i < 40; i += 1) {
  s = applyRep(s, { behaviour: 'sit', real: true, performed: true, marked: true, delayMs: 100 }).behaviour;
}
ok('the strength converges below one', s.strength < 1, `got ${s.strength}`);
ok('the strength converged high', s.strength > 0.8, `got ${s.strength}`);

console.log('\nTHE COUNTER DOES NOT FREEZE WHEN THE HISTORY FILLS');
/* The counter used to be counted out of a forty-entry window. Once the window
   filled, every third rep stopped being paid — silently, and forever. */
let counted: Behaviour = { ...blank, schedule: 'fixedRatio' };
for (let i = 0; i < 45; i += 1) {
  counted = applyRep(counted, {
    behaviour: 'sit',
    real: true,
    performed: true,
    marked: true,
    delayMs: 100,
  }).behaviour;
}
ok(
  'the fixed ratio still pays after the history window fills',
  counted.repsSinceReinforcement < 3,
  `repsSince ${counted.repsSinceReinforcement}`
);
ok('a fixed ratio pays about a third of the reps', counted.reps > 10 && counted.reps < 20, `paid ${counted.reps}`);

console.log('\nTHE EXTINCTION CLOCK');
const extinctionNow = Date.now();
let ext2: Behaviour = {
  ...blank,
  strength: 0.8,
  lastReinforcedAt: new Date(extinctionNow - 86_400_000).toISOString(),
};
const decayedOnce = decayBehaviour(ext2, extinctionNow);
ok('the strength stays a probability', decayedOnce.strength <= 1 && decayedOnce.strength >= 0, `got ${decayedOnce.strength}`);
ok(
  'decaying twice in the same moment gives the same number',
  decayBehaviour(decayedOnce, extinctionNow).strength === decayedOnce.strength
);
let manyDecays = ext2;
for (let i = 0; i < 500; i += 1) manyDecays = decayBehaviour(manyDecays, extinctionNow);
ok('five hundred decays do not inflate the strength', manyDecays.strength <= 1, `got ${manyDecays.strength}`);
ok('five hundred decays do not erase it either', manyDecays.strength > 0.5, `got ${manyDecays.strength}`);

console.log('\nA REHEARSAL IS NOT A REAL REP');
const rehearsalState = createPetState();
const rehearsed = recordRep(rehearsalState, {
  behaviour: 'sit',
  real: false,
  performed: true,
  marked: true,
  delayMs: 100,
});
ok('a rehearsal does not move trust', rehearsed.state.trust === rehearsalState.trust, `trust ${rehearsed.state.trust}`);
ok('a rehearsal does not move the strength', rehearsed.state.behaviours.sit.strength === 0);
const realRep = recordRep(rehearsalState, {
  behaviour: 'sit',
  real: true,
  performed: true,
  marked: true,
  delayMs: 100,
});
ok('a real rep DOES move trust', realRep.state.trust > rehearsalState.trust);

console.log('\nPLAY MAKES HIM HAPPIER');
{
  let worst = Infinity, rounds = 0;
  for (const energy of [35, 50, 75, 100]) for (const hunger of [30, 70, 100]) for (const trust of [10, 60, 95]) for (const arousal of [0, 50, 90]) {
    for (const asleep of [false, true]) {
    let s: PetState = { ...createPetState(), trust, arousal, needs: { ...createPetState().needs, energy, hunger } };
    if (asleep) s = { ...s, sleep: { ...s.sleep!, asleep: true } };
    while (s.needs.energy >= 35) {
      // Compare with what the player sees at the moment of the press: the state brought up to now.
      const at = s.updatedAt, before = happiness(decay(s, at)), after = happiness(s = interact(s, 'play', at).state);
      if (before < 97) worst = Math.min(worst, after - before);
      rounds++;
    }
    }
  }
  ok('every game a rested dog plays leaves him happier, even woken for it', worst > 0, `worst change ${worst.toFixed(2)} over ${rounds} games`);
  const spent = interact({ ...createPetState(), needs: { ...createPetState().needs, energy: 20 } }, 'play').state;
  ok('a tired dog gets no glow from a game', (spent.life?.joy ?? 0) === 0);
  const glow = interact(createPetState(), 'play').state;
  const later = decay(glow, glow.updatedAt + 61 * 60_000);
  ok('a game leaves a glow', (glow.life?.joy ?? 0) > 0);
  ok('the glow fades within the hour', (later.life?.joy ?? 0) === 0, String(later.life?.joy));
}

console.log('\nTHE BODY GATES THE LEARNING');
const hungryDog = createPetState();
hungryDog.needs.hunger = 10;
hungryDog.needs.energy = 20;
const tiredRep = recordRep(hungryDog, {
  behaviour: 'sit',
  real: true,
  performed: true,
  marked: true,
  delayMs: 100,
});
const restedRep = recordRep(createPetState(), {
  behaviour: 'sit',
  real: true,
  performed: true,
  marked: true,
  delayMs: 100,
});
ok(
  'a hungry, exhausted dog learns less from the same rep',
  tiredRep.state.behaviours.sit.strength < restedRep.state.behaviours.sit.strength,
  `${tiredRep.state.behaviours.sit.strength} vs ${restedRep.state.behaviours.sit.strength}`
);
ok('a hungry dog is less ready than a fed one', readiness(hungryDog) < readiness(createPetState()));

console.log('\nTHE BODY GATES THE LEARNING');
let state: PetState = createPetState();
const rested = readiness(state);
state = interact(state, 'play').state; // burns energy
state = interact(state, 'play').state;
const tired = readiness(state);
ok('a tired dog is less ready than a rested one', tired < rested, `${tired.toFixed(3)} vs ${rested.toFixed(3)}`);

const chanceRested = performChance(createPetState(), getBehaviour(createPetState(), 'sit'));
ok('a behaviour that does not exist yet has no chance', chanceRested === 0);

let trained = createPetState();
trained.behaviours.sit = { ...blank, strength: 0.8 };
const readyChance = performChance(trained, trained.behaviours.sit);
ok('a trained behaviour has a real chance of happening', readyChance > 0.2, `got ${readyChance}`);

console.log('\nEXTINCTION');
let ext: Behaviour = { ...blank, strength: 0.8, lastReinforcedAt: new Date(Date.now() - 86_400_000).toISOString() };
const decayed = decay(createPetState(), Date.now());
void decayed;
/* The behaviour was last rewarded a day ago, and the decay is measured from
   that moment. A day without a reward should cost a little, not half. */
const burstState = { ...createPetState(), behaviours: { sit: ext } };
const afterOneDay = decay(burstState, Date.now());
ok('a behaviour nobody rewards fades', afterOneDay.behaviours.sit.strength < 0.8, `got ${afterOneDay.behaviours.sit.strength}`);
ok('a behaviour nobody rewards fades slowly at first', afterOneDay.behaviours.sit.strength > 0.7, `got ${afterOneDay.behaviours.sit.strength}`);
const afterAWeek = decay(burstState, Date.now() + 6 * 86_400_000);
ok('a behaviour nobody rewards for a week is mostly gone', afterAWeek.behaviours.sit.strength < 0.5, `got ${afterAWeek.behaviours.sit.strength}`);

console.log('\nTHE CARE LOOP HAS CONSEQUENCES');
// `hunger` is fullness: 100 is a full belly, 30 an empty one.
const hungry = createPetState();
hungry.needs.hunger = 30;
const fed = interact(hungry, 'feed').state;
ok('feeding a hungry dog fills him', fed.needs.hunger > hungry.needs.hunger, `got ${fed.needs.hunger}`);
const full = createPetState();
full.needs.hunger = 90;
const fedWhenFull = interact(full, 'feed',full.updatedAt).state;
ok('a full belly saves the meal instead of overfeeding or erasing training',fedWhenFull.needs.hunger===full.needs.hunger&&gameState(fedWhenFull).portions===gameState(full).portions&&JSON.stringify(fedWhenFull.behaviours)===JSON.stringify(full.behaviours));
const petted = interact(createPetState(), 'pet').state;
ok('petting without a request raises trust', petted.trust > 60);

console.log('\nTHE OBSERVATION LOG MOVES THE PERSONALITY');
const observed = observe(createPetState(), { tag: 'nervousWithStrangers', at: new Date().toISOString() });
ok('a dog seen as nervous becomes more sensitive', observed.personality.sensitivity > 0.2);
ok('a dog seen as nervous becomes less sociable', observed.personality.sociability < 0);

console.log('\nTHE STAGE OF THE CURRICULUM');
const beginner = readinessToAdvance({ ...blank, strength: 0.3 });
ok('an unreliable behaviour does not advance', !beginner.advance);
const reliable = readinessToAdvance({ ...blank, strength: 0.9 });
ok('a reliable behaviour moves off the continuous schedule', reliable.advance);
const midRatio = readinessToAdvance({ ...blank, strength: 0.9, schedule: 'fixedRatio', reps: 3 });
ok('a behaviour on every third rep stays there until there are a dozen', !midRatio.advance);

console.log('\nTHE DOG IS NAMED, NOT ASSUMED');
// The notes are about a particular animal. A note that says "Expo" while the
// reader is holding Mali is a lie about who is being cared for; a note that
// says "he" for a female dog is a lie about the dog.
const expo = { name: 'Expo', sex: 'male' as const };
const mali = { name: 'Mali', sex: 'female' as const };
const said = communicate(createPetState(), 'dinner', Date.now(), mali);
ok('the note names the dog it is about', said.note.includes('Mali'), said.note);
ok('the note does not name some other dog', !said.note.includes('Expo'), said.note);

const tiredMale = { ...createPetState(), needs: { hunger: 70, energy: 20, hygiene: 85 } };
const maleNote = interact(tiredMale, 'play', Date.now(), expo).note;
const femaleNote = interact(tiredMale, 'play', Date.now(), mali).note;
ok('a male dog is described as he', maleNote.includes(' he '), maleNote);
ok('a female dog is described as she', femaleNote.includes(' she '), femaleNote);
ok('the note does not describe a female dog as he', !femaleNote.includes(' he '), femaleNote);

const approximation = nextApproximation('sit', mali);
ok('the coach speaks about the dog by name', approximation.includes('Mali'), approximation);

console.log('\nHAPPINESS IS COMPUTED, NOT STORED');
const content = createPetState();
const glad = interact(content, 'pet', Date.now(), expo).state;
ok('happiness rises when trust rises', happiness(glad) > happiness(content));
const starving = { ...content, needs: { hunger: 5, energy: 5, hygiene: 5 } };
ok('happiness is not a fourth bar', happiness(starving) < happiness(content));
ok('happiness stays a percentage', happiness(starving) >= 0 && happiness(starving) <= 100);

console.log('\nTHE CUE WORD IS STORED');
const cued = setCue(createPetState(), 'sit', 'Sit Down');
ok('the cue is stored on the behaviour', primaryCue(getBehaviour(cued, 'sit')) === 'sit down');
ok('the cue survives the state', getBehaviour(cued, 'sit').cues.includes('sit down'));
ok('a second cue does not duplicate the first', setCue(cued, 'sit', 'sit down').behaviours.sit.cues.length === 1);

console.log('\nTHE OBSERVATION LOG IS KEPT');
let logged = createPetState();
logged = observe(logged, { tag: 'nervousWithStrangers', at: new Date().toISOString() });
logged = observe(logged, { tag: 'soughtOutCompany', at: new Date().toISOString() });
ok('each observation is kept', logged.observations.length === 2, `got ${logged.observations.length}`);
ok('the log records what was seen', logged.observations[0].tag === 'nervousWithStrangers');
ok('the log is in order', logged.observations[1].tag === 'soughtOutCompany');

console.log('\nTIME PASSES');
const driftNoon=new Date(2026,9,29,12).getTime();
const before = createPetState(driftNoon);
const later = decay(before, driftNoon + 3_600_000);
ok('an hour of drift makes a dog hungrier', later.needs.hunger < before.needs.hunger, `${later.needs.hunger} vs ${before.needs.hunger}`);
ok('drift does not touch the body it did not drift', later.needs.energy <= before.needs.energy);
ok('drift keeps the observation log', later.observations.length === before.observations.length);

console.log('\nTHE COAT');
const expoCoat = { base: '#ece7de', light: '#f8f6f1', dark: '#211c18', point: '#9a6c43' };
const lum = ([r, g, b]: [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
ok('Expo is white at the chest', lum(coatColorAt('mane', 0, 0, 0.3, 'bangkaew', expoCoat)) > 0.85);
ok('Expo is dark on the saddle', lum(coatColorAt('torso', 0, 0.3, -0.1, 'bangkaew', expoCoat)) < 0.35);
ok('the blaze is white between the eyes', lum(coatColorAt('head', 0, 0.15, 0.25, 'bangkaew', expoCoat)) > 0.7);
ok('a solid dog has no saddle', lum(coatColorAt('torso', 0, 0.3, -0.1, 'solid', expoCoat)) > 0.8);
let darkSpots = 0;
for (let i = 0; i < 400; i++) {
  const [x, y, z] = [((i * 37) % 20) / 25 - 0.4, ((i * 13) % 20) / 25 - 0.4, ((i * 7) % 20) / 25 - 0.4];
  if (lum(coatColorAt('mane', x, y, z, 'spotted', expoCoat)) < 0.4) darkSpots++;
}
ok('a spotted coat has spots, and is mostly not spots', darkSpots > 20 && darkSpots < 250, `${darkSpots}/400 dark`);

import {decayToNow} from '../utils/dogCalculators';
import {frameDue,motionPlace,turnTile,viewGap} from '../components/parkMotion';
import {bodyPoseFor,trainingMotion} from '../components/trainingMotion';
const sessionDog={...createPetState(),lessons:{sit:{...newLesson(),skill:.87,stage:2 as const,streak:4,sessionTrials:8,sessionStartedAt:1000},down:{...newLesson(),sessionTrials:7,sessionStartedAt:2000}}};
const ended=endPracticeSession(sessionDog);
ok('session advice counts practice across behaviors',practiceSession(sessionDog.lessons).sessionTrials===15&&practiceSession(sessionDog.lessons).sessionStartedAt===1000);
ok('a practice break clears all session clocks and trial counts',practiceSession(ended.lessons).sessionTrials===0&&practiceSession(ended.lessons).sessionStartedAt===undefined);
ok('a break preserves stages, learned skill and real logs',ended.lessons?.sit?.skill===.87&&ended.lessons?.sit?.stage===2&&ended.behaviours===sessionDog.behaviours&&ended.observations===sessionDog.observations);
ok('a break clears consecutive misses and streaks',ended.lessons?.sit?.streak===0&&ended.lessons?.sit?.misses===0);
const sourceExpo=structuredClone(DEFAULT_DOGS[0]),sourceBefore=JSON.stringify(sourceExpo),starterSource=recordSources(sourceExpo);
ok('unchanged starter clinical fields and entries are identified',starterSource.fields.includes('microchipId')&&starterSource.fields.includes('weightKg')&&starterSource.vaccinations.length===sourceExpo.vaccinations.length);
const ownerSource={...sourceExpo,weightKg:19.5,microchipId:'owner-chip',birthDate:'2022-03-02',vaccinations:sourceExpo.vaccinations.map((v,i)=>i? v:{...v,clinic:'Owner clinic'})};
ok('owner edits remain distinct from exact starter examples',!recordSources(ownerSource).fields.includes('weightKg')&&!recordSources(ownerSource).fields.includes('birthDate')&&!recordSources(ownerSource).vaccinations.includes(ownerSource.vaccinations[0].id));
ok('Mali sterilisation is a supplied fact, not a starter assumption',!recordSources(DEFAULT_DOGS.find(d=>d.id==='mali-2022')!).fields.includes('isNeutered'));
const sourceExport=recordExport(sourceExpo);
ok('source detection and export preserve every original value',JSON.stringify(sourceExpo)===sourceBefore&&sourceExport.vaccinations===sourceExpo.vaccinations&&sourceExport.medicalHistory===sourceExpo.medicalHistory&&sourceExport.microchipId===sourceExpo.microchipId);
ok('record export carries unverified-source qualification',sourceExport.recordSources.notice.includes('unverified')&&sourceExport.recordSources.starterExamples.fields.includes('microchipId'));
const idleContext:IdleContext={reduced:false,asleep:false,sick:false,busy:false,standing:true,energy:.8,trust:.9,arousal:.8,fullness:.8};
let lifeIdle=newIdle(()=>.5);for(let t=0;t<60;t+=.05)lifeIdle=stepIdle(lifeIdle,t,idleContext,()=>.5);
ok('fallback idle theatre repeats after completed acts and quiet intervals',lifeIdle.starts>=5);
const bowIdle=stepIdle(newIdle(()=>0),3,idleContext,()=>.99),endedBow=stepIdle(bowIdle,3+bowIdle.dur+.01,idleContext,()=>.99);
ok('finished bow clears its state and tail override',bowIdle.name==='bow'&&endedBow.name==='none'&&idleWeight(endedBow,6)===0);
ok('tired or low-trust dogs cannot select playful bow or hop',!idlePool({...idleContext,energy:.1}).includes('bow')&&!idlePool({...idleContext,trust:.2}).includes('hop'));
let asleepIdle=stepIdle(newIdle(),0,{...idleContext,asleep:true});
const deferredWake=stepIdle(asleepIdle,1,{...idleContext,busy:true}),freeWake=stepIdle(deferredWake,3,idleContext);
ok('wake stretch waits until care finishes',deferredWake.name==='none'&&deferredWake.wakePending&&freeWake.name==='stretch');
ok('reduced motion suppresses waking stretch',stepIdle(asleepIdle,1,{...idleContext,reduced:true}).name==='none');
ok('training/calm/sickness interrupt active idle motion',stepIdle(bowIdle,3.5,{...idleContext,busy:true}).name==='none'&&stepIdle(bowIdle,3.5,{...idleContext,sick:true}).name==='none');
console.log('\nTHE PRACTICE FIELD');
const L: Lesson = { ...newLesson(), stage: 3, skill: 0.5 };
const clean = scoreTrial(L, { responded: true, cueCount: 1, markDelayMs: 100, treatDelayMs: 800 });
ok('cue once, mark on time, treat on time: full marks', clean.score === 1 && clean.lesson.skill > L.skill);
const early = scoreTrial(L, { responded: true, cueCount: 1, markDelayMs: -200, treatDelayMs: 800 });
ok('a marker before he finishes pays for "almost"', early.score < 0.2 && early.lesson.skill < L.skill);
const beforeDone=scoreTrial(L,{responded:false,cueCount:1,markedBeforeCompletion:true,treatDelayMs:100});
ok('an early marker can still be rewarded without a false no-response success',beforeDone.score===.1&&beforeDone.lesson.misses===L.misses&&beforeDone.lesson.streak===0);
const earlyTreat=scoreTrial(L,{responded:false,cueCount:1,prematureReward:true});
ok('premature food never earns patient-waiting credit',earlyTreat.score===0&&earlyTreat.lesson.skill===L.skill);
ok('down has its own pose and wait holds a sit',bodyPoseFor('down')==='down'&&bodyPoseFor('wait')==='sit');
ok('fetch moves out, returns and carries the toy',trainingMotion('fetch',900).x>.6&&Math.abs(trainingMotion('fetch',1800).x)<.001&&trainingMotion('fetch',1800).carrying&&trainingMotion('fetch',1800).done);
ok('come approaches before completion',trainingMotion('come',0).scale<trainingMotion('come',1000).scale&&!trainingMotion('come',500).done);
ok('stay needs a completed hold even in reduced motion',!trainingMotion('stay',999,true).done&&trainingMotion('stay',1000,true).done);
ok('reduced motion removes fetch travel but retains completion and toy',trainingMotion('fetch',0,true).x===0&&trainingMotion('fetch',0,true).done&&trainingMotion('fetch',0,true).toy);
const twice = scoreTrial(L, { responded: true, cueCount: 2, markDelayMs: 100, treatDelayMs: 800 });
ok('saying the cue twice costs you', twice.score < clean.score && twice.lesson.skill < clean.lesson.skill);
const noTreat = scoreTrial(L, { responded: true, cueCount: 1, markDelayMs: 100 });
ok('a marker with no treat breaks the promise', noTreat.score < 0.3 && noTreat.trustDelta < 0);
const tooLate = scoreTrial(L, { responded: true, cueCount: 1, markDelayMs: 900, treatDelayMs: 800 });
ok("a late marker earns no game skill gain", tooLate.score === 0 && tooLate.lesson.skill === L.skill);
const miss1 = scoreTrial(L, { responded: false, cueCount: 1 });
const miss2 = scoreTrial(miss1.lesson, { responded: false, cueCount: 1 });
ok('two misses in a row step back a stage', miss2.lesson.stage === 2 && miss2.stageChange === -1);
let up: Lesson = { ...newLesson(), stage: 1, skill: 0.79 };
for (let i = 0; i < 6; i++) up = scoreTrial(up, { responded: true, cueCount: 1, markDelayMs: 80, treatDelayMs: 500 }).lesson;
ok('five clean reps at 80% move up a stage', up.stage === 2);
ok('a lure works far more often than a new word', dogResponds({ ...newLesson(), stage: 0 }, 0.8, 0.6).responds && !dogResponds({ ...newLesson(), stage: 3 }, 0.8, 0.6).responds);

console.log('\nATTENTION');
const noon = new Date(2026, 9, 29, 12).getTime();
const t1 = addTogether(undefined, 60, noon);
const t2 = addTogether(t1, 60, noon + 1000);
const t3 = addTogether(t2, 15, noon + 86_400_000);
const t4 = addTogether(t3, 15, noon + 3 * 86_400_000);
ok('time adds up within a day', t2.todaySec === 120 && t2.totalSec === 120);
ok('the next day continues the streak and resets today', t3.streak === 2 && t3.todaySec === 15 && t3.totalSec === 135);
ok('a missed day breaks the streak', t4.streak === 1);
const callingDog: PetState = { ...createPetState(noon), needs: { hunger: 20, energy: 80, hygiene: 80 } };
const called = tickCall(callingDog, noon);
ok('a hungry dog calls you', called.started && called.call?.reason === 'hungry');
const withCall: PetState = { ...callingDog, call: called.call };
ok('feeding him answers the call, with a bonus for coming quickly', answerCall(withCall, 'feed', noon + 60_000).trustBonus === 3);
ok('petting him does not answer a hungry call', !answerCall(withCall, 'pet', noon).answered);
ok('an ignored call fades, unpunished', tickCall(withCall, noon + CALL_FADES_MS + 1).call === undefined);
ok('a sleeping dog does not call', !tickCall({ ...callingDog, sleep: { ...callingDog.sleep, asleep: true } }, noon).started);

console.log('\nTAMAGOTCHI MVP CONSEQUENCES');
const messyState: PetState = { ...createPetState(noon), poopCount: 2, needs: { hunger: 80, energy: 80, hygiene: 20 } };
ok('poop reduces happiness', happiness(messyState) < happiness(createPetState(noon)));
const cleaned = interact(messyState, 'clean', noon);
ok('cleaning clears all mess from stage', cleaned.state.poopCount === 0 && cleaned.state.needs.hygiene > messyState.needs.hygiene);

const sickState: PetState = { ...createPetState(noon), sick: true, sickSince: noon };
ok('a sick dog has zero readiness for training', readiness(sickState) === 0);
ok('a sick dog cannot play', interact(sickState, 'play', noon).note.includes('sick'));
const cured = interact(sickState, 'medicine', noon);
ok('medicine cures sickness and restores readiness', !cured.state.sick && readiness(cured.state) > 0);
// Tester bug 2026-11-01: hungry-sick dog relapsed 10 s after every dose.
const starved: PetState = { ...createPetState(noon), sick: true, sickSince: noon, needs: { hunger: 5, energy: 60, hygiene: 80 }, life: { ...createPetState(noon).life!, lowFullnessMinutes: 400 } };
const dosed = interact(starved, 'medicine', noon).state;
ok('medicine holds: no relapse a minute later', !decay(dosed, noon + 60_000).sick);
const filthy: PetState = { ...messyState, sick: true, sickSince: noon };
const cleanedSick = interact(filthy, 'clean', noon).state;
ok('after cleaning a well-fed dog, the cause is no longer named hunger', sickCause(cleanedSick) === 'other');
ok('a refused dose leaves a sleeping dog asleep', interact({ ...filthy, sleep: { ...filthy.sleep, asleep: true, fellAsleepAt: noon - 60_000 } }, 'medicine', noon).state.sleep.asleep);
ok('medicine in the mess says clean first, and cleaning then medicine cures', interact(filthy, 'medicine', noon).state.sick && !interact(interact(filthy, 'clean', noon).state, 'medicine', noon).state.sick);

const tantrumDog: PetState = {
  ...createPetState(noon),
  discipline: 40,
  needs: { hunger: 90, energy: 85, hygiene: 85 },
  call: { reason: 'tantrum', since: noon },
};
const oldScold = interact(tantrumDog, 'scold', noon);
ok('legacy scold callers safely start quiet time without reward or punishment',oldScold.state.trust===tantrumDog.trust&&oldScold.state.discipline===40&&oldScold.state.calmSince===noon);
const quiet=interact(tantrumDog,'settle',noon).state;
ok('quiet time offers rest without inventing training progress',quiet.calmSince===noon&&quiet.trust===tantrumDog.trust&&JSON.stringify(quiet.behaviours)===JSON.stringify(tantrumDog.behaviours));
const earlyCalm=interact(quiet,'rewardCalm',noon+2000).state;
ok('a reward before relaxed observation earns nothing',near(earlyCalm.trust,decay(quiet,noon+2000).trust)&&earlyCalm.discipline===40);
const rewardedCalm=interact(quiet,'rewardCalm',noon+3000).state;
ok('observing then rewarding calm increases virtual calm and trust',rewardedCalm.discipline===45&&near(rewardedCalm.trust,decay(quiet,noon+3000).trust+2));
ok('calm reward clears the legacy activity call',rewardedCalm.call===undefined);
ok('calm practice never writes real training reps',JSON.stringify(rewardedCalm.behaviours)===JSON.stringify(tantrumDog.behaviours)&&rewardedCalm.lastRealSessionAt===undefined);
ok('one calm observation pays only once',interact(rewardedCalm,'rewardCalm',noon+3000).state.trust===rewardedCalm.trust);
const repeatQuiet=interact(rewardedCalm,'settle',noon+4000).state;
ok('restarting quiet time cannot bypass the calm reward cooldown',interact(repeatQuiet,'rewardCalm',noon+7000).state.discipline===45);
ok('a later calm observation can earn another bounded reward',interact(repeatQuiet,'rewardCalm',noon+63000).state.discipline===50);
const distractedCalm=interact(quiet,'play',noon+1000).state;
ok('play cancels the calm observation',distractedCalm.calmSince===undefined&&interact(distractedCalm,'rewardCalm',noon+4000).state.discipline===40);
ok('a cue cancels calm observation',communicate(quiet,'come',noon+1000).state.calmSince===undefined);
const needsFirst=[{...quiet,sick:true},{...quiet,sleep:{...quiet.sleep,asleep:true,fellAsleepAt:noon}},{...quiet,needs:{...quiet.needs,hunger:10}},{...quiet,needs:{...quiet.needs,energy:10}},{...quiet,poopCount:1},{...quiet,life:{...dailyLife(quiet),bladder:90}}];
ok('unmet needs never earn a calm reward',needsFirst.every(s=>interact(s,'rewardCalm',noon+3000).state.discipline===40));
ok('quiet practice never wakes a sleeping dog',interact(needsFirst[1],'settle',noon+3000).state.sleep.asleep);
ok('excitement is not mistaken for relaxed posture',interact({...quiet,arousal:90},'rewardCalm',noon+3000).state.discipline===40);
ok('a full meal does not punish the virtual calm score',interact(tantrumDog,'feed',noon).state.discipline===40);
ok('low calm score alone does not create a misbehaviour call',tickCall({...tantrumDog,call:undefined,discipline:0},noon).call===undefined);
ok('excitement calls can be answered with a sniff walk',answerCall(tantrumDog,'walk',noon).answered&&!answerCall(tantrumDog,'scold',noon).answered);

console.log('\nA DAY OF ITS OWN');
const minute=60_000;
const lifeStart=createPetState(noon);
const stepLife=(base:PetState,n:number)=>{let s=base;for(let i=1;i<=n;i++)s=decay(s,base.updatedAt+i*minute);return s;};
const liveDay=stepLife(lifeStart,90),offlineDay=decay(lifeStart,noon+90*minute,true);
const aloneTicks=(base:PetState,n:number)=>{let s=base;for(let i=1;i<=n;i++)s=decay(s,base.updatedAt+i*minute,false);return s;};
ok('small ticks produce droppings while the app stays open',liveDay.poopCount===1);
ok('small ticks produce two puddles in 90 awake minutes',dailyLife(liveDay).peeCount===2);
ok('one jump and minute ticks agree on bladder at the same pace',near(dailyLife(liveDay).bladder,dailyLife(offlineDay).bladder,1e-5));
{const jump=decay(lifeStart,noon+600*minute,false),ticks=aloneTicks(lifeStart,600);
 ok('time alone is path-independent too: one jump equals hidden-tab ticks',near(dailyLife(jump).bladder,dailyLife(ticks).bladder,1e-4)&&near(dailyLife(jump).digestionMinutes,dailyLife(ticks).digestionMinutes,1e-4)&&jump.poopCount===ticks.poopCount&&dailyLife(jump).peeCount===dailyLife(ticks).peeCount);
 ok('a dog left alone holds on: ninety minutes away makes no mess, ninety together makes three',decay(lifeStart,noon+90*minute).poopCount===0&&dailyLife(decay(lifeStart,noon+90*minute)).peeCount===0&&liveDay.poopCount+dailyLife(liveDay).peeCount===3);
 ok('fullness and energy fall at the same rate alone or together',near(decay(lifeStart,noon+90*minute).needs.hunger,liveDay.needs.hunger,1e-6)&&near(decay(lifeStart,noon+90*minute).needs.energy,liveDay.needs.energy,1e-6));
 // No cliff: an unlabelled gap spends its first five minutes together and the rest alone.
 const g1=dailyLife(decay(lifeStart,noon+299_000)).bladder,g2=dailyLife(decay(lifeStart,noon+301_000)).bladder;
 ok('a 4:59 gap and a 5:01 gap leave nearly the same bladder (no cliff at five minutes)',Math.abs(g1-g2)<.2&&g1>13,`${g1} vs ${g2}`);
 ok('an unlabelled long gap is five fast minutes then the alone clock',near(dailyLife(decay(lifeStart,noon+600*minute)).bladder,dailyLife(decay(decay(lifeStart,noon+5*minute,true),noon+600*minute,false)).bladder,1e-4));
 // A state stamped by a fast clock must not freeze the dog.
 const ahead={...lifeStart,updatedAt:noon+30*24*3_600_000},healed=decay(ahead,noon),later=decay(healed,noon+3*3_600_000);
 ok('a save stamped a month ahead resumes from now instead of freezing the dog',healed.updatedAt===noon&&later.needs.hunger<lifeStart.needs.hunger-4);
 ok('a clock a few minutes ahead is left alone',decay({...lifeStart,updatedAt:noon+5*minute},noon).updatedAt===noon+5*minute);}
ok('one jump and minute ticks agree on digestion at the same pace',near(dailyLife(liveDay).digestionMinutes,dailyLife(offlineDay).digestionMinutes,1e-5));
ok('repeating a tick cannot create another mess',decay(liveDay,liveDay.updatedAt).poopCount===liveDay.poopCount&&dailyLife(decay(liveDay,liveDay.updatedAt)).peeCount===2);
const needsToilet={...lifeStart,life:{...dailyLife(lifeStart),bladder:85}};
ok('toilet pressure is visible before an accident',dailyMood(needsToilet)==='toilet'&&tickCall(needsToilet,noon).call?.reason==='toilet');
const relieved=interact(needsToilet,'walk',noon).state;
ok('a walk relieves bladder without spawning an indoor puddle',dailyLife(relieved).bladder===0&&dailyLife(relieved).peeCount===0);
const dull={...lifeStart,life:{...dailyLife(lifeStart),boredom:80}};
ok('boredom becomes a call and visible mood',dailyMood(dull)==='bored'&&tickCall(dull,noon).call?.reason==='bored');
ok('company reduces boredom',dailyLife(interact(dull,'pet',noon).state).boredom===55);
ok('play resolves boredom',dailyLife(interact(dull,'play',noon).state).boredom===15);
const peeOnly={...lifeStart,life:{...dailyLife(lifeStart),peeCount:2}};
ok('puddles can be cleaned even without poop',dailyLife(interact(peeOnly,'clean',noon).state).peeCount===0);
const sleepingMess={...peeOnly,sleep:{...lifeStart.sleep,asleep:true,fellAsleepAt:noon}};
ok('cleaning does not wake a sleeping dog',interact(sleepingMess,'clean',noon).state.sleep.asleep);
ok('sleep slows bladder filling',dailyLife(decay(sleepingMess,noon+20*minute)).bladder<dailyLife(decay(lifeStart,noon+20*minute)).bladder);
const bedtime=settleSleep(lifeStart,noon).state;
ok('a restored daytime nap ends naturally',!decay(bedtime,noon+61*minute).sleep.asleep);
ok('automatic waking has no manual-wake penalty',decay(bedtime,noon+61*minute).sleep.wakeCount===0);
ok('a tired dog will settle on its own',willSettle({...lifeStart,needs:{...lifeStart.needs,energy:10}},noon));
const prolongedHunger={...lifeStart,needs:{...lifeStart.needs,hunger:5},life:{...dailyLife(lifeStart),lowFullnessMinutes:179}};
ok('prolonged low fullness gets sick across small ticks',stepLife(prolongedHunger,2).sick);
ok('sickness is more visible than boredom',dailyMood({...dull,sick:true})==='sick');
const oldSave={...lifeStart,life:undefined};
ok('older saves gain safe daily defaults',dailyLife(oldSave).bladder===0&&dailyLife(oldSave).peeCount===0);
ok('care never mutates a different dog state',dailyLife(needsToilet).bladder===85&&dailyLife(peeOnly).peeCount===2);
ok('a new urgent sickness replaces an old boredom call',tickCall({...dull,sick:true,call:{reason:'bored',since:noon}},noon).call?.reason==='sick');

const filthyStart={...lifeStart,needs:{...lifeStart.needs,hygiene:35}};
const filthyOffline=decay(filthyStart,noon+180*minute,true),filthyTicks=stepLife(filthyStart,180);
ok('mess created during offline time affects hygiene at the right time',near(filthyOffline.needs.hygiene,filthyTicks.needs.hygiene,.001));
let frequentPets=lifeStart;for(let i=1;i<=20;i++)frequentPets=interact(frequentPets,'pet',noon+i*9000).state;
ok('frequent care cannot stop the bladder clock',near(dailyLife(frequentPets).bladder,dailyLife(decay(lifeStart,noon+3*minute)).bladder,.001));
ok('frequent care cannot erase energy decay',near(frequentPets.needs.energy,decay(lifeStart,noon+3*minute).needs.energy,.001));
const nightStart=new Date(2026,9,29,22).getTime();
const overnight={...createPetState(nightStart),needs:{...lifeStart.needs,energy:30},sleep:{...lifeStart.sleep,asleep:true,fellAsleepAt:nightStart}};
const overnightOffline=decay(overnight,nightStart+12*60*minute,true),overnightTicks=stepLife(overnight,12*60);
ok('offline night sleep and morning waking agree with live ticks',overnightOffline.sleep.asleep===overnightTicks.sleep.asleep&&near(overnightOffline.needs.energy,overnightTicks.needs.energy,.001));
ok('the morning has awake boredom and bladder progression offline',near(dailyLife(overnightOffline).boredom,dailyLife(overnightTicks).boredom,.001)&&near(dailyLife(overnightOffline).bladder,dailyLife(overnightTicks).bladder,.001));

let shortNight=createPetState(nightStart);for(let i=1;i<=20;i++)shortNight=decay(shortNight,nightStart+i*9000);
ok('sub-tick updates cannot postpone natural night sleep',shortNight.sleep.asleep);
ok('short and long night updates give comparable bladder progression',near(dailyLife(shortNight).bladder,dailyLife(decay(createPetState(nightStart),nightStart+180000)).bladder,.1));

console.log('\nRECOVERY AFTER INTERRUPTED REST');
const sleepyTouch={...createPetState(noon),trust:20,lastCue:'hello',lastCueAt:noon};
const touchWake=interact({...sleepyTouch,sleep:{...sleepyTouch.sleep,asleep:true,fellAsleepAt:noon-60_000}},'pet',noon);
ok('a sleepy touch wakes without earning trust or teaching a cue',!touchWake.state.sleep.asleep&&touchWake.state.trust===20&&touchWake.state.cueMemory===sleepyTouch.cueMemory);
const needsSpace=interact({...sleepyTouch,arousal:90},'pet',noon);
ok('crowding a distressed dog does not earn trust or count as care',needsSpace.state.trust===20&&needsSpace.state.lastCareAt===sleepyTouch.lastCareAt&&needsSpace.state.cueMemory===sleepyTouch.cueMemory);
let interrupted=createPetState(nightStart);
for(let i=0;i<3;i++){
  const at=nightStart+i*1000;
  interrupted=interact(settleSleep(interrupted,at).state,'pet',at).state;
}
ok('three interruptions temporarily prevent settling',!interrupted.sleep.asleep&&interrupted.sleep.restlessness>.55&&!willSettle(interrupted,interrupted.updatedAt));
const quietRecovery=decay(interrupted,nightStart+2*60*minute);
ok('quiet time ends the repeated-waking sleep deadlock',quietRecovery.sleep.asleep);
ok('recovered sleep restores energy',quietRecovery.needs.energy>interrupted.needs.energy);
ok('interruptions are remembered until sustained sleep',decay(interrupted,nightStart+45*minute).sleep.wakeCount===3);
ok('sustained sleep clears the wake tally',decay(interrupted,nightStart+3*60*minute).sleep.wakeCount===0);
const wired={...createPetState(noon),arousal:100,needs:{...lifeStart.needs,energy:10},sleep:{...lifeStart.sleep,restlessness:1,wakeCount:8}};
const wiredRecovery=decay(wired,noon+4*60*minute);
ok('a tired wound-up dog can recover without repeated care clicks',wiredRecovery.sleep.asleep&&wiredRecovery.needs.energy>wired.needs.energy);
const recoveryTicks=stepLife(interrupted,120),recoveryOffline=decay(interrupted,interrupted.updatedAt+120*minute);
ok('offline and live recovery agree',recoveryTicks.sleep.asleep===recoveryOffline.sleep.asleep&&near(recoveryTicks.sleep.restlessness,recoveryOffline.sleep.restlessness,.001)&&near(recoveryTicks.needs.energy,recoveryOffline.needs.energy,.001));
const brokenRest={...wired,sleep:{...wired.sleep,restlessness:2.2}};
ok('old over-range restlessness cannot prolong the deadlock',decay(brokenRest,noon+4*60*minute).sleep.asleep);
ok('waking always keeps restlessness within its 0–1 scale',interact({...wired,sleep:{...wired.sleep,asleep:true,restlessness:.98,fellAsleepAt:noon}},'pet',noon).state.sleep.restlessness<=1);
ok('quiet recovery never raises an already calm dog’s arousal',decay({...lifeStart,arousal:5},noon+minute).arousal<=5);

console.log('\nHousehold, pantry, personality and everyday behavior');
ok('only the requested five starters are playable',DEFAULT_DOGS.length===5&&!DEFAULT_DOGS.some(d=>['bangal-2023','companion-dog-2'].includes(d.id)));
const pantry=createPetState(noon),earned={...pantry,together:{day:'2026-10-30',todaySec:120,totalSec:120,streak:1}};
const credited={...earned,game:gameState(earned)};
ok('two active minutes earn six coins exactly once',gameState(earned).coins===24&&gameState(credited).coins===24);
const bought=buyFood(credited).state;
ok('buying a pouch exchanges six coins for three meals',gameState(bought).coins===18&&gameState(bought).portions===6);
ok('insufficient money cannot buy food',buyFood({...pantry,game:{...gameState(pantry),coins:0}}).state.game?.coins===0);
const hungryPantry={...pantry,needs:{...pantry.needs,hunger:20},game:{...gameState(pantry),coins:0,portions:0}};
ok('hungry dog always has an emergency meal without money',takeMeal(hungryPantry).allowed);
ok('ordinary meal consumes one portion',gameState(interact({...pantry,needs:{...pantry.needs,hunger:40}},'feed',noon).state).portions===2);
ok('starter dog does not catch before fetch practice',!fetchLearned(pantry));
ok('actual virtual fetch progress enables catching',fetchLearned({...pantry,lessons:{fetch:{...newLesson(),skill:.5}}}));
const found=discoverTouch(pantry,'oreo-frenchie','back');
ok('touch discoveries persist per dog without duplicate entries',discoverTouch(found,'oreo-frenchie','back').game?.touchDiscoveries.length===1&&TOUCH_PREFERENCES['oreo-frenchie']!==TOUCH_PREFERENCES['paolo-pug']);
const beforeOuting={...pantry,trust:45,arousal:55,life:{...dailyLife(pantry),boredom:65,bladder:60}};
const afterOuting=completeParkWalk(beforeOuting,noon,12,180);
ok('a real outing returns a calmer, closer, relieved dog and food money',afterOuting.trust===48&&afterOuting.arousal===47&&afterOuting.life?.boredom===40&&afterOuting.life?.bladder===0&&gameState(afterOuting).coins===gameState(beforeOuting).coins+3);
ok('opening the park or standing still earns no outing reward',completeParkWalk(beforeOuting,noon,0,0)===beforeOuting&&completeParkWalk(beforeOuting,noon,12,0)===beforeOuting);
ok('outing rewards cannot be farmed by repeated return visits',completeParkWalk(afterOuting,noon+60000,12,180)===afterOuting);
ok('sleeping or sick dogs cannot earn exercise rewards',completeParkWalk({...beforeOuting,sick:true},noon,12,180).trust===45&&completeParkWalk({...beforeOuting,sleep:{...beforeOuting.sleep,asleep:true}},noon,12,180).trust===45);
ok('invalid movement evidence cannot award a walk',completeParkWalk(beforeOuting,noon,NaN,180)===beforeOuting);
const hello=socialize(pantry,noon);
ok('social greeting grows gently and cannot farm repeated frames',hello.personality.sociability>pantry.personality.sociability&&socialize(hello,noon+1000)===hello);
{const at=(h:number,m=0)=>new Date(2026,10,4,h,m).getTime(),all=['expo-2021','mali-2022','oreo-frenchie','paolo-pug','shiba-chai'],out=(yours:string,t:number)=>all.filter(id=>id!==yours&&inPark(id,yours,t)).length;
 ok('the whole pack is out from 07:30 to 20:00',all.every(y=>[at(7,30),at(12),at(19,59)].every(t=>out(y,t)===4)));
 ok('the park is quiet at night and never empty',all.every(y=>out(y,at(3))===1&&out(y,at(23))===1));
 ok('dogs go home and come back by the clock',!inPark('paolo-pug','expo-2021',at(20))&&inPark('mali-2022','expo-2021',at(20))&&!inPark('mali-2022','expo-2021',at(21))&&outAt('paolo-pug')==='07:30');
 let s=pantry,t=noon;const met=()=>gameState(s).friends['mali-2022']?.met??0;
 s=socialize(s,t,'mali-2022');s=socialize(s,t+60_000,'mali-2022');
 ok('one meeting counts every ten minutes',met()===1&&friendLevel(gameState(s).friends['mali-2022'])===1);
 for(let i=1;i<FRIEND_AT;i++)s=socialize(s,t+=MEETING_GAP_MS,'mali-2022');const friend=friendLevel(gameState(s).friends['mali-2022']);
 for(let i=FRIEND_AT;i<CLOSE_FRIEND_AT;i++)s=socialize(s,t+=MEETING_GAP_MS,'mali-2022');
 ok('friendship grows from repeated meetings',friend===2&&friendLevel(gameState(s).friends['mali-2022'])===3);
 ok('an unknown or damaged friend is not believed',Object.keys(gameState(socialize(pantry,noon,'stranger')).friends).length===0&&Object.keys(gameState({...pantry,game:{...gameState(pantry),friends:{'mali-2022':{met:'x'},evil:{met:9,last:0}} as never}}).friends).length===0&&Object.keys(gameState({...pantry,game:{...gameState(pantry),friends:undefined as never}}).friends).length===0);}
ok('a clock moved back does not freeze a friendship',gameState(socialize({...pantry,game:{...gameState(pantry),lastGreetingAt:noon+9e8,friends:{'mali-2022':{met:3,last:noon+9e8}}}},noon,'mali-2022')).friends['mali-2022'].met===4);
ok('sleeping dog cannot socialize',socialize({...pantry,sleep:{...pantry.sleep,asleep:true}},noon).game===undefined);
ok('repertoire has twenty distinct expressions',DOG_BEHAVIOURS.length===20&&new Set(DOG_BEHAVIOURS).size===20);
ok('sleep has no playful idle candidates',behaviourPool({...pantry,sleep:{...pantry.sleep,asleep:true}}).every(b=>b==='sleeping'));
ok('low energy never selects zooming or play bow',!behaviourPool({...pantry,needs:{...pantry.needs,energy:10}}).some(b=>['trotting','play-bow'].includes(b)));
ok('lonely dog seeks contact',behaviourPool({...pantry,call:{reason:'lonely',since:noon}}).includes('paw-screen'));
{// The diary: lows only fall, care adds up, unchanged moments write nothing, missing days stay missing.
 const t=new Date(2026,10,4,12).getTime(),day=86_400_000,at=(hunger:number)=>({...createPetState(t),needs:{hunger,energy:50,hygiene:60}});
 const a=noteDay({},at(70),1,t),b=noteDay(a,at(40),0,t+60_000),c=noteDay(b,at(90),2,t+120_000);
 ok('a diary day keeps the lowest reading and adds up care',c['2026-11-04'].low[0]===40&&c['2026-11-04'].care===3);
 ok('nothing new writes nothing',noteDay(c,at(90),0,t+180_000)===c);
 const later=lastDays(noteDay(c,at(80),0,t+2*day),t+2*day);
 ok('a day without a visit stays empty',later.length===14&&!!later[13].page&&later[12].page===null&&later[11].page?.care===3&&later[0].page===null);
 ok('after midnight still belongs to the evening before',Object.keys(noteDay({},at(70),0,new Date(2026,10,5,1).getTime()))[0]==='2026-11-04');
 ok('the diary forgets after four weeks',Object.keys(Array.from({length:40},(_,i)=>i).reduce((d,i)=>noteDay(d,at(70),0,t+i*day),{})).length===28);
 ok('four weeks are calendar weeks, also for a rare visitor',Object.keys(Array.from({length:12},(_,i)=>i).reduce((d,i)=>noteDay(d,at(70),0,t+i*7*day),{})).length===4);
 ok('a page from a clock set ahead is dropped',Object.keys(noteDay({'2027-01-01':{low:[1,1,1,1],care:1}},at(70),0,t)).join()==='2026-11-04');
 ok('a damaged diary is not believed',Object.keys(readDays({'2026-11-04':{low:[1,2,3],care:1},'2026-11-05':{low:[1,2,3,400],care:1},'2026-11-06':null,x:{low:[1,2,3,4],care:1},'2026-11-07':{low:[1,2,3,4],care:-1}})).length===0&&Object.keys(readDays('x')).length===0);
 // Life stages and keepsakes come from the record alone.
 const grown=(n:number)=>({...createPetState(t),trust:20,growth:{adoptedAt:t,seed:'x',careDays:Array.from({length:n},(_,i)=>String(i)),day:'',daySeconds:0}});
 ok('a puppy invites play before he trusts you; an adult waits for trust; an old dog naps instead of trotting',behaviourPool(grown(0)).includes('play-bow')&&!behaviourPool(grown(8)).includes('play-bow')&&behaviourPool({...grown(8),trust:90,needs:{hunger:90,energy:90,hygiene:90}}).includes('trotting')&&!behaviourPool({...grown(28),trust:90,needs:{hunger:90,energy:90,hygiene:90}}).includes('trotting')&&behaviourPool({...grown(28),needs:{hunger:90,energy:90,hygiene:90}}).includes('resting'));
 ok('a new dog has no keepsakes, and a dog that never was a puppy has no puppy collar',keepsakes(grown(0)).length===0&&keepsakes(createPetState(t)).length===0&&keepsakes(grown(7)).map(k=>k.id).join()==='paw'&&keepsakes(grown(28)).map(k=>k.id).join()==='paw,collar');
}
ok('random idle choice does not immediately repeat',chooseBehaviour(pantry,'watching',()=>0).kind!=='watching');
const earlyRiser={...pantry,game:{...gameState(pantry),wakeMinute:360},sleep:{...pantry.sleep,asleep:true,fellAsleepAt:new Date(2026,9,29,22).getTime()},updatedAt:new Date(2026,9,30,5,55).getTime(),needs:{...pantry.needs,energy:90}};
const lateSleeper={...earlyRiser,game:{...gameState(earlyRiser),wakeMinute:450}};
ok('individual wake habits separate early and late sleepers',!decay(earlyRiser,new Date(2026,9,30,6,5).getTime()).sleep.asleep&&decay(lateSleeper,new Date(2026,9,30,6,5).getTime()).sleep.asleep);

const puppy={...createPetState(noon),growth:{adoptedAt:noon,seed:'test-owner',careDays:[],day:'2026-10-30',daySeconds:0}};
const firstDay=growCompanion(puppy,60,noon),sameDay=growCompanion(firstDay,60,noon+1000);
ok('owned puppy starts smaller with an independent identity',growthStage(puppy).name==='Puppy'&&growthStage(puppy).scale<.7);
ok('active care earns one growth day, not repeated tapping',firstDay.growth?.careDays.length===1&&sameDay.growth?.careDays.length===1);
ok('idle absence alone never grows a puppy',growthStage(decay(puppy,noon+24*60*minute)).progress===0);
let grown:PetState=puppy;for(let day=0;day<7;day++)grown=growCompanion(grown,60,noon+day*24*60*minute);
ok('seven distinct care days reach full size',growthStage(grown).name==='Adult'&&growthStage(grown).scale===1);
const petter=interact(pantry,'pet',noon).state,walker=interact(pantry,'walk',noon).state;
ok('care histories shape different personalities',petter.personality.sociability>walker.personality.sociability&&walker.personality.boldness>petter.personality.boldness);
const socialPuppy:PetState={...puppy,needs:{hunger:82,energy:82,hygiene:82}};
let company=socialPuppy;
for(let day=0;day<10;day++)company=interact(company,'pet',noon+day*60_000).state;
const invitation=(dog:PetState)=>Array.from({length:1000},(_,i)=>chooseBehaviour(dog,'watching',()=>i/1000))
  .filter(({kind})=>kind==='nose-nudge'||kind==='tail-wag').length;
const afterCompany={...socialPuppy,personality:company.personality};
ok('an owned dog with a history of affection seeks company more often',invitation(afterCompany)>invitation(socialPuppy));
ok('starter dogs keep their baseline house habits',invitation({...afterCompany,growth:undefined})===invitation({...socialPuppy,growth:undefined}));


console.log('\nLIVE PARK MESSAGES');
const liveDog = { name: 'Expo', breed: 'Thai Bangkaew Dog', art: 'expo-2021', owner: "Expo's person", coat: { base: '#ece7de', light: '#f8f6f1', dark: '#211c18' } };
ok('a proper hello is accepted', parseClient(JSON.stringify({ t: 'hello', id: 'abcd1234efgh', dog: liveDog }))?.t === 'hello');
ok('broken JSON is dropped', parseClient('{"t":"hello"') === null);
{
  const grownOf = (grown: unknown) => { const m = parseClient(JSON.stringify({ t: 'hello', id: 'abcd1234efgh', dog: { ...liveDog, grown } })); return m?.t === 'hello' ? m.dog.grown : 'dropped'; };
  ok('a friend\'s puppy arrives as a puppy', grownOf(0.25) === 0.25);
  ok('growth is clamped to 0..1', grownOf(7) === 1 && grownOf(-2) === 0);
  ok('an older app without growth still joins', grownOf(undefined) === undefined);
}
ok('an unknown message type is dropped', parseClient(JSON.stringify({ t: 'admin', id: 'x' })) === null);
const leaky = parseClient(JSON.stringify({ t: 'hello', id: 'abcd1234efgh', dog: { ...liveDog, microchip: 'TH-985141002849102', vet: 'Thonglor' } }));
ok('record fields never pass through, even if a client sends them', leaky?.t === 'hello' && !JSON.stringify(leaky).includes('985141') && !JSON.stringify(leaky).includes('Thonglor'));
const marked = parseClient(JSON.stringify({ t: 'hello', id: 'abcd1234efgh', dog: { ...liveDog, name: '<img src=x>Mochi' } }));
ok('markup is stripped from names', marked?.t === 'hello' && !marked.dog.name.includes('<'));
ok('a bad coat colour rejects the dog', parseClient(JSON.stringify({ t: 'hello', id: 'abcd1234efgh', dog: { ...liveDog, coat: { ...liveDog.coat, base: 'red; drop' } } })) === null);
const far = parseClient(JSON.stringify({ t: 'intent', x: 1e9, y: -1e9, mode: 'chase', hungry: false, asleep: false }));
ok('positions are clamped to the park', far?.t === 'intent' && far.x === WORLD.maxX && far.y === WORLD.minY);
ok('an oversized message is dropped', parseClient(JSON.stringify({ t: 'pet', target: 'abcd1234', pad: 'x'.repeat(2000) })) === null);
const bucket = { start: 0, count: 0 };
let allowed = 0;
for (let i = 0; i < RATE_LIMIT + 10; i++) if (withinRate(bucket, 1000)) allowed++;
ok('a flooding connection is cut off at the limit', allowed === RATE_LIMIT);
ok('the limit resets after ten seconds', withinRate(bucket, 12_000));
const room = newRoomName();
ok('a new room name is valid and hard to guess', validRoom(room) && room.split('-')[2].length === 8, room);
ok('a path-like room name is refused', !validRoom('../../etc') && !validRoom('a'));

console.log('\nEACH DOG BEING ITSELF IN THE PARK');
const share = (art: string, act: Activity) => { let n = 0; for (let i = 0; i < 1000; i++) if (chooseActivity(art, i / 1000, true) === act) n++; return n / 1000; };
ok('Oreo starts chases more than any other dog', ['expo-2021', 'mali-2022', 'paolo-pug', 'shiba-chai'].every((d) => share('oreo-frenchie', 'chase') > share(d, 'chase')));
ok('Paolo naps; Oreo never does', share('paolo-pug', 'nap') > 0.25 && share('oreo-frenchie', 'nap') === 0);
ok('Expo keeps watch from a lookout', share('expo-2021', 'lookout') > 0.3);
ok('Mali goes to the bowl; Expo does not', share('mali-2022', 'bowl') > 0.2 && share('expo-2021', 'bowl') === 0);
ok('Hachiku waits by the bench, and rarely visits', share('shiba-chai', 'wait') > 0.3 && share('shiba-chai', 'visit') < 0.1);
ok('with no friend free, nobody tries to chase or visit', [0, 0.3, 0.6, 0.99].every((r) => !['chase', 'visit'].includes(chooseActivity('oreo-frenchie', r, false))));
const visits = (sociability: number) => Array.from({length:1000},(_,index)=>chooseActivity('oreo-frenchie',index/1000,true,sociability)).filter(activity=>activity==='visit').length;
ok('social care changes the chance an owned Oreo visits another dog', visits(.8)>visits(0)&&visits(0)>visits(-.8));
const socialOreo = Array.from({length:24},(_,index)=>(index+1)*31_000).reduce((dog,now)=>socialize(dog,now),createPetState(0));
ok('ordinary social encounters accumulate a trait used in activity choice',visits(socialOreo.personality.sociability)>visits(0));
ok('the owned dog still needs a free friend', Array.from({length:100},(_,index)=>chooseActivity('oreo-frenchie',index/100,false,1)).every(activity=>activity!=='visit'&&activity!=='chase'));


console.log('\nNEGLECT: HE RUNS AWAY, HE NEVER DIES');
const t0 = new Date(2026, 9, 31, 12).getTime();
const neglected = decay({ ...createPetState(t0), trust: 70 }, t0 + 4 * 86_400_000);
ok('four days without care: he has run away', !!neglected.away, `hunger ${neglected.needs.hunger}`);
ok('a dog cared for yesterday stays home', !decay(createPetState(t0), t0 + 86_400_000).away);
ok('a well-fed dog does not run away even if left alone', !maybeRunAway({ ...createPetState(t0), needs: { hunger: 80, energy: 50, hygiene: 50 } }, t0 + 4 * 86_400_000).away);
let coaxing = neglected, home = false;
for (let i = 0; i < COAX_PETS; i++) ({ state: coaxing, home } = coax(coaxing, t0 + 5 * 86_400_000 + i));
ok('a few gentle pets bring him home', home && !coaxing.away);
ok('he comes home trusting you less', coaxing.trust <= RETURN_TRUST);
ok('nothing in neglect ends a dog', !JSON.stringify(neglected).match(/dead|died|death/i));

// ---- capturing: Sit first, and you have to be watching ----
const fresh = createPetState(t0);
ok('a new dog knows no words', captureOf(fresh, 'sit').association === 0);
ok('only Sit is open at first', isUnlocked(fresh, 'sit') && !isUnlocked(fresh, 'down') && !isUnlocked(fresh, 'fetch'));
ok('Down waits behind Sit', lockedBehind(fresh, 'down') === 'sit');
ok('an untrained dog rarely offers the sit', offerChance(0) < 0.2);
ok('a trained dog nearly always does', offerChance(1) > 0.9);
ok('a mark without a pet is not a catch', pair(captureOf(fresh, 'sit'), false).pairings === 0 && pair(captureOf(fresh, 'sit'), false).association === 0);
ok('a mark plus a pet beats a mark alone', pair(captureOf(fresh, 'sit'), true).association > pair(captureOf(fresh, 'sit'), false).association);
ok('a mark at the wrong moment costs', wrongMark({ association: 0.5, pairings: 3 }).association < 0.5);
ok('a wrong mark never goes below nothing', wrongMark({ association: 0, pairings: 0 }).association === 0);
let sitting = captureOf(fresh, 'sit'), reps = 0;
while (sitting.association < LEARNED) { sitting = pair(sitting, true); reps++; }
ok('Sit is learned in a handful of good pairings', reps >= 4 && reps <= 6, `${reps} reps`);
const learnedDay = new Date(2026, 10, 3, 15).getTime(), nextDay = learnedDay + 20 * 3_600_000;
const sat = withCapture(fresh, 'sit', sitting, learnedDay);
ok('learning Sit opens Down the next day, and only Down', isUnlocked(sat, 'down', nextDay) && !isUnlocked(sat, 'paw', nextDay));
ok('one new word a day: Down stays shut for the rest of the day Sit was learned', !isUnlocked(sat, 'down', learnedDay + 3 * 3_600_000) && opensTomorrow(sat, 'down', learnedDay + 3 * 3_600_000) && !opensTomorrow(sat, 'down', nextDay));
ok('the learned word itself stays open to practise the same day', isUnlocked(sat, 'sit', learnedDay + 60_000) && nextTeachable(sat, learnedDay + 60_000) === 'sit' && nextTeachable(sat, nextDay) === 'down');
ok('the day a word was learned is recorded once and never moves', captureOf(withCapture(sat, 'sit', pair(captureOf(sat, 'sit'), true), nextDay), 'sit').learnedAt === learnedDay);
ok('setting the clock back a day does not open the next word', !isUnlocked(sat, 'down', learnedDay - 30 * 3_600_000));
ok('one minute past midnight is tomorrow', isUnlocked(withCapture(fresh, 'sit', sitting, new Date(2026, 10, 3, 23, 59).getTime()), 'down', new Date(2026, 10, 4, 0, 1).getTime()));
{ const two = withCapture(withCapture(fresh, 'sit', sitting, learnedDay - 26 * 3_600_000), 'down', sitting, learnedDay);
  ok('the day Down is learned, Paw waits for tomorrow', !isUnlocked(two, 'paw', learnedDay + 3_600_000) && isUnlocked(two, 'paw', nextDay)); }
ok('words known before this rule hold nothing back', isUnlocked({ ...fresh, capture: { sit: { association: 1, pairings: 5 } } } as PetState, 'down', learnedDay));
{ // Trust is a record of consistency, not of tapping.
  let s = fresh, t = fresh.updatedAt; for (let i = 0; i < 11; i++) { t += 2500; s = interact(s, 'pet', t).state; }
  ok('eleven pets in a row earn trust once', near(s.trust, fresh.trust + 4, .05), `${s.trust}`);
  const later = interact(s, 'pet', t + TRUST_REST_MS + 1000).state;
  ok('a pet after the ten-minute rest earns trust again', later.trust > s.trust + 3);
  const mixed = interact(interact(fresh, 'pet', fresh.updatedAt + 2500).state, 'groom', fresh.updatedAt + 5000).state;
  ok('different kinds of care each earn their own trust', near(mixed.trust, fresh.trust + 7, .05));
  {const bored={...s,life:{...dailyLife(s),boredom:60},arousal:60},again=interact(bored,'pet',t+2500).state;
   ok('every pet still does its job on the mood, trust or not', dailyLife(again).boredom<60&&again.arousal<60&&again.trust<=bored.trust);}
  // Best award in the window, not the first one.
  const lost=earnTrust(fresh,'cups',1,1000),won=earnTrust(lost,'cups',3,60_000),again=earnTrust(won,'cups',3,120_000);
  ok('a small award followed by a bigger one in the same rest tops up to the bigger', lost.trust===fresh.trust+1&&won.trust===fresh.trust+3&&again.trust===fresh.trust+3);
  ok('the rest runs from the first award, not from the top-up', earnTrust(won,'cups',3,1000+TRUST_REST_MS).trust===fresh.trust+6);
  const miss=chargeTrust(fresh,'practice-miss',.5,1000);
  ok('a mistake costs trust once per rest, however often it is repeated', miss.trust===fresh.trust-.5&&chargeTrust(miss,'practice-miss',.5,5000).trust===miss.trust&&chargeTrust(miss,'practice-miss',.5,1000+TRUST_REST_MS).trust===fresh.trust-1);
  const future=earnTrust(fresh,'pet',4,fresh.updatedAt+30*24*3_600_000);
  ok('a stamp from a clock that ran ahead does not lock the kind', earnTrust(future,'pet',4,fresh.updatedAt+3_600_000).trust===future.trust+4);
  // The quiet-time reward and real-dog reps rest like everything else.
  const quiet=(st:PetState,at:number)=>calmInteraction({...st,arousal:30,calmSince:at-10_000,lastCalmRewardAt:undefined},'rewardCalm',at,'Expo').state;
  const c1=quiet(fresh,fresh.updatedAt+20_000),c2=quiet(c1,fresh.updatedAt+120_000);
  ok('rewarding calm earns trust once per rest but calm every time', c1.trust===fresh.trust+2&&c2.trust===c1.trust&&c2.discipline===c1.discipline+5, `${c1.trust} ${c2.trust} ${c1.discipline} ${c2.discipline}`);
  ok('earnTrust never takes trust away and ignores zero', earnTrust(fresh, 'x', 0, 1) === fresh && earnTrust(fresh, 'x', -5, 1) === fresh);
}
ok('an old save keeps a skill it already had', captureOf({ ...fresh, lessons: { down: { ...newLesson(), stage: 2 } } }, 'down').association >= LEARNED);

// ---- three cups ----
ok('a new nose beats chance, barely', noseAccuracy(0) > 1/3 && noseAccuracy(0) < .5);
ok('a practised nose is good, never perfect', noseAccuracy(1) > .8 && noseAccuracy(1) < 1);
ok('a sure nose picks the bone', pickCup(1, [0, 1, 2], 1, () => 0) === 1);
ok('a miss picks a cup without the bone', pickCup(1, [0, 1, 2], 0, () => .99) !== 1);
ok('the last cup left is always the bone', pickCup(2, [2], 0, () => .99) === 2);

// ---- a life: character, wish, birthday, calls when closed ----
{
  const t0 = Date.UTC(2026, 10, 2, 3); // 10:00 Bangkok
  const grown = (s: PetState): PetState => ({ ...s, growth: { adoptedAt: t0 - 8 * 86_400_000, seed: 's', careDays: ['a','b','c','d','e','f','g'], day: 'g', daySeconds: 0 } });
  const base = grown(createPetState(t0));
  let played = base; for (let i = 0; i < 8; i++) played = logCare(played, 'play'); for (let i = 0; i < 4; i++) played = logCare(played, 'feed');
  ok('a dog raised on games grows Playful', characterOf(played) === 'Playful');
  let stroked = base; for (let i = 0; i < 9; i++) stroked = logCare(stroked, 'pet'); stroked = logCare(stroked, 'feed');
  ok('a dog raised on strokes grows Clingy', characterOf(stroked) === 'Clingy');
  let left = base; for (let i = 0; i < 4; i++) left = logCare(left, 'missed');
  ok('a dog whose calls go unanswered grows Independent', characterOf(left) === 'Independent');
  ok('a dog with little on record is Steady', characterOf(base) === 'Steady');
  ok('the same record always gives the same dog', characterOf(played) === characterOf({ ...played }));
  const puppy = { ...base, growth: { ...base.growth!, careDays: ['a'] } };
  ok('a puppy has no character yet', revealCharacter(puppy, t0).revealed === null);
  ok('an empty record waits before choosing', revealCharacter(base, t0).revealed === null);
  const shown = revealCharacter(played, t0);
  ok('a grown dog shows who he became, once', shown.revealed === 'Playful' && revealCharacter(logCare(shown.state, 'missed'), t0).revealed === null);
  const w = wishFor(base, t0);
  ok('the wish holds all day', wishFor(base, t0 + 3_600_000).kind === w.kind);
  ok('no trick wish before he knows a word', w.kind !== 'trick');
  const g = grantWish(base, w.kind, t0);
  ok('granting the wish gives trust', g.granted && g.state.trust === Math.min(100, base.trust + WISH_TRUST));
  ok('a wish is granted once a day', !grantWish(g.state, w.kind, t0).granted);
  ok('the wrong thing does not grant it', !grantWish(base, (['walk','play','pet','cups'] as const).find(k => k !== w.kind)!, t0).granted);
  ok('a month-birthday on day 30', birthday({ ...base, growth: { ...base.growth!, adoptedAt: t0 - 30 * 86_400_000 } }, t0) === '1 month old today');
  ok('no birthday on an ordinary day', birthday(base, t0) === null);
  const late = Date.UTC(2026, 10, 2, 16); // 23:00 Bangkok
  ok('a call at 23:00 waits until 07:00', new Date(outOfQuietHours(late) + 7 * 3_600_000).getUTCHours() === 7 && outOfQuietHours(late) > late);
  ok('a call at 03:00 waits until 07:00 the same day', outOfQuietHours(Date.UTC(2026,10,1,20)) === Date.UTC(2026,10,2,0));
  ok('a call at 10:00 goes as it is', outOfQuietHours(t0) === t0);
  const next = nextCallAt({ ...base, updatedAt: t0 }, t0);
  ok('a fed dog calls hours later, never at once', !!next && next.at - t0 >= 2 * 3_600_000, next ? `${((next.at - t0) / 3_600_000).toFixed(1)}h ${next.reason}` : 'none');
}


// ============================================================
// THE CONDITIONING MATHEMATICS (Rescorla–Wagner, Pearce–Hall)
// ============================================================
{
  const t0 = Date.UTC(2026, 10, 3, 9);
  const mk = () => ({ strengths: {} as Record<string, number>, memory: {} as Record<string, import('./conditioning').CueMemory> });

  // ACQUISITION: pairings approach λ=1, each increment smaller than the last
  // — the decelerating curve real conditioning shows.
  // measure consecutive increments properly
  const seq = mk();
  const inc: number[] = [];
  let prev = 0;
  for (let i = 0; i < 12; i++) {
    reinforceCue(seq, 'walkies', 0.7, t0 + i * 60_000);
    inc.push(seq.strengths['walkies'] - prev);
    prev = seq.strengths['walkies'];
  }
  ok('acquisition approaches the asymptote', seq.strengths['walkies'] > 0.85);
  ok('the acquisition curve decelerates', inc.slice(0, 4).every((d, i) => i === 0 || d <= inc[i - 1] + 1e-9));
  ok('learning is fast early, slow late', inc[0] > inc[inc.length - 1] * 5);

  // ADAPTIVE ATTENTION (Pearce–Hall): α falls as the cue becomes predictable.
  ok('attention drops once the outcome is fully predicted', (seq.memory['walkies']?.alpha ?? 1) < 0.3);

  // BLOCKING (Kamin): a novel cue paired alongside a fully-predicting cue
  // learns far less than the same cue trained ALONE, because the compound's
  // shared error is nearly zero. The trained cue may still take the residue.
  const blk = mk();
  for (let i = 0; i < 20; i++) reinforceCue(blk, 'dinner', 1, t0 + i * 60_000);
  const compound = rescorlaWagnerCompound(
    [blk.strengths['dinner'], 0],
    [blk.memory['dinner'].alpha, 0.6],
    1
  );
  const alone = rescorlaWagner(0, 0.6, 1);
  ok('the trained cue only takes the residue', compound.vs[0] >= blk.strengths['dinner'] && compound.vs[0] < 1.0001);
  ok('a cue paired with a predicting cue is blocked', compound.vs[1] < 0.03 && compound.vs[1] < alone.v / 5, `compound ${compound.vs[1].toFixed(3)} vs alone ${alone.v.toFixed(3)}`);

  // EXTINCTION: cue said, window closes with no outcome — the belief weakens,
  // and omission surprises, raising attention.
  const ext = mk();
  for (let i = 0; i < 15; i++) reinforceCue(ext, 'treat', 1, t0 + i * 60_000);
  const before = ext.strengths['treat'], attentionBefore = ext.memory['treat'].alpha;
  const dV = extinguishCue(ext, 'treat', t0 + 10 * 60_000);
  ok('an omitted outcome weakens the belief', dV < 0 && ext.strengths['treat'] < before);
  ok('omission raises attention', ext.memory['treat'].alpha > attentionBefore);
  ok('the peak is remembered through extinction', ext.memory['treat'].peak >= before - 1e-9);

  // SPONTANEOUS RECOVERY: after a rest, the extinguished cue partly returns,
  // never past its remembered peak.
  const rec = mk();
  for (let i = 0; i < 15; i++) reinforceCue(rec, 'ball', 1, t0 + i * 60_000);
  const peak = rec.memory['ball'].peak;
  for (let i = 0; i < 4; i++) extinguishCue(rec, 'ball', t0 + 600_000 + i * 60_000);
  const afterExt = rec.strengths['ball'];
  spontaneousRecovery(rec, 8, t0 + 600_000 + 3 * 60_000 + 9 * 3_600_000);
  ok('a rested cue recovers toward its peak', rec.strengths['ball'] > afterExt);
  ok('recovery is partial, never past the peak', rec.strengths['ball'] <= peak + 1e-9 && rec.strengths['ball'] < peak * 0.95);
  ok('no recovery without rest', (() => {
    const fresh = mk();
    for (let i = 0; i < 10; i++) reinforceCue(fresh, 'sit', 1, t0 + i * 60_000);
    extinguishCue(fresh, 'sit', t0 + 10 * 60_000);
    const beforeRest = fresh.strengths['sit'];
    spontaneousRecovery(fresh, 2, t0 + 11 * 60_000);
    return fresh.strengths['sit'] === beforeRest;
  })());

  // Exercise the game path too: one spoken cue is one trial, not a reward
  // multiplier followed by an omission penalty for food already delivered.
  const pet = createPetState(t0);
  const waiting = communicate(pet, 'dinner', t0 + 1000).state;
  const rewarded = interact(waiting, 'feed', t0 + 2000).state;
  const repeated = interact(rewarded, 'pet', t0 + 3000).state;
  ok('one spoken cue consumes only one delivered outcome', repeated.cueMemory?.dinner.pairings === 1);
  ok('a rewarded cue is no longer awaiting an outcome', rewarded.lastCue === undefined && rewarded.lastCueAt === undefined);
  ok('rewarded cues are not later extinguished as omissions', near(decay(rewarded, t0 + 6 * 60_000).associations.dinner, rewarded.associations.dinner));
  const omitted = decay(communicate({...pet, associations:{dinner:0.8}}, 'dinner', t0 + 1000).state, t0 + 32_000);
  ok('an unanswered cue expires at the same thirty-second pairing window', omitted.lastCue === undefined && omitted.associations.dinner < 0.8);
  const sickCue = communicate({...pet, sick:true}, 'ball', t0 + 1000).state;
  ok('a refused game does not teach a cue', !interact(sickCue, 'play', t0 + 2000).state.associations.ball);
  ok('cleaning an already clean stage does not teach a cue', !interact(communicate(pet, 'tidy', t0 + 1000).state, 'clean', t0 + 2000).state.associations.tidy);

  // Continuous decay must not turn partial recovery into complete recovery,
  // nor depend on whether the player keeps the page open between check-ins.
  const resting = {strengths:{ball:0.1},memory:{ball:{peak:1,alpha:0.6,lastPairAt:t0,lastSeenAt:t0,pairings:4}}};
  const oneStep = structuredClone(resting), smallSteps = structuredClone(resting);
  spontaneousRecovery(oneStep, 24, t0 + 24 * 3_600_000);
  for(let i=1;i<=8640;i++) spontaneousRecovery(smallSteps, 10/3600, t0 + i*10_000);
  ok('recovery agrees across one long absence and small active ticks', near(oneStep.strengths.ball,smallSteps.strengths.ball));
  ok('recovery stays below its partial remembered limit across many ticks', smallSteps.strengths.ball <= 0.1 + 0.9*0.35 + 1e-9);

  // PERSISTENCE through the dog's own decay loop: a month of quiet hours
  // leaves the cue's memory alive and its strength above the extinction
  // floor — the memory survives, dimmed, ready to relearn fast.
  const per = mk();
  for (let i = 0; i < 15; i++) reinforceCue(per, 'dinner', 1, t0 + i * 60_000);
  spontaneousRecovery(per, 72, t0 + 72 * 3_600_000);
  ok('the cue book survives quiet days', Object.keys(per.memory).length === 1 && per.memory['dinner'].peak > 0.9);

  // CANINE VITALS & VETERINARY PHYSIQUE / PSYCHE
  console.log('\nCANINE PHYSIQUE & PSYCHE');
  const demoDog = DEFAULT_DOGS[0];
  const healthyState = createPetState(t0);
  const vHealthy = computeCanineVitals(demoDog, healthyState);
  ok('WSAVA BCS is 5/9 ideal when nourished', vHealthy.physique.bcsScore === 5 && vHealthy.physique.bcsLabel === 'Ideal');
  ok('normothermic baseline temperature', vHealthy.physique.temperatureC === 38.4);
  ok('healthy resting heart rate within canine norm (60-100 bpm)', vHealthy.physique.heartRateBpm >= 60 && vHealthy.physique.heartRateBpm <= 100);

  const hungryState = { ...healthyState, needs: { ...healthyState.needs, hunger: 15 } };
  const vHungry = computeCanineVitals(demoDog, hungryState);
  ok('severe hunger lowers BCS to under-conditioned', vHungry.physique.bcsScore === 3);

  const sleepingState = { ...healthyState, sleep: { ...healthyState.sleep, asleep: true } };
  const vSleep = computeCanineVitals(demoDog, sleepingState);
  ok('resting heart rate drops during sleep', vSleep.physique.heartRateBpm < vHealthy.physique.heartRateBpm);
  ok('respiratory rate slows to diaphragmatic sleep rhythm', vSleep.physique.respiratoryRate <= 15);

  const sickState = { ...healthyState, sick: true };
  const vSick = computeCanineVitals(demoDog, sickState);
  ok('illness manifests pyrexia (>39.2°C)', vSick.physique.temperatureC >= 39.5);
  ok('illness elevates respiration (tachypnea)', vSick.physique.respiratoryRate > vHealthy.physique.respiratoryRate);

  const arousedState = { ...healthyState, arousal: 85 };
  const vAroused = computeCanineVitals(demoDog, arousedState);
  ok('high arousal triggers sympathetic dominance', vAroused.psyche.autonomicState.includes('Sympathetic'));
}

  // Park canopies: the walkable ellipse must sit inside the DRAWN crown of each drawn tree.
  {
    const scenery=parkScenery();
    const drawn=[...scenery.matchAll(/translate\((-?\d+) (-?\d+)\) scale\(([\d.]+)\)"><ellipse cy="65" rx="90"/g)].map(m=>({x:+m[1],y:+m[2],s:+m[3]}));
    ok('the four canopy trees are exactly the four drawn trees',drawn.length===TREES.length&&drawn.every((d,i)=>d.x===TREES[i].x&&d.y===TREES[i].y&&d.s===TREES[i].s));
    const crownD=scenery.match(/fill="#386344"/)&&scenery.match(/<path d="(M-83-55[^"]+)" fill="#386344"/)?.[1];
    const nums=(crownD??'').match(/-?\d+(?:\.\d+)?/g)?.map(Number)??[];
    const xs=nums.filter((_,i)=>i%2===0),ys=nums.filter((_,i)=>i%2===1);
    const box={l:Math.min(...xs),r:Math.max(...xs),t:Math.min(...ys),b:Math.max(...ys)};
    ok('the drawn crown was found',nums.length>20&&box.r-box.l>150);
    ok('the walkable ellipse lies inside the drawn crown',CROWN.cx-CROWN.rx>=box.l&&CROWN.cx+CROWN.rx<=box.r&&CROWN.cy-CROWN.ry>=box.t&&CROWN.cy+CROWN.ry<=box.b);
    ok('and covers most of it',2*CROWN.rx>=.8*(box.r-box.l)&&2*CROWN.ry>=.8*(box.b-box.t));
    ok('the crown centre of each tree is on its canopy',TREES.every(t=>canopyAt(t.x+CROWN.cx*t.s,t.y+CROWN.cy*t.s,1)===t.id));
    ok('the ground in front of the trunk is the lawn, not the canopy',TREES.every(t=>canopyAt(t.x,t.y+65*t.s,1)===null));
    ok('just outside the crown rim is the lawn',TREES.every(t=>canopyAt(t.x+(CROWN.cx+CROWN.rx+2)*t.s,t.y+CROWN.cy*t.s,1)===null));
    ok('the crown scales with the park unit',canopyAt(TREES[1].x*1.3+CROWN.cx*TREES[1].s*1.3,TREES[1].y*1.3+CROWN.cy*TREES[1].s*1.3,1.3)==='t2');
    ok('the open lawn is not a canopy',canopyAt(0,0,1)===null);
    {const t=TREES[0],at=(r:number,cur:string|null)=>canopyAt(t.x+(CROWN.cx+CROWN.rx*r)*t.s,t.y+CROWN.cy*t.s,1,cur);
     // r is the rim fraction on the crown's long axis; 1.01..1.025 lies inside the hysteresis band.
     const jitter=[1.01,1.025,1.012,1.02,1.015],run=(start:string|null)=>{let cur=start,flips=0;for(const r of jitter){const next=at(r,cur);if(next!==cur)flips++;cur=next;}return flips;};
     ok('a dog jittering inside the rim band does not flip, whether it started on the canopy or on the lawn',run('t1')===0&&run(null)===0);
     ok('leaving the canopy still happens once the dog is clearly past the rim',at(1.06,'t1')===null);
     ok('entering needs the inner rim: the band alone does not put a lawn dog on the canopy',at(1.02,null)===null&&at(.98,null)==='t1');}
    // The bench is drawn on its ground line: translate(x groundY) scale(k) translate(0 -ground).
    const benchMatch=scenery.match(/data-landmark="bench" transform="translate\((-?[\d.]+) (-?[\d.]+)\) scale\(([\d.]+)\) translate\(0 (-?[\d.]+)\)">[^]*?M-72 -4V-62M72 -4V-62/);
    const [bx,by,bk,bg]=benchMatch?benchMatch.slice(1,5).map(Number):[0,0,0,0],benchTop=by+(-62+bg)*bk,benchLeft=bx-84*bk;
    ok('park bench sits on the lawn in front of the back fence (never hidden by fence rails)',!!benchMatch&&benchTop>-222&&benchLeft>44,`top ${benchTop} left ${benchLeft}`);
    const lastTuft=scenery.lastIndexOf('M-12 2q-2-12-6-14'),firstTree=scenery.indexOf('M-83-55C-113-95');
    ok('ground tufts and flower beds draw beneath tree canopies',lastTuft>0&&firstTree>lastTuft);
  }


/* ---- the one next thing, the meter that moved, the return greeting ---- */
{
  const fed=createPetState(noon),n='Expo';
  const calm={...fed,needs:{hunger:80,energy:80,hygiene:90},trust:60,arousal:50,wish:{...wishOf(fed,noon),done:true}};
  ok('a hungry dog is told to be fed, with a Feed control',nextStep({...calm,needs:{...calm.needs,hunger:20}},n,noon).act==='feed');
  ok('a tired dog is told to bed',nextStep({...calm,needs:{...calm.needs,energy:10}},n,noon).act==='bed');
  ok('a sleeping dog gets words but no control',nextStep({...calm,sleep:{...calm.sleep,asleep:true}},n,noon).act===undefined);
  ok('his lonely call is answered by one tap on Pet',(()=>{const s=nextStep({...calm,call:{reason:'lonely',since:noon}},n,noon);return s.why==='call'&&s.act==='pet';})());
  ok('no step sentence guesses a gender: a female dog is never called him or his',[
    {...calm,away:true},{...calm,arousal:5},{...calm,arousal:95},{...calm,trust:10},{...calm,needs:{...calm.needs,hunger:20}},
    {...calm,needs:{...calm.needs,energy:10}},{...calm,sleep:{...calm.sleep,asleep:true}},{...calm,call:{reason:'lonely',since:noon}},
  ].every(st=>!/\b(him|his|he|her|she|hers)\b/i.test(nextStep(st as typeof calm,'Mali',noon).text)));
  ok('a need outranks his call',nextStep({...calm,needs:{...calm.needs,hunger:20},call:{reason:'lonely',since:noon}},n,noon).why==='need');
  ok('a mess is cleaned, not groomed',nextStep({...calm,poopCount:1},n,noon).act==='clean');
  const open={...calm,wish:{...wishOf(fed,noon),kind:'walk' as const,done:false}};
  ok('an open wish is named with its control',(()=>{const s=nextStep(open,n,noon);return s.why==='wish'&&s.act==='walk'&&/walk/.test(s.text);})());
  ok('a granted wish stops nagging',nextStep({...open,wish:{...open.wish!,done:true}},n,noon).why!=='wish');
  ok('a trick wish opens Practice',nextStep({...open,wish:{...open.wish!,kind:'trick'}},n,noon).act==='practice');
  ok('a cups wish has a control that opens the game',nextStep({...open,wish:{...open.wish!,kind:'cups'}},n,noon).act==='cups');
  // The care console shows the sentence in at most two lines; on a 360 px
  // phone that is about 72 characters (measured: 76 overflowed, 70 fit), and a
  // name may be 24 characters long. A sweep of states reaches the branches; the
  // count of distinct sentences proves the sweep is not testing one line.
  // Dogs are male or female; written guidance that is not tied to a dog's
  // recorded sex says "your dog", never "he".
  ok('training guidance and character lines name no gender',[...STAGES.flatMap(x=>[x.label,x.how]),...Object.values(REAL_DOG).flatMap(x=>[x.lure,x.mistake]),...Object.values(CHARACTER_TEXT)].every(t=>!/\b(he|him|his|she|her|hers)\b/i.test(t)));
  {const name='Abcdefghijklmnopqrstuvwx',seen=new Set<string>();
   for(const hunger of [10,80])for(const energy of [8,80])for(const hygiene of [10,90])for(const poopCount of [0,3])for(const bladder of [0,95])for(const boredom of [0,95])
   for(const trust of [10,60])for(const arousal of [5,50,95])for(const sick of [false,true])for(const calmSince of [undefined,noon])
   for(const extra of [{},{away:true},{sleep:{...calm.sleep,asleep:true}},...(['toilet','bored','hungry','dirty','lonely','sick','tantrum'] as const).map(reason=>({call:{reason,since:noon}})),...(['walk','play','pet','cups','trick'] as const).map(kind=>({wish:{...calm.wish!,kind,done:false}}))]){
    const st={...calm,needs:{hunger,energy,hygiene},poopCount,life:{...calm.life!,bladder,boredom},trust,arousal,sick,calmSince,...extra} as typeof calm;
    seen.add(nextStep(st,name,noon).text);}
   const texts=[...seen];
   ok('the step sweep reaches at least twenty different sentences',texts.length>=20);
   ok('every step sentence fits two phone lines, even with a 24-character name',texts.every(t=>t.length<=72),texts.filter(t=>t.length>72).map(t=>`${t.length}: ${t}`).join(' | '));
   ok('no swept step sentence guesses a gender',texts.every(t=>!/\b(him|his|he|her|she|hers)\b/i.test(t)));}
  ok('a one-point drift is not shown as care',meterChanges({trust:60},{trust:61}).length===0);
  ok('a two-point move is shown, with its sign',(()=>{const c=meterChanges({trust:60,energy:50},{trust:63,energy:48});return c.length===2&&c[0].d===3&&c[1].d===-2;})());
  const then=createPetState(noon),at=(h:number)=>({...then,updatedAt:noon+h*3_600_000});
  ok('a short gap greets no one',welcomeBack(then,at(.2),n)===null);
  ok('a few hours away: glad you are back',/glad you are back/.test(welcomeBack(then,at(2),n)||''));
  ok('half a day away: he missed you',/missed you/.test(welcomeBack(then,at(8),n)||''));
  {const well={...then,needs:{hunger:90,energy:90,hygiene:90},life:{...then.life!,boredom:0,bladder:0}} as typeof then,need=(needs:object,life:object={},extra:object={})=>({...well,needs:{...well.needs,...needs},life:{...well.life!,...life},...extra}) as typeof then;
   ok('a contented dog starts nothing',startsSomething(well,noon,null)===null);
   ok('bored, he brings his toys, also while he calls about it',startsSomething(need({},{boredom:95}),noon,null)==='toys'&&startsSomething(need({},{boredom:95},{call:{reason:'bored',since:noon}}),noon,null)==='toys');
   const h=new Date(noon).getHours()*60;
   ok('peckish, he pushes the bowl over; sooner around the hour you usually arrive',startsSomething(need({hunger:50}),noon,null)==='bowl'&&startsSomething(need({hunger:65}),noon,null)===null&&startsSomething(need({hunger:65}),noon,h)==='bowl'&&startsSomething(need({hunger:65}),noon,h+61)===null&&startsSomething(need({hunger:70}),noon,h)===null);
   ok('an arrival after midnight counts too',startsSomething(need({hunger:65}),new Date(2026,10,4,0,30).getTime(),1440+20)==='bowl');
   ok('a bowl he pushes over is never full, and can always be filled',[...Array(101).keys()].every(hunger=>{const st=need({hunger});return startsSomething(st,noon,h)!=='bowl'||(bowlLevel(hunger)!=='full'&&takeMeal(st).allowed);}));
   ok('the panel asks for the meal the bowl asks for',nextStep(need({hunger:50}),n,noon,true,true).act==='feed'&&nextStep(need({hunger:50}),n,noon).act!=='feed');
   ok('he starts nothing asleep, sick, settling, away or while calling for something else',([{sleep:{...well.sleep,asleep:true}},{sick:true},{calmSince:noon},{away:true},{call:{reason:'toilet',since:noon}}] as object[]).every(x=>startsSomething(need({hunger:50},{boredom:95},x),noon,null)===null));
   const later=(hours:number,needs:object,life:object={})=>({...need(needs,life),updatedAt:well.updatedAt+hours*3_600_000});
   ok('nothing is told about a short absence',whileAway(well,later(.5,{energy:95}),n)===null);
   ok('the story follows what changed, two things at most',whileAway(need({energy:50}),later(5,{energy:80},{boredom:70}),n)===`${n} had a nap and chewed an old toy.`);
   ok('a quiet long absence: he watched the window',whileAway(well,later(4,{energy:80},{boredom:30}),n)===`${n} watched the window.`&&whileAway(well,later(4,{energy:80}),n)===null);
   ok('a sick dog tells no story',whileAway(well,{...later(5,{energy:95},{boredom:70}),sick:true},n)===null);
   ok('a dog who ran away tells no story',whileAway(well,{...later(5,{}),away:true as never},n)===null);}
  ok('a dog who ran away does not greet you',welcomeBack(then,{...at(8),away:true as never},n)===null);
}

console.log('\nA PLAYER WHO COMES ONCE A DAY');
{
  // The conservation law of the care loop: full care once a day, at whatever hour, never returns a sick dog.
  const H=3_600_000,first=new Date(2026,10,1,8).getTime();
  const care=(s0:PetState,t0:number)=>{let s=s0,t=t0;
    for(const a of ['clean','clean','clean','clean','medicine','groom','feed','feed','pet'] as const){
      if(a==='medicine'&&!s.sick)continue;
      if(a==='clean'&&(s.poopCount??0)+dailyLife(s).peeCount===0)continue;
      if(a==='feed'){if(s.needs.hunger>=75)continue;if(gameState(s).portions<1)s=buyFood({...s,together:{day:'',todaySec:0,streak:0,...s.together,totalSec:(s.together?.totalSec??0)+60}}).state;}
      t+=3000;s=interact(s,a,t).state;}
    return s;};
  const week=(hours:number[])=>{let s=createPetState(first),sick=0,mess=0;hours.forEach((h,d)=>{const t=first+d*24*H+(h-8)*H;s=decay(s,t);if(s.sick)sick++;if((s.poopCount??0)+dailyLife(s).peeCount>0)mess++;s=care(s,t);});return {sick,mess,s};};
  const steady=week([19,19,19,19,19,19,19]),jitter=week([22,18,23,17,22,18,23]);
  ok('seven days of one evening visit: never found sick',steady.sick===0,`sick ${steady.sick}/7`);
  ok('seven days of visits at uneven hours (up to 29 h apart): never found sick',jitter.sick===0,`sick ${jitter.sick}/7`);
  ok('a daily player still finds something to do: most days there is a mess to clean',steady.mess>=4&&steady.mess<=7);
  const cared=care(createPetState(first),first);
  ok('one day away leaves a dog who needs care, not a sick one',!decay(cared,first+26*H).sick);
  ok('two days away does make the dog ill (neglect still counts)',!!decay(cared,first+50*H).sick);
  ok('however long the absence, the dog comes back with every meter still on its scale',[80,200,2000].every(h=>{const x=decay(cared,first+h*H);return [x.needs.hunger,x.needs.energy,x.needs.hygiene,x.trust,x.arousal].every(v=>v>=0&&v<=100);}));
  ok('a hidden tab ticking every minute for fourteen hours is the alone clock, not the fast one',(()=>{let s=cared;for(let i=1;i<=14*60;i++)s=decay(s,first+i*60_000,false);return !s.sick&&(s.poopCount??0)+dailyLife(s).peeCount<=1;})());
  // A walk always lets the dog go, even while the outing reward rests.
  const full={...cared,life:{...dailyLife(cared),bladder:90}},t=first+H;
  const walk1=completeParkWalk(full,t,12,180),again={...walk1,life:{...dailyLife(walk1),bladder:80}},walk2=completeParkWalk(again,t+5*60_000,12,180);
  ok('a credited outing empties the bladder',dailyLife(walk1).bladder===0);
  ok('a second walk inside the cooldown still empties the bladder, and pays nothing else',dailyLife(walk2).bladder===0&&walk2.trust===again.trust&&gameState(walk2).coins===gameState(again).coins);
  ok('standing still at the park gate is not a toilet break',completeParkWalk(again,t+5*60_000,2,10)===again);
  {const out1=finishParkOuting(full,t,12,180),needy={...out1.state,life:{...dailyLife(out1.state),bladder:80},call:{reason:'toilet' as const,since:t}},out2=finishParkOuting(needy,t+5*60_000,12,180);
   ok('a stroll inside the cooldown relieves the dog and answers a toilet call, and that is all',dailyLife(out2.state).bladder===0&&out2.state.call===undefined&&!out2.credited&&!out2.wished&&out2.state.lastCareAt===needy.lastCareAt&&(out2.state.careLog?.walk??0)===(needy.careLog?.walk??0)&&out2.state.trust===needy.trust);
   ok('the first outing of the twenty minutes is still a credited walk',out1.credited&&(out1.state.careLog?.walk??0)===(full.careLog?.walk??0)+1);}
  {let s={...cared,needs:{...cared.needs,hunger:40},weightKg:24.8,game:{...gameState(cared),portions:3}} as PetState;const fed=interact(s,'feed',s.updatedAt+1000).state;
   ok('a real meal puts a little weight back, up to the ceiling',near(fed.weightKg??0,24.9)&&interact({...s,weightKg:WEIGHT_CEILING_KG},'feed',s.updatedAt+1000).state.weightKg===WEIGHT_CEILING_KG);}
  // A meal is never spent on a dog who cannot use it.
  const nearlyFull={...cared,needs:{...cared.needs,hunger:80},game:{...gameState(cared),portions:2}};
  ok('a nearly full dog (75 and up) refuses the meal and the portion stays in the pantry',(()=>{const m=takeMeal(nearlyFull);return !m.allowed&&gameState(m.state).portions===2;})()&&gameState(interact(nearlyFull,'feed',nearlyFull.updatedAt+1000).state).portions===2);
  ok('a hungry dog still eats and the portion is spent',(()=>{const hungry={...nearlyFull,needs:{...nearlyFull.needs,hunger:50}};const r=interact(hungry,'feed',hungry.updatedAt+1000).state;return r.needs.hunger>75&&gameState(r).portions===1;})());
}
console.log('\nONE MEANING OF "KNOWS"');
{
  const base=createPetState(noon),best={...base,needs:{hunger:80,energy:100,hygiene:100},trust:100,arousal:55};
  ok('readiness is a share of one, even for a perfect dog',readiness(best)<=1&&readiness(best)>.9);
  const taught={...base,capture:{sit:{association:1,pairings:5}}} as PetState;
  ok('a word taught in Coach is a word the dog knows',taughtWords(taught).map(b=>b.name).join()==='sit'&&taughtWords(base).length===0);
  const learnedCue=communicate(taught,'sit',noon+1000);
  ok('a taught cue requests its specific action',learnedCue.response==='perform'&&learnedCue.behaviour==='sit');
  ok('an unknown cue requests no pose',communicate(base,'sit',noon+1000).response==='quiet');
  ok('a sick dog can leave a known cue unanswered',communicate({...taught,sick:true},'sit',noon+1000).response==='quiet');
  ok('an everyday association requests attention, not a trick',communicate({...base,associations:{dinner:.9}},'dinner',noon+1000).response==='look');
}
console.log('\nA NAP IS NOT A NIGHT');
{
  const H=3_600_000,ten=new Date(2026,10,3,10).getTime(),base=createPetState(ten);
  const spent={...base,needs:{...base.needs,energy:11},arousal:83};
  const bed=settleSleep(spent,ten+1000);
  ok('a spent dog can be put to bed even when wound up',bed.state.sleep.asleep);
  ok('a rested, wound-up dog still cannot, and is told what calms it',(()=>{const r=settleSleep({...spent,needs:{...spent.needs,energy:60}},ten+1000);return !r.state.sleep.asleep&&/strokes or quiet time/.test(r.note);})());
  const at=(h:number)=>decay(bed.state,ten+h*H,false);
  ok('a morning nap is over by early afternoon, not the next morning',at(1).sleep.asleep&&!at(2.5).sleep.asleep&&at(2.5).needs.energy>=NAP_WAKE_ENERGY-2,`asleep@1h ${at(1).sleep.asleep} @2.5h ${at(2.5).sleep.asleep} energy ${at(2.5).needs.energy}`);
  ok('a dog woken by a finished nap does not drop straight back to sleep',!willSettle(at(2.5),ten+2.5*H));
  ok('a natural nap wake costs nothing',at(2.5).sleep.wakeCount===bed.state.sleep.wakeCount);
  const night=new Date(2026,10,3,22,30).getTime(),tucked=settleSleep({...createPetState(night),needs:{hunger:70,energy:30,hygiene:80},arousal:20},night+1000).state;
  const bedAt=(h:number,m:number,energy:number)=>{const t=new Date(2026,10,3,h,m).getTime();return {t,s:settleSleep({...createPetState(t),needs:{hunger:70,energy,hygiene:80},arousal:20},t+1000).state};};
  const wakeHour=(b:{t:number;s:PetState})=>{for(let m=10;m<=30*60;m+=10){if(!decay(b.s,b.t+m*60_000,false).sleep.asleep)return m/60;}return Infinity;};
  const eve1=wakeHour(bedAt(19,59,11)),eve2=wakeHour(bedAt(20,0,11));
  ok('no cliff at eight in the evening: bed at 19:59 and at 20:00 both sleep until morning',eve1>9&&eve2>9&&Math.abs(eve1-eve2)<.5,`${eve1} h vs ${eve2} h`);
  const dawn1=wakeHour(bedAt(5,59,11)),dawn2=wakeHour(bedAt(6,0,11));
  ok('no cliff at six in the morning: bed at 05:59 and at 06:00 both wake within a few hours',dawn1<4&&dawn2<4,`${dawn1} h vs ${dawn2} h`);
  ok('a nap that runs into the night becomes night sleep and does not end at eleven',wakeHour(bedAt(18,0,5))>10||wakeHour(bedAt(18,0,5))<4);
  ok('a dog put to bed at half past seven with energy to spare stays down for the night',wakeHour(bedAt(19,30,50))>9);
  ok('night sleep keeps its long shape: still asleep at three, up after the wake time',decay(tucked,night+4.5*H,false).sleep.asleep&&!decay(tucked,night+10*H,false).sleep.asleep);
}
console.log('\nCOINS AND EVENINGS');
{
  const t=new Date(2026,10,3,12).getTime(),base=createPetState(t),rich={...base,game:{...gameState(base),coins:100}} as PetState;
  ok('the house is free and owned from the start',ownsHome(base,'house')&&!ownsHome(base,'farm'));
  ok('unknown room keys do not change the saved dog or balance', ['unlisted','constructor'].every(id=>moveHome(base,id).state===base));
  ok('in Play every room opens at once and costs nothing',Object.keys(HOME_PRICES).every(id=>{const r=moveHome(base,id,true);return ownsHome(base,id,true)&&r.moved&&r.state.home===id&&gameState(r.state).coins===gameState(base).coins;})&&!ownsHome(base,'constructor',true));
  const poor=moveHome(base,'heaven');
  ok('a room you cannot afford is not bought and says what it costs',!poor.moved&&poor.state===base&&/90 paw coins/.test(poor.note));
  const farm=moveHome(rich,'farm');
  ok('buying a room spends its price once and moves the dog in',farm.moved&&farm.state.home==='farm'&&gameState(farm.state).coins===50);
  const back=moveHome(moveHome(farm.state,'house').state,'farm');
  ok('an owned room is free to move back to, any time',back.moved&&gameState(back.state).coins===50&&back.state.home==='farm');
  ok('a room a dog already lives in from an older save counts as owned',ownsHome({...base,home:'office'} as PetState,'office')&&moveHome({...base,home:'office'} as PetState,'office').moved);
  ok('coins conserve: spent = price, and nothing else changes',(()=>{const r=moveHome(rich,'school').state;return gameState(rich).coins-gameState(r).coins===HOME_PRICES.school&&r.trust===rich.trust&&r.needs.hunger===rich.needs.hunger;})());
  {const older={...rich,home:'office'} as PetState,out=moveHome(older,'house').state,back=moveHome(out,'office');
   ok('moving out of a room an older save chose keeps it owned, and moving back is free',ownsHome(out,'office')&&back.moved&&gameState(back.state).coins===gameState(older).coins);}
  ok('a bought room is kept after moving out of it',ownsHome(moveHome(farm.state,'house').state,'farm'));
  const at=(h:number,m=0)=>new Date(2026,10,3,h,m).getTime(),next=(h:number,m=0)=>new Date(2026,10,4,h,m).getTime();
  ok('default bedtime is 22:00, night runs to 06:00',!isNightHour(at(21,59),DEFAULT_BEDTIME)&&isNightHour(at(22,0),DEFAULT_BEDTIME)&&isNightHour(next(5,59),DEFAULT_BEDTIME)&&!isNightHour(next(6,0),DEFAULT_BEDTIME));
  ok('a household bedtime of 00:30 keeps the evening open',!isNightHour(at(23,30),24*60+30)&&isNightHour(next(0,30),24*60+30)&&isNightHour(next(5,0),24*60+30)&&!isNightHour(next(7,0),24*60+30));
  ok('an early household bedtime of 20:00 starts the night at eight',isNightHour(at(20,0),20*60)&&!isNightHour(at(19,59),20*60));
  const owl={...base,game:{...gameState(base),bedMinute:24*60+30},needs:{...base.needs,energy:70},arousal:20} as PetState,lark={...owl,game:{...gameState(owl),bedMinute:DEFAULT_BEDTIME}} as PetState;
  ok('at 23:00 a rested dog with a late bedtime stays up; with the default one it settles',!willSettle(owl,at(23,0))&&willSettle(lark,at(23,0)));
  {const tuck=(bed:number)=>{const t0=at(21,0),s0=settleSleep({...base,game:{...gameState(base),bedMinute:bed},needs:{...base.needs,energy:30},arousal:20} as PetState,t0+1000).state;for(let m=10;m<=14*60;m+=10){const x=decay(s0,t0+m*60_000,false);if(!x.sleep.asleep)return m/60;}return Infinity;};
   const lateHouse=tuck(24*60+60),usual=tuck(DEFAULT_BEDTIME);
   ok('with a 01:00 bedtime, a dog tucked in at 21:00 naps and is up the same evening',lateHouse<3,`${lateHouse} h`);
   ok('with the default bedtime, a dog tucked in at 21:00 sleeps through to morning',usual>8,`${usual} h`);}
  ok('an off-grid bedtime from a crafted save snaps to the half hour the picker can show',gameState({...base,game:{...gameState(base),bedMinute:1234}} as PetState).bedMinute===1230);
  ok('bedtime is bounded to 20:00 to 01:00',gameState({...base,game:{...gameState(base),bedMinute:3}} as PetState).bedMinute===BEDTIME_EARLIEST&&gameState({...base,game:{...gameState(base),bedMinute:9999}} as PetState).bedMinute===BEDTIME_LATEST);
}
console.log('\nPARK PERSPECTIVE');
{
  ok('the middle of the lawn is true size',near(depthScale(REFERENCE),1));
  ok('size shrinks steadily toward the horizon',depthScale(-252)<depthScale(-100)&&depthScale(-100)<depthScale(200)&&depthScale(200)<depthScale(400));
  ok('a dog at the back fence is a little over half the size of one at the front',depthScale(-252)/depthScale(400)>.5&&depthScale(-252)/depthScale(400)<.6);
  const dogs=[{x:0,y:0,w:80,h:60},{x:300,y:0,w:200,h:150}];
  ok('a tap just beside a small far dog pets it',touchFallback(dogs,52,-20,120)===0);
  ok('a tap beside a full-size dog finds no dog (it walks)',touchFallback(dogs,300+50,-140,120)===-1&&touchFallback(dogs,300,-4,120)===-1);
  ok('a tap beyond the 120 px box finds no dog',touchFallback(dogs,61,-20,120)===-1&&touchFallback(dogs,0,-121,120)===-1);
  ok('the nearest small dog wins',touchFallback([{x:0,y:0,w:80,h:60},{x:40,y:0,w:80,h:60}],30,-10,120)===1);
  ok('every tree is sized by its trunk base, so a nearer tree is never smaller',TREES.every(t=>near(t.s,Math.round(Math.min(TREE_MAX,1.2*depthScale(t.y+65))*100)/100))&&TREES.filter(t=>t.y>0).every(n=>TREES.filter(t=>t.y<0).every(f=>n.s>f.s)));
}
console.log('\nPALETTE CONTRAST');
{
  // Every palette's ink, muted and action text reads at WCAG AA (4.5:1) on all three of its grounds.
  const lum=(hex:string)=>{const c=hex.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
  const ratio=(a:string,b:string)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  type T=typeof DOG_THEMES[string];
  const fails=Object.entries(DOG_THEMES).flatMap(([id,t])=>(['paper','ground','field'] as const).flatMap(bg=>(['ink','muted','action'] as const).filter(fg=>ratio((t as T)[fg],(t as T)[bg])<4.5).map(fg=>`${id} ${fg}/${bg}`)));
  const buttons=Object.entries(DOG_THEMES).filter(([,t])=>ratio(t.paper,t.action)<4.5).map(([id])=>id);
  ok('every palette text colour reads at AA on every ground',fails.length===0,fails.join(', '));
  ok('filled-button text (paper on action) reads at AA in every palette',buttons.length===0,buttons.join(', '));
  ok('the contrast check fails a planted low-contrast pair',ratio('#bbbbbb','#ffffff')<4.5);
}

// FRAME PACING: every drawn frame lasts the same number of screen refreshes, at any refresh rate.
for(const hz of [59.94,60,60.5,75,90,120,120.5,144,165]){
  let last=1;const gaps=new Set<number>();
  for(let i=1;i<2000;i++){const now=1+i*1000/hz;if(frameDue(now,last,60)){gaps.add(Math.round((now-last)*hz/1000));last=now;}}
  ok(`a moving dog is drawn on an even beat at ${hz} Hz`,gaps.size===1,[...gaps].join('/'));
}
// Side, front, side and back are where he stops: a stop halfway between two drawings shows two dogs at once.
for(const name of ['expo','paolo','mali','oreo','hachiku'])ok(name+' stops on whole drawings',[0,8,16,24].every(view=>motionPlace(name,view,step=>turnTile(name,step)).part===0));
{let view=Math.PI/2+.01,turned=0;for(let i=0;i<60;i++){const gap=viewGap(view,-Math.PI/2);view+=Math.sign(gap)*Math.min(.12,Math.abs(gap));turned=Math.max(turned,Math.abs(Math.sin(view)-1));}ok('sent away while facing you, he turns round',turned>1.99);}
// A full about-face goes round by the front, from either side.
ok('he turns by the front',viewGap(Math.PI,0)<-3&&viewGap(0,Math.PI)>3&&Math.abs(viewGap(.2,.5)-.3)<1e-9);

// THE DOG'S MEMORY OF YOUR DAYS: every day's hour bins sum to the seconds added; the day turns at 04:00; 56 days at most.
console.log('\nRHYTHM');
{
  const at=(d:number,h:number,m=0)=>new Date(2026,10,d,h,m).getTime();
  let r=emptyRhythm(at(4,12));
  r=addActive(r,15,at(4,7,5));r=addActive(r,15,at(4,7,50));r=addActive(r,15,at(4,21,30));r=addActive(r,0,at(4,9));r=addActive(r,NaN,at(4,9));
  const day=r.days['2026-11-04'];
  ok('hour bins sum to the seconds added, up to the hour\'s cap',day.sec.reduce((a,b)=>a+b,0)===45&&day.sec[7]===30&&day.sec[21]===15&&addActive(emptyRhythm(at(4,7)),99_999,at(4,7)).days['2026-11-04'].sec[7]===3600);
  ok('first and last visit follow the clock',day.first===7*60+5&&day.last===21*60+30);
  ok('zero and non-finite seconds change nothing',addActive(r,0,at(4,9))===r&&addActive(r,NaN,at(4,9))===r&&addActive(r,-5,at(4,9))===r);
  ok('03:59 still belongs to the day before',ownerDay(at(5,3,59))==='2026-11-04'&&ownerDay(at(5,4,0))==='2026-11-05');
  const late=addActive(emptyRhythm(at(4,12)),15,at(5,0,30));
  ok('a visit at 00:30 lands on the previous day as minute 1470',late.days['2026-11-04']?.first===1470&&late.days['2026-11-05']===undefined);
  ok('a day carries its opens, care and answers',(()=>{let q=addOpen(addOpen(r,at(4,8)),at(4,8));q=addCare(addCare(q,'feed',at(4,8)),'feed',at(4,8));q=answerAsk(q,'sleep',2,at(4,8));q=logReal(q,'walk',at(4,8));q=addMoved(q,30,at(4,8));const d=q.days['2026-11-04'];return d.opens===2&&d.care?.feed===2&&d.ask?.sleep===2&&d.real?.walk?.[0]===480&&d.moved===30;})());
  {const before=JSON.stringify(r);addOpen(r,at(4,9));addCare(r,'pet',at(4,9));addActive(r,15,at(4,9));ok('a reducer never changes the memory it was given',JSON.stringify(r)===before);}
  let long=emptyRhythm(at(1,12));
  for(let i=0;i<70;i++)long=addOpen(long,new Date(2026,8,1+i,12).getTime());
  const keys=Object.keys(long.days).sort();
  ok('only the newest 56 days are kept',keys.length===WINDOW_DAYS&&keys[keys.length-1]===ownerDay(new Date(2026,8,70,12).getTime())&&keys[0]===ownerDay(new Date(2026,8,15,12).getTime()));
  ok('a saved memory survives a JSON round trip',validRhythm(JSON.parse(JSON.stringify(long)))&&validRhythm(JSON.parse(JSON.stringify(r))));
  const good=JSON.parse(JSON.stringify(r)) as Rhythm,mk=(f:(x:any)=>void)=>{const x=JSON.parse(JSON.stringify(good));f(x);return x;};
  const bad:[string,unknown][]=[
    ['a string',"nope"],['null',null],['the wrong version',mk(x=>{x.v=2;})],['an array of days',mk(x=>{x.days=[];})],
    ['a day key that is not a date',mk(x=>{x.days['2026-13-45']=x.days['2026-11-04'];})],
    ['23 hour bins',mk(x=>{x.days['2026-11-04'].sec.pop();})],['a negative bin',mk(x=>{x.days['2026-11-04'].sec[3]=-1;})],
    ['a non-finite bin',mk(x=>{x.days['2026-11-04'].sec[3]=null;})],['a first visit out of range',mk(x=>{x.days['2026-11-04'].first=100;})],
    ['last before first',mk(x=>{x.days['2026-11-04'].last=1;})],['an unknown care kind',mk(x=>{x.days['2026-11-04'].care={bark:1};})],
    ['an answer out of range',mk(x=>{x.days['2026-11-04'].ask={sleep:7};})],
    ['inherited care keys (constructor, __proto__)',mk(x=>{x.days['2026-11-04'].care=JSON.parse('{"constructor":3,"__proto__":2}');})],
    ['an unknown top-level field',mk(x=>{x.junk='x'.repeat(4e6);})],
    ['an unknown day field',mk(x=>{x.days['2026-11-04'].huge=Array(500000).fill(0);})],
    ['an hour bin over an hour',mk(x=>{x.days['2026-11-04'].sec[3]=3601;})],
    ['17 things said',mk(x=>{x.lastSaid=Object.fromEntries(Array.from({length:17},(_,i)=>['a'+'-'.repeat(i+1),'2026-11-04']));})],
    ['a said-key with a capital',mk(x=>{x.lastSaid={Late:'2026-11-04'};})],['a said-key of 25 letters',mk(x=>{x.lastSaid={['a'.repeat(25)]:'2026-11-04'};})],
    ['a said-day that is not a date',mk(x=>{x.lastSaid={waiting:'yesterday'};})],['a said-day that is not real',mk(x=>{x.lastSaid={waiting:'2026-02-31'};})],
    ['a follow that is one boolean for every dog',mk(x=>{x.follow=true;})],['a follow with a non-boolean value',mk(x=>{x.follow={'expo-2021':'yes'};})],
    ['a follow for a dog id with spaces',mk(x=>{x.follow={'a b':true};})],['a follow with a 65-character dog id',mk(x=>{x.follow={['d'.repeat(65)]:true};})],
    ['17 dogs followed',mk(x=>{x.follow=Object.fromEntries(Array.from({length:17},(_,i)=>['dog-'+i,true]));})],
    ['57 days',mk(x=>{for(let i=0;i<57;i++)x.days[ownerDay(new Date(2026,0,1+i,12).getTime())]=x.days['2026-11-04'];})],
  ];
  // A clock-change night: 04:30 EDT on 8 Mar 2026 is still 8 Mar, minute 270 (pinned with TZ for this case only).
  {const env=(globalThis as unknown as {process:{env:Record<string,string|undefined>}}).process.env,was=env.TZ;env.TZ='America/New_York';
   const t=new Date(2026,2,8,4,30).getTime(),u=addOpen(emptyRhythm(t),t),late=new Date(2026,2,8,3,30).getTime();
   ok('across a clock change the day and the minute agree',ownerDay(t)==='2026-03-08'&&u.days['2026-03-08']?.first===270&&ownerDay(late)==='2026-03-07'&&ownerDay(new Date(2026,2,9,3,59).getTime())==='2026-03-08');
   if(was===undefined)delete env.TZ;else env.TZ=was;}
  // CLOSURE: whatever the reducers produce passes validRhythm, however hard they are driven.
  {let s=12345;const rnd=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
   const kinds=['feed','play','pet','walk','train','cups','answered','missed'] as const;
   let q=emptyRhythm(at(1,12)),allValid=true,steps=0;
   for(let i=0;i<4000;i++){
     const day=Math.floor(rnd()*70),hr=rnd()<.3?3+Math.floor(rnd()*2):Math.floor(rnd()*24),t=new Date(2026,8,1+day,hr,Math.floor(rnd()*60)).getTime(),c=Math.floor(rnd()*14);
     q=c===0?addActive(q,rnd()<.2?5000:15,t):c===1?addOpen(q,t):c===2?addCare(q,kinds[Math.floor(rnd()*8)],t):c===3?answerAsk(q,(['sleep','out','mood'] as const)[Math.floor(rnd()*3)],Math.floor(rnd()*4),t):c===4?logReal(q,(['walk','meal','train'] as const)[Math.floor(rnd()*3)],t):c===5?addMoved(q,rnd()<.2?99_999:30,t):c===6?setFollow(q,['expo-2021','dog-'+Math.floor(rnd()*30),'bad id','x'.repeat(65)][Math.floor(rnd()*4)],rnd()<.5):c===7?markSaid(q,['late-nights','not-expected','waiting','follow','Bad_Id','a'.repeat(25),'k'+'-'.repeat(Math.floor(rnd()*5))][Math.floor(rnd()*7)],rnd()<.1?'2026-02-31':ownerDay(t)):c===8?markSaid(q,'x'+'-'.repeat(Math.floor(rnd()*9)),ownerDay(t)):c===10?setAsks(q,rnd()<.5):c===11?unlogReal(q,(['walk','meal','train'] as const)[Math.floor(rnd()*3)],rnd()<.7?t:t+60_000*Math.floor(rnd()*90)):c===12?logRealRep(q,t):c===13?answerAsk(q,(['sleep','out','mood','bogus','__proto__'] as const)[Math.floor(rnd()*5)] as 'sleep',Math.floor(rnd()*4),t):addActive(q,15,t);
     steps++;if(!validRhythm(q)){allValid=false;break;}
   }
   let hot=emptyRhythm(at(4,12));for(let i=0;i<500;i++)hot=addActive(addOpen(addMoved(hot,9999,at(4,7,i%60)),at(4,7)),15,at(4,7));
   ok('4000 random reducer calls (answers, logs, undo, the switch among them) over 70 days always leave a valid memory',allValid&&steps===4000&&validRhythm(hot));}
  for(const [name,x] of bad)ok('a memory with '+name+' is refused',!validRhythm(x));
  ok('care that grew is recorded once per tap',JSON.stringify(grownCare({feed:1},{feed:3,pet:1},false))===JSON.stringify(['feed','feed','pet']));
  ok('a missed call is the dog\'s, never recorded',grownCare({},{missed:2,feed:1},false).join()==='feed');
  ok('nothing is recorded from a hidden page',grownCare({},{feed:1,pet:1},true).length===0);

  // WHAT THE DOG NOTICED: every rule is absent just below its threshold, present at it, and always carries its counts.
  {
    const nov=(d:number)=>`2026-11-${String(d).padStart(2,'0')}`,NOW=new Date(2026,10,20,12).getTime(); // Fri 20 Nov
    const day=(first:number,last:number,sec:Record<number,number>={}):RhythmDay=>{const a=Array<number>(24).fill(0);for(const[h,v]of Object.entries(sec))a[+h]=v;return{sec:a,first,last,opens:1};};
    const mem=(d:Record<string,RhythmDay>):Rhythm=>({v:1,since:0,days:d});
    const ids=(f:Finding[])=>f.map(x=>x.id).join();
    const range=(a:number,b:number,mk:(d:number)=>RhythmDay)=>Object.fromEntries(Array.from({length:b-a+1},(_,i)=>[nov(a+i),mk(a+i)]));
    const flat=(d:number)=>day(480,1200,{9:60});                       // a plain weekday: 08:00 to 20:00
    ok('an empty memory says nothing',findings(emptyRhythm(NOW),NOW).length===0);
    ok('two days say nothing',findings(mem(range(19,20,flat)),NOW).length===0);
    {const f=findings(mem(range(18,20,flat)),NOW);
     ok('three days give an arrival guess, early, with its counts',f.length>=1&&f[0].id==='first'&&f[0].text==='You usually arrive around 08:00.'&&f[0].n===3&&f[0].of===3&&f[0].since==='2026-11-18'&&f[0].early);
     ok('the last visit waits for three finished days (today is unfinished)',!f.some(x=>x.id==='last')&&findings(mem(range(17,20,flat)),NOW).some(x=>x.id==='last'&&x.text==='Your last visit is usually around 20:00.'&&x.n===3));}
    // late: two nights after 01:00 in the last 7 finished days; one is not enough.
    const withLate=(k:number)=>mem(range(10,19,d=>day(480,d>19-k?1530:1200)));
    ok('one late night is not a finding, two are',!findings(withLate(1),NOW).some(x=>x.id==='late')&&findings(withLate(2),NOW).find(x=>x.id==='late')?.text==='2 nights this week you were here after 01:00.');
    // weekend (Sat 7, 14; Sun 8, 15) against weekdays: 45 minutes is the line.
    const wkend=(gap:number)=>mem(range(9,20,d=>{const w=new Date(2026,10,d).getDay();return day(w===0||w===6?480+gap:480,1200,{9:60});}));
    ok('44 minutes later is not a weekend finding, 45 is',!findings(wkend(44),NOW).some(x=>x.id==='weekend')&&findings(wkend(45),NOW).find(x=>x.id==='weekend')?.text==='Weekends start 45 min later than weekdays.'&&findings(wkend(-60),NOW).find(x=>x.id==='weekend')?.text==='Weekends start 60 min earlier than weekdays.');
    {const shape=(ds:number[])=>mem(Object.fromEntries(ds.map(d=>[nov(d),day(d===14||d===15?600:480,1200,{9:60})])));
     ok('a weekend finding needs 2 weekend days and 3 weekdays',!findings(shape([12,13,16,14]),NOW).some(x=>x.id==='weekend')&&!findings(shape([12,13,14,15]),NOW).some(x=>x.id==='weekend')&&findings(shape([12,13,16,14,15]),NOW).some(x=>x.id==='weekend'));}
    ok('the arrival is a median, not a mean',findings(mem({...range(17,19,()=>day(480,1200,{9:60})),[nov(20)]:day(1000,1200,{9:60})}),NOW)[0]?.text==='You usually arrive around 08:00.');
    // part of the day: 40% is the line.
    const parts=(m:number)=>mem(range(15,19,()=>day(480,1200,{8:m,13:(100-m)/2,19:(100-m)/2})));
    ok('39% is not a part of the day, 40% is',!findings(parts(39),NOW).some(x=>x.id==='part')&&findings(parts(40),NOW).find(x=>x.id==='part')?.text==='Most of our time is in the morning.');
    ok('evening and night are named for their hours',findings(mem(range(15,19,()=>day(480,1200,{21:100}))),NOW).find(x=>x.id==='part')?.text==='Most of our time is in the evening.'&&findings(mem(range(15,19,()=>day(480,1200,{23:50,2:50}))),NOW).find(x=>x.id==='part')?.text==='Most of our time is in the night.');
    // gaps and runs.
    const gaps=(k:number)=>{const d=range(1,19,flat);for(let i=0;i<k;i++)delete d[nov(12+i*3)];return mem(d);};
    ok('one empty day is not a finding, two are',!findings(gaps(1),NOW).some(x=>x.id==='gaps')&&findings(gaps(2),NOW).find(x=>x.id==='gaps')?.text==='2 days without a visit in the last 14.');
    ok('a run of 3 is not a finding, a run of 4 is',!findings(mem(range(18,20,flat)),NOW).some(x=>x.id==='run')&&findings(mem(range(17,20,flat)),NOW).find(x=>x.id==='run')?.text==='Longest run: 4 days in a row.');
    {const f=findings(mem(Object.fromEntries([11,12,13,14,16,18,20].map(d=>[nov(d),flat(d)]))),NOW),r=f.find(x=>x.id==='run');
     ok('a run chip counts the days recorded in the window, not the run',r?.text==='Longest run: 4 days in a row.'&&r.n===7&&r.of===10&&evidence(r)==='7 days recorded of the last 10 · since 11 Nov');
     ok('a counted finding is never an early guess',f.some(x=>x.id==='run')&&f.filter(x=>['late','gaps','run'].includes(x.id)).every(x=>!x.early)&&f.filter(x=>x.id==='first').every(x=>x.early===false));
     const e=findings(mem(range(17,20,flat)),NOW).find(x=>x.id==='run');ok('a run recorded on 4 days is not early either',e?.n===4&&e.early===false);}
    ok('days older than 14 are not looked at',!findings(mem({...range(1,3,flat),...range(19,20,flat)}),NOW).some(x=>x.id==='first'));
    ok('days before the first day on record are not gaps',!findings(mem(range(18,19,flat)),NOW).some(x=>x.id==='gaps'));
    // The conservation law: every finding has counts, never fewer than 3 days, never more than it looked at.
    const big=mem({...range(1,19,d=>day(450+d%7*5,d%4===0?1530:1250,{7:200,8:100,20:300+d,21:400,23:d%4===0?500:0,0:d%4===0?300:0})),...range(20,20,flat)});
    for(const[name,r,at]of[['a busy memory',big,NOW],['the sample',SAMPLE_RHYTHM,SAMPLE_NOW]]as const){
      const f=findings(r,at);
      ok(`${name}: every finding carries n, of and since, n is at least 3 and within of`,f.length>0&&f.every(x=>Number.isInteger(x.n)&&x.n>=3&&x.n<=x.of&&x.of<=15&&/^\d{4}-\d\d-\d\d$/.test(x.since)&&x.early===(x.n<7&&!/^(asked|real)-/.test(x.id))&&x.text.length>0));
      ok(`${name}: at most five are shown`,f.length<=5);
    }
    ok('a finding with n of 2 or fewer never appears, whatever the memory',(()=>{for(let n=0;n<=5;n++){const f=findings(mem(range(21-n,20,flat)),NOW);if(f.some(x=>x.n<3))return false;}return true;})());
    // The sample: fixed, valid, identical on every run, and findings never change the memory they read.
    ok('the sample is a valid memory of 14 days with 12 visited',validRhythm(SAMPLE_RHYTHM)&&Object.keys(SAMPLE_RHYTHM.days).length===12);
    ok('the sample gives the same findings on every run',(()=>{const a=JSON.stringify(findings(SAMPLE_RHYTHM,SAMPLE_NOW));for(let i=0;i<5;i++)if(JSON.stringify(findings(SAMPLE_RHYTHM,SAMPLE_NOW))!==a)return false;return true;})());
    {const f=findings(SAMPLE_RHYTHM,SAMPLE_NOW);
     ok('the sample says what it was built to say',JSON.stringify(f.map(x=>x.id))==='["first","last","late","asked-sleep","real-walk"]'&&/^You usually arrive around \d\d:\d\d\.$/.test(f[0].text)&&/^Your last visit is usually around \d\d:\d\d\.$/.test(f[1].text)&&f[2].text==='2 nights this week you were here after 01:00.'&&f[3].text==='You slept well on 4 of 7 days I asked.'&&/^The first real walk of the day is usually around \d\d:\d\d\.$/.test(f[4].text)&&evidence(f[3])==='7 days asked · since 1 Dec'&&evidence(f[4])==='6 days logged · since 1 Dec');}
    {const before=JSON.stringify(big);findings(big,NOW);weekGrid(big,NOW);recentRecorded(big,NOW);ok('reading the memory never changes it',JSON.stringify(big)===before);}
    // The grid: 7 owner-days, newest last, 24 cells, flat steps, and the words say what the colours say.
    {const g=weekGrid(mem({[nov(19)]:day(420,1380,{7:30,8:120,21:400,22:60}),[nov(20)]:day(480,480,{9:20})}),NOW);
     ok('the week grid has 7 rows, newest last, 24 cells each',g.length===7&&g[6].key===nov(20)&&g[0].key===nov(14)&&g.every(r=>r.levels.length===24));
     ok('cells step flat: none, under a minute, under five, five or more',g[5].levels[7-4]===1&&g[5].levels[8-4]===2&&g[5].levels[21-4]===3&&g[5].levels[10-4]===0);
     ok('each row says its hours in words',g[5].said==='Thursday: active 07:00 to 09:00 and 21:00 to 23:00'&&g[6].said==='Friday: active 09:00 to 10:00'&&g[0].said==='Saturday: no activity');}
    ok('a late night stays inside its own day: 00:30 is the end of the row',(()=>{const g=weekGrid(mem({[nov(20)]:day(1470,1470,{0:120})}),NOW);return g[6].levels[20]===2&&g[6].levels.filter(Boolean).length===1&&/00:00 to 01:00/.test(g[6].said);})());
    ok('dates read as day and month, by hand',monthDay('2026-12-03')==='3 Dec'&&monthDay('2026-11-20')==='20 Nov'&&recentDays(NOW,3).join()===`${nov(18)},${nov(19)},${nov(20)}`);
    // Counts must make sense beside their sentence.
    {const g=findings(gaps(2),NOW).find(x=>x.id==='gaps')!,l=findings(withLate(2),NOW).find(x=>x.id==='late')!,m=findings(mem(range(15,19,()=>day(480,1200,{8:100}))),NOW).find(x=>x.id==='first')!;
     ok('a count finding says what it was counted over, a median finding says days used',evidence(l)===`${l.n} days recorded of the last ${l.of} · since ${monthDay(l.since)}`&&evidence(g).includes('days recorded of the last 14')&&evidence(m)===`${m.n} of ${m.of} days · since ${monthDay(m.since)}`);}
    ok('the empty-days sentence names the window it really looked at',findings(mem({...range(10,10,flat),...range(12,13,flat),...range(15,16,flat),...range(18,19,flat)}),NOW).find(x=>x.id==='gaps')?.text==='3 days without a visit in the last 10.');
    ok('the empty-days sentence needs a window of 7 days',!findings(mem({...range(14,14,flat),...range(16,17,flat),...range(19,19,flat)}),NOW).some(x=>x.id==='gaps'));
    ok('only recent days count toward the first guess',recentRecorded(mem(range(1,3,flat)),NOW)===0&&recentRecorded(mem(range(18,20,flat)),NOW)===3&&findings(mem(range(1,3,flat)),NOW).length===0);
    ok('a tie between parts of the day is not a finding',!findings(mem(range(15,19,()=>day(480,1200,{8:50,19:48,13:2}))),NOW).some(x=>x.id==='part')&&findings(mem(range(15,19,()=>day(480,1200,{8:50,19:44,13:6}))),NOW).some(x=>x.id==='part'));
  }
}

// FOLLOW MY HOURS, GREETINGS, A MATCHING CHARACTER: each rule is absent just below its threshold and present at it.
console.log('\nFOLLOW AND GREET');
{
  const nov=(d:number)=>`2026-11-${String(d).padStart(2,'0')}`,NOW=new Date(2026,10,20,12).getTime(); // Fri 20 Nov, owner-day 2026-11-20
  const day=(first:number,last:number,sec:Record<number,number>={8:60}):RhythmDay=>{const a=Array<number>(24).fill(0);for(const[h,v]of Object.entries(sec))a[+h]=v;return{sec:a,first,last,opens:1};};
  const mem=(d:Record<string,RhythmDay>,extra:Partial<Rhythm>={}):Rhythm=>({v:1,since:0,days:d,...extra});
  const range=(a:number,b:number,mk:(d:number)=>RhythmDay)=>Object.fromEntries(Array.from({length:b-a+1},(_,i)=>[nov(a+i),mk(a+i)]));
  const at=(h:number,m=0)=>new Date(2026,10,20,h,m).getTime();
  // followHours: 7 recorded finished days of the last 14; half an hour either side of the median; nearest 30; inside the controls' range.
  const fh=(f:number,l:number,from=13)=>followHours(mem(range(from,19,()=>day(f,l))),NOW);
  ok('six recorded days follow nothing, seven follow',fh(480,1200,14)===null&&fh(480,1200,13)?.n===7&&followCount(mem(range(14,19,()=>day(480,1200))),NOW)===6);
  ok('today is not one of the days followed',followHours(mem(range(14,20,()=>day(480,1200))),NOW)===null);
  ok('days older than 14 are not followed',followHours(mem({...range(1,5,()=>day(480,1200)),...range(18,19,()=>day(480,1200))}),NOW)===null);
  ok('wake is the median first visit less 30 min, bed the median last plus 30',(()=>{const h=fh(480,1200);return h!==null&&h.wake===450&&h.bed===1230;})());
  ok('each rounds to the nearest 30, halves up',fh(495,1214)?.wake===480&&fh(494,1214)?.wake===450&&fh(480,1214)?.bed===1230&&fh(480,1215)?.bed===1260);
  ok('wake stays between 04:00 and 10:00, bed between 20:00 and 01:00',fh(250,1100)?.wake===240&&fh(250,1100)?.bed===1200&&fh(700,1520)?.wake===600&&fh(700,1520)?.bed===1500);
  ok('it follows the median, not the mean',followHours(mem({...range(13,18,()=>day(480,1200)),[nov(19)]:day(900,1400)}),NOW)?.wake===450);
  ok('on when chosen; never chosen is on only at default hours',followOn(mem({},{follow:{a:true}}),'a',false)&&!followOn(mem({},{follow:{a:false}}),'a',true)&&followOn(mem({}),'a',true)&&!followOn(mem({}),'a',false));
  ok('following is per dog: one dog following says nothing of another',(()=>{const m=setFollow(mem({}),'a',true);return followOn(m,'a',false)&&!followOn(m,'b',false)&&followOn(m,'b',true)&&!followOn(setFollow(m,'b',false),'b',true)&&followOn(setFollow(m,'b',false),'a',false);})());
  ok('setFollow refuses odd dog ids, keeps 16, and stays valid',(()=>{const m=mem({});let q=m;for(let i=0;i<20;i++)q=setFollow(q,'dog-'+i,true);return setFollow(m,'bad id',true)===m&&Object.keys(q.follow!).length===16&&!('dog-0' in q.follow!)&&'dog-19' in q.follow!&&validRhythm(q)&&setFollow(q,'dog-19',true)===q;})());
  // chronotype: the last 28 finished days, at least 14 recorded; first match wins.
  const ch=(a:number,mk:(d:number)=>RhythmDay)=>chronotype(mem(range(a,19,mk)),NOW);
  const wk=(d:number)=>[0,6].includes(new Date(2026,10,d).getDay());
  const plain=()=>day(480,1200);
  ok('13 recorded days are too few for a character, 14 are enough',ch(7,plain)===null&&ch(6,plain)?.n===14);
  ok('a character carries its counts',(()=>{const c=ch(1,plain);return c!==null&&c.n===19&&c.of===19&&c.since==='2026-11-01'&&chronoEvidence(c)==='19 of 19 days · since 1 Nov';})());
  ok('Weekender at 60% of the seconds on Saturday and Sunday, not just below',ch(1,d=>day(480,1200,{8:wk(d)?100:23}))?.id==='weekender'&&ch(1,d=>day(480,1200,{8:wk(d)?100:24}))?.id!=='weekender');
  ok('Weekender comes before Night owl',ch(1,d=>day(480,1500,{8:wk(d)?100:5}))?.id==='weekender');
  ok('Night owl at a median last visit of 23:30, not at 23:29',ch(1,()=>day(480,1410))?.id==='night-owl'&&ch(1,()=>day(480,1409))?.id!=='night-owl');
  ok('Night owl comes before Early bird',ch(1,()=>day(400,1500))?.id==='night-owl');
  ok('Early bird at a median first visit of 07:00, not at 07:01',ch(1,()=>day(420,1200))?.id==='early-bird'&&ch(1,()=>day(421,1200))?.id==='clockwork');
  ok('Clockwork when the middle half of first visits spans 30 min, not 31',ch(1,d=>day(d%2?480:510,1200))?.id==='clockwork'&&ch(1,d=>day(d%2?480:511,1200))?.id==='free-spirit');
  ok('the five lines are the five lines',(()=>{const ids=['weekender','night-owl','early-bird','clockwork','free-spirit'];const got=[ch(1,d=>day(480,1200,{8:wk(d)?100:5})),ch(1,()=>day(480,1500)),ch(1,()=>day(400,1200)),ch(1,plain),ch(1,d=>day(d%3*40+450,1200))];return got.every((c,i)=>c?.id===ids[i]&&c.line.startsWith(c.label+': '));})());
  ok('the sample is too thin for a character, and is not bent to give one',chronotype(SAMPLE_RHYTHM,SAMPLE_NOW)===null);
  {const m=mem(range(1,19,plain)),before=JSON.stringify(m);chronotype(m,NOW);followHours(m,NOW);rhythmGreeting(m,NOW,'Rex');ok('reading the memory never changes it, and no character is stored',JSON.stringify(m)===before&&!('character' in m));}
  // greetings: 7 recorded days of the last 14, at the start of a visit, each once an owner-day.
  const base=(f=480,l=1200,sec:Record<number,number>={7:60,8:60})=>range(6,19,()=>day(f,l,sec));
  const g=(m:Rhythm,t:number)=>rhythmGreeting(m,t,'Rex');
  ok('six recorded days greet nobody, seven can',g(mem(range(14,19,()=>day(480,1200))),at(14))===null&&g(mem(range(13,19,()=>day(480,1200))),at(14))?.id==='not-expected');
  ok('an hour with no activity on any recorded day: did not expect you',g(mem(base()),at(14,5))?.text==='Rex did not expect you at 14:05. You are usually here around 08:00.');
  ok('one active day in that hour is enough to expect you',g(mem({...base(),[nov(10)]:day(480,1200,{8:60,14:30})}),at(14,5))===null);
  ok('within 30 minutes of the usual arrival: waiting; 31 is not',g(mem(base()),at(8,30))?.text==='Rex was waiting. You usually come about now.'&&g(mem(base()),at(8,31))===null&&g(mem(base()),at(7,30))?.id==='waiting'&&g(mem(base()),at(7,29))===null);
  ok('25 minutes after the usual time is waiting, never not-expected, even in an hour with no activity',(()=>{const m=mem(range(6,19,()=>day(480,1200,{13:60})));return g(m,at(8,25))?.id==='waiting'&&m.days[nov(10)].sec[8]===0;})());
  ok('not-expected needs more than 120 minutes from the usual arrival',g(mem(base()),at(10,0))===null&&g(mem(base()),at(10,1))?.id==='not-expected'&&g(mem(base()),at(6,1))===null&&g(mem(base()),at(5,59))?.id==='not-expected');
  ok('today is not part of the arrival it is compared with',g(mem({...base(),[nov(20)]:day(1000,1000,{8:5})}),at(8,31))===null);
  // Only the first visit of the owner-day: the memory may or may not hold this visit yet.
  const withToday=(d:RhythmDay)=>mem({...base(),[nov(20)]:d});
  ok('a visit at 07:00 and a return at 07:45 get no rhythm greeting, whether or not this visit is counted yet',g(withToday({...day(420,420),opens:2}),at(7,45))===null&&g(withToday({...day(420,420),opens:1}),at(7,45))===null&&visitedEarlier(withToday({...day(420,420),opens:1}),at(7,45)));
  ok('this visit alone, counted or not, is still the first',g(withToday({...day(465,465),opens:1}),at(7,45))?.id==='waiting'&&g(mem(base()),at(7,45))?.id==='waiting'&&!visitedEarlier(withToday({...day(465,465),opens:1}),at(7,45))&&!visitedEarlier(mem(base()),at(7,45)));
  ok('the first visit at the usual time after the night says it was waiting',g(mem(base()),at(8,0))?.text==='Rex was waiting. You usually come about now.');
  ok('the last visit must be within 36 hours: at 36.0 yes, past it no, and none on record no',(()=>{const m=mem(range(6,18,()=>day(540,1260)));return Math.abs(hoursSinceLastVisit(m,at(9,0))!-36)<1e-9&&g(m,at(9,0))?.id==='waiting'&&g(m,at(9,1))===null&&hoursSinceLastVisit(mem({[nov(20)]:day(480,480)}),at(9))===null;})());
  ok('03:50 against a usual 04:10 is waiting; three hours across the boundary is still not-expected',(()=>{const m=mem(range(6,19,()=>day(250,1200,{4:60})));const nextDay=(h:number,mi:number)=>new Date(2026,10,21,h,mi).getTime();const far=mem(range(6,19,()=>day(1500,1200,{3:60})));return g(m,nextDay(3,50))?.id==='waiting'&&g(far,nextDay(4,30))?.id==='not-expected'&&g(far,nextDay(4,30))?.text.includes('04:30')===true;})());
  ok('after 40 hours away there is no rhythm greeting',g(mem(range(6,18,()=>day(480,1200))),at(12,0))===null);
  const lateRun=(k:number)=>mem(range(6,19,d=>day(480,d>19-k?1530:1200)));
  ok('two late nights are not a greeting, three are',g(lateRun(2),at(8,40))===null&&g(lateRun(3),at(8,40))?.text==='3 late nights this week. Rex stayed up with you.');
  ok('late nights count only the last 7 days',g(mem(range(6,19,d=>day(480,d<=12?1530:1200))),at(8,40))===null);
  ok('late nights come before the rest, then not-expected, then waiting',g(lateRun(3),at(14))?.id==='late-nights'&&g(mem(base()),at(14))?.id==='not-expected'&&g(mem(base()),at(8,10))?.id==='waiting');
  ok('each is said once an owner-day',g(mem(base(),{lastSaid:{'not-expected':'2026-11-20'}}),at(14))===null&&g(mem(base(),{lastSaid:{'not-expected':'2026-11-19'}}),at(14))?.id==='not-expected'&&g(mem(base(),{lastSaid:{waiting:'2026-11-20'}}),at(8,10))===null);
  ok('late nights are said once in 7 days',g(mem(lateRun(3).days,{lastSaid:{'late-nights':'2026-11-14'}}),at(14))?.id==='not-expected'&&g(mem(lateRun(3).days,{lastSaid:{'late-nights':'2026-11-13'}}),at(14))?.id==='late-nights');
  ok('markSaid is what makes it once',(()=>{const m=mem(base());const x=g(m,at(14))!;const n=markSaid(m,x.id,ownerDay(at(14)));return g(n,at(14))===null&&validRhythm(n)&&markSaid(m,'Bad_Id','2026-11-20')===m&&markSaid(m,'a','2026-02-31')===m;})());
  ok('only the 16 newest things said are kept',(()=>{let m=mem({});for(let i=0;i<20;i++)m=markSaid(m,'k'+'-'.repeat(i+1),nov(1+i));return Object.keys(m.lastSaid!).length===16&&!('k-' in m.lastSaid!)&&nov(20) in Object.fromEntries(Object.entries(m.lastSaid!).map(([,v])=>[v,1]))&&validRhythm(m);})());
  // The greeting never speaks over a long absence, sleep or an unmet need.
  {const st=createPetState(NOW),after=(h:number,patch:object={})=>({...st,updatedAt:NOW+h*3_600_000,...patch}) as typeof st,rg={id:'waiting' as const,text:'Rex was waiting. You usually come about now.'};
   ok('without rhythm arguments nothing changes',/glad you are back/.test(welcomeBack(st,after(2),'Rex')||'')&&/missed you/.test(welcomeBack(st,after(8),'Rex')||'')&&welcomeBack(st,after(.2),'Rex',rg)===null);
   ok('a rhythm greeting replaces the plain one after a short absence',welcomeBack(st,after(2),'Rex',rg)===rg.text);
   ok('a rhythm greeting replaces "missed you" up to 36 hours away; after that, "missed you" stays',welcomeBack(st,after(8),'Rex',rg)===rg.text&&welcomeBack(st,after(35.9),'Rex',rg)===rg.text&&/missed you/.test(welcomeBack(st,after(40),'Rex',rg)||'')&&/missed you/.test(welcomeBack(st,after(36),'Rex',rg)||''));
   ok('a runaway dog gets no greeting at all',welcomeBack(st,after(2,{away:true}),'Rex',rg)===null);
   ok('sleep keeps its own message',/is asleep/.test(welcomeBack(st,after(2,{sleep:{...st.sleep,asleep:true}}),'Rex',rg)||''));
   ok('an unmet need keeps the plain greeting; one point above does not',/glad you are back/.test(welcomeBack(st,after(2,{needs:{...st.needs,hunger:UNMET_NEED-1}}),'Rex',rg)||'')&&welcomeBack(st,after(2,{needs:{...st.needs,hunger:UNMET_NEED}}),'Rex',rg)===rg.text);}

  // ONE QUESTION A DAY: by the owner-day clock, once, never before 3 recorded days, and off when switched off.
  {
    const three=mem(range(18,20,()=>day(480,1200))),next=(d:number,h:number,mi=0)=>new Date(2026,10,d,h,mi).getTime();
    ok('11:59 asks about sleep, 12:00 about the outdoors, 14:59 still, 15:00 how the day is',askFor(three,at(11,59))?.id==='sleep'&&askFor(three,at(12,0))?.id==='out'&&askFor(three,at(14,59))?.id==='out'&&askFor(three,at(15,0))?.id==='mood'&&askFor(three,at(23,0))?.id==='mood'&&askFor(three,at(4,0))?.id==='sleep');
    ok('the words and the answers are exact',(()=>{const a=askFor(three,at(9)),b=askFor(three,at(13)),c=askFor(three,at(18));return JSON.stringify(a)===JSON.stringify({id:'sleep',text:'Slept well?',answers:[['Yes',2],['So-so',1],['No',0]]})&&JSON.stringify(b)===JSON.stringify({id:'out',text:'Been outside today?',answers:[['Yes',1],['Not yet',0]]})&&JSON.stringify(c)===JSON.stringify({id:'mood',text:'How is the day?',answers:[['Good',2],['Okay',1],['Hard',0]]});})());
    ok('the dog listens first: two recorded days ask nothing, three can',askFor(mem(range(19,20,()=>day(480,1200))),at(9))===null&&askFor(mem(range(10,12,()=>day(480,1200))),at(9))!==null&&askFor(emptyRhythm(NOW),at(9))===null);
    ok('one question an owner-day: any of the three answered silences the rest of that day, not the next',(()=>{for(const[q,v]of[['sleep',2],['out',0],['mood',1]]as const){const m=answerAsk(three,q,v,at(9));if(askFor(m,at(9,1))!==null||askFor(m,at(13))!==null||askFor(m,at(18))!==null||askFor(m,next(21,9))===null)return false;}return true;})());
    {const m=mem(range(17,19,()=>day(480,1200))),t=next(21,0,30),a=answerAsk(m,'mood',1,t);
     ok('00:30 asks how the day is, and the answer belongs to the owner-day before',askFor(m,t)?.id==='mood'&&a.days[nov(20)]?.ask?.mood===1&&a.days[nov(21)]===undefined&&askFor(a,next(21,3,59))===null&&askFor(a,next(21,4,0))?.id==='sleep');}
    ok('the off switch stops the question, and on brings it back',askFor(mem(three.days,{asks:false}),at(9))===null&&askFor(setAsks(mem(three.days,{asks:false}),true),at(9))!==null&&askFor(mem(three.days,{asks:true}),at(9))!==null&&setAsks(three,true).asks===true);
    ok('setAsks with the same value returns the same memory',(()=>{const m=mem(three.days,{asks:false});return setAsks(m,false)===m;})());
    ok('an out-of-range answer or an unknown question changes nothing',answerAsk(three,'out',2,at(9))===three&&answerAsk(three,'sleep',3,at(9))===three&&answerAsk(three,'sleep',-1,at(9))===three&&answerAsk(three,'sleep',1.5,at(9))===three&&answerAsk(three,'bogus' as 'sleep',1,at(9))===three&&answerAsk(three,'__proto__' as 'sleep',1,at(9))===three);
    ok('the dog answers: wags, leans, stays close, and nothing else',askReply('sleep',2,'Rex')==='Rex wags.'&&askReply('sleep',1,'Rex')==='Rex leans on you.'&&askReply('sleep',0,'Rex')==='Rex stays close.'&&askReply('out',1,'Rex')==='Rex wags.'&&askReply('out',0,'Rex')==='Rex leans on you.'&&askReply('mood',2,'Rex')==='Rex wags.'&&askReply('mood',1,'Rex')==='Rex leans on you.'&&askReply('mood',0,'Rex')==='Rex stays close.');
  }
  // What the owner told the dog: asked days and logged days, in their own findings, inside the five.
  {
    const withAsk=(q:'sleep'|'out',vals:number[],from=10)=>mem(range(from,from+Math.max(vals.length,6)-1,d=>{const i=d-from,x=day(480,1200);if(i<vals.length)x.ask={[q]:vals[i]} as RhythmDay['ask'];return x;}));
    const idsOf=(m:Rhythm)=>findings(m,NOW).map(x=>x.id);
    ok('slept well needs 3 asked days: 2 say nothing, 3 say k of n',!idsOf(withAsk('sleep',[2,2])).includes('asked-sleep')&&findings(withAsk('sleep',[2,1,2]),NOW).find(x=>x.id==='asked-sleep')?.text==='You slept well on 2 of 3 days I asked.');
    ok('only a Yes counts as slept well',findings(withAsk('sleep',[1,0,1,1]),NOW).find(x=>x.id==='asked-sleep')?.text==='You slept well on 0 of 4 days I asked.');
    ok('outside needs 3 asked days too, and only a Yes counts',!idsOf(withAsk('out',[1,1])).includes('asked-out')&&findings(withAsk('out',[1,0,0]),NOW).find(x=>x.id==='asked-out')?.text==='By early afternoon you had been outside on 1 of 3 days I asked.');
    {const both=(s:number,o:number)=>mem(range(8,19,d=>{const x=day(480,1200);if(d-8<s)x.ask={sleep:2};else if(d-8<s+o)x.ask={out:1};return x;}));
     ok('both asked: the one with more days is shown, a tie goes to sleep',idsOf(both(3,4)).filter(x=>x.startsWith('asked')).join()==='asked-out'&&idsOf(both(4,3)).filter(x=>x.startsWith('asked')).join()==='asked-sleep'&&idsOf(both(3,3)).filter(x=>x.startsWith('asked')).join()==='asked-sleep'&&idsOf(both(2,3)).filter(x=>x.startsWith('asked')).join()==='asked-out'&&idsOf(both(3,2)).filter(x=>x.startsWith('asked')).join()==='asked-sleep');}
    {const f=findings(withAsk('sleep',[2,2,1]),NOW).find(x=>x.id==='asked-sleep')!;
     ok('an answers chip counts days asked, never an early guess',evidence(f)==='3 days asked · since 10 Nov'&&f.early===false&&f.n===3&&f.of===11);}
    ok('answers older than the last 14 days are not counted',!idsOf(mem({...range(1,3,()=>({...day(480,1200),ask:{sleep:2}})),...range(14,19,()=>day(480,1200))})).includes('asked-sleep'));
    const withReal=(kind:'walk'|'meal',logs:number[][],from=10)=>mem(range(from,from+Math.max(logs.length,6)-1,d=>{const i=d-from,x=day(480,1200);if(i<logs.length)x.real={[kind]:logs[i]};return x;}));
    ok('a real walk needs 3 logged days: 2 say nothing',!idsOf(withReal('walk',[[500],[520]])).includes('real-walk')&&findings(withReal('walk',[[500],[520],[540]]),NOW).find(x=>x.id==='real-walk')?.text==='The first real walk of the day is usually around 08:40.');
    ok('the time is the median of each day\'s first log, not of every log',findings(withReal('walk',[[500,1000],[520],[540,600,700]]),NOW).find(x=>x.id==='real-walk')?.text==='The first real walk of the day is usually around 08:40.');
    ok('a meal needs 3 logged days; a walk wins over a meal',findings(withReal('meal',[[720],[740],[760]]),NOW).find(x=>x.id==='real-meal')?.text==='The first real meal of the day is usually around 12:20.'&&!idsOf(withReal('meal',[[720],[740]])).includes('real-meal')&&(()=>{const w=withReal('walk',[[500],[520],[540]]),m=mem(Object.fromEntries(Object.entries(w.days).map(([k,x])=>[k,{...x,real:{...x.real,meal:[720]}}])));const f=idsOf(m).filter(x=>x.startsWith('real'));return f.join()==='real-walk';})());
    {const f=findings(withReal('walk',[[500],[520],[540]]),NOW).find(x=>x.id==='real-walk')!;
     ok('a real-dog chip counts days logged, never an early guess',evidence(f)==='3 days logged · since 10 Nov'&&f.early===false&&f.n===3);}
    ok('real logs older than the last 14 days are not counted',!idsOf(mem({...range(1,3,()=>({...day(480,1200),real:{walk:[500]}})),...range(14,19,()=>day(480,1200))})).includes('real-walk'));
    ok('since is the first day asked or logged, not the window start',(()=>{const m=mem(range(1,19,d=>{const x=day(480,1200);if(d>=14&&d<=17){x.ask={sleep:2};x.real={walk:[500]};}return x;}));const f=findings(m,NOW);const a=f.find(x=>x.id==='asked-sleep'),w=f.find(x=>x.id==='real-walk');return a?.since===nov(14)&&w?.since===nov(14)&&evidence(a)==='4 days asked · since 14 Nov'&&evidence(w)==='4 days logged · since 14 Nov';})());
    ok('a question dismissed for the owner-day is not asked again that day, but is the next',(()=>{const m=markSaid(mem(range(15,19,()=>day(480,1200))),'ask',nov(20));return askFor(m,at(13))===null&&askFor(m,new Date(2026,10,21,13).getTime())!==null&&askFor(m,new Date(2026,10,21,3).getTime())===null&&validRhythm(m);})());
    // The slots: five visit findings and both new kinds still return five, one of each new kind, the first three visit findings unchanged.
    const rich=(extra:(d:number,x:RhythmDay)=>void)=>mem(range(1,19,d=>{const x=day(450+d%7*5,d%3===0?1530:1250,{7:200,8:100,20:300+d,21:400,23:d%3===0?500:0,0:d%3===0?300:0});extra(d,x);return x;}));
    const plain5=findings(rich(()=>{}),NOW),both5=findings(rich((d,x)=>{if(d>=12)x.ask={sleep:2};if(d>=12)x.real={walk:[500]};}),NOW);
    ok('five visit findings with nothing told: five, all visit findings',plain5.length===5&&plain5.every(x=>!/^(asked|real)-/.test(x.id)));
    ok('with an answers finding and a real-dog finding the total is still five, one of each',both5.length===5&&both5.filter(x=>x.id==='asked-sleep').length===1&&both5.filter(x=>x.id==='real-walk').length===1&&both5.slice(0,3).every((x,i)=>x.id===plain5[i].id)&&both5.slice(0,3).every(x=>!/^(asked|real)-/.test(x.id)));
    {const one=findings(rich((d,x)=>{if(d>=12)x.ask={out:1};}),NOW);ok('one new kind alone takes one slot: four visit findings and it',one.length===5&&one.slice(0,4).every((x,i)=>x.id===plain5[i].id)&&one[4].id==='asked-out');}
    ok('nothing told, nothing reserved: a thin memory still gets all its visit findings',findings(mem(range(18,20,()=>day(480,1200))),NOW).length===findings(mem(range(18,20,()=>day(480,1200))),NOW).filter(x=>!/^(asked|real)-/.test(x.id)).length);
  }
  // The real dog's day: a tap logs, six a kind a day at most, undo removes exactly that entry, a performed rep logs training once in 30 minutes.
  {
    const e=emptyRhythm(NOW),t=(h:number,mi=0)=>new Date(2026,10,20,h,mi).getTime();
    const w1=logReal(e,'walk',t(8,0)),w2=logReal(w1,'walk',t(8,5));
    ok('a tap logs the current minute of the owner-day',w1.days[nov(20)].real?.walk?.join()==='480'&&w2.days[nov(20)].real?.walk?.join()==='480,485'&&validRhythm(w2));
    ok('six a kind a day: the seventh is refused and returns the same memory; the other kinds and the next day are open',(()=>{let m=e;for(let i=0;i<6;i++)m=logReal(m,'walk',t(8,i));return m.days[nov(20)].real!.walk!.length===6&&logReal(m,'walk',t(9))===m&&logReal(m,'meal',t(9))!==m&&logReal(m,'walk',new Date(2026,10,21,9).getTime())!==m&&validRhythm(m);})());
    ok('undo removes exactly the entry it was shown for and nothing else',unlogReal(w2,'walk',t(8,5)).days[nov(20)].real?.walk?.join()==='480'&&unlogReal(w2,'walk',t(8,0)).days[nov(20)].real?.walk?.join()==='485');
    ok('two taps in one minute: undo takes one of them',unlogReal(logReal(w1,'walk',t(8,0)),'walk',t(8,0)).days[nov(20)].real?.walk?.join()==='480');
    ok('undoing the only entry leaves a valid day with no real key; undoing what is not there changes nothing',(()=>{const u=unlogReal(w1,'walk',t(8,0));return u.days[nov(20)].real===undefined&&validRhythm(u)&&unlogReal(w1,'walk',t(8,1))===w1&&unlogReal(w1,'meal',t(8,0))===w1&&unlogReal(e,'walk',t(8,0))===e;})());
    ok('undo leaves the other kinds of the day alone',(()=>{const m=logReal(logReal(w1,'meal',t(12)),'train',t(18)),u=unlogReal(m,'walk',t(8,0));return u.days[nov(20)].real?.meal?.join()==='720'&&u.days[nov(20)].real?.train?.join()==='1080'&&u.days[nov(20)].real?.walk===undefined;})());
    {const a=logRealRep(e,t(8,0)),b=logRealRep(a,t(8,29)),c=logRealRep(a,t(8,30));
     ok('a performed rep logs training, not again inside 30 minutes, but at 30',a.days[nov(20)].real?.train?.join()==='480'&&b===a&&c.days[nov(20)].real?.train?.join()==='480,510');}
    ok('a hand-logged training counts for the 30 minutes, and the cap still holds',(()=>{const hand=logReal(e,'train',t(8,0));let m=e;for(let i=0;i<6;i++)m=logReal(m,'train',t(8,i*40));return logRealRep(hand,t(8,10))===hand&&logRealRep(m,t(12))===m&&REAL_CAP===6;})());
  }
}

// REMINDERS AT YOUR HOUR: an hour is usual at 40% of the recorded days; the time only moves later, to the first usual hour within 3 hours.
console.log('\nUSUAL HOUR');
{
  const HOUR=3_600_000,NOW=new Date(2026,10,20,12).getTime();
  // `total` finished days, in which clock hour h is active on the first spec[h] of them.
  const usualMem=(spec:Record<number,number>,total:number,now=NOW):Rhythm=>{
    const keys=recentDays(now,15).filter(k=>k!==ownerDay(now)).slice(-total),days:Record<string,RhythmDay>={};
    keys.forEach((k,i)=>{const sec=Array<number>(24).fill(0);for(const[h,c]of Object.entries(spec))if(i<c)sec[+h]=60;days[k]={sec,first:480,last:1200,opens:1};});
    return{v:1,since:0,days};
  };
  const at=(h:number,m=0)=>new Date(2026,10,20,h,m).getTime(),hm=(t:number)=>`${new Date(t).getHours()}:${String(new Date(t).getMinutes()).padStart(2,'0')}`;
  const evening=usualMem({19:10},10);
  ok('no memory, or an empty one: the time is unchanged',preferUsualHour(at(15),emptyRhythm(NOW),NOW)===at(15)&&!hasUsualHours(emptyRhythm(NOW),NOW));
  ok('a time that is not a number is returned as it came',Number.isNaN(preferUsualHour(NaN,evening,NOW)));
  ok('six recorded days move nothing, seven move it',preferUsualHour(at(17),usualMem({19:6},6),NOW)===at(17)&&hasUsualHours(usualMem({19:7},7),NOW)&&hm(preferUsualHour(at(17),usualMem({19:7},7),NOW))==='19:00'&&!hasUsualHours(usualMem({19:6},6),NOW));
  ok('only the last 14 finished days count: seven recorded days older than that are nothing',(()=>{const m=usualMem({19:10},10),old=recentDays(NOW,40).slice(0,10);for(const k of old)m.days[k]=m.days[Object.keys(m.days)[0]];return hm(preferUsualHour(at(17),m,NOW))==='19:00';})());
  // hasUsualHours: true only where a reminder could actually move (a usual hour from 07:00 to 20:00).
  ok('ten scattered days with no usual hour: nothing can move',!hasUsualHours(usualMem({7:3,9:3,11:3,13:3,15:3,17:3,19:3,22:3},10),NOW));
  ok('only a 23:00 usual hour: nothing can move',!hasUsualHours(usualMem({23:10},10),NOW)&&!hasUsualHours(usualMem({21:10},10),NOW)&&!hasUsualHours(usualMem({5:10},10),NOW));
  ok('a 09:00 usual hour: it can; 07:00 and 20:00 are the edges, in',hasUsualHours(usualMem({9:10},10),NOW)&&hasUsualHours(usualMem({7:10},10),NOW)&&hasUsualHours(usualMem({20:10},10),NOW));
  ok('six recorded days: it cannot, whatever the hours',!hasUsualHours(usualMem({9:6},6),NOW));
  ok('a time before a usual hour waits for its start',hm(preferUsualHour(at(17,10),evening,NOW))==='19:00');
  ok('a time already inside a usual hour is unchanged, at its first and last minute',preferUsualHour(at(19),evening,NOW)===at(19)&&preferUsualHour(at(19,59),evening,NOW)===at(19,59));
  ok('inside a usual hour that is followed by another: still unchanged, not pushed to the next',preferUsualHour(at(19,30),usualMem({19:10,20:10},10),NOW)===at(19,30));
  ok('two usual hours in a row: the first one, not the later',hm(preferUsualHour(at(15,10),usualMem({17:10,18:10},10),NOW))==='17:00');
  ok('exactly 3 hours ahead moves, a minute more does not',hm(preferUsualHour(at(16),evening,NOW))==='19:00'&&preferUsualHour(at(15,59),evening,NOW)===at(15,59));
  ok('a usual hour that has already begun is never chosen: later than 19:59 stays',preferUsualHour(at(20,5),evening,NOW)===at(20,5));
  // The 40% line, one day either side.
  ok('4 of 10 recorded days is usual, 3 of 10 is not',hm(preferUsualHour(at(17),usualMem({19:4},10),NOW))==='19:00'&&preferUsualHour(at(17),usualMem({19:3},10),NOW)===at(17));
  ok('3 of 7 is usual (43%), 2 of 7 is not',hm(preferUsualHour(at(17),usualMem({19:3},7),NOW))==='19:00'&&preferUsualHour(at(17),usualMem({19:2},7),NOW)===at(17));
  ok('seconds count, not their size: one second is active',(()=>{const m=usualMem({19:10},10);for(const k of Object.keys(m.days))m.days[k].sec[19]=1;return hm(preferUsualHour(at(17),m,NOW))==='19:00';})());
  // First usual hour, not the busiest.
  ok('the first usual hour wins over a busier later one',hm(preferUsualHour(at(15,10),usualMem({17:4,19:10},10),NOW))==='17:00');
  ok('an hour that is not usual is skipped for the next that is',hm(preferUsualHour(at(16,10),usualMem({17:3,18:3,19:10},10),NOW))==='19:00');
  // After midnight.
  const owl=usualMem({0:10},10);
  ok('a usual hour after midnight: 22:30 waits for 00:00 the next day',(()=>{const r=preferUsualHour(at(22,30),owl,NOW);return r===new Date(2026,10,21,0).getTime();})());
  ok('a time already inside 00:00 to 00:59 is unchanged',(()=>{const t=new Date(2026,10,21,0,20).getTime();return preferUsualHour(t,owl,NOW)===t;})());
  // Never earlier, never more than 3 hours later, in the default zone and across both clock changes.
  const env=(globalThis as unknown as {process:{env:Record<string,string|undefined>}}).process.env;
  const bounded=(zone:string,now:number,from:number)=>{const old=env.TZ;env.TZ=zone;try{
    const m=usualMem({2:10,3:10,12:10,19:10,20:5,0:10},10,now);let worst=0,early=0,moved=0;
    for(let t=from;t<from+30*HOUR;t+=15*60_000){const r=preferUsualHour(t,m,now);if(r<t)early++;if(r>t)moved++;worst=Math.max(worst,r-t);}
    return {early,worst,moved};}finally{if(old===undefined)delete env.TZ;else env.TZ=old;}};
  const plain=bounded('Asia/Bangkok',NOW,NOW),spring=bounded('America/New_York',new Date(2026,2,10,12).getTime(),new Date(2026,2,7,20).getTime()),fall=bounded('America/New_York',new Date(2026,10,3,12).getTime(),new Date(2026,9,31,20).getTime());
  ok('never earlier than the time, never more than 3 hours later: a plain day',plain.early===0&&plain.worst<=3*HOUR&&plain.moved>0);
  ok('the same on the spring clock-change night (02:00 does not exist)',spring.early===0&&spring.worst<=3*HOUR&&spring.moved>0);
  ok('the same on the autumn clock-change night (01:00 happens twice)',fall.early===0&&fall.worst<=3*HOUR&&fall.moved>0);
  ok('reading the memory never changes it',(()=>{const m=usualMem({19:10},10),before=JSON.stringify(m);preferUsualHour(at(17),m,NOW);return JSON.stringify(m)===before;})());
}

// WALK TOGETHER: the detector, the five-minute rule, the finding. Each rule is absent just below its line and present at it.
console.log('\nWALK TOGETHER');
{
  const G=9.81,TAU=2*Math.PI;
  // A reading as a phone sends it: `acceleration` present (gravity removed) or null with only the gravity-including one.
  const reading=(path:'acc'|'grav',swing:Vec,tilt:Vec=[0,0,G])=>path==='acc'
    ?{acceleration:{x:swing[0],y:swing[1],z:swing[2]},accelerationIncludingGravity:{x:swing[0]+tilt[0],y:swing[1]+tilt[1],z:swing[2]+tilt[2]}}
    :{acceleration:{x:null,y:null,z:null},accelerationIncludingGravity:{x:swing[0]+tilt[0],y:swing[1]+tilt[1],z:swing[2]+tilt[2]}};
  type Det={push:(t:number,v:Vec)=>number};
  // The detector this replaced: the spread of the vector's magnitude. Kept here only to show it failing the new cases.
  const oldDetector=():Det=>{let w:{t:number;a:number}[]=[],last=-Infinity;return{push(t,v){w.push({t,a:Math.hypot(...v)});w=w.filter(x=>x.t>t-2000);const dt=last===-Infinity?0:t-last;last=t;return w.length>=6&&sd(w.map(x=>x.a))>MOVE_SD?dt/1000:0;}};};
  // Seconds credited over `secs` seconds at `hz`. `swing(t)` is the acceleration on the way; `tilt(t)` the gravity vector.
  const feed=(det:Det,path:'acc'|'grav',secs:number,hz:number,swing:(t:number)=>Vec,tilt:(t:number)=>Vec=()=>[0,0,G],t0=0)=>{let moved=0;const n=Math.round(secs*hz);for(let i=1;i<=n;i++){const t=i/hz,v=vector(reading(path,swing(t),tilt(t)))!;moved+=det.push(t0+t*1000,v);}return moved;};
  const axis=(k:number,A:number,f=2)=>(t:number):Vec=>{const v:Vec=[0,0,0];v[k]=A*Math.sin(TAU*f*t);return v;};
  const quiet=(t:number):Vec=>[0.02*Math.sin(t*37),0.02*Math.sin(t*41),0.02*Math.sin(t*43)];
  const tilt90=(t:number):Vec=>{const a=Math.PI/2*Math.min(1,t/10);return[G*Math.sin(a),0,G*Math.cos(a)];};
  const paths=['acc','grav'] as const,rates=[5,60,100];
  ok('a phone lying still is never moving: either path, 5, 60 and 100 Hz, and noise',paths.every(p=>rates.every(hz=>feed(createDetector(),p,20,hz,quiet)===0)));
  ok('0.5 m/s² of swing is not moving, on any axis, either path, every rate',paths.every(p=>rates.every(hz=>[0,1,2].every(k=>feed(createDetector(),p,20,hz,axis(k,0.5))===0))));
  ok('a gentle hand-held walk (1.0 m/s², 2 Hz) counts on any axis, on both paths, at 5, 60 and 100 Hz',paths.every(p=>rates.every(hz=>[0,1,2].every(k=>{const m=feed(createDetector(),p,10,hz,axis(k,1.0));return m>8.5&&m<=10;}))));
  ok('a brisk walk (3 m/s²) counts on both paths, and the whole minute adds up to 59 to 60',paths.every(p=>{const m=feed(createDetector(),p,60,50,axis(2,3));return m>59&&m<=60;}));
  ok('a phone tilted slowly through 90° over 10 s is not moving, either path',paths.every(p=>rates.every(hz=>feed(createDetector(),p,10,hz,()=>[0,0,0],tilt90)===0)));
  ok('the same swing in a different pose reads the same: gravity along z, x or tilted',[[0,0,G],[G,0,0],[G*.6,G*.8,0]].every(g=>{const m=feed(createDetector(),'grav',10,50,axis(1,1.0),()=>g as Vec);return m>8.5;}));
  ok('a swing of amplitude A reads A/√2 on every axis (the number the threshold means)',[0,1,2].every(k=>{const w=Array.from({length:200},(_,i)=>({t:i*10,v:axis(k,1)(i/100)}));return Math.abs(spread(w)-Math.SQRT1_2)<0.02;}));
  ok('the old magnitude detector fails: a gentle walk reads still on `acceleration` and on horizontal gravity-path swings (only a vertical one with gravity reaches it), while the new one counts every one',paths.every(p=>[0,1,2].every(k=>{const old=feed(oldDetector(),p,10,50,axis(k,1.0));return (p==='grav'&&k===2?old>8:old<1)&&feed(createDetector(),p,10,50,axis(k,1.0))>8.5;})));
  ok('the old detector also needed about 1.9 m/s² on the `acceleration` path: 1.5 m/s² reads still to it and moving to the new one',feed(oldDetector(),'acc',10,50,axis(2,1.5))<1&&feed(createDetector(),'acc',10,50,axis(2,1.5))>8.5);
  ok('the threshold: a swing of 0.82 reads still and 0.88 reads moving (0.6 × √2 = 0.85)',paths.every(p=>feed(createDetector(),p,10,60,axis(2,0.82))===0&&feed(createDetector(),p,10,60,axis(2,0.88))>8));
  ok('the threshold is 0.6',MOVE_SD===0.6);
  ok('the window is two seconds: a spike counts until 2.0 s after it, not at 2.0 s',(()=>{const det=createDetector();feed(det,'grav',3,50,()=>[0,0,0]);det.push(3000,[0,0,G+10]);let inside=0,at2=1;for(let t=3020;t<5000;t+=20)inside=det.push(t,[0,0,G]);at2=det.push(5000,[0,0,G]);return inside>0&&at2===0;})());
  ok('after the shaking stops it stops being credited within two seconds',paths.every(p=>{const det=createDetector();feed(det,p,5,50,axis(2,2));const after=feed(det,p,6,50,()=>[0,0,0],()=>[0,0,G],5000);return after>0&&after<2.1;}));
  ok('a sensor delivering fewer than 6 samples in two seconds credits nothing, however it shakes',feed(createDetector(),'grav',30,2,t=>[0,0,Math.round(t*2)%2?5:-5])===0);
  ok('samples out of order or not numbers are ignored',(()=>{const det=createDetector();feed(det,'grav',3,50,axis(2,2));return det.push(2000,[0,0,G])===0&&det.push(NaN,[0,0,G])===0&&det.push(4000,[NaN,0,G])===0;})());
  // vector: acceleration first, gravity-including second, null when there is nothing real.
  const v=(x:number|null,y:number|null,z:number|null)=>({x,y,z});
  ok('vector uses acceleration when it holds numbers',JSON.stringify(vector({acceleration:v(3,4,0),accelerationIncludingGravity:v(0,0,9.8)}))==='[3,4,0]');
  ok('vector falls back to gravity-including when acceleration is null or partly null',JSON.stringify(vector({acceleration:v(null,null,null),accelerationIncludingGravity:v(0,0,9.8)}))==='[0,0,9.8]'&&JSON.stringify(vector({acceleration:v(1,null,2),accelerationIncludingGravity:v(0,0,9.8)}))==='[0,0,9.8]');
  ok('vector is null when neither holds real numbers (a desktop browser)',vector({acceleration:v(null,null,null),accelerationIncludingGravity:v(null,null,null)})===null&&vector({})===null&&vector({acceleration:null,accelerationIncludingGravity:v(NaN,0,0)})===null);
  // The five-minute rule.
  ok('the walk line is five minutes',WALK_MIN_SEC===300);
  ok('299 s say nothing, the second after that counts, and it counts once',(()=>{const t=createOutingTally();return !t.add(299)&&t.add(1)&&!t.add(60)&&!t.add(300)&&t.moved===660;})());
  ok('nothing, a negative or a non-number adds no seconds',(()=>{const t=createOutingTally();return !t.add(0)&&!t.add(-5)&&!t.add(NaN)&&t.moved===0;})());
  {
    const outing=(r:Rhythm,mins:number,tally=createOutingTally(),from=new Date(2026,10,20,12).getTime())=>{const det=createDetector();let q=r;for(let i=1;i<=mins*60*10;i++){const t=from+i*100,sec=det.push(t,[0,0,G+2*Math.sin(TAU*2*t/1000)]);if(sec&&tally.add(sec,t))q=logReal(q,'walk',tally.began!);}return q;};
    const at=(h:number)=>new Date(2026,10,20,h).getTime();
    const base=emptyRhythm(at(8)),w=(r:Rhythm)=>r.days[ownerDay(at(12))]?.real?.walk?.length??0;
    ok('four minutes of walking is not a real walk',w(outing(base,4))===0);
    ok('six minutes is one real walk, and ten is still one',w(outing(base,6))===1&&w(outing(base,10))===1);
    ok('a second outing is its own: two outings, two walks',w(outing(outing(base,6),6))===2);
    ok('a logged walk is a valid memory',validRhythm(outing(base,6)));
    ok('the walk is stamped where the movement began, not where the five minutes ended',(()=>{const start=at(12)+7*60_000,r=outing(base,7,createOutingTally(),start-100),w=r.days[ownerDay(at(12))].real!.walk!;return w.length===1&&w[0]===12*60+7&&createOutingTally().began===null;})());
    ok('inside one stretch the tally remembers the first moving second',(()=>{const t=createOutingTally();t.add(1,5000);t.add(1,9000);return t.began===4000;})());
    ok('a knock, ten still minutes, then a walk: the stamp is where the walking began',(()=>{const t=createOutingTally();t.add(2,2000);let hits=0;const S=602_000;for(let i=1;i<=300;i++)if(t.add(1,S+i*1000))hits++;return hits===1&&t.began===S&&t.moved===302;})());
    ok('a stop of two minutes or less stays inside the stretch; a longer one starts a new one',(()=>{const a=createOutingTally();a.add(1,1000);a.add(2,121_000);const b=createOutingTally();b.add(1,1000);b.add(2,121_001);return a.began===0&&b.began===119_001;})());
    ok('the longest stretch gives the stamp, the earlier one on a tie',(()=>{const a=createOutingTally();for(let i=1;i<=240;i++)a.add(1,i*1000);for(let i=1;i<=60;i++)a.add(1,600_000+i*1000);const b=createOutingTally();b.add(5,5000);b.add(5,400_000);return a.began===0&&b.began===0;})());
  }
  // The finding.
  const nov=(d:number)=>`2026-11-${String(d).padStart(2,'0')}`,NOW=new Date(2026,10,20,12).getTime();
  const day=(moved?:number):RhythmDay=>{const a=Array<number>(24).fill(0);a[8]=60;const x:RhythmDay={sec:a,first:480,last:1200,opens:1};if(moved!==undefined)x.moved=moved;return x;};
  const mem=(d:Record<string,RhythmDay>):Rhythm=>({v:1,since:0,days:d});
  const withMoved=(secs:number[],from=10)=>mem(Object.fromEntries(Array.from({length:Math.max(secs.length,6)},(_,i)=>[nov(from+i),day(secs[i])])));
  const mv=(m:Rhythm)=>findings(m,NOW).find(x=>x.id==='moved');
  ok('a day counts from 60 moving seconds: 59 does not',MOVED_DAY_MIN===60&&!mv(withMoved([59,59,59]))&&!!mv(withMoved([60,60,60])));
  ok('it needs 3 such days: 2 say nothing',!mv(withMoved([300,300]))&&!!mv(withMoved([300,300,300])));
  ok('the sentence counts whole minutes over those days only, rounded down',mv(withMoved([60,90,150]))?.text==='You were on the move for 5 min of our walks.'&&mv(withMoved([60,60,119,59]))?.text==='You were on the move for 3 min of our walks.');
  ok('moving seconds older than the last 14 days are not counted',!mv(mem({...Object.fromEntries([1,2,3].map(d=>[nov(d),day(300)])),...Object.fromEntries([14,15,16].map(d=>[nov(d),day()]))})));
  {const f=mv(withMoved([60,90,150]))!;ok('the chip is the counted form, never an early guess',evidence(f)==='3 days recorded of the last 11 · since 10 Nov'&&f.early===false&&f.n===3);}
  ok('it shares the real-dog slot: a real walk or a real meal speaks first, and the list stays within five',(()=>{
    const rich=(extra:(d:number,x:RhythmDay)=>void)=>mem(Object.fromEntries(Array.from({length:19},(_,i)=>{const d=i+1,x:RhythmDay={...day(120),first:450+d%7*5,last:d%3===0?1530:1250};x.sec[7]=200;x.sec[20]=300+d;x.sec[23]=d%3===0?500:0;extra(d,x);return[nov(d),x];})));
    const only=findings(rich(()=>{}),NOW),walk2=findings(rich((d,x)=>{if(d>=12)x.real={walk:[500]};}),NOW),meal=findings(rich((d,x)=>{if(d>=12)x.real={meal:[700]};}),NOW),ask=findings(rich((d,x)=>{if(d>=12){x.real={walk:[500]};x.ask={sleep:2};}}),NOW);
    return only.some(x=>x.id==='moved')&&only.length<=5&&!walk2.some(x=>x.id==='moved')&&walk2.some(x=>x.id==='real-walk')&&!meal.some(x=>x.id==='moved')&&meal.some(x=>x.id==='real-meal')&&ask.length<=5&&only.length===5;})());
  // The switch and the memory.
  ok('setMotion is the same memory when nothing changes, and never set means off',(()=>{const m=mem({});return setMotion(m,false)===m&&setMotion(m,true).motion===true&&setMotion(setMotion(m,true),false).motion===false;})());
  ok('what the app writes stays valid: the switch, fractional and capped moving seconds, a logged walk',(()=>{let q=emptyRhythm(NOW);q=setMotion(q,true);q=addMoved(q,12.5,NOW);q=addMoved(q,99_999,NOW);q=logReal(q,'walk',NOW);return validRhythm(q)&&q.motion===true&&q.days[ownerDay(NOW)].moved===86_400&&validRhythm(JSON.parse(JSON.stringify(q)))&&validRhythm(setMotion(q,false));})());
  ok('the moved finding never changes the memory it reads',(()=>{const m=withMoved([60,90,150]),b=JSON.stringify(m);findings(m,NOW);return JSON.stringify(m)===b;})());
}

{
  // Hidden time is time alone, however it is cut up; the three-day limit is for the whole absence.
  const H=3_600_000,now=new Date(2026,10,3,16).getTime(),at=(h:number)=>now-h*H,dog=(h:number)=>createPetState(at(h));
  const one=decayToNow(dog(3),now,[[at(3),now]]),cut=decayToNow(dog(3),now,[[at(3),at(2)],[at(2)+4_000,at(1)],[at(1)+4_000,now]]);
  ok('three hidden hours cost the same body clock in one stretch or three',Math.abs(one.life!.bladder-cut.life!.bladder)<1&&one.life!.bladder<decayToNow(dog(3),now,[]).life!.bladder-5,`${one.life!.bladder} ${cut.life!.bladder}`);
  const capped=decayToNow(dog(72),now,[[at(48),now]]),week=decayToNow(dog(168),now,[[at(48),now]]);
  ok('a week away with the tab hidden costs no more than three days',week.trust===capped.trust&&week.updatedAt===now,`${week.trust} ${capped.trust}`);
  ok('after the clock is set back, an old hidden stretch does not slow time on screen',decayToNow(dog(.5),now,[[at(1),at(-1)]]).life!.bladder===decayToNow(dog(.5),now,[]).life!.bladder&&decayToNow(dog(.5),now,[[at(1),Infinity]]).life!.bladder<decayToNow(dog(.5),now,[]).life!.bladder);
}

console.log(`\n${checks - failures}/${checks} checks passed.`);
if (failures > 0) {
  throw new Error(`${failures} of ${checks} checks FAILED.`);
}
