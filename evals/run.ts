import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import cases from './cases';
import {lexicalRanking,hybridRanking,instructionLike} from '../src/lib/journal/retrieval';
import {answerFromSources} from '../src/lib/journal/answer';
import {checkClaims} from '../src/lib/journal/evidence';
import {journalVectors} from '../src/lib/journal/embeddings';
async function main(){
try{process.loadEnvFile('.env.local');}catch{/* Offline evaluation needs no credentials. */}
const live=process.argv.includes('--live');if(live&&!process.env.OPENAI_API_KEY)throw Error('Live evaluation needs OPENAI_API_KEY. The default evaluation runs offline without API calls.');
const trialsFlag=process.argv.find(a=>a.startsWith('--trials='));const trials=trialsFlag?Number(trialsFlag.split('=')[1]):3;if(!Number.isInteger(trials)||trials<1||trials>5)throw Error('Use 1–5 trials.');
const rows:any[]=[];
for(const version of ['v1','v2'] as const)for(let trial=1;trial<=trials;trial++)for(const c of cases){
 const sources=c.sources.filter(s=>!instructionLike(s.text));let vectors,query;let retrievalMode=version==='v1'?'BM25':'BM25 + local concept vectors + RRF';
 if(live&&version==='v2'&&sources.length){const v=await journalVectors('evaluation:fictional:'+c.id,c.question,sources);vectors=v.vectors;query=v.query;retrievalMode='BM25 + OpenAI embeddings + RRF';}
 const ranked=version==='v1'?lexicalRanking(c.question,sources):hybridRanking(c.question,sources,vectors,query);const selected=ranked.slice(0,6).map(r=>r.source);const top3=ranked.slice(0,3).map(r=>r.source.id);const recall=c.relevant.length?c.relevant.filter(id=>top3.includes(id)).length/c.relevant.length:null;
 const start=Date.now();const run=await answerFromSources(c.question,selected,{demo:!live,maxAttempts:version==='v1'?1:2});const valid=checkClaims(run.draft.claims,selected).ok;const quoted=run.draft.claims.length?valid:null;
 rows.push({caseId:c.id,category:c.category,version,trial,expected:c.expected,status:run.status,recallAt3:recall,citationQuoteValidity:quoted,statusCorrect:run.status===c.expected,hardRequirementsPassed:valid&&run.status===c.expected,taskSuccess:valid&&run.status===c.expected&&(recall===null||recall===1),retrievedIds:top3,claimCount:run.draft.claims.length,attempts:run.attempts,durationMs:Date.now()-start,retrievalMode,checks:run.checks});
}
const mean=(values:(number|boolean|null)[])=>{const present=values.filter(x=>x!==null) as (number|boolean)[];return present.length?present.reduce<number>((n,x)=>n+Number(x),0)/present.length:null;};
const summary=['v1','v2'].map(version=>{const r=rows.filter(r=>r.version===version);return {version,runs:r.length,recallAt3:mean(r.map(r=>r.recallAt3)),citationQuoteValidity:mean(r.map(r=>r.citationQuoteValidity)),correctOutcomeRate:mean(r.map(r=>r.statusCorrect)),hardRequirementsPassed:mean(r.map(r=>r.hardRequirementsPassed)),taskSuccessRate:mean(r.map(r=>r.taskSuccess)),modelQualityScore:null};});
const report={generatedAt:new Date().toISOString(),mode:live?'live model-assisted fixture evaluation':'offline deterministic fixture evaluation',trials,caseCount:cases.length,summary,limitations:live?['Uses fictional source records; Google OAuth, calendar fetching and image recognition are tested separately.','Model-assisted support checking is not independent human ground truth.','Live fixture runs exercise retrieval, drafting and bounded verification; production reranking is not included in this fixture benchmark.']:['Offline answers are extractive templates, not live LLM generations.','Local concept vectors approximate related meanings; these are not learned OpenAI embeddings.','Citation/quote validity measures references and exact quotations, not semantic truth.','Model quality and human ratings have not been measured.','This is a small curated fixture set; no held-out or real-user evaluation has been run.','Privacy, date filtering and source ownership are covered by application tests, not retrieval recall.'],rows};
const dir=path.resolve('evals/reports');mkdirSync(dir,{recursive:true});writeFileSync(path.join(dir,'latest.json'),JSON.stringify(report,null,2));
const pct=(n:number|null)=>n===null?'Not measured':(100*n).toFixed(1)+'%';
let md=`# Retroscope evidence benchmark\n\nMode: ${report.mode}. ${cases.length} cases × ${trials} trials × 2 versions.\n\n| Version | Recall@3 | Citation/quote validity | Correct outcome | Task success |\n|---|---:|---:|---:|---:|\n`;
for(const s of summary)md+=`| ${s.version} | ${pct(s.recallAt3)} | ${pct(s.citationQuoteValidity)} | ${pct(s.correctOutcomeRate)} | ${pct(s.taskSuccessRate)} |\n`;
md+='\n## What these results establish\n\n'+report.limitations.map(s=>'- '+s).join('\n')+'\n\n## Regression cases\n\n'+rows.filter(r=>!r.taskSuccess).map(r=>`- ${r.version}, trial ${r.trial}, ${r.caseId}: ${r.status}, Recall@3 ${r.recallAt3}`).join('\n')+'\n';writeFileSync(path.join(dir,'latest.md'),md);const publicDir=path.resolve('public/evaluation');mkdirSync(publicDir,{recursive:true});writeFileSync(path.join(publicDir,'report.json'),JSON.stringify(report,null,2));writeFileSync(path.join(publicDir,'report.md'),md);process.stdout.write(md+'\n');

}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
