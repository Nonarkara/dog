import {INK,LINE,cloud,each} from './houseScene';
/**
 * Heaven as a dog would have it: a golden gate on a hill of cloud, islands, a tree that grows
 * bones. A happy place in the sky, not a death: so no rainbow, which beside a gate is how people
 * picture a pet that has died. y=0 is still the seam behind his feet.
 * The clouds take the colour of the hour from the stage: near, middle, far, and their shading.
 */
const C1='var(--cloud,#fbfaee)',C2='var(--cloud-mid,#eef3f1)',C3='var(--cloud-far,#e0eaee)',SHADE='var(--cloud-shade,#cbdae1)';
const GOLD='#e2b953',DEEP='#b98a35',LEAF='#5f8a5b';
/** A bank of cloud right across the sky: puffs w wide, h high, never two the same. */
const bank=(y:number,w:number,h:number,fill:string,shift:number)=>`<path d="M-4000 ${y+400}V${y}${each(Math.ceil(8000/w),i=>`q${w*.5}-${h*(1.3+((i*7+shift)%5)*.22)} ${w} 0`)}V${y+400}Z" fill="${fill}" stroke="${SHADE}" stroke-width="2"/>`;
const curl=(x:number,y:number,w:number)=>`<path d="M${x} ${y}q${w*.22}-${w*.3} ${w*.5}-${w*.08}q${w*.3}-${w*.2} ${w*.5} ${w*.14}" fill="none" stroke="${SHADE}" stroke-width="3" stroke-linecap="round"/>`;
const paw=(x:number,y:number,s:number,turn:number)=>`<g transform="translate(${x} ${y}) scale(${s} ${s*.62}) rotate(${turn})" fill="${SHADE}"><ellipse cy="3" rx="6" ry="5"/><circle cx="-7.500" cy="-4" r="2.600"/><circle cx="-2.600" cy="-8" r="2.600"/><circle cx="2.600" cy="-8" r="2.600"/><circle cx="7.500" cy="-4" r="2.600"/></g>`;
const bone=(x:number,y:number,turn:number)=>`<path transform="translate(${x} ${y}) rotate(${turn})" d="M-5-2C-6-6-12-5-10-1C-13 2-8 6-5 2H5C8 6 13 2 10-1C12-5 6-6 5-2Z" fill="#fbfaee" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/>`;
/** An island: grass above, earth below, floating. Its top is y=0. */
const island=(x:number,y:number,s:number,late:number,top:string)=>`<g transform="translate(${x} ${y}) scale(${s})"><g class="heaven-float" style="animation-delay:${-late}s"><path d="M-46 3Q-36 20-26 21L-16 36L-6 32L4 50L14 33L24 27Q40 20 47 3Z" fill="#a87b4b" ${LINE}/><path d="M-22 14L-14 26M10 14L6 34M28 12L22 20" stroke="${INK}" stroke-width="1.500" stroke-linecap="round" opacity=".45"/><path d="M-50 2Q-44-7-24-6T10-7T50 2Q46 10 36 7Q30 14 22 8Q12 15 2 8Q-8 15-18 8Q-28 14-36 7Q-46 10-50 2Z" fill="#a9c07f" ${LINE}/>${top}</g></g>`;
const boneTree=`<g class="house-tree"><path d="M-6-4Q0-26-4-46H7Q4-26 11-4Z" fill="#77624e" ${LINE}/><path d="M-34-44C-46-56-36-74-22-72C-20-92 8-98 18-84C34-90 48-74 40-60C48-48 34-36 22-42C10-34-10-34-16-42C-24-36-32-38-34-44Z" fill="${LEAF}" stroke="#294434" stroke-width="2"/><path d="M-22-62q8-9 18-5M10-76q10-4 16 4" fill="none" stroke="#84ab74" stroke-width="4" stroke-linecap="round"/>${bone(-19,-50,-24)}${bone(6,-60,18)}${bone(28,-52,-16)}</g>`;
const kennel=`<path d="M-15-4V-24L0-38L15-24V-4Z" fill="#c27a52" ${LINE}/><path d="M-20-21L0-41L20-21" fill="none" stroke="#a8553a" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="M-6-4V-15a6 6 0 0 1 12 0V-4Z" fill="${INK}"/>`;
const GX=-131,GY=-203; // the middle of the gate, where it stands
const bars=(x:number,flip:number)=>`<g transform="translate(${x} ${GY}) scale(${flip} 1)"><path d="M0 0V-50Q8-62 15-65V-4Z" fill="none" stroke="${GOLD}" stroke-width="3" stroke-linejoin="round"/><path d="M5-1V-57M10-2V-62M0-26L15-30" stroke="${GOLD}" stroke-width="2.200"/></g>`;
/** Stars that draw a dog, nose up: joined in this order. */
const DOG:[number,number][]=[[-76,-296],[-68,-306],[-62,-318],[-56,-304],[-26,-300],[-14,-312]];
const LEGS:[number,number,number,number][]=[[-56,-304,-58,-284],[-26,-300,-24,-282]];

