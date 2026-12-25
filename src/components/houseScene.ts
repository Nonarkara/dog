import { publicFile } from '../utils/portal';
/**
 * The house as a space, not a backdrop: one vanishing point, a back wall open to the garden,
 * and a floor that runs from the garden to your feet. y=0 is still the seam behind his feet.
 */
export const INK='#614c37',WOOD='#845a2f',LINE=`stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
export const VX=0,VY=-150,L=-150,R=132,TOP=-304,FLOOR=-58; // vanishing point; the back wall
/** A point of the back wall, carried k times nearer to you. */
export const at=(x:number,y:number,k:number)=>`${(VX+(x-VX)*k).toFixed(1)} ${(VY+(y-VY)*k).toFixed(1)}`;
export const quad=(a:[number,number],b:[number,number],k0:number,k1:number)=>`M${at(...a,k0)}L${at(...b,k0)}L${at(...b,k1)}L${at(...a,k1)}Z`;
export const each=(n:number,f:(i:number)=>string)=>Array.from({length:n},(_,i)=>f(i)).join('');
const FAR=30,OX=-138,OW=236,OY=-292,OH=234; // the opening
export const cloud=(x:number,y:number,s:number,slow:string)=>`<g class="house-cloud${slow}"><path transform="translate(${x} ${y}) scale(${s})" d="M-60 14C-84 14-84-12-60-13C-58-36-26-42-14-26C-4-46 32-44 38-22C58-28 74-8 62 4C70 8 66 14 56 14Z" fill="#fbfaee"/></g>`;
/** Where the sun lands: a pane on the floor, leaning as it comes. */
export const sun=(x0:number,x1:number,k0:number,k1:number,lean:number)=>{const p=(x:number,k:number)=>`${(x*k+lean*(k-1)).toFixed(1)} ${(VY+(FLOOR-VY)*k).toFixed(1)}`;return `M${p(x0,k0)}L${p(x1,k0)}L${p(x1,k1)}L${p(x0,k1)}Z`;};

/** The frame of every home drawn in depth. */
export const DEEP_BOX='-200 -330 400 330';
export const HOUSE={
 wall:`<rect x="-4000" y="-4000" width="8000" height="8000" fill="#f1e7d2"/>
