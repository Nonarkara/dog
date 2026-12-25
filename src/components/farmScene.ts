import {INK,LINE,each,cloud} from './houseScene';
/**
 * The farm as open country: rows run to one point on the horizon, the barn stands down the path,
 * and an old tree leans in over you. y=0 is still the seam behind his feet.
 */
const VX=10,VY=-150,NEAR=-50; // where the rows meet; where the field ends at the fence
const row=(x:number)=>`${VX+(x-VX)*.03} ${VY+3}L${x} ${NEAR}`;
const tuft=(x:number,y:number,s:number)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M-6 0Q-7-7-11-11M-2 0Q-2-9-4-15M2 0Q3-9 7-14M6 0Q8-5 12-8" fill="none" stroke="#9cb377" stroke-width="2" stroke-linecap="round"/>`;
const flower=(x:number,y:number,fill:string)=>`<path d="M${x} ${y}v9" stroke="#8aa763" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="3.2" fill="${fill}" stroke="${INK}" stroke-width="1"/>`;
const sheep=(x:number,y:number,s:number,flip=1)=>`<g transform="translate(${x} ${y}) scale(${s*flip} ${s})"><path d="M-7 5V13M-3 6V13M5 6V13M9 5V13" stroke="${INK}" stroke-width="2"/><path d="M-10 6C-16 4-15-5-9-6C-7-12 2-12 4-8C10-11 15-5 12 0C14 5 9 8 5 6C1 9-6 9-10 6Z" fill="#fbfaee" stroke="${INK}" stroke-width="1.5"/><g class="farm-graze" style="animation-delay:${-Math.abs(x)%9}s"><path d="M10-4Q19-4 18 4Q16 8 12 4Z" fill="#614c37"/></g></g>`;
const chick=(x:number,y:number,flip:number,late:number)=>`<g transform="translate(${x} ${y}) scale(${flip} 1)"><path d="M-2 8V13M3 8V13" stroke="#c27a52" stroke-width="1.5"/><path d="M-12-1Q-6 2-3-1Q4-2 7 3Q6 10-1 10Q-9 9-12-1Z" fill="#f3dc83" ${LINE}/><g class="farm-peck" style="animation-delay:${-late}s"><circle cx="7" cy="-3" r="5.5" fill="#f3dc83" ${LINE}/><path d="M12-4L16-2L12-1Z" fill="#e2a84c"/><circle cx="8.5" cy="-4" r="1.1" fill="${INK}"/></g></g>`;
const bale=(x:number,y:number,r:number)=>`<path d="M${x} ${y-r}h${r*1.1}a${r*.55} ${r} 0 0 1 0 ${r*2}H${x}Z" fill="#cfab5e" ${LINE}/><ellipse cx="${x}" cy="${y}" rx="${r*.62}" ry="${r}" fill="#ecd48f" ${LINE}/><ellipse cx="${x}" cy="${y}" rx="${r*.3}" ry="${r*.5}" fill="none" stroke="#b8934a" stroke-width="1.5"/>`;

