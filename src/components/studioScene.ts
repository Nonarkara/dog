import {FLOOR,INK,L,LINE,R,at,each,quad,sun} from './houseScene';
/**
 * The small apartment: one room that does everything. The bed runs down one wall, the kitchen
 * down the other, and the neighbours are just across the way. y=0 is still the seam behind his feet.
 */
const TOP=-290,WOOD='#845a2f';
const X0=-114,X1=-16,Y0=-266,Y1=-158; // the window
const BED=-86,MAT=-88,B1=1.95; // the bed: its open side, its top, its near end
const COOK=90,WORK=-102,K0=1.04,K1=1.86; // the counter: its open side, its top, its near end
const line=(a:[number,number],b:[number,number],k0:number,k1:number)=>`M${at(...a,k0)}L${at(...b,k1)}`;
/** The end of a box that faces you, k times nearer than the back wall. */
const end=(x0:number,x1:number,y0:number,y1:number,k:number)=>`M${at(x0,y0,k)}L${at(x1,y0,k)}L${at(x1,y1,k)}L${at(x0,y1,k)}Z`;
/** The neighbours' windows: x, y. The same ones light up after dark. */
const NEXT:[number,number][]=[[-108,-228],[-82,-228],[-54,-228],[-32,-228],[-108,-186],[-82,-186],[-54,-186],[-32,-186]];
const pan=(k:number,r:number,fill:string)=>{const [x,y]=at(R,-196,k).split(' ').map(Number) as [number,number];return `<path d="M${x} ${y}v${r*1.1}" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="${x}" cy="${y+r*2}" rx="${r*.72}" ry="${r}" fill="${fill}" ${LINE}/>`;};
const cup=(x:number,y:number,fill:string)=>`<path d="M${x} ${y-13}h12v10q0 3-3 3h-6q-3 0-3-3Z" fill="${fill}" ${LINE}/><path d="M${x+12} ${y-10}q6 0 5 4t-5 3" fill="none" ${LINE}/>`;
const bulbs=each(9,i=>{const k=1.03+i*.15,[x,y]=at(L,-262,k).split(' ').map(Number) as [number,number];return `${x.toFixed(1)},${(y+4+Math.sin(i/8*Math.PI)*26).toFixed(1)} `;}).trim().split(' ').map(p=>p.split(',').map(Number) as [number,number]);

