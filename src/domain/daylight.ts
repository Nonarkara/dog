/** The room keeps the hours of the player's own clock. */
export type Daylight='morning'|'afternoon'|'dusk'|'night';
// ponytail: fixed hours, right for Bangkok all year; use sunrise times if someone far north asks.
export const daylight=(now:number):Daylight=>{const h=new Date(now).getHours();return h<6||h>=19?'night':h<10?'morning':h<17?'afternoon':'dusk';};