export const HEAVEN={
 wall:`<rect x="-4000" y="-4000" width="8000" height="8000" fill="var(--home-open,#d6e8ee)"/>
<g class="heaven-day">${[[-66,-306],[-8,-288],[66,-262],[-88,-226],[178,-268],[-196,-262]].map(([x,y])=>`<path transform="translate(${x} ${y})" d="M0-8L2.500-2.500L8 0L2.500 2.500L0 8L-2.500 2.500L-8 0L-2.500-2.500Z" fill="#e2c47c"/>`).join('')}</g>
<circle cx="76" cy="-316" r="14" fill="var(--home-sun,#f6e3a4)"/>
${cloud(-250,-300,1.1,'')}${cloud(-52,-372,.9,' house-cloud--far')}${cloud(136,-356,.7,'')}${cloud(300,-296,1.2,' house-cloud--far')}
${island(-46,-250,.52,3,kennel)}${island(-410,-214,.8,5,boneTree)}${island(410,-206,.8,7,kennel)}
<g class="heaven-ball"><path d="M-8-2C-14-16-28-16-32-10C-27-9-28-6-24-5C-24-1-16 3-8 3ZM8-2C14-16 28-16 32-10C27-9 28-6 24-5C24-1 16 3 8 3Z" fill="#fbfaee" ${LINE} style="stroke-width:1.500"/><circle r="9" fill="#c2cf5c" ${LINE}/><path d="M-7-5q7 6 14 0M-7 5q7-6 14 0" fill="none" stroke="#fbfaee" stroke-width="1.800"/></g>
<path d="M4-304q-9-10 4-15q4-13 18-8q14-7 20 6q13 5 6 17Z" fill="${C1}" stroke="${SHADE}" stroke-width="1.500"/>
${bank(-116,30,7,C3,1)}
<path d="M-420 40C-360-60-300-120-236-126C-240-160-206-176-190-166C-190-196-164-208-150-200H-108C-92-206-72-192-76-172C-50-174-38-146-54-130C-20-128 0-100-10-80L20 40Z" fill="${C2}" stroke="${SHADE}" stroke-width="2"/>${curl(-176,-172,26)}${curl(-206,-126,40)}${curl(-116,-160,34)}
<path d="M${GX-22} ${GY}V${GY-52}M${GX+22} ${GY}V${GY-52}" stroke="${DEEP}" stroke-width="9"/><path d="M${GX-22} ${GY}V${GY-52}M${GX+22} ${GY}V${GY-52}" stroke="${GOLD}" stroke-width="6"/><path d="M${GX-22} ${GY-52}Q${GX} ${GY-92} ${GX+22} ${GY-52}" fill="none" stroke="${DEEP}" stroke-width="7"/><path d="M${GX-22} ${GY-52}Q${GX} ${GY-92} ${GX+22} ${GY-52}" fill="none" stroke="${GOLD}" stroke-width="4"/>${[-22,22].map(d=>`<circle cx="${GX+d}" cy="${GY-57}" r="5" fill="${GOLD}" stroke="${DEEP}" stroke-width="1.500"/>`).join('')}${bars(GX-19,-1)}${bars(GX+19,1)}<path d="M${GX} ${GY-72}V${GY-94}" stroke="${DEEP}" stroke-width="2.500" stroke-linecap="round"/><path d="M${GX} ${GY-94}L${GX+19} ${GY-88}L${GX} ${GY-81}Z" fill="#e2c47c" ${LINE} style="stroke-width:1.500"/>
<path d="M-176-200q8-9 17-4q9-8 18 0q9-7 18 1q10-8 19 0q8-5 14 3q-20 9-44 7t-42-7Z" fill="${C2}"/>
${island(120,-222,1,0,boneTree)}
${bank(-92,52,10,C2,3)}${bank(-58,84,15,C1,2)}${bank(-14,130,19,C1,4)}
<path d="M-4000 0H4000V4000H-4000Z" fill="${C1}"/>
${[[-150,-34,34],[96,-30,40],[-250,-40,40],[230,-36,44],[-190,34,54],[120,44,50],[-60,72,46],[-150,112,64],[60,128,70],[190,96,60],[-120,168,60],[-200,200,80],[180,196,84],[-330,60,60],[330,40,60]].map(([x,y,w])=>curl(x!,y!,w!)).join('')}
${paw(-98,-52,.6,-14)}${paw(-84,-40,.7,-8)}${paw(-10,96,1.25,10)}${paw(18,122,1.4,14)}${paw(-2,154,1.55,10)}${paw(30,186,1.7,14)}
<g transform="translate(150 -28) scale(.85)"><path d="M-13 14H13V8H-13Z" fill="#a8553a" ${LINE}/><path d="M-9 8V-18H9V8Z" fill="#c05f41" ${LINE}/><path d="M-11-18Q-10-30 0-30T11-18Z" fill="#c05f41" ${LINE}/><path d="M-3-30V-34H3V-30M-9-9H-15V-1H-9M9-9H15V-1H9" fill="#a8553a" ${LINE}/><circle cy="-6" r="4.500" fill="${GOLD}" ${LINE}/></g>
<path d="M126-13q7-8 16-3q9-6 17 1q9-5 15 2" fill="${C1}" stroke="${SHADE}" stroke-width="2"/>`,
 /** After dark: the moon, every star there is, and one group of them that looks familiar. */
 light:`<g class="house-night"><circle cx="76" cy="-316" r="14" fill="#f7f1d6"/>${each(110,i=>{const near=i<50,x=near?-215+(i*137)%430:-1500+(i*631)%3000,y=(near?-196:-230)-(i*97)%(near?250:200);
  // Clear of the gate, his own stars, the moon and the island; the clouds come up to about -200.
  return (!near&&Math.abs(x)<230)||(x<-96&&y>-330)||(x>12&&x<48)||(x>-78&&x<-14&&y>-334)||(Math.abs(Math.abs(x)-410)<48&&y>-300)||(x>-88&&x<62&&y<-274&&y>-334)||(x>58&&x<176&&y>-342)?'':`<circle cx="${x}" cy="${y}" r="${i%4?1.2:1.9}" fill="#fbfaee"/>`;})}<g class="heaven-stars"><path d="M${DOG.map(p=>p.join(' ')).join('L')}${LEGS.map(([a,b,c,d])=>`M${a} ${b}L${c} ${d}`).join('')}" fill="none" stroke="#fbfaee" stroke-width="1" opacity=".55"/>${[...DOG,...LEGS.map(([,,x,y])=>[x,y] as [number,number])].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.300" fill="#fbfaee"/>`).join('')}</g></g>`,
 lamp:{at:`cx="${GX}" cy="${GY-52}"`,art:`<polyline points="${GX},${GY-70} ${GX},${GY-60}" fill="none" ${LINE}/><path d="M${GX-5} ${GY-60}H${GX+5}L${GX+7} ${GY-46}H${GX-7}Z" fill="#fbfaee" ${LINE}/>`},
};
