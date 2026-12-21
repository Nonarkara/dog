import assert from 'node:assert/strict';
import {buildPushSchedule,reminderTime} from '../src/domain/pushSchedule';
import {emptyRhythm,ownerDay,recentDays,type Rhythm,type RhythmDay} from '../src/domain/rhythm';
const originalTZ=process.env.TZ;
try{
  for(const zone of ['Asia/Bangkok','America/New_York','Europe/London','Asia/Kathmandu','Pacific/Auckland']){
    process.env.TZ=zone;
    const at=new Date(2026,10,5,21,59).getTime(),now=at-2*3600_000;
    const one=buildPushSchedule(at,false,now);
    assert.equal(new Date(one.at).getHours(),7,zone+' rounds21:59 then waits until morning');
    assert(one.at>at);assert.equal(new Date(one.until).getHours(),22);
    assert.equal(one.followupAt,0);assert.equal(one.followupUntil,0);
    const two=buildPushSchedule(new Date(2026,10,5,21,15).getTime(),true,now);
    assert.equal(new Date(two.followupAt).getHours(),7,zone+' follow-up waits through the night');
    assert(two.followupAt-two.at>=90*60_000);
    assert(two.followupUntil<=now+48*3600_000);
    assert(two.until>two.at&&two.followupUntil>two.followupAt);
  }
  process.env.TZ='America/New_York';
  for(const [month,day]of[[2,8],[10,1]]){
    const at=new Date(2026,month,day,1,59).getTime(),s=buildPushSchedule(at,true,at-2*3600_000);
    assert.equal(new Date(s.at).getHours(),7,'DST quiet-end is local07:00');
    assert.equal(new Date(s.until).getHours(),22,'DST deadline is local22:00');
    assert.equal(new Date(s.at).getDate(),day);assert(s.followupAt>=s.at+90*60_000);
  }
  process.env.TZ='Asia/Bangkok';
  const now=new Date(2026,10,5,21).getTime(),late=buildPushSchedule(new Date(2026,10,6,21,45).getTime(),true,now);
  assert.equal(late.followupUntil,now+48*3600_000,'The final optional window is clipped to the API horizon');
  assert.throws(()=>buildPushSchedule(NaN,false));assert.throws(()=>buildPushSchedule(Number.MAX_SAFE_INTEGER,false));
  // Reminders at the owner's hour: the adjust hook moves a time later to a usual hour, and the schedule built from it keeps every rule.
  const usual=(hours:number[],now:number):Rhythm=>{
    const days:Record<string,RhythmDay>={};
    for(const k of recentDays(now,15).filter(k=>k!==ownerDay(now))){const sec=Array<number>(24).fill(0);for(const h of hours)sec[h]=60;days[k]={sec,first:480,last:1200,opens:1};}
    return{v:1,since:0,days};
  };
  for(const zone of ['Asia/Bangkok','America/New_York','Europe/London','Pacific/Auckland']){
    process.env.TZ=zone;
    const now=new Date(2026,10,5,9).getTime(),mem=usual([8,19,20,23,5],now),none=emptyRhythm(now);
    let moved=0;
    for(let at=now+2*3600_000;at<=now+24*3600_000;at+=15*60_000){
      assert.deepEqual(buildPushSchedule(reminderTime(at,none,now),true,now),buildPushSchedule(at,true,now),zone+': with no memory the schedule is identical to today\'s');
      const plain=buildPushSchedule(at,true,now),t=reminderTime(at,mem,now),s=buildPushSchedule(t,true,now);
      assert(t>=at&&t-at<=3*3600_000,zone+': the time only moves later, by at most 3 hours');
      assert(s.at>=plain.at,zone+': never earlier than the schedule without the memory');
      const a=new Date(s.at).getHours(),u=new Date(s.until).getHours();
      assert(a>=7&&a<22&&u>=7&&u<=22,zone+': the first window is inside 07:00 to 22:00 local');
      assert(s.until>s.at&&s.until<=now+48*3600_000,zone+': the window is positive and inside the 48 hour horizon');
      assert(s.followupAt>=s.at+90*60_000||s.followupAt===0,zone+': the follow-up is still 90 minutes or more after');
      if(s.followupAt){const f=new Date(s.followupAt).getHours();assert(f>=7&&f<22&&s.followupUntil>s.followupAt&&s.followupUntil<=now+48*3600_000,zone+': the follow-up window is inside the day');}
      if(t!==at)moved++;
      if(t!==at){const th=new Date(t).getHours();assert(th>=7&&th<=20,zone+': a reminder moved to a start outside 07:00 to 20:00');}
    }
    assert(moved>0,zone+': at least one time moved to a usual hour');
    assert.equal(reminderTime(new Date(2026,10,5,21,30).getTime(),usual([23],now),now),new Date(2026,10,5,21,30).getTime(),zone+': a usual hour at 23:00 is not used');
    assert.equal(reminderTime(new Date(2026,10,6,3,30).getTime(),usual([5],now),now),new Date(2026,10,6,3,30).getTime(),zone+': a usual hour at 05:00 is not used');
    const T=(h:number,m=0)=>new Date(2026,10,5,h,m).getTime();
    assert.equal(reminderTime(T(18),usual([21],now),now),T(18),zone+': a 21:00 usual hour no longer moves an 18:00 reminder');
    assert.equal(reminderTime(T(20,30),usual([21],now),now),T(20,30),zone+': nor a 20:30 one');
    assert.equal(reminderTime(T(17,30),usual([20],now),now),T(20),zone+': a 20:00 usual hour still moves a 17:30 reminder');
    assert.equal(reminderTime(T(5),usual([7],now),now),T(7),zone+': a 07:00 usual hour still moves a 05:00 reminder');
  }
  process.env.TZ='Asia/Bangkok';
  console.log('PASS local07–22 cron rounding, optional follow-up, five timezones, DST and48h bound, usual-hour adjust hook');
}finally{if(originalTZ===undefined)delete process.env.TZ;else process.env.TZ=originalTZ;}
