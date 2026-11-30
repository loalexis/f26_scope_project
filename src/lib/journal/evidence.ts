import type {EvidenceSource,EvidenceClaim,AnswerDraft,CheckResult} from './types';
import {instructionLike} from './retrieval';
const numberTokens=(text:string):string[]=>Array.from(text.matchAll(/\b\d+(?:\.\d+)?%?\b/g),m=>m[0]);
const kinds=['user_report','calendar_plan','photo_observation','photo_caption','intention','ai_summary','theme'];
export function checkClaims(claims:unknown,sources:EvidenceSource[]):CheckResult{
 const errors:string[]=[];if(!Array.isArray(claims)||claims.length>8)return {ok:false,errors:['Use up to eight sourced claims.'],mode:'code'};
 const ids=new Set<string>();
 for(const value of claims){const c=value as EvidenceClaim;if(!c||typeof c.id!=='string'||ids.has(c.id)||!c.id||typeof c.text!=='string'||!c.text.trim()||c.text.length>900||!kinds.includes(c.kind)||!Array.isArray(c.citations)||!c.citations.length||c.citations.length>8){errors.push('A claim has an invalid schema.');continue;}ids.add(c.id);const cited:EvidenceSource[]=[];
  for(const citation of c.citations){const source=sources.find(s=>s.id===citation?.sourceId);if(!source){errors.push(`${c.id}: unknown or unauthorized source.`);continue;}cited.push(source);if(typeof citation.quote!=='string'||citation.quote.trim().length<3||citation.quote.length>600||!source.text.includes(citation.quote))errors.push(`${c.id}: the evidence quote must match the source exactly.`);}
  if(instructionLike(c.text))errors.push(`${c.id}: instruction-like source text cannot become an answer.`);
  if(c.kind!=='theme'&&!cited.some(s=>s.kind===c.kind))errors.push(`${c.id}: evidence type does not match its source.`);
  if(c.kind==='user_report'&&!cited.some(s=>s.kind==='user_report'))errors.push(`${c.id}: personal experience requires the user's own words.`);
  if(!cited.some(s=>s.kind==='user_report')&&/you (?:felt|feel|attended|completed|worked out|went|improved|became)|your (?:mood|fitness|happiness) (?:improved|increased)/i.test(c.text))errors.push(`${c.id}: plans and photos cannot confirm attendance, feelings or growth.`);
  if(c.kind==='calendar_plan'&&!/plan|schedul|calendar/i.test(c.text))errors.push(`${c.id}: label calendar records as plans.`);
  if(c.kind==='photo_observation'&&/happy|sad|anxious|best friend|your partner|your boyfriend|your girlfriend|you felt|you worked out/i.test(c.text))errors.push(`${c.id}: a photo cannot establish feelings, identity, relationships or frequency.`);
  for(const number of numberTokens(c.text))if(!c.citations.some(q=>typeof q.quote==='string'&&numberTokens(q.quote).includes(number))&&!cited.some(s=>numberTokens(s.date||'').includes(number)))errors.push(`${c.id}: numeric claim lacks matching evidence.`);
 }
 return {ok:!errors.length,errors:[...new Set(errors)],mode:'code'};
}
export function validateAnswer(value:unknown,sources:EvidenceSource[]):AnswerDraft{
 const d=value as AnswerDraft;if(!d||typeof d.insufficient!=='boolean'||typeof d.followUp!=='string'||d.followUp.length>220||!Array.isArray(d.claims)||d.claims.length>5||(!d.insufficient&&!d.claims.length)||(d.insufficient&&d.claims.length))throw Error('Answer schema failed. Supply sourced claims or an honest no-evidence result.');
 const result=checkClaims(d.claims,sources);if(!result.ok)throw Error(result.errors.join(' '));return d;
}
export function extractiveDraft(sources:EvidenceSource[]):AnswerDraft{
 const labels:Record<string,string>={user_report:'Your note says',calendar_plan:'Your calendar included the plan',photo_observation:'The saved photo description says',photo_caption:'Your selected photo caption says',intention:'Your saved intention is',ai_summary:'An earlier AI summary says'};
 const order:Record<string,number>={user_report:0,calendar_plan:1,photo_observation:2,intention:3,photo_caption:4,ai_summary:5};
 const claims=sources.filter(s=>!instructionLike(s.text)).slice().sort((a,b)=>order[a.kind]-order[b.kind]).slice(0,3).map((s,i)=>{let quote=s.text.slice(0,Math.min(s.text.length,300));if(s.text.length>quote.length){const sentence=Math.max(quote.lastIndexOf('.'),quote.lastIndexOf('!'),quote.lastIndexOf('?'));quote=sentence>40?quote.slice(0,sentence+1):quote.slice(0,quote.lastIndexOf(' ')).trim();}return {id:'claim-'+i,text:`${labels[s.kind]}: “${quote}”`,kind:s.kind,citations:[{sourceId:s.id,quote}]};});
 return {claims,insufficient:!claims.length,followUp:claims.length?'What stands out to you when you revisit these details?':'Try a different topic, a wider date range, or save a note about this experience.'};
}
export const claimSchema={type:'object',properties:{id:{type:'string'},text:{type:'string'},kind:{type:'string',enum:kinds},citations:{type:'array',items:{type:'object',properties:{sourceId:{type:'string'},quote:{type:'string'}},required:['sourceId','quote'],additionalProperties:false}}},required:['id','text','kind','citations'],additionalProperties:false};
export const answerSchema={type:'object',properties:{claims:{type:'array',items:claimSchema},followUp:{type:'string'},insufficient:{type:'boolean'}},required:['claims','followUp','insufficient'],additionalProperties:false};
export const verificationSchema={type:'object',properties:{checks:{type:'array',items:{type:'object',properties:{id:{type:'string'},supported:{type:'boolean'},reason:{type:'string'}},required:['id','supported','reason'],additionalProperties:false}}},required:['checks'],additionalProperties:false};
