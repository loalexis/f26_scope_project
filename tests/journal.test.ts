import {test} from 'node:test';
import assert from 'node:assert/strict';
import {journalCorpus,inScope} from '../src/lib/journal/corpus';
import {lexicalRanking,hybridRanking} from '../src/lib/journal/retrieval';
import {checkClaims,extractiveDraft,validateAnswer} from '../src/lib/journal/evidence';
import {answerFromSources} from '../src/lib/journal/answer';
import {initial,uid,db} from '../src/lib/store';
import {journalVectors,pruneVectors} from '../src/lib/journal/embeddings';
import {buildMonthlyRecap} from '../src/lib/recap';
import type {EvidenceSource} from '../src/lib/journal/types';
const note:EvidenceSource={id:'note:draw',kind:'user_report',title:'Daily note',text:'I picked up my sketchbook after dinner. Drawing helped me relax.',date:'2026-11-14'};
const plan:EvidenceSource={id:'event:yoga',kind:'calendar_plan',title:'Yoga class',text:'Yoga class',date:'2026-11-21'};
test('journal records distinguish self-report, AI context, plans and undated photos; scope filters before retrieval',()=>{
 const s=initial(false);s.reflections=[{id:'own',period:'2026-11-14',kind:'daily',text:'AI reflection',note:'My actual words.',source:'live AI'},{id:'ai',period:'2026-10',text:'An AI interpretation.',source:'live AI'}];s.photos=[{id:'p',url:'data:image/png;base64,AAAA',caption:'A caption'}];
 const records=journalCorpus(s,[{id:'e',summary:'A plan',start:'2026-11-20',end:'2026-11-21'}],true);assert.equal(records.find(s=>s.id==='note:own')?.kind,'user_report');assert.equal(records.find(s=>s.id==='note:ai')?.kind,'ai_summary');assert.equal(records.find(s=>s.id==='photo:p')?.kind,'photo_caption');assert.equal(inScope(records.find(s=>s.id==='photo:p')!,'2026-11-01','2026-11-30',false),false);assert.equal(inScope(records.find(s=>s.id==='note:ai')!,'2026-11-01','2026-11-30',true),false);assert.equal(journalCorpus(s,[],false).some(s=>s.id==='photo:p'),false);
});
test('hybrid retrieval finds related meanings while preserving exact terms and stable source IDs',()=>{assert.equal(lexicalRanking('creativity',[note]).length,0);assert.equal(hybridRanking('creativity',[note])[0].source.id,note.id);const api={...note,id:'note:api',text:'I built a FastAPI service.'};assert.equal(hybridRanking('FastAPI',[note,api])[0].source.id,'note:api');});
test('grounding gates reject invented references, fake quotes, unsupported numbers and attendance from plans',()=>{
 const good=extractiveDraft([note]);assert.equal(checkClaims(good.claims,[note]).ok,true);assert.throws(()=>validateAnswer({...good,claims:[{...good.claims[0],citations:[{sourceId:'note:someone-else',quote:'My actual words.'}]}]},[note]),/unauthorized/);
 assert.equal(checkClaims([{id:'x',kind:'user_report',text:'Your note says this.',citations:[{sourceId:note.id,quote:'A fabricated quote'}]}],[note]).ok,false);
 assert.equal(checkClaims([{id:'x',kind:'theme',text:'You completed 7 workouts.',citations:[{sourceId:plan.id,quote:plan.text}]}],[plan]).ok,false);
 const dated={...plan,text:'Yoga class in 2019'};assert.equal(checkClaims([{id:'x',kind:'calendar_plan',text:'Your calendar has 9 workout plans.',citations:[{sourceId:dated.id,quote:dated.text}]}],[dated]).ok,false);
 assert.equal(checkClaims([{id:'x',kind:'calendar_plan',text:'You attended yoga.',citations:[{sourceId:plan.id,quote:plan.text}]}],[plan]).ok,false);
});
test('a matching quote is not enough: the independent checker can require revision and enforce an honest halt',async()=>{
 const s:EvidenceSource={...note,text:'I skipped yoga because the class was cancelled.'};let attempts=0,verifiedOriginal=false;
 const run=await answerFromSources('What did I write about yoga?',[s],{demo:false,generate:async feedback=>{attempts++;if(attempts===1)return {claims:[{id:'x',kind:'user_report',text:'You attended yoga.',citations:[{sourceId:s.id,quote:s.text}]}],insufficient:false,followUp:'What do you remember?'};assert.ok(feedback[0].includes('contradicts'));return extractiveDraft([s]);},verify:async(claims,sources)=>{verifiedOriginal=sources[0].text===s.text;return {ok:!claims[0].text.includes('attended'),mode:'model-assisted',errors:claims[0].text.includes('attended')?['The original entry contradicts attendance.']:[]};}});
 assert.equal(run.status,'COMPLETED');assert.equal(run.attempts,2);assert.ok(verifiedOriginal);assert.match(run.draft.claims[0].text,/skipped/);
 const halted=await answerFromSources('What did I write?',[s],{demo:false,generate:async()=>extractiveDraft([s]),verify:async()=>({ok:false,mode:'model-assisted',errors:['Unsupported interpretation.']})});assert.equal(halted.status,'HALTED_MAX_ATTEMPTS');assert.equal(halted.draft.claims.length,0);
 const empty=await answerFromSources('How many workouts did I complete?',[plan],{demo:false,generate:async()=>{throw Error('Should not call the model');}});assert.equal(empty.status,'HALTED_NO_EVIDENCE');assert.equal(empty.attempts,0);
});
test('embedding cache separates owners, invalidates edits and prunes deleted sources without external requests',async()=>{
 const original=globalThis.fetch;const owner='test-vectors:'+uid(),other='test-vectors:'+uid();let embedded=0;
 globalThis.fetch=async(_url,init)=>{const input=JSON.parse(String(init?.body)).input as string[];embedded+=input.length;return new Response(JSON.stringify({data:input.map((s,index)=>({index,embedding:[s.length,1]}))}),{status:200});};
 try{await journalVectors(owner,'drawing',[note]);assert.equal(embedded,2);await journalVectors(owner,'drawing',[note]);assert.equal(embedded,3);await journalVectors(other,'drawing',[note]);assert.equal(embedded,5);await journalVectors(owner,'drawing',[{...note,text:'Changed note text'}]);assert.equal(embedded,7);pruneVectors(owner,new Set());assert.equal((db.prepare('SELECT count(*) AS n FROM journal_vectors WHERE owner=?').get(owner) as any).n,0);}finally{globalThis.fetch=original;db.prepare('DELETE FROM journal_vectors WHERE owner=? OR owner=?').run(owner,other);}
});
test('recap keeps one result per tool call, rejects unsupported prose, and saves only a checked revision',async()=>{
 const original=globalThis.fetch,key=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='test-key';let drafts=0,checks=0,matched=false;
 const s=initial(false);s.photos=[{id:'p',caption:'A picture',description:'A pen rests on paper.',url:'data:image/png;base64,AAAA'}];
 const candidate=(body:string)=>({title:'A few details.',intro:'A moment to revisit.',chapters:[{title:'A pen and paper.',body,photoIds:['p'],sourceIds:['photo:p'],citations:[{sourceId:'photo:p',quote:'A pen rests on paper.'}]}],question:'What would you like to remember?',closing:'There is space for your own interpretation.'});
 globalThis.fetch=async(_url,init)=>{const b=JSON.parse(String(init?.body));let message:any;
  if(b.response_format?.json_schema.name==='grounding_checks'){checks++;const input=JSON.parse(b.messages[1].content);message={role:'assistant',content:JSON.stringify({checks:input.claims.map((c:any)=>({id:c.id,supported:checks>1||c.id!=='chapter-0',reason:checks>1?'Supported.':'The interpretation is not established by this photo.'}))})};}
  else {drafts++;if(drafts===2){const calls=b.messages.find((m:any)=>m.tool_calls)?.tool_calls;const replies=b.messages.filter((m:any)=>m.role==='tool');matched=calls.every((c:any)=>replies.some((r:any)=>r.tool_call_id===c.id));}message={role:'assistant',content:null,tool_calls:drafts===1?[{id:'read',type:'function',function:{name:'read_recap_sources',arguments:'{}'}},{id:'vision',type:'function',function:{name:'review_recap_photos',arguments:'{}'}},{id:'submit1',type:'function',function:{name:'submit_recap',arguments:JSON.stringify(candidate('Making art has transformed your life.'))}}]:[{id:'submit2',type:'function',function:{name:'submit_recap',arguments:JSON.stringify(candidate('A pen rests on paper in the selected photo.'))}}]};}
  return new Response(JSON.stringify({choices:[{message}]}),{status:200});};
 try{const recap=await buildMonthlyRecap(s,false,'2026-11','UTC',['p'],true);assert.ok(matched);assert.equal(checks,2);assert.match(recap.chapters[0].body,/pen rests/);assert.ok(recap.validation?.checks.some(c=>!c.ok));assert.ok(recap.validation?.checks.at(-1)?.ok);}finally{globalThis.fetch=original;if(key===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=key;}
});
const base=process.env.TEST_URL||'http://localhost:3000';
test('Ask my journal API persists grounded answers, abstains honestly, and stays isolated by browser and mode',async()=>{
 const session=async()=>{const r=await fetch(base+'/api/state?mode=demo');return r.headers.get('set-cookie')!.split(';')[0];};const a=await session(),b=await session();
 const call=async(cookie:string,path:string,body:object,mode='demo')=>{const r=await fetch(base+'/api/'+path+'?mode='+mode,{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
 await call(b,'daily-note',{period:'2026-11-10',note:'A private cello rehearsal only in the other journal.',timezone:'UTC'});
 let r=await call(a,'ask-journal',{question:'Where did creativity show up?',from:'2026-11-01',to:'2026-11-30',timezone:'UTC'});assert.equal(r.status,200);assert.equal(r.data.journalAnswers.at(-1).status,'COMPLETED');assert.equal(r.data.events.length,3);assert.equal(r.data.proposals.length,1);assert.equal(r.data.messages.length,0);
 r=await call(a,'ask-journal',{question:'How many workouts did I complete?',from:'2026-11-01',to:'2026-11-30',timezone:'UTC'});assert.equal(r.data.journalAnswers.at(-1).status,'HALTED_NO_EVIDENCE');assert.equal(r.data.journalAnswers.at(-1).claims.length,0);
 r=await call(a,'ask-journal',{question:'What did I write about cello?',timezone:'UTC'});assert.equal(r.data.journalAnswers.at(-1).status,'HALTED_NO_EVIDENCE');assert.equal(JSON.stringify(r.data).includes('other journal'),false);
 r=await call(a,'ask-journal',{question:'Where did creativity show up?',timezone:'UTC'},'live');assert.equal(r.status,200);assert.equal(r.data.journalAnswers.at(-1).status,'HALTED_NO_EVIDENCE');assert.equal(r.data.photos.length,0);
 r=await call(a,'ask-journal',{question:'Find notes',from:'2026-02-30',to:'2026-11-30',timezone:'UTC'});assert.equal(r.status,400);
});