<path d="${quad([L,TOP],[R,TOP],1,FAR)}" fill="#dcc49a"/>
${each(7,i=>`<path d="M${at(L+i*(R-L)/6,TOP,1)}L${at(L+i*(R-L)/6,TOP,FAR)}" stroke="#c4a676" stroke-width="2"/>`)}
${[1.12,1.42,1.95].map(k=>`<path d="${`M${at(L,TOP,k)}L${at(R,TOP,k)}L${at(R,TOP,k*1.07)}L${at(L,TOP,k*1.07)}Z`}" fill="#a87b4b" ${LINE}/>`).join('')}
<path d="${quad([L,TOP],[L,FLOOR],1,FAR)}" fill="#a9b994"/><path d="${quad([L,TOP],[L,FLOOR],1,FAR)}" fill="#614c37" opacity=".1"/>
<path d="${quad([R,TOP],[R,FLOOR],1,FAR)}" fill="#614c37" opacity=".07"/>
<path d="${quad([L,FLOOR],[R,FLOOR],1,FAR)}" fill="#d9bf95"/>
${each(13,i=>`<path d="M${at(L+i*(R-L)/12,FLOOR,1)}L${at(L+i*(R-L)/12,FLOOR,FAR)}" stroke="#c4a676" stroke-width="2"/>`)}
${each(11,i=>{const x=L+i*(R-L)/12,k=[1.3,1.75,1.12,2.1,1.5,1.2,1.9,1.4,2.3,1.16,1.65][i];return `<path d="M${at(x,FLOOR,k)}L${at(x+(R-L)/12,FLOOR,k)}" stroke="#c4a676" stroke-width="2"/>`;})}
<clipPath id="house-garden"><rect x="${OX}" y="${OY}" width="${OW}" height="${OH}"/></clipPath>
<g clip-path="url(#house-garden)"><rect x="${OX}" y="${OY}" width="${OW}" height="${OH}" fill="#deebed"/>
<circle cx="0" cy="-256" r="14" fill="var(--home-sun,#f6e3a4)"/>
${cloud(-96,-262,.5,'')}${cloud(40,-274,.36,' house-cloud--far')}
<path d="M-150-196C-120-232-96-240-70-214C-52-236-30-248-6-222C20-246 48-242 66-216C80-228 92-226 110-212V-50H-150Z" fill="#a9c3bb"/>
<path d="M-150-182C-110-206-70-200-40-186S40-204 110-186V-50H-150Z" fill="#8fb091"/>
<path d="M-150-158C-90-176-30-160 20-164S80-172 110-160V-50H-150Z" fill="#a9c07f"/>
${each(5,i=>`<path d="M-150 ${-148+i*11}Q-20 ${-160+i*12} 110 ${-150+i*12}" stroke="#8aa763" stroke-width="2" fill="none"/>`)}
<g class="house-tree"><path d="M62-60Q70-140 58-206H76Q80-140 92-60Z" fill="#77624e" ${LINE}/><path d="M14-222C-4-246 22-276 44-266C52-296 98-296 106-266C132-262 134-226 112-216C108-196 78-196 68-208C50-194 20-200 14-222Z" fill="#386344" stroke="#294434" stroke-width="2"/><path d="M26-236q14-20 34-12M70-272q20-6 30 12M60-222q18 8 34-4" fill="none" stroke="#5f8a5b" stroke-width="5" stroke-linecap="round"/></g>
<path d="M-150-84H110V-50H-150Z" fill="#c9a574"/><path d="M-150-84H110" stroke="${INK}" stroke-width="2"/>
<path d="M-150-122H110M-150-92H110" stroke="${WOOD}" stroke-width="5"/>${each(14,i=>`<path d="M${-142+i*18}-120V-92" stroke="${WOOD}" stroke-width="3"/>`)}
<path class="house-bird" d="M-6-3Q-3-7 0-2Q3-7 6-3" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/></g>
<path d="M${OX} ${OY}H${OX+OW}V${OY+OH}H${OX}Z" fill="none" stroke="${WOOD}" stroke-width="8"/><path d="M${OX} ${OY}H${OX+OW}V${OY+OH}H${OX}Z" fill="none" stroke="${INK}" stroke-width="1"/>
<path d="M-60 ${OY}V${FLOOR}M20 ${OY}V${FLOOR}" stroke="${WOOD}" stroke-width="5"/>
<path d="M${at(L,TOP,1)}L${at(L,FLOOR,1)}M${at(R,TOP,1)}L${at(R,FLOOR,1)}M${at(L,TOP,1)}L${at(R,TOP,1)}" stroke="${INK}" stroke-width="1.5" opacity=".6"/>
<path d="${quad([L,FLOOR-9],[L,FLOOR],1,FAR)}${quad([R,FLOOR-9],[R,FLOOR],1,FAR)}M98 ${FLOOR-9}H${R}V${FLOOR}H98Z" fill="#eadbc0" ${LINE}/>
<path d="M${at(L,TOP,1)}L${at(L,TOP,FAR)}M${at(R,TOP,1)}L${at(R,TOP,FAR)}" stroke="${INK}" stroke-width="2"/>
<path d="M-156-298H112" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
<g class="house-chime"><path d="M-44-292V-276" stroke="${INK}" stroke-width="1.5"/><path d="M-53-264Q-53-277-44-277T-35-264Z" fill="#c27a52" ${LINE}/><path d="M-44-264V-250" stroke="${INK}" stroke-width="1.5"/><path d="M-48-250H-40V-230H-48Z" fill="#fbfaee" stroke="${INK}" stroke-width="1.5"/></g>
${[[-146,84],[100,-89.3]].map(([x,w])=>`<g class="house-drawn" style="transform-origin:${x}px 0"><path d="M${x}-298V-70H${(x+w*1.42).toFixed(1)}V-298Z" fill="#bbc6a9" stroke="#526449" stroke-width="2"/>${each(5,k=>`<path d="M${x+w*(.2+k*.24)}-296V-72" stroke="#526449" stroke-width="1.5" opacity=".45"/>`)}</g>`).join('')}
<g class="house-curtain"><path d="M-154-298C-146-230-150-150-156-70H-126C-118-150-126-230-116-298Z" fill="#bbc6a9" stroke="#526449" stroke-width="2"/><path d="M-143-296C-138-230-142-150-146-72M-129-296C-128-230-128-150-134-72" stroke="#526449" stroke-width="1.5" fill="none" opacity=".6"/></g>
<g class="house-curtain house-curtain--right"><path d="M78-298C88-230 82-150 88-70H112C116-150 110-230 112-298Z" fill="#bbc6a9" stroke="#526449" stroke-width="2"/><path d="M90-296C98-230 94-150 98-72M102-296C106-230 104-150 106-72" stroke="#526449" stroke-width="1.5" fill="none" opacity=".6"/></g>
<g transform="translate(150 -248) skewY(-14)"><rect width="44" height="54" fill="#fbfaee" stroke="${WOOD}" stroke-width="4"/><image x="4" y="4" width="36" height="46" href="${publicFile('dogs/scenes/house-hills.webp')}" preserveAspectRatio="xMidYMid slice"/></g>
<g transform="translate(22 8)"><path d="M36-76Q36-94 54-94H158Q176-94 176-76V-34H36Z" fill="#a9b994" ${LINE}/><path d="M24-48H182V-8H24ZM106-48V-8" fill="#bbc6a9" ${LINE}/><path d="M24-56Q14-56 14-46V-4H40V-46Q40-56 30-56Z" fill="#a9b994" ${LINE}/><path d="M118-80H154V-52H118Z" fill="#e2c47c" ${LINE} transform="rotate(-8 136 -66)"/><path d="M182-56Q192-56 192-46V-4H166V-46Q166-56 176-56Z" fill="#a9b994" ${LINE}/><path d="M30-4V2M186-4V2" ${LINE}/></g>`,
 floor:`<ellipse cx="0" cy="54" rx="154" ry="28" fill="#614c37" opacity=".16"/>
