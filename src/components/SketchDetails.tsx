import Doodle from './Doodle';

export function DoodleBand({className=''}:{className?:string}) {
  return <div className={`doodle-band ${className}`} aria-hidden="true">
    <svg className="sketch-rule" viewBox="0 0 1000 30" preserveAspectRatio="none" fill="none"><path d="M2 16c62-3 113 3 176 0s113-2 172 0 131-3 196-1 124 3 191 0 173 2 261-1"/><path d="M4 21c96-3 168 1 250-1m489 0c81 2 170-2 252-1"/></svg>
    <Doodle kind="star"/><Doodle kind="moon"/><Doodle kind="stars"/><Doodle kind="cow"/><Doodle kind="star"/>
  </div>;
}

export function DoodleCluster({className=''}:{className?:string}) {
  return <div className={`doodle-cluster ${className}`} aria-hidden="true">
    <Doodle kind="cow" className="cluster-cow"/>
    <Doodle kind="moon" className="cluster-moon"/>
    <Doodle kind="stars" className="cluster-stars"/>
    <Doodle kind="star" className="cluster-small-star"/>
    <svg className="cluster-marks" viewBox="0 0 180 110" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="m12 68-6-2m10 11-5 3m52-60 2-7m9 10 5-5M99 94l4 5m8-10 6 2"/><path d="M33 96c10 2 25 1 32-1m-27 5 18-1"/></svg>
  </div>;
}
