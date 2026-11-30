import {createHash} from 'node:crypto';
import type {State} from '../store';
import type {EvidenceSource} from './types';
export function journalCorpus(s:State,plans:State['events']=[],includePhotos=false):EvidenceSource[]{
 const result:EvidenceSource[]=[];
 for(const r of s.reflections){const personal=!!r.note||r.source==='your note'||r.source==='demo note';const text=(r.note||r.text).slice(0,2400);result.push({id:'note:'+r.id,kind:personal?'user_report':'ai_summary',title:personal?'Your saved note':'Earlier reflection / AI context',text,date:r.period,truncated:(r.note||r.text).length>text.length});}
 for(const p of plans)result.push({id:'event:'+p.id,kind:'calendar_plan',title:p.summary,text:p.summary,date:p.start.slice(0,10)});
 s.intentions.forEach((text,i)=>result.push({id:'intention:'+createHash('sha256').update(text).digest('hex').slice(0,20),kind:'intention',title:'Saved intention',text,date:null}));
 if(includePhotos)for(const p of s.photos){result.push({id:'photo:'+p.id,kind:p.description?'photo_observation':'photo_caption',title:p.description?'Selected photo description':'Selected photo caption',text:p.description||p.caption,date:null,photoId:p.id});}
 return [...new Map(result.map(r=>[r.id,r])).values()].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||a.id.localeCompare(b.id));
}
export function inScope(s:EvidenceSource,from:string,to:string,undated:boolean){if(!s.date)return undated;const start=s.date.length===7?s.date+'-01':s.date.slice(0,10);const end=s.date.length===7?s.date+'-31':start;return (!from||end>=from)&&(!to||start<=to);}
