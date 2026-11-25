import type { SVGProps } from 'react';

type Props = SVGProps<SVGSVGElement> & { kind: 'star' | 'stars' | 'moon' | 'cow' };

// Slightly uneven curves keep the drawings feeling like marks in a notebook.
// These are decorative: no focus targets, spoken labels, or pointer interception.
export default function Doodle({kind,className='',...props}:Props) {
  return <svg {...props} className={`doodle doodle-${kind} ${className}`} viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {kind==='star'&&<><path d="M48 9c3 19 9 30 32 34-20 6-28 17-30 40-5-22-12-31-34-36 21-4 30-16 32-38Z"/><path d="m81 73 5 5m-4-59 5-6M12 22l5 4"/></>}
    {kind==='stars'&&<><path d="M35 12c2 15 6 22 22 26-16 4-20 12-23 28-3-15-8-23-23-27 16-3 21-11 24-27Z"/><path d="M73 48c2 10 5 15 16 18-11 3-15 8-17 20-2-12-6-17-17-20 11-2 16-8 18-18Z"/><path d="m72 16 1 8m-5-4 9-1M18 77l-2 6m-3-4 7 2"/></>}
    {kind==='moon'&&<><path d="M66 13C34 9 13 35 22 62c9 28 45 34 64 11-22 8-47-9-45-32 1-12 11-23 25-28Z"/><path d="M75 23c1 8 4 12 12 14-8 2-11 6-13 14-1-9-4-12-12-15 8-1 11-5 13-13Z"/><path d="m20 13-3 5m-4-4 5 3M91 62l2 4"/></>}
    {kind==='cow'&&<><path d="M26 38c-8-8-15-6-18-2 1 9 7 14 17 11m49-9c8-8 15-6 18-1-2 8-8 13-17 11"/><path d="M31 29c-5-6-5-12 0-17 2 7 6 10 11 11m26 7c5-7 5-12 0-17-2 6-6 9-11 10"/><path d="M26 39c2-12 13-19 26-18 15 0 24 12 25 28 3 22-8 35-28 35-20 0-28-15-25-32l2-13Z"/><path d="M62 28c-6 3-9 8-7 14 2 7 9 10 18 8"/><path d="M36 57c5-6 21-6 28 0 8 9 3 20-14 20-16 0-22-11-14-20Z"/><path d="m41 63 .5 2m15-2 .5 2m-12 5c3 2 6 2 9 0"/><circle cx="38" cy="46" r="1.5" fill="currentColor" stroke="none"/><circle cx="63" cy="46" r="1.5" fill="currentColor" stroke="none"/><path d="M44 25c-2-5 3-9 6-5 3-4 8-1 6 4"/></>}
  </svg>;
}
