import {FLOOR,INK,L,LINE,R,WOOD,at,each,quad} from './houseScene';
/**
 * The school: one classroom. Tall windows down the left let the morning in, the blackboard waits
 * ahead, and the teacher's desk stands on the right. y=0 is still the seam behind his feet.
 */
const TOP=-304,DADO=-98;
const B0=-140,B1=14,BT=-278,BB=-172; // the blackboard
const D0=78,DT=-104,K0=1.16,K1=1.72; // the desk: its open side, its top, its near end
const P0=-98,PT=-94,PK0=1.34,PK1=1.62; // a pupil's desk under the windows
const line=(a:[number,number],b:[number,number],k0:number,k1:number)=>`M${at(...a,k0)}L${at(...b,k1)}`;
/** The end of a box that faces you, k times nearer than the back wall. */
const end=(x0:number,x1:number,y0:number,y1:number,k:number)=>`M${at(x0,y0,k)}L${at(x1,y0,k)}L${at(x1,y1,k)}L${at(x0,y1,k)}Z`;
const pt=(x:number,y:number,k:number)=>at(x,y,k).split(' ').map(Number) as [number,number];
/** The windows, each as deep as it looks: near ones are wider. The last are only seen with a phone held sideways. */
const PANES=Array.from({length:9},(_,i)=>{const k=1.06*1.36**i;return [k,k*1.27] as [number,number];});
const pane=([a,b]:[number,number])=>quad([L,-282],[L,-108],a,b);
/** The same windows as clear glass only, so nothing in the night sky is drawn over a bar. */
const glass=PANES.flatMap(([a,b])=>{const e=2.5*a**.5/-L,m=(a+b)/2,h=1.9/a**.5;return [[a+e,m-e*.6],[m+e*.6,b-e]].map(([p,q])=>quad([L,-280],[L,-228-h],p,q)+quad([L,-228+h],[L,-110],p,q));}).join('');
const words=`<text x="-63" y="-243" text-anchor="middle" fill="#fbfaee" style="font-family:var(--font-body,sans-serif);font-size:17px">Sit · Down · Paw</text><path d="M-120-224q19-7 38 0t38 0t32-1M-122-206l10 14h-20ZM-94-206h14v14h-14ZM-58-206a7 7 0 0 1 0 14a7 7 0 0 1 0-14Z" fill="none" stroke="#fbfaee" stroke-width="2" stroke-linejoin="round"/>`;
const tree=(x:number,y:number,s:number)=>`<g class="house-tree"><path d="M${x-4*s} ${y}L${x-2*s} ${y-34*s}H${x+3*s}L${x+5*s} ${y}Z" fill="#77624e" ${LINE}/><path d="M${x-22*s} ${y-34*s}C${x-36*s} ${y-50*s} ${x-20*s} ${y-70*s} ${x-6*s} ${y-66*s}C${x+2*s} ${y-84*s} ${x+28*s} ${y-76*s} ${x+26*s} ${y-58*s}C${x+40*s} ${y-46*s} ${x+26*s} ${y-28*s} ${x+12*s} ${y-32*s}Q${x-4*s} ${y-24*s} ${x-22*s} ${y-34*s}Z" fill="#5f8a5b" stroke="#294434" stroke-width="1.500"/></g>`;
const [GX,GY]=pt(110,DT,1.3),[AX,AY]=pt(90,DT,1.2),[BX,BY]=pt(106,DT,1.58);
const book=(x:number,y:number,w:number,h:number,fill:string)=>`<path d="M${x} ${y-h}h${w}v${h}h${-w}Z" fill="${fill}" ${LINE}/>`;

