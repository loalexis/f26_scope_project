export type ReviewView = 'daily' | 'monthly' | 'yearly';
export function isReviewPeriod(period: unknown, view: unknown): period is string {
  if (typeof period !== 'string' || !['daily', 'monthly', 'yearly'].includes(String(view))) return false;
  if (view === 'daily') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(period)) return false;
    const date = new Date(period + 'T12:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === period;
  }
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(period);
}
export function dateInZone(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const value = (type:string) => parts.find(p=>p.type===type)!.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}
// Convert local midnight to UTC without assuming every local day has 24 hours.
export function dayBounds(day: string, timezone: string) {
  if (!isReviewPeriod(day, 'daily')) throw Error('Choose a valid reflection date.');
  function midnight(value:string) {
    const target = Date.parse(value+'T00:00:00Z');
    let instant = target;
    for(let i=0;i<4;i++) {
      const parts = new Intl.DateTimeFormat('en-US',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(instant);
      const v = (type:string)=>parts.find(p=>p.type===type)!.value;
      const wall = Date.parse(`${v('year')}-${v('month')}-${v('day')}T${v('hour')}:${v('minute')}:${v('second')}Z`);
      const correction = target-wall;
      instant += correction;
      if (!correction) break;
    }
    return new Date(instant).toISOString();
  }
  const next = new Date(day+'T12:00:00Z'); next.setUTCDate(next.getUTCDate()+1);
  return {from:midnight(day),to:midnight(next.toISOString().slice(0,10))};
}
export function recentDays(day:string, count=7) {
  return Array.from({length:count},(_,i)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(count-1-i));return d.toISOString().slice(0,10);});
}
