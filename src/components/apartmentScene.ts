import {FLOOR,INK,L,LINE,R,TOP,VY,at,cloud,each,quad,sun} from './houseScene';
/**
 * The apartment as a corner high above the city: glass behind him and glass at his left,
 * the skyline standing on your own eye level, streets below it. y=0 is still the seam behind his feet.
 */
const FRAME='#4f5550',EDGE=16; // window metal; where the glass stops and the wall begins
const HEAD=-292,SILL=-74;
/** A tower standing in the haze: x, width, roof, and what its roof carries. */
const tower=(x:number,w:number,y:number,fill:string,top='')=>`<path d="M${x} -40V${y}${top||`h${w}`}V-40Z" fill="${fill}"/>`;
const panes=(x:number,y:number,cols:number,rows:number,fill:string,skip=0)=>each(cols*rows,i=>skip&&(i*7+x)%skip===0?'':`<path d="M${x+(i%cols)*8} ${y+Math.floor(i/cols)*10}h4v5h-4z" fill="${fill}"/>`);
/** A stretch of city drawn once and stood beside itself, for stages wide enough to see that far. */
const twice=(id:string,wide:number,body:string)=>`<g id="apt-${id}">${body}</g><use href="#apt-${id}" x="${-wide}"/>`;
/** Windows near enough to count: the same ones light up after dark. */
const LIT:[number,number,number,number][]=[[-322,-182,3,4],[-256,-220,4,6],[-128,-216,3,5],[-88,-246,3,8],[-35,-206,2,4],[-14,-236,3,7]];
const lit=(fill:string,skip=0)=>LIT.map(([x,y,c,r])=>panes(x,y,c,r,fill,skip)).join('');
const book=(x:number,y:number,h:number,w:number,fill:string,tilt=0)=>`<path d="M${x} ${y-h}h${w}v${h}h${-w}Z" fill="${fill}" stroke="${INK}" stroke-width="1.5"${tilt?` transform="rotate(${tilt} ${x+w} ${y})"`:''}/>`;
const leaf=(d:string,fill:string)=>`<path d="${d}" fill="${fill}" stroke="#294434" stroke-width="2" stroke-linejoin="round"/>`;
const BX=94,BY=-98,B0=1.12,B1=1.62; // the low cabinet by the right wall

