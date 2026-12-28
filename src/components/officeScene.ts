import {FLOOR,INK,L,LINE,R,WOOD,at,cloud,each,quad} from './houseScene';
/**
 * The office: where somebody plans a city. The transit map hangs ahead, the folders fill the left
 * wall, and the desk stands under a long window on the right. y=0 is still the seam behind his feet.
 */
const TOP=-304,HEAD=-276,SILL=-134; // the window
const FRAME='#4f5550';
const M0=-142,M1=4,MT=-286,MB=-180; // the map
const X=-134,S0=1.14,S1=2.3; // the shelves: their open side, far end, near end
const D0=84,DT=-100,K0=1.08,K1=1.7; // the desk: its open side, its top, its near end
const line=(a:[number,number],b:[number,number],k0:number,k1:number)=>`M${at(...a,k0)}L${at(...b,k1)}`;
/** The end of a box that faces you, k times nearer than the back wall. */
const end=(x0:number,x1:number,y0:number,y1:number,k:number)=>`M${at(x0,y0,k)}L${at(x1,y0,k)}L${at(x1,y1,k)}L${at(x0,y1,k)}Z`;
const pt=(x:number,y:number,k:number)=>at(x,y,k).split(' ').map(Number) as [number,number];
/** The window's panes, wider as they come nearer. The last are only seen with a phone held sideways. */
const PANES=Array.from({length:9},(_,i)=>[1.06*1.3**i,1.06*1.3**(i+1)] as [number,number]);
const ribbon=quad([R,HEAD],[R,SILL],PANES[0]![0],PANES[8]![1]);
/** The same panes as clear glass only, so nothing in the night sky is drawn over a bar. */
const glass=PANES.map(([a,b])=>quad([R,HEAD+4],[R,SILL-4],a+.024*a**.5,b-.024*b**.5)).join('');
/** The rooms across the street: the same ones light up after dark. */
const BLOCKS=each(44,i=>`<path d="M${136+i*38} -90V${-176-(i*29)%46}h${28+(i*7)%10}V-90Z" fill="${['#bfd0d3','#d8c3a4','#a9c0c4','#c9a88a'][i%4]}"/>`);
const rooms=(fill:string,night=false)=>each(44,i=>each(6,j=>{const y=-168-(i*29)%46+Math.floor(j/2)*13;return night&&(y>-168||(i+j)%2)?'':`<path d="M${142+i*38+(j%2)*11} ${y}h6v7h-6Z" fill="${fill}"/>`;})); // by night only the rooms above the trees
/** Past the shelves, for a phone held sideways: plans on the wall, drawn once and never seen by most. */
const PLANS=([[2.75,3.7],[4.1,5.6],[6.2,8.6],[9.6,13]] as [number,number][]).map(([a,b],i)=>`<path d="${quad([L,-262],[L,-148],a,b)}" fill="#fbfaee" stroke="${FRAME}" stroke-width="5"/>${[0,1,2].map(j=>{const w=(b-a)/3,p=a+w*(j+.18),q=a+w*(j+.82);return `<path d="${quad([L,-250],[L,-216+j%2*10],p,q)}${quad([L,-198+j%2*10],[L,-166],p,q)}" fill="${['#c3d2a6','#e2c47c','#bcd3da','#bbc6a9'][(i+j)%4]}"/>`;}).join('')}`).join('');
const TINTS=['#c27a52','#bbc6a9','#fbfaee','#526449','#e2c47c','#a9c0c4','#a8553a'];
/** Folders stand on each shelf, leaning on nothing: height, thickness and colour never quite repeat. */
const folders=(y:number,row:number)=>each(17,i=>{const k=S0+.03+i*.064,h=24+(i*7+row*5)%9;return (i*3+row*4)%11===0?'':`<path d="${quad([X,y-h],[X,y],k,k+.056)}" fill="${TINTS[(i*3+row*2)%7]}" ${LINE} style="stroke-width:1.5"/><path d="${quad([X,y-h+6],[X,y-h+12],k+.016,k+.04)}" fill="#fbfaee"/>`;});
/** A paper city on the desk: x, how near, its footprint and its height. */
const BUILT:[number,number,number,number][]=[[105,1.32,8,20],[117,1.32,7,30],[99,1.43,8,12],[110,1.43,9,24],[120,1.43,5,14],[102,1.54,8,17],[114,1.54,9,9]];
const built=([x,k,w,h]:[number,number,number,number])=>`<path d="${quad([x,DT-2-h],[x+w,DT-2-h],k-.06,k)}" fill="#fbfaee" ${LINE} style="stroke-width:1.5"/><path d="${quad([x,DT-2-h],[x,DT-2],k-.06,k)}" fill="#cfd3ca" ${LINE} style="stroke-width:1.5"/><path d="${end(x,x+w,DT-2-h,DT-2,k)}" fill="#eceae2" ${LINE} style="stroke-width:1.5"/>`;
const route=(d:string,stroke:string)=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
const stops=(p:[number,number][])=>p.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.200" fill="#fbfaee" stroke="${INK}" stroke-width="1.200"/>`).join('');
const [LX,LY]=pt(105,DT,1.16);