export const SCHOOL={
 wall:`<rect x="-4000" y="-4000" width="8000" height="8000" fill="#ece6cf"/>
<path d="${quad([L,TOP],[R,TOP],1,30)}" fill="#f9f5e8"/><path d="${quad([L,TOP],[L,FLOOR],1,30)}" fill="#f1e7d2"/><path d="${quad([L,TOP],[L,FLOOR],1,30)}" fill="${INK}" opacity=".06"/><path d="${quad([R,TOP],[R,FLOOR],1,30)}" fill="#f1e7d2"/>
<path d="${quad([L,FLOOR],[R,FLOOR],1,30)}" fill="#d9bf95"/>
${each(8,c=>each(10,r=>{const k=1.17**r,n=1.17**(r+1),x=L+c*35.25,w=35.25;return `${(c+r)%2?`<path d="${quad([x,FLOOR],[x+w,FLOOR],k,n)}" fill="#cdb084"/>${[1,2].map(i=>line([x+w*i/3,FLOOR],[x+w*i/3,FLOOR],k,n)).map(d=>`<path d="${d}" stroke="#b99a6b" stroke-width="1.2"/>`).join('')}`:[1,2].map(i=>k+(n-k)*i/3).map(q=>`<path d="${line([x,FLOOR],[x+w,FLOOR],q,q)}" stroke="#c4a676" stroke-width="1.2"/>`).join('')}`;}))}
<path d="M${L} ${DADO}H${R}V${FLOOR}H${L}Z" fill="#bbc6a9"/><path d="${quad([L,DADO],[L,FLOOR],1,30)}${quad([R,DADO],[R,FLOOR],1,30)}" fill="#bbc6a9"/>
${each(17,i=>`<path d="M${L+(i+1)*15.7} ${DADO}V${FLOOR}" stroke="#526449" stroke-width="1.2" opacity=".3"/>`)}${each(24,i=>{const k=1.075**(i+1);return `<path d="${line([L,DADO],[L,FLOOR],k,k)}${line([R,DADO],[R,FLOOR],k,k)}" stroke="#526449" stroke-width="1.2" opacity=".3"/>`;})}
<path d="M${L} ${DADO-6}H${R}V${DADO}H${L}Z${quad([L,DADO-6],[L,DADO],1,30)}${quad([R,DADO-6],[R,DADO],1,30)}" fill="#dcc49a" ${LINE}/>
<clipPath id="school-glass"><path d="${PANES.map(pane).join('')}"/></clipPath>
<g clip-path="url(#school-glass)"><rect x="-4000" y="-4000" width="4000" height="5000" fill="var(--home-open,#d6e8ee)"/>
<circle cx="-183" cy="-262" r="9" fill="var(--home-sun,#f6e3a4)"/>
${each(7,i=>`<g class="house-cloud${i%2?' house-cloud--far':''}"><path transform="translate(${-250-i*330} ${-300-(i*37)%90}) scale(${.5+i*.16})" d="M-60 14C-84 14-84-12-60-13C-58-36-26-42-14-26C-4-46 32-44 38-22C58-28 74-8 62 4C70 8 66 14 56 14Z" fill="#fbfaee"/></g>`)}
${each(16,i=>`<path d="M${-2560+i*160} -90V-172Q${-2480+i*160} ${-206+(i*13)%22} ${-2390+i*160} -166V-90Z" fill="${i%2?'#a9c3bb':'#9dbab0'}"/>`)}
<path d="M-4000-164H-100V1000H-4000Z" fill="#a9c07f"/><path d="M-4000-152H-100M-4000-138H-100" stroke="#fbfaee" stroke-width="3"/>${each(110,i=>`<path d="M${-160-i*22}-160V-130" stroke="#fbfaee" stroke-width="4"/>`)}
${tree(-182,-128,.85)}${each(9,i=>tree(-330-i*250,-112+(i%3)*10,1.5+(i%2)*.4))}
<g transform="translate(-262 -112)"><path d="M-26 0L-14-62L-2 0M34 0L46-62L58 0M-14-62H46" fill="none" stroke="#a8553a" stroke-width="4" stroke-linejoin="round"/><g class="house-chime"><path d="M8-60V-16M24-60V-16" stroke="${INK}" stroke-width="1.800"/><path d="M4-17H28" stroke="${INK}" stroke-width="5"/></g></g></g>
<g class="school-blind"><path d="${PANES.map(pane).join('')}" fill="#e2c47c" stroke="${INK}" stroke-width="1.500"/></g>
${PANES.map(([a,b])=>`<path d="${quad([L,-282],[L,-108],a,b)}" fill="none" stroke="#fbfaee" stroke-width="${(5*a**.5).toFixed(1)}"/><path d="${line([L,-282],[L,-108],(a+b)/2,(a+b)/2)}${line([L,-228],[L,-228],a,b)}" stroke="#fbfaee" stroke-width="${(3*a**.5).toFixed(1)}"/>`).join('')}
<path d="M${at(L,TOP,30)}L${at(L,TOP,1)}L${at(R,TOP,1)}L${at(R,TOP,30)}M${at(L,TOP,1)}L${at(L,FLOOR,1)}M${at(R,TOP,1)}L${at(R,FLOOR,1)}" fill="none" stroke="${INK}" stroke-width="1.500" opacity=".6"/>
<path d="M${L} ${FLOOR-8}H${R}V${FLOOR}H${L}Z${quad([L,FLOOR-8],[L,FLOOR],1,30)}${quad([R,FLOOR-8],[R,FLOOR],1,30)}" fill="#dcc49a" ${LINE}/>
<g class="house-beam">${PANES.slice(0,5).map(([a,b])=>`<path d="M${at(L+4,FLOOR,a*1.04)}L${at(-52,FLOOR,a*1.12)}L${at(-52,FLOOR,b*1.12)}L${at(L+4,FLOOR,b*1.04)}Z" fill="var(--house-light,#fff1c4)" opacity=".5"/>`).join('')}</g>
<path d="M${B0} ${BT}H${B1}V${BB}H${B0}Z" fill="#2f4a3a" stroke="${WOOD}" stroke-width="7"/>${words}<path d="M${B0-4} ${BB}H${B1+4}V${BB+7}H${B0-4}Z" fill="#a87b4b" ${LINE}/><path d="M-30-173.500h16M-8-173.500h9" stroke="#fbfaee" stroke-width="4"/><path d="M-128-180h20v7h-20Z" fill="#c27a52" ${LINE}/>
<g><circle cx="92" cy="-262" r="21" fill="#fbfaee" stroke="${WOOD}" stroke-width="5"/>${each(12,i=>`<path d="M92-279v${i%3?2:4}" stroke="${INK}" stroke-width="1.500" transform="rotate(${i*30} 92 -262)"/>`)}<path class="school-hand school-hour" d="M92-262V-271" ${LINE} style="stroke-width:3"/><path class="school-hand" d="M92-262V-277" ${LINE}/><circle cx="92" cy="-262" r="2" fill="#a8553a"/></g>
<path d="${line([R,-206],[R,-206],1.08,1.95)}" stroke="${WOOD}" stroke-width="6" stroke-linecap="round"/>
${([[1.2,'#c27a52'],[1.62,'#526449']] as [number,string][]).map(([k,f])=>{const [x,y]=pt(R,-204,k),s=k;return `<g class="house-chime"><path d="M${x} ${y}L${x-9*s} ${y+18*s}M${x} ${y}L${x+9*s} ${y+18*s}" stroke="${INK}" stroke-width="2.500"/><path d="M${x-13*s} ${y+17*s}h${26*s}v${20*s}h${-26*s}Z" fill="${f}" ${LINE}/><path d="M${x-13*s} ${y+17*s}h${26*s}l${-4*s} ${11*s}h${-18*s}Z" fill="${f}" ${LINE}/><path d="M${x-2*s} ${y+26*s}h${4*s}v${5*s}h${-4*s}Z" fill="#e2c47c" ${LINE}/></g>`;}).join('')}
<path d="${line([L+12,PT+6],[L+12,FLOOR],PK1,PK1)}${line([P0-3,PT+6],[P0-3,FLOOR],PK1,PK1)}${line([P0-3,PT+6],[P0-3,FLOOR],PK0,PK0)}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="${quad([L+8,PT],[P0,PT],PK0,PK1)}" fill="#c9a574" ${LINE}/><path d="${end(L+8,P0,PT,PT+9,PK1)}" fill="#a87b4b" ${LINE}/><path d="${quad([P0,PT],[P0,PT+9],PK0,PK1)}" fill="${WOOD}" ${LINE}/>
<path d="M${at(-137,PT,1.42)}L${at(-124,PT,1.42)}L${at(-124,PT,1.55)}L${at(-137,PT,1.55)}ZM${at(-124,PT,1.42)}L${at(-111,PT,1.42)}L${at(-111,PT,1.55)}L${at(-124,PT,1.55)}Z" fill="#fbfaee" ${LINE}/>
<path d="${quad([D0,DT],[R-4,DT],K0,K1)}" fill="#a87b4b" ${LINE}/><path d="${quad([D0+3,DT+7],[D0+3,FLOOR],K0+.03,K1)}" fill="#6f4a25" ${LINE}/><path d="${quad([D0,DT],[D0,DT+7],K0,K1)}" fill="${WOOD}" ${LINE}/><path d="${end(D0+3,R-6,DT+7,FLOOR,K1)}" fill="${WOOD}" ${LINE}/><path d="${end(D0,R-4,DT,DT+7,K1)}" fill="#a87b4b" ${LINE}/>
${[0,1].map(i=>`<path d="${end(D0+8,R-11,DT+11+i*18,DT+26+i*18,K1)}" fill="#97693a" ${LINE}/><path d="M${at(D0+22,DT+18+i*18,K1)}H${pt(R-25,0,K1)[0]}" stroke="#e2c47c" stroke-width="3" stroke-linecap="round"/>`).join('')}<path d="${quad([D0+3,DT+14],[D0+3,FLOOR-5],K0+.12,K1-.1)}" fill="none" stroke="#a87b4b" stroke-width="1.500"/>
<path d="M${AX-7} ${AY-6}c-2-9 5-10 7-7c2-3 10-2 7 7c-1 6-5 7-7 5c-2 2-6 1-7-5Z" fill="#a8553a" ${LINE}/><path d="M${AX} ${AY-13}q1-5 5-6" fill="none" ${LINE}/>
<path d="M${GX-11} ${GY}h22l-5-5h-12ZM${GX} ${GY-5}v-5" fill="${WOOD}" ${LINE}/><clipPath id="school-globe"><circle cx="${GX}" cy="${GY-26}" r="15"/></clipPath><circle cx="${GX}" cy="${GY-26}" r="15" fill="#9fb8bd"/><g clip-path="url(#school-globe)"><g class="school-globe" fill="#a9c07f" stroke="#526449" stroke-width="1">${[-48,0,48].map(d=>`<path d="M${GX+d-12} ${GY-38}q9-3 12 3q-1 6-6 7q0 6 4 9q-2 7-5 8q-5-7-4-13q-5-5-1-14ZM${GX+d+10} ${GY-36}q10-4 16 1q2 7-4 9q3 8-3 12q-7-2-6-9q-7-5-3-13Z"/>`).join('')}</g></g><path d="M${GX+4} ${GY-43}a17.500 17.500 0 0 1 2 34" fill="none" stroke="${WOOD}" stroke-width="3" stroke-linecap="round"/><circle cx="${GX}" cy="${GY-26}" r="15" fill="none" ${LINE}/>
${book(BX,BY,40,8,'#c27a52')}${book(BX+4,BY-8,34,7,'#bbc6a9')}${book(BX+1,BY-15,36,7,'#526449')}`,
 /** After dark: the moon over the yard, and the lamp above the board still lights the lesson. */
 light:`<g class="house-night"><clipPath id="school-sky"><path d="${glass}"/></clipPath><g clip-path="url(#school-sky)"><circle cx="-183" cy="-262" r="9" fill="#f7f1d6"/>${each(22,i=>`<circle cx="${-172-i*97}" cy="${(i?-275:-215)-(i*61)%170}" r="1.500" fill="#f7f1d6"/>`)}</g><path d="M${B0+4} ${BT+4}H${B1-4}V${BB-4}H-106V-182H-130V${BB-4}H${B0+4}Z" fill="#33503f"/>${words}</g>`,
};