export const FARM={
 wall:`<rect x="-4000" y="-4000" width="8000" height="8000" fill="var(--home-open,#d6e8ee)"/>
<circle cx="22" cy="-296" r="16" fill="var(--home-sun,#f6e3a4)"/>
<g class="house-cloud"><path d="M-260-214C-276-236-246-256-226-246C-228-282-184-296-164-272C-160-312-108-316-98-284C-76-298-48-280-54-258C-30-262-18-236-34-222C-60-206-230-204-260-214Z" fill="#fbfaee"/><path d="M-226-228C-196-240-180-226-160-232S-110-240-84-228" fill="none" stroke="#dbe6e4" stroke-width="4" stroke-linecap="round"/></g>
${cloud(96,-236,.8,' house-cloud--far')}${cloud(-40,-352,.7,' house-cloud--far')}${cloud(260,-280,1,'')}
<path d="M-4000-168H-420C-330-176-290-214-240-204C-190-236-150-190-110-198C-70-214-40-240 4-206C40-216 70-196 100-204C150-236 190-226 230-196C290-206 330-176 420-168H4000V0H-4000Z" fill="#bbc6a9"/>
<path d="M-4000-160H-420C-300-172-240-182-170-172S-40-186 20-174S150-190 230-174S340-164 420-160H4000V0H-4000Z" fill="#94b58f"/>
${each(15,i=>{const x=-250+i*37;return `<path d="M${x}-${156+(i*7)%5}q-9-3-7-10q2-9 9-8q9-3 10 7q4 8-4 11Z" fill="#6f9871"/>`;})}
<rect x="-4000" y="-156" width="8000" height="4200" fill="#c7d69f"/>
<path d="M-4000-156H4000V-147H-4000Z" fill="#e6d793"/>
${each(23,i=>`<path d="M${row(VX+(i-11.5)*74)}L${VX+(i-11)*74} ${NEAR}Z" fill="#b2c784" stroke="#b2c784" stroke-width="1"/>`)}
<path d="M-4000 ${NEAR}H-600L${VX-14} -147H-4000ZM4000 ${NEAR}H600L${VX+14} -147H4000Z" fill="#d3deab"/>
<g class="house-cloud house-cloud--far"><ellipse cx="60" cy="-104" rx="120" ry="9" fill="#614c37" opacity=".08"/><ellipse cx="-250" cy="-92" rx="110" ry="8" fill="#614c37" opacity=".08"/></g>
<path d="M-4000 ${NEAR-8}C-300 ${NEAR-14}-120 ${NEAR+6} 40 ${NEAR-6}S300 ${NEAR+2} 4000 ${NEAR-8}V4000H-4000Z" fill="#cfdcb0"/>
<path d="M-4000 118C-300 96-220 132-140 122S-40 150 36 160V400H-4000Z" fill="#614c37" opacity=".045"/>
<path d="M-196-116H-158C-150-96-196-74-150-50C-96-24-120 6-70 40C-20 76 10 130 20 400H290C250 180 130 84 44 32C-20-8-10-34-74-56C-128-76-120-96-146-116Z" fill="#e6d8b4"/>
<path d="M-184-112C-176-94-206-72-146-46C-88-20-108 8-54 42C2 80 40 140 58 400M-168-112C-160-94-170-78-112-52C-52-26-66-6-8 32C80 84 150 170 200 400" fill="none" stroke="#d6c698" stroke-width="4" stroke-linecap="round"/>
<path d="M-252-108V-226Q-252-242-236-242T-220-226V-108Z" fill="#dfe0d4" ${LINE}/><path d="M-252-200H-220M-252-172H-220M-252-144H-220" stroke="#b9bcae" stroke-width="2"/><path d="M-254-226Q-254-246-236-246T-218-226Z" fill="#8e9a94" ${LINE}/>
<path d="M-140-180L-84-172V-121L-140-112Z" fill="#8e4630" ${LINE}/>${each(4,i=>`<path d="M${-129+i*11} ${-178+i*1.6}V${-114-i*1.7}" stroke="#743726" stroke-width="1.5"/>`)}
<path d="M-212-112V-180L-199-213L-175-233L-151-213L-140-180V-112Z" fill="#b25c3f" ${LINE}/>
<path d="M-175-233L-114-216L-96-199L-82-171L-140-180L-151-213Z" fill="#77624e" ${LINE}/><path d="M-151-213L-96-199" ${LINE}/>
<path d="M-216-177L-201-214L-175-236L-149-214L-137-177" fill="none" stroke="#fbfaee" stroke-width="4" stroke-linejoin="round"/>
<path d="M-193-112V-156H-157V-112Z" fill="#bbc6a9" stroke="#fbfaee" stroke-width="3"/><path d="M-193-156L-157-112M-157-156L-193-112" stroke="#fbfaee" stroke-width="3"/>
<path d="M56-150L66-256L76-150M58-176H74M60-200H72M62-224H70M58-176L72-200M74-176L60-200" fill="none" stroke="${INK}" stroke-width="2"/>
<path d="M66-256L92-262V-250Z" fill="#c27a52" ${LINE}/><g class="farm-mill">${each(8,i=>`<path transform="rotate(${i*45} 66 -256)" d="M66-256L61-278H71Z" fill="#fbfaee" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`)}</g><circle cx="66" cy="-256" r="3" fill="${INK}"/>
${sheep(112,-112,.7)}${sheep(140,-96,.95,-1)}${sheep(-250,-86,1)}
${bale(146,-68,12)}${bale(-222,-62,13)}
<path d="M60-46H4000M60-24H4000" stroke="#845a2f" stroke-width="6"/><path d="M60-49H4000M60-27H4000" stroke="${INK}" stroke-width="1"/>${each(80,i=>`<path d="M${70+i*52} 2V-58L${74+i*52}-62L${78+i*52}-58V2Z" fill="#a87b4b" stroke="${INK}" stroke-width="1.5"/>`)}
<path class="house-bird" d="M-6-3Q-3-7 0-2Q3-7 6-3" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
<g class="farm-swing"><path d="M162-300V-146M176-300V-146" stroke="${INK}" stroke-width="2"/><circle cx="169" cy="-134" r="14" fill="none" stroke="${INK}" stroke-width="10"/><circle cx="169" cy="-134" r="14" fill="none" stroke="#6b645b" stroke-width="7"/></g>
<g class="house-tree"><path d="M206 8C222-60 214-150 190-250L170-300H262C250-200 250-60 272 8Q240-2 206 8Z" fill="#77624e" ${LINE}/><path d="M204-240Q170-280 120-296" fill="none" stroke="#77624e" stroke-width="12" stroke-linecap="round"/><path d="M226-20Q232-90 224-170M244-40Q240-100 242-150" fill="none" stroke="#614c37" stroke-width="2" opacity=".5"/>
<path d="M96-286C70-290 72-322 98-324C92-356 130-372 148-354C156-392 214-398 226-364C262-392 320-368 312-326C346-312 336-262 300-264C288-238 246-238 234-256C214-238 184-242 176-262C156-250 130-258 128-276C118-268 98-272 96-286Z" fill="#4f7f55" stroke="#294434" stroke-width="2"/><path d="M112-312q14-20 36-10M172-352q22-20 44 2M240-330q26-12 44 8M180-284q22 12 42-4M126-288q12 10 28 2" fill="none" stroke="#76a36c" stroke-width="6" stroke-linecap="round"/></g>
<path d="M150 22C190 8 260 6 330 18S300 44 236 42S130 36 150 22Z" fill="#614c37" opacity=".1"/>
${[[-176,92,1],[-128,64,.8],[-60,132,1.2],[-184,166,1.3],[-96,182,1.4],[186,92,1.1],[196,164,1.2],[-226,40,.9],[238,58,1]].map(([x,y,s])=>tuft(x!,y!,s!)).join('')}
${([[-166,74,'#fbfaee'],[-156,64,'#f0c95c'],[-178,68,'#f0c95c'],[-48,166,'#fbfaee'],[-36,176,'#f0c95c'],[-62,180,'#fbfaee'],[182,126,'#f0c95c'],[194,134,'#fbfaee']] as [number,number,string][]).map(([x,y,c])=>flower(x,y,c)).join('')}
${chick(-138,134,1,1)}${chick(-108,146,-1,3.5)}
<g transform="translate(168 12)"><path d="M-2 14V22M5 14V22" stroke="#c27a52" stroke-width="2"/><path d="M-20-8Q-14 0-6-2Q6-4 12 2Q14 14 2 15Q-12 16-16 4Z" fill="#fbfaee" ${LINE}/><path d="M-8 4Q-2 10 6 6" fill="none" stroke="${INK}" stroke-width="1.5"/><g class="farm-peck"><path d="M4 2Q8-14 15-14T21-6Q18 0 12 6Z" fill="#fbfaee" ${LINE}/><path d="M12-14Q12-20 15-17Q17-22 19-14Z" fill="#a8553a"/><path d="M21-8L27-5L20-3Z" fill="#e2a84c"/><circle cx="17" cy="-9" r="1.3" fill="${INK}"/></g></g>`,
 /** The moon stands where the sun was; stars and fireflies keep it company. */
 light:`<g class="house-night"><circle cx="22" cy="-296" r="15" fill="#f7f1d6"/>${[[-176,-316],[-132,-270],[-84,-322],[-46,-286],[-14,-262],[56,-318],[-190,-256],[-30,-372],[-120,-372],[30,-352],[-240,-296]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?1.3:1.9}" fill="#fbfaee"/>`).join('')}${each(12,i=>`<circle class="house-fly" style="animation-delay:${-i*.8}s" cx="${-190+(i*83)%390}" cy="${-96+(i*37)%150}" r="2.2" fill="#f6e58a"/>`)}</g>`,
};