export const OFFICE={
 wall:`<rect x="-4000" y="-4000" width="8000" height="8000" fill="#e6e7df"/>
<path d="${quad([L,TOP],[R,TOP],1,30)}" fill="#f7f5ee"/>${each(5,i=>`<path d="${line([L+(i+1)*47,TOP],[L+(i+1)*47,TOP],1,30)}" stroke="${INK}" stroke-width="1.200" opacity=".18"/>`)}${each(9,i=>`<path d="${line([L,TOP],[R,TOP],1.2**(i+1),1.2**(i+1))}" stroke="${INK}" stroke-width="1.200" opacity=".18"/>`)}
<path d="${quad([L,TOP],[L,FLOOR],1,30)}${quad([R,TOP],[R,FLOOR],1,30)}" fill="#f1e7d2"/><path d="${quad([L,TOP],[L,FLOOR],1,30)}" fill="${INK}" opacity=".06"/>
<path d="${quad([L,FLOOR],[R,FLOOR],1,30)}" fill="#c5cbc4"/>
${each(6,c=>each(10,r=>{const k=1.2**r,n=1.2**(r+1),x=L+c*47;return (c+r)%2?`<path d="${quad([x,FLOOR],[x+47,FLOOR],k,n)}" fill="#b9c1b8"/>${[1,2,3].map(i=>`<path d="${line([x+47*i/4,FLOOR],[x+47*i/4,FLOOR],k,n)}" stroke="#a9b2a8" stroke-width="1.200"/>`).join('')}`:[1,2,3].map(i=>k+(n-k)*i/4).map(q=>`<path d="${line([x,FLOOR],[x+47,FLOOR],q,q)}" stroke="#b3bbb2" stroke-width="1.200"/>`).join('');}))}
<clipPath id="office-glass"><path d="${ribbon}"/></clipPath>
<g clip-path="url(#office-glass)"><path d="M100-4000H4000V4000H100Z" fill="var(--home-open,#d6e8ee)"/><circle cx="166" cy="-252" r="10" fill="var(--home-sun,#f6e3a4)"/>
${cloud(236,-262,.4,'')}${cloud(420,-300,.8,' house-cloud--far')}
${BLOCKS}${rooms('#e7efec')}
<path d="M214-90V-262" stroke="#a8553a" stroke-width="4"/><g class="office-crane"><path d="M186-262H292M214-276L186-262M214-276L286-262M214-262V-276" fill="none" stroke="#a8553a" stroke-width="3" stroke-linejoin="round"/><path d="M186-262h10v9h-10Z" fill="${INK}"/><path d="M268-262V-226" stroke="${INK}" stroke-width="1.500"/><path d="M262-226h12v8h-12Z" fill="#c27a52" ${LINE}/></g>
${each(40,i=>`<path d="M${120+i*46} 1000V-138q4-22 23-20q20-3 23 20V1000Z" fill="${i%2?'#7fa37e':'#8fb091'}"/>`)}</g>
<g class="office-blind"><path d="${ribbon}" fill="#c3c2b6"/>${each(15,i=>`<path d="${quad([R,HEAD+i*9.5],[R,HEAD+i*9.5+8],PANES[0]![0],PANES[8]![1])}" fill="#dcdad0" stroke="${FRAME}" stroke-width="1"/>`)}</g>
<path d="${ribbon}" fill="none" stroke="${FRAME}" stroke-width="5"/>${PANES.slice(1).map(([k])=>`<path d="${line([R,HEAD],[R,SILL],k,k)}" stroke="${FRAME}" stroke-width="${(4*k**.5).toFixed(1)}"/>`).join('')}
<path d="${quad([R,SILL],[R-5,SILL],PANES[0]![0],30)}" fill="#fbfaee" ${LINE}/>
<path d="M${at(L,TOP,30)}L${at(L,TOP,1)}L${at(R,TOP,1)}L${at(R,TOP,30)}M${at(L,TOP,1)}L${at(L,FLOOR,1)}M${at(R,TOP,1)}L${at(R,FLOOR,1)}" fill="none" stroke="${INK}" stroke-width="1.500" opacity=".6"/>
<path d="M${L} ${FLOOR-7}H${R}V${FLOOR}H${L}Z${quad([L,FLOOR-7],[L,FLOOR],1,30)}${quad([R,FLOOR-7],[R,FLOOR],1,30)}" fill="${FRAME}" ${LINE}/>
<g class="house-beam">${PANES.slice(1,5).map(([a,b])=>`<path d="M${at(R-6,FLOOR,a*1.05)}L${at(34,FLOOR,a*1.14)}L${at(34,FLOOR,b*1.1)}L${at(R-6,FLOOR,b*1.01)}Z" fill="var(--house-light,#fff1c4)" opacity=".5"/>`).join('')}</g>
<path d="M${M0} ${MT}H${M1}V${MB}H${M0}Z" fill="#fbfaee" stroke="${FRAME}" stroke-width="5"/>
<path d="M${M0+3}-206C-120-214-112-196-94-204S-70-236-44-228S-16-206 ${M1-3}-216V-203C-18-194-30-214-46-216S-72-192-94-191S-122-202 ${M0+3}-193Z" fill="#bcd3da"/><path d="M-110-232h26v18h-26Z" fill="#c3d2a6"/>
${route('M-134-260H-10','#a8553a')}${route('M-122-190V-222L-76-268V-280','#e2c47c')}${route('M-34-278V-250L-60-224V-188','#386344')}${route('M-134-240H-46L-26-220H-6','#4f7f9a')}
<g class="office-train"><path d="M-5-3h10v6h-10Z" fill="${INK}"/></g>${stops([[-118,-240],[-110,-260],[-58,-260],[-20,-260],[-122,-206],[-34,-271],[-60,-206],[-14,-220],[-74,-240]])}<circle cx="-46" cy="-240" r="4" fill="#fbfaee" stroke="${INK}" stroke-width="2"/>${[-84,-34].map(x=>`<circle cx="${x}" cy="-260" r="4" fill="#fbfaee" stroke="${INK}" stroke-width="2"/>`).join('')}
<path d="M50-282H122V-222H50Z" fill="#dcc49a" stroke="${WOOD}" stroke-width="4"/><path d="M57-275h26v19h-26Z" fill="#fbfaee" ${LINE} transform="rotate(-4 70 -265)"/><path d="M62-260v-7l6-4 6 4v7M74-260v-10h5v10" fill="none" stroke="${INK}" stroke-width="1.500"/><path d="M91-276h23v17h-23Z" fill="#e2c47c" ${LINE} transform="rotate(5 102 -267)"/><path d="M60-248h19v18h-19Z" fill="#bbc6a9" ${LINE} transform="rotate(4 69 -239)"/><path d="M88-250h26v21h-26Z" fill="#fbfaee" ${LINE} transform="rotate(-3 101 -240)"/><ellipse cx="101" cy="-236" rx="4" ry="3.200" fill="${WOOD}"/>${[[95,-240],[99,-243],[103,-243],[107,-240]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.600" fill="${WOOD}"/>`).join('')}${[[70,-275],[102,-276],[69,-248],[101,-250]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2" fill="#a8553a"/>`).join('')}
<path d="${quad([X,-272],[X,FLOOR],S0,S1)}" fill="#8a6640"/>${[-228,-184,-140,-96].map((y,r)=>folders(y,r)).join('')}${[-272,-228,-184,-140,-96,FLOOR-5].map(y=>`<path d="${quad([X,y],[X,y+5],S0,S1)}" fill="#c9a574" ${LINE}/>`).join('')}${[S0,1.62,S1-.02].map(k=>`<path d="${quad([X,-272],[X,FLOOR],k,k+.03)}" fill="#c9a574" ${LINE}/>`).join('')}<path d="${end(L,X,-272,FLOOR,S1)}" fill="#b48a58" ${LINE}/>${PLANS}
${[1.2,1.32,1.46,1.72,1.9,2.08].map((k,i)=>{const [x,y]=pt(X-1,-74,k),r=(5+i%2)*k;return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fbfaee" ${LINE}/><circle cx="${x}" cy="${y}" r="${r*.45}" fill="none" stroke="${INK}" stroke-width="1.200"/>`;}).join('')}
<path d="${line([D0+4,DT],[D0+4,FLOOR],K0+.03,K0+.03)}${line([R-8,DT],[R-8,FLOOR],K1,K1)}${line([D0+4,DT],[D0+4,FLOOR],K1,K1)}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="${line([D0+4,-76],[D0+4,-76],K0+.03,K1)}" stroke="${INK}" stroke-width="3"/>
<path d="${quad([D0,DT],[R-3,DT],K0,K1)}" fill="#dcc49a" ${LINE}/><path d="${quad([D0,DT],[D0,DT+6],K0,K1)}" fill="${WOOD}" ${LINE}/><path d="${end(D0,R-3,DT,DT+6,K1)}" fill="#a87b4b" ${LINE}/>
<path d="${quad([D0+6,DT-2],[R-7,DT-2],1.22,1.6)}" fill="#c3d2a6" ${LINE}/>${BUILT.map(built).join('')}`,
 /** After dark: the moon, the rooms across the street, and the light on top of the crane. */
 light:`<g class="house-night"><clipPath id="office-sky"><path d="${glass}"/></clipPath><g clip-path="url(#office-sky)"><circle cx="166" cy="-252" r="10" fill="#f7f1d6"/>${PANES.slice(1).map(([a,b],i)=>[.3,.5,.72].map((q,j)=>{const k=a+(b-a)*q;return `<circle cx="${(R*k).toFixed(1)}" cy="${(-300-126*(a-1.378)-(i*7+j*13)%17).toFixed(1)}" r="1.500" fill="#f7f1d6"/>`;}).join('')).join('')}${rooms('#f6dc8a',true)}<circle class="office-blink" cx="214" cy="-278" r="2.500" fill="#e8836a"/></g></g>`,
 lamp:{at:`cx="${LX-14}" cy="${LY-78}"`,art:`<polyline points="${LX},${LY-5} ${LX+13},${LY-44} ${LX-8},${LY-84}" fill="none" ${LINE}/><path d="M${LX-11} ${LY}h22v-5h-22ZM${LX-2} ${LY-93}l-12 6l-15 23l25 8l8-27Z" fill="#e2c47c" ${LINE}/>`},
};