<ellipse cx="0" cy="50" rx="150" ry="26" fill="#bbc6a9" stroke="#526449" stroke-width="1.5"/>
<ellipse cx="0" cy="50" rx="140" ry="21" fill="none" stroke="#526449" stroke-opacity=".36" stroke-width="1"/>
<path d="M-146 44l-9-2m6 6-9-1m8 5h-9m10 4-9 1m10 3-9 2M146 44l9-2m-6 6 9-1m-8 5h9m-10 4 9 1m-10 3 9 2" stroke="#526449" stroke-opacity=".55" fill="none"/>`,
 /** Above the rug and the floor: what the sun or the moon puts there. */
 light:`<clipPath id="house-lit"><path clip-rule="evenodd" transform="translate(22 8)" d="M-4000-4000H4000V4000H-4000ZM14-46Q14-56 24-56H36V-76Q36-94 54-94H158Q176-94 176-76V-56H182Q192-56 192-46V-4H14Z"/></clipPath><g class="house-beam" clip-path="url(#house-lit)">${[[-134,-64],[-56,16],[24,80]].map(([a,b])=>`<path d="${sun(a,b,1,6,-62)}" fill="var(--house-light,#fff1c4)" opacity=".5"/>`).join('')}
<path d="M-134-288L92-288L78 40L-330 40Z" fill="var(--house-light,#fff6da)" opacity=".14"/>
${each(9,i=>`<circle class="house-mote" style="animation-delay:${-i*1.7}s" cx="${-120+(i*61)%250}" cy="${-230+(i*47)%210}" r="${1.2+(i%3)*.5}" fill="#fffbe8"/>`)}</g>
<g class="house-night"><circle cx="0" cy="-256" r="13" fill="#f7f1d6"/>${[[-112,-280],[-98,-246],[-72,-272],[-36,-240],[8,-284],[-20,-284]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.3" fill="#fbfaee"/>`).join('')}${each(9,i=>`<circle class="house-fly" style="animation-delay:${-i*.9}s" cx="${-120+(i*67)%200}" cy="${-216+(i*31)%74}" r="2" fill="#f6e58a"/>`)}</g>`,
};