export const APARTMENT={
 wall:`<rect x="-4000" y="-4000" width="8000" height="8000" fill="#eceae2"/>
<g><path d="M-4000-4000H${EDGE}V${SILL}H-4000Z" fill="var(--home-open,#d6e8ee)"/>
<circle cx="-58" cy="-276" r="13" fill="var(--home-sun,#f6e3a4)"/>
${cloud(-104,-262,.5,'')}${cloud(-6,-280,.34,' house-cloud--far')}${cloud(-250,-290,.8,' house-cloud--far')}
${twice('towers',1160,each(29,i=>tower(-1560+i*40,24+(i*7)%16,-186-(i*29)%58,i%3?'#bfd0d3':'#9fb8bd')))}${[[-420,34,-206],[-380,26,-232],[-346,40,-198],[-300,22,-250],[-272,36,-214],[-228,24,-236],[-198,30,-204],[-160,20,-226],[-136,26,-240],[-104,18,-222],[-70,24,-252],[-30,20,-224],[-6,30,-246]].map(([x,w,y])=>tower(x!,w!,y!,'#bfd0d3')).join('')}
${tower(-330,46,-190,'#9fb8bd')}${tower(-262,40,-228,'#9fb8bd','l20-14l20 14')}${tower(-206,44,-196,'#9fb8bd')}
${tower(-134,30,-222,'#9fb8bd')}${tower(-94,30,-252,'#8fabb1','v-8h8v-8h14v8h8v8')}<path d="M-79-268V-286" stroke="#8fabb1" stroke-width="2"/>
${tower(-50,38,-212,'#a9c0c4')}${tower(-20,32,-242,'#9fb8bd','l32-10')}
${lit('#dbe7e7')}
<path d="M-4000-150H-300C-220-160-150-166-96-158S-20-164 ${EDGE}-158V-40H-4000Z" fill="#8fb091"/>
<path d="M-4000-138H${EDGE}V4000H-4000Z" fill="#c9cfc4"/>${twice('streets',1292,each(34,i=>`<path d="M${-1270+i*38} ${-126+(i*5)%9}h${26+(i*7)%9}V-40h-40Z" fill="${['#d8c3a4','#c9a88a','#b9c4bd','#dccfb2'][i%4]}" stroke="${INK}" stroke-width="1" stroke-opacity=".5"/>`))}
<g class="apt-train"><path d="M-70-136H-2Q8-136 10-127H-70Z" fill="#fbfaee" stroke="${INK}" stroke-width="1.5"/><path d="M-70-130H8" stroke="#a8553a" stroke-width="2.5"/><path d="M-24-136v9M-47-136v9" stroke="${INK}" stroke-width="1"/></g>
<path d="M-4000-126H${EDGE}" stroke="#8b9691" stroke-width="4"/>${twice('piers',1292,each(34,i=>`<path d="M${-1270+i*38}-126V-90" stroke="#8b9691" stroke-width="4"/>`))}
${[0,1,2,3,4].map(r=>{const w=46+r*16,n=Math.ceil(1150/w),y=-90+r*27+r*r*4;return twice(`roofs-${r}`,n*w,each(n,i=>{const x=-150-(i+(r%2)*.5)*w,h=y+(i*7+r*5)%9;return `<path d="M${x-w} ${h}l${w*.2}-${8+r*2}h${w*.6}l${w*.2} ${8+r*2}Z" fill="${['#c98f76','#b7a58c','#c9a88a','#9fb0ad'][(i*3+r)%4]}" stroke="${INK}" stroke-width="1" stroke-opacity=".5"/><path d="M${x-w} ${h}h${w}v${r===4?400:60+r*10}h${-w}Z" fill="${['#eadfc8','#dfe0d4','#e6d3b8'][(i+r)%3]}" stroke="${INK}" stroke-width="1" stroke-opacity=".5"/><path d="M${x-w*.78} ${h+7}h${w*.14}v${7+r}h${-w*.14}zM${x-w*.36} ${h+7}h${w*.14}v${7+r}h${-w*.14}z" fill="#9fb8bd"/>`;}));}).join('')}
<path class="house-bird" d="M-6-3Q-3-7 0-2Q3-7 6-3" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/></g>
<path d="M${at(L,TOP,1)}L${at(R,TOP,1)}L${at(R,TOP,30)}L${at(L,TOP,30)}Z" fill="#f7f5ee"/>
<path d="M${EDGE} ${TOP}H${R}V${FLOOR}H${EDGE}Z" fill="#eceae2"/>
<path d="${quad([R,TOP],[R,FLOOR],1,30)}" fill="#f1e7d2"/><path d="${quad([R,TOP],[R,FLOOR],1,30)}" fill="${INK}" opacity=".05"/>
<path d="M${L} ${SILL}H${EDGE}V${FLOOR}H${L}ZM${L} ${TOP}H${EDGE}V${HEAD}H${L}Z${quad([L,SILL],[L,FLOOR],1,30)}${quad([L,TOP],[L,HEAD],1,30)}" fill="#dcdad0"/>
<path d="${quad([L,FLOOR],[R,FLOOR],1,30)}" fill="#cdb894"/>
${[1.09,1.2,1.33,1.49,1.68,1.91,2.2,2.56,3.02].map((k,r)=>`<path d="M${at(L,FLOOR,k)}L${at(R,FLOOR,k)}" stroke="#b39c72" stroke-width="1.6"/>${each(4,i=>{const x=L+((i*83+r*47)%282),n=[1.2,1.33,1.49,1.68,1.91,2.2,2.56,3.02,3.6][r]!;return `<path d="M${at(x,FLOOR,k)}L${at(x,FLOOR,n)}" stroke="#b39c72" stroke-width="1.6"/>`;})}`).join('')}
<path d="${quad([L,SILL],[L,SILL],1,30)}M${at(L,HEAD,1)}L${at(L,HEAD,30)}M${at(L,SILL,1)}L${at(L,SILL,30)}" stroke="${FRAME}" stroke-width="6" fill="none"/>
${[1.36,1.95,2.9].map(k=>`<path d="M${at(L,HEAD,k)}L${at(L,SILL,k)}" stroke="${FRAME}" stroke-width="${(4*k**.5).toFixed(1)}"/>`).join('')}
<path d="M${L} ${HEAD}H${EDGE}V${SILL}H${L}Z" fill="none" stroke="${FRAME}" stroke-width="6"/><path d="M-94 ${HEAD}V${SILL}M-39 ${HEAD}V${SILL}" stroke="${FRAME}" stroke-width="4"/><path d="M${L} -104H${EDGE}" stroke="${FRAME}" stroke-width="3"/>
<g class="apt-blind"><path d="M${L} ${HEAD+3}H${EDGE+4}V${SILL+2}H${L}Z" fill="#bbc6a9" stroke="#526449" stroke-width="2"/><path d="${quad([L,HEAD],[L,SILL],1,30)}" fill="#bbc6a9" stroke="#526449" stroke-width="2"/>${each(13,i=>`<path d="M${at(L,HEAD+16+i*16,30)}L${at(L,HEAD+16+i*16,1)}H${EDGE+4}" fill="none" stroke="#526449" stroke-width="1.2" opacity=".4"/>`)}</g>
<path d="M${L-4} ${HEAD-4}H${EDGE+3}V${HEAD+5}H${L-4}Z" fill="#fbfaee" ${LINE}/>
<path d="M${at(R,TOP,1)}L${at(R,FLOOR,1)}M${at(L,TOP,30)}L${at(L,TOP,1)}L${at(R,TOP,1)}L${at(R,TOP,30)}" fill="none" stroke="${INK}" stroke-width="1.5" opacity=".6"/>
<path d="M${EDGE+3} ${FLOOR-9}H${R}V${FLOOR}H${L}V${FLOOR-9}Z${quad([R,FLOOR-9],[R,FLOOR],1,30)}${quad([L,FLOOR-9],[L,FLOOR],1,30)}" fill="#fbfaee" ${LINE}/>
<path d="${quad([-78,FLOOR],[78,FLOOR],1.74,2.46)}" fill="#bbc6a9" stroke="#526449" stroke-width="1.5"/><path d="${quad([-70,FLOOR],[70,FLOOR],1.82,2.34)}" fill="none" stroke="#526449" stroke-width="1.5" opacity=".5"/>${[1.92,2.05,2.2].map(k=>`<path d="M${at(-69,FLOOR,k)}L${at(69,FLOOR,k)}" stroke="#fbfaee" stroke-width="2.5" opacity=".7"/>`).join('')}
<clipPath id="apt-floor"><path d="${quad([L,FLOOR],[R,FLOOR],1,30)}"/></clipPath><g class="house-beam" clip-path="url(#apt-floor)">${[[-146,-98],[-90,-43],[-35,12]].map(([a,b])=>`<path d="${sun(a!,b!,1,5,-36)}" fill="var(--house-light,#fff1c4)" opacity=".42"/>`).join('')}</g>
<path d="M56-250H126V-244H56ZM56-206H126V-200H56Z" fill="#845a2f" ${LINE}/>${book(60,-250,26,8,'#386344')}${book(68,-250,31,7,'#c27a52')}${book(75,-250,24,9,'#e2c47c')}${book(84,-250,28,7,'#526449')}${book(94,-250,26,8,'#a8553a',-14)}<circle cx="114" cy="-259" r="8" fill="#c27a52" ${LINE}/>
<path class="house-chime" d="M64-216C56-206 66-196 58-184M72-216C70-202 78-194 72-178M80-216C88-208 80-198 86-190" fill="none" stroke="#5f8a5b" stroke-width="4" stroke-linecap="round"/><path d="M62-218H82V-206H62Z" fill="#fbfaee" ${LINE}/>${book(94,-206,24,8,'#fbfaee')}${book(102,-206,29,7,'#845a2f')}${book(109,-206,22,9,'#bbc6a9')}
<path d="M158-250V-240" stroke="${INK}" stroke-width="3"/><g class="house-chime"><path d="M158-242C148-222 146-196 154-184S172-190 168-206S162-228 158-242" fill="none" stroke="${INK}" stroke-width="6"/><path d="M158-242C148-222 146-196 154-184S172-190 168-206S162-228 158-242" fill="none" stroke="#a8553a" stroke-width="3"/></g><circle cx="158" cy="-243" r="4" fill="#e2c47c" ${LINE}/>
<path d="M${at(BX,BY,B0)}L${at(R,BY,B0)}L${at(R,BY,B1)}L${at(BX,BY,B1)}Z" fill="#a87b4b" ${LINE}/><path d="${quad([BX,BY],[BX,FLOOR-6],B0,B1)}" fill="#845a2f" ${LINE}/><path d="M${at(BX,BY,B1)}L${at(R,BY,B1)}L${at(R,FLOOR-6,B1)}L${at(BX,FLOOR-6,B1)}Z" fill="#97693a" ${LINE}/>
<path d="M${at(BX,-80,B0)}L${at(BX,-80,B1)}M${at(BX,BY,1.37)}L${at(BX,FLOOR-6,1.37)}" ${LINE}/><path d="M${at(BX+3,FLOOR-6,B1)}v9M${at(BX,FLOOR-6,B0)}v6M${at(R-3,FLOOR-6,B1)}v9" ${LINE}/>
<path d="M124-90H150L158-80H128Z" fill="#fbfaee" ${LINE}/><ellipse cx="140" cy="-85" rx="10" ry="3.4" fill="${INK}"/><ellipse cx="140" cy="-85" rx="3" ry="1.2" fill="#a8553a"/><path d="M153-88L146-86" stroke="${INK}" stroke-width="1.5"/>
<path d="M-184 10L-178-34H-132L-126 10Z" fill="#c27a52" ${LINE}/><path d="M-187-36H-123V-24H-187Z" fill="#c27a52" ${LINE}/>
<g class="house-tree"><path d="M-155-36C-158-80-150-120-156-166M-154-70C-166-90-178-100-186-120M-154-90C-142-112-136-120-128-134" fill="none" stroke="#526449" stroke-width="5" stroke-linecap="round"/>
${leaf('M-156-160C-184-168-190-196-172-214C-150-206-142-182-156-160Z','#4f7f55')}${leaf('M-186-116C-214-116-226-138-216-160C-192-158-178-140-186-116Z','#386344')}${leaf('M-128-130C-112-152-92-154-80-146C-86-124-108-114-128-130Z','#4f7f55')}${leaf('M-155-120C-132-130-122-152-130-172C-152-168-162-146-155-120Z','#5f8a5b')}${leaf('M-155-84C-184-76-204-88-206-104C-184-112-164-104-155-84Z','#4f7f55')}${leaf('M-154-66C-132-60-116-70-112-88C-132-94-150-86-154-66Z','#386344')}</g>`,
 /** After dark the city keeps you company: lit rooms, a moon where the sun was, a plane going home. */
 light:`<clipPath id="apt-glass"><path d="${[[L+3,-96],[-92,-41],[-37,EDGE-3]].map(([a,b])=>`M${a} ${HEAD+6}H${b}V${SILL}H${a}Z`).join('')}${[[1.03,1.34],[1.38,1.92],[1.98,2.85],[2.95,30]].map(([a,b])=>quad([L,HEAD+3],[L,SILL],a!,b!)).join('')}"/></clipPath><g class="house-night apt-city" clip-path="url(#apt-glass)"><circle cx="-58" cy="-276" r="12" fill="#f7f1d6"/>${lit('#f6dc8a',3)}<g class="apt-plane"><circle r="1.8" fill="#fbfaee"/><circle class="apt-blink" cx="-5" r="1.5" fill="#e8836a"/></g></g>`,
};