export const STUDIO={
 wall:`<rect x="-4000" y="-4000" width="8000" height="8000" fill="#e7e1d3"/>
<path d="${quad([L,TOP],[R,TOP],1,30)}" fill="#f7f3e8"/><path d="${quad([L,TOP],[L,FLOOR],1,30)}" fill="#f1e7d2"/><path d="${quad([L,TOP],[L,FLOOR],1,30)}" fill="${INK}" opacity=".07"/><path d="${quad([R,TOP],[R,FLOOR],1,30)}" fill="#dfe0d4"/>
<path d="${quad([L,FLOOR],[R,FLOOR],1,30)}" fill="#dcd7ca"/>
${each(12,c=>each(9,r=>(c+r)%2?'':(k=>`<path d="${quad([L+c*23.5,FLOOR],[L+(c+1)*23.5,FLOOR],k[r]!,k[r+1]!)}" fill="#c6c0b0"/>`)([1,1.13,1.29,1.49,1.75,2.1,2.6,3.35,4.6,7])))}
<clipPath id="studio-floor"><path d="${quad([L,FLOOR],[R,FLOOR],1,30)}"/></clipPath>
<g><path d="M${X0} ${Y0}H${X1}V${Y1}H${X0}Z" fill="var(--home-open,#d6e8ee)"/>
<clipPath id="studio-window"><path d="M${X0+3} ${Y0+3}H-67V${Y1}H${X0+3}ZM-62 ${Y0+3}H${X1-3}V${Y1}H-62Z"/></clipPath><g clip-path="url(#studio-window)">
<circle cx="-78" cy="-254" r="6.500" fill="var(--home-sun,#f6e3a4)"/><g class="house-cloud"><path d="M-62-250q-6-8 2-10q4-7 11-2q8-4 10 4q7 2 3 8Z" fill="#fbfaee"/></g>
<path d="M-120-238H-10V-150H-120Z" fill="#d3a489"/><path d="M-122-242H-8V-235H-122Z" fill="#b9826a" stroke="${INK}" stroke-width="1.2"/><path d="M-100-242v-9h8v9M-96-251v-5" fill="#b9826a" stroke="${INK}" stroke-width="1.2"/>
${each(16,i=>`<path d="M${-116+(i*37)%100} ${-232+(i*19)%76}h7" stroke="#b9826a" stroke-width="1.5"/>`)}
${NEXT.map(([x,y])=>`<path d="M${x} ${y}h15v24h-15Z" fill="#a9c0c4" stroke="#fbfaee" stroke-width="2"/><path d="M${x} ${y+12}h15" stroke="#fbfaee" stroke-width="1.5"/>`).join('')}
<g class="studio-cat"><path d="M-79-204v-6q-1-5 2-8l1-3 2.500 2h2l2.500-2 1 3q3 3 2 8v6Z" fill="#4f4a44"/></g>
<path d="M-120-200Q-64-190-10-199" fill="none" stroke="${INK}" stroke-width="1.2"/>
${[[-106,-197.500,'#fbfaee',14],[-86,-195.500,'#a8553a',11],[-52,-195,'#e2c47c',12],[-34,-196.500,'#fbfaee',13]].map(([x,y,f,w],i)=>`<g class="house-chime"><path d="${i%2?`M${x} ${y}h${w}v15h-${w}Z`:`M${x} ${y}h${w}l4 6-4 3v10h-${w}v-10l-4-3Z`}" fill="${f}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/></g>`).join('')}</g>
<g class="studio-blind"><path d="M${X0} ${Y0}H${X1}V${Y1}H${X0}Z" fill="#bbc6a9" stroke="#526449" stroke-width="1.500"/>${each(9,i=>`<path d="M${X0} ${Y0+12+i*11}H${X1}" stroke="#526449" stroke-width="1.2" opacity=".4"/>`)}</g>
<path d="M${X0} ${Y0}H${X1}V${Y1}H${X0}Z" fill="none" stroke="${WOOD}" stroke-width="7"/><path d="M-64.500 ${Y0}V${Y1}" stroke="${WOOD}" stroke-width="5"/><path d="M${X0-8} ${Y1}H${X1+8}V${Y1+7}H${X0-8}Z" fill="#eadbc0" ${LINE}/></g>
<path d="M${at(L,TOP,30)}L${at(L,TOP,1)}L${at(R,TOP,1)}L${at(R,TOP,30)}M${at(L,TOP,1)}L${at(L,FLOOR,1)}M${at(R,TOP,1)}L${at(R,FLOOR,1)}" fill="none" stroke="${INK}" stroke-width="1.500" opacity=".6"/>
<path d="M${L} ${FLOOR-9}H${R}V${FLOOR}H${L}Z${quad([L,FLOOR-9],[L,FLOOR],1,30)}${quad([R,FLOOR-9],[R,FLOOR],1,30)}" fill="#fbfaee" ${LINE}/>
<g class="house-beam" clip-path="url(#studio-floor)">${[[-108,-68],[-61,-22]].map(([a,b])=>`<path d="${sun(a!,b!,1.35,3.1,-20)}" fill="var(--house-light,#fff1c4)" opacity=".45"/>`).join('')}</g>
<ellipse cx="0" cy="44" rx="124" ry="23" fill="#e2c47c" stroke="${INK}" stroke-width="1.500"/>${[104,82,58,32].map(r=>`<ellipse cx="0" cy="44" rx="${r}" ry="${(r*.185).toFixed(1)}" fill="none" stroke="${INK}" stroke-opacity=".28" stroke-width="1.500"/>`).join('')}
<path d="${quad([L,-120],[L,FLOOR],1.02,1.07)}" fill="#97693a" ${LINE}/><path d="${end(L,BED,-122,FLOOR,1.04)}" fill="${WOOD}" ${LINE}/>
<path d="${quad([L,MAT],[BED,MAT],1.06,B1)}" fill="#fbfaee" ${LINE}/>${((a,b,c,d)=>`<path d="M${a}Q${at(L+22,MAT-22,1.13)} ${b}Q${at(BED-3,MAT-7,1.2)} ${c}Q${at(L+22,MAT+4,1.36)} ${d}Q${at(L+3,MAT-7,1.2)} ${a}Z" fill="#fbfaee" ${LINE}/><path d="M${at(L+15,MAT-10,1.24)}Q${at(L+22,MAT-7,1.25)} ${at(BED-14,MAT-10,1.24)}" fill="none" stroke="${INK}" stroke-width="1.500" opacity=".35"/>`)(at(L+8,MAT-12,1.1),at(BED-7,MAT-12,1.1),at(BED-7,MAT-1,1.34),at(L+8,MAT-1,1.34))}
<path d="${quad([L,MAT-1],[BED+1,MAT-1],1.4,B1+.01)}" fill="#bbc6a9" ${LINE}/><path d="${quad([BED,MAT],[BED,FLOOR-11],1.06,B1)}" fill="#fbfaee" ${LINE}/><path d="${quad([BED+1,MAT-1],[BED+1,FLOOR-14],1.4,B1+.01)}" fill="#bbc6a9" ${LINE}/>${[1.52,1.66,1.81].map(k=>`<path d="${line([L,MAT-1],[BED+1,MAT-1],k,k)}L${at(BED+1,FLOOR-14,k)}" fill="none" stroke="#526449" stroke-width="1.500" opacity=".45"/>`).join('')}
<path d="${quad([BED,FLOOR-11],[BED,FLOOR-5],1.06,B1)}" fill="${WOOD}" ${LINE}/><path d="${end(L,BED+1,MAT-1,FLOOR-14,B1+.01)}" fill="#a9b994" ${LINE}/><path d="${end(L,BED,FLOOR-14,FLOOR-5,B1)}" fill="${WOOD}" ${LINE}/><path d="M${at(BED-2,FLOOR-5,B1)}v9" stroke="${WOOD}" stroke-width="6"/>
<path d="M76-236H130V-230H76ZM76-198H130V-192H76Z" fill="${WOOD}" ${LINE}/>${cup(80,-236,'#fbfaee')}${cup(101,-236,'#c27a52')}<path d="M80-198V-215H93V-198ZM79-219H94V-214H79Z" fill="#e2c47c" ${LINE}/><path d="M98-198V-211H110V-198ZM97-215H111V-210H97Z" fill="#bbc6a9" ${LINE}/><path d="M115-198V-218H121V-224H125V-218H129V-198Z" fill="#526449" ${LINE}/>
<path d="${line([R,-196],[R,-196],1.1,1.78)}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>${pan(1.2,9,'#6b645b')}${pan(1.4,11,'#c27a52')}${pan(1.63,12,'#6b645b')}
<path d="${quad([COOK,WORK],[R,WORK],K0,K1)}" fill="#eadbc0" ${LINE}/><path d="${quad([COOK,WORK+6],[COOK,FLOOR],K0,K1)}" fill="#8fa694" ${LINE}/><path d="${quad([COOK-1,WORK],[COOK-1,WORK+6],K0,K1)}" fill="#fbfaee" ${LINE}/><path d="${end(COOK,R,WORK+6,FLOOR,K1)}" fill="#7d9583" ${LINE}/><path d="${end(COOK-1,R,WORK,WORK+6,K1)}" fill="#fbfaee" ${LINE}/>
${[1.27,1.54].map(k=>`<path d="${line([COOK,WORK+6],[COOK,FLOOR],k,k)}" ${LINE}/>`).join('')}${[1.22,1.32,1.6].map(k=>`<path d="${line([COOK,-86],[COOK,-78],k,k)}" stroke="#fbfaee" stroke-width="3" stroke-linecap="round"/>`).join('')}
<path d="${quad([COOK+8,WORK],[R-8,WORK],1.44,1.72)}" fill="#4f5550" ${LINE}/>
<g class="studio-steam" fill="none" stroke="#fbfaee" stroke-width="3.500" stroke-linecap="round"><path d="M154-106q-6-8 0-15t0-15"/><path d="M162-108q-6-8 0-15t0-13"/></g>
<path d="M157-75V-91Q159-101 173-101T189-91V-75Z" fill="#a8553a" ${LINE}/><path d="M158-83L149-95L154-97L162-91" fill="#a8553a" ${LINE}/><path d="M162-98Q163-114 173-114T184-98" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="173" cy="-103" r="2.500" fill="${INK}"/>
<path d="M108-103V-117Q108-124 115-124T121-118" fill="none" stroke="#8b9691" stroke-width="4" stroke-linecap="round"/>
<path d="M-42-158L-39-172H-25L-22-158Z" fill="#c27a52" ${LINE}/><path class="house-tree" d="M-32-172C-34-184-44-188-50-186C-46-178-40-174-32-172C-34-186-30-196-26-200C-22-192-24-180-32-172C-26-182-18-184-13-181C-16-175-24-172-32-172Z" fill="#4f7f55" stroke="#294434" stroke-width="1.500" stroke-linejoin="round"/>
<path d="M${bulbs.map(([x,y])=>`${x} ${y-4}`).join('L')}" fill="none" stroke="${INK}" stroke-width="1.500"/>${bulbs.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.200" fill="#fbfaee" stroke="${INK}" stroke-width="1"/>`).join('')}`,
 /** After dark: the neighbours are in, the string of bulbs is on. */
 light:`<g class="house-night"><g clip-path="url(#studio-window)"><circle cx="-78" cy="-254" r="6.500" fill="#f7f1d6"/>${[1,2,5].map(i=>NEXT[i]!).map(([x,y],i)=>`<path d="${i<2?`M${x+1} ${y+1}h13v10h-13Z`:''}M${x+1} ${y+13}h13v10h-13Z" fill="#f6dc8a"/>`).join('')}<path class="studio-cat" d="M-79-204v-6q-1-5 2-8l1-3 2.500 2h2l2.500-2 1 3q3 3 2 8v6Z" fill="#2f2b28"/></g>${bulbs.map(([x,y],i)=>`<g class="studio-twinkle" style="animation-delay:${-i*.7}s"><circle cx="${x}" cy="${y}" r="8" fill="#f6dc8a" opacity=".28"/><circle cx="${x}" cy="${y}" r="3.200" fill="#fbe9ad"/></g>`).join('')}</g>`,
};
