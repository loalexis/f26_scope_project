import {test} from 'node:test';
import assert from 'node:assert/strict';
import {socialAction,socialHome,seedSocialDemo} from '../src/lib/social';
import {uid,read,save} from '../src/lib/store';
const base=process.env.TEST_URL||'http://localhost:3000';
test('friendship approval gates shared posts; private journals and emails never enter profiles',()=>{
 const space='test-social:'+uid(),journal='test-journal:'+uid();const a='a',b='b',c='c';
 const act=(me:string,action:string,body:object={})=>socialAction(space,me,action,body,journal,true) as any;
 for(const id of [a,b,c])act(id,'profile',{handle:'person_'+id,name:'Person '+id,bio:'A public bio',discoverable:id!==c});
 const state=read(journal,true);state.intentions=['A PRIVATE intention'];state.messages=[{role:'user',content:'PRIVATE journal text'}];save(journal,state);
 const results=act(a,'search',{q:'person'}).results;assert.equal(results.length,1);assert.equal(results[0].id,b);assert.equal(JSON.stringify(results).includes('email'),false);
 assert.throws(()=>act(a,'publish',{kind:'progress',period:'2026-11',text:'A shared small step',sticker:'cheering'}),/confirm/);
 act(b,'publish',{kind:'progress',period:'2026-11',text:'A shared small step',sticker:'cheering',confirmed:true});
 assert.equal(act(a,'view',{id:b}).posts.length,0);assert.equal(socialHome(space,a).feed.length,0);
 act(a,'request',{id:b});assert.equal(socialHome(space,b).incoming.length,1);assert.throws(()=>act(a,'accept',{id:b}),/no longer/);
 assert.equal(act(a,'view',{id:b}).posts.length,0);act(b,'accept',{id:a});assert.equal(act(a,'view',{id:b}).posts.length,1);
 const post=socialHome(space,a).feed[0];act(a,'react',{id:post.id,sticker:'rest'});act(a,'react',{id:post.id,sticker:'rest'});assert.equal(socialHome(space,b).feed[0].reactions.rest,1);
 assert.throws(()=>act(c,'react',{id:post.id,sticker:'cheering'}),/no longer/);
 assert.throws(()=>act(a,'publish',{kind:'moments',period:'2026-11',text:'A shared month',sticker:'little-steps',confirmed:true,moments:[{id:'foreign',caption:'x'},{id:'studio',caption:'y'},{id:'sea',caption:'z'}]}),/no longer/);
 act(a,'publish',{kind:'moments',period:'2026-11',text:'The moments I chose',sticker:'little-steps',confirmed:true,moments:state.photos.map((p,i)=>({id:p.id,caption:'Shared caption '+i}))});
 const shared=socialHome(space,b).feed.find(p=>p.owner===a)!;assert.equal(shared.photos.length,3);assert.ok(shared.photos.every(p=>p.caption.startsWith('Shared caption')));assert.equal(JSON.stringify(shared).includes('PRIVATE'),false);assert.equal(JSON.stringify(shared).includes('email'),false);
 act(b,'delete-post',{id:shared.id});assert.ok(socialHome(space,a).feed.some(p=>p.id===shared.id));
 act(a,'remove',{id:b});assert.equal(act(b,'view',{id:a}).posts.length,0);assert.equal(socialHome(space,b).feed.some(p=>p.owner===a),false);assert.throws(()=>act(b,'react',{id:shared.id,sticker:'rest'}),/no longer/);
 act(a,'delete-post',{id:shared.id});assert.equal(socialHome(space,a).feed.length,0);
});
test('demo circles stay isolated, hidden profiles stay out of search, and duplicate usernames are rejected',()=>{
 const space='test-demo:'+uid();seedSocialDemo(space);const other='test-demo:'+uid();seedSocialDemo(other);assert.equal(socialHome(space,'demo-me',true).friends.length,1);const result=socialAction(space,'demo-me','search',{q:'jules'},'',true) as any;assert.equal(result.results.length,1);socialAction(space,'demo-me','accept',{id:'demo-jules'},'',true);assert.equal(socialHome(space,'demo-me',true).friends.length,2);assert.equal(socialHome(other,'demo-me',true).friends.length,1);
 assert.throws(()=>socialAction(space,'demo-me','profile',{handle:'robin_draws',name:'Me',bio:'',discoverable:true},'',true),/taken/);
 socialAction(space,'demo-robin','profile',{handle:'robin_draws',name:'Robin',bio:'',discoverable:false},'',true);assert.equal((socialAction(space,'demo-me','search',{q:'robin'},'',true) as any).results.length,0);assert.equal((socialAction(space,'demo-me','view',{id:'demo-robin'},'',true) as any).posts.length,2);
});
test('social API rejects signed-out personal access and cross-origin requests',async()=>{
 let r=await fetch(base+'/api/social/home?mode=live',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:'{}'});assert.equal(r.status,401);
 r=await fetch(base+'/api/social/home?mode=demo',{method:'POST',headers:{Origin:'https://wrong.example','Content-Type':'application/json'},body:'{}'});assert.equal(r.status,403);
 r=await fetch(base+'/api/social/home?mode=demo',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:'{}'});assert.equal(r.status,200);const d=await r.json();assert.equal(d.demo,true);assert.equal(d.feed.length,2);assert.equal(d.friends[0].handle,'robin_draws');
});
test('signed-in accounts search and accept friends across sessions with no journal exposure',async()=>{
 const {registerAccount,createSession,accountCookie}=await import('../src/lib/accounts');
 const suffix=uid().replaceAll('-','').slice(0,12);const first=await registerAccount('social-a-'+suffix+'@example.test','Moona-social-test-2026','Social test A');const second=await registerAccount('social-b-'+suffix+'@example.test','Moona-social-test-2026','Social test B');
 const api=(user:typeof first,token:string)=>async(action:string,b:object={})=>{const r=await fetch(base+'/api/social/'+action+'?mode=live',{method:'POST',headers:{Origin:base,Cookie:accountCookie+'='+token,'Content-Type':'application/json'},body:JSON.stringify({...b,accountId:user.account.id})});return {status:r.status,data:await r.json()};};
 const a=api(first,createSession(first.account.id)),b=api(second,createSession(second.account.id));
 assert.equal((await a('profile',{handle:'social_a_'+suffix,name:'A',bio:'A shared bio',discoverable:true})).status,200);
 assert.equal((await b('profile',{handle:'social_b_'+suffix,name:'B',bio:'Another bio',discoverable:true})).status,200);
 await b('publish',{kind:'progress',period:'2026-11',text:'I chose to share this update.',sticker:'cheering',confirmed:true});
 let result=await a('view',{id:second.account.id});assert.equal(result.data.posts.length,0);
 result=await a('search',{q:'social_b_'+suffix});assert.equal(result.data.results[0].id,second.account.id);assert.equal(JSON.stringify(result.data).includes(second.account.email),false);
 await a('request',{id:second.account.id});assert.equal((await a('view',{id:second.account.id})).data.posts.length,0);
 await b('accept',{id:first.account.id});assert.equal((await a('view',{id:second.account.id})).data.posts.length,1);
 await b('remove',{id:first.account.id});assert.equal((await a('view',{id:second.account.id})).data.posts.length,0);
 const {db}=await import('../src/lib/store');for(const id of [first.account.id,second.account.id]){db.prepare("DELETE FROM friend_posts WHERE space='live' AND owner=?").run(id);db.prepare("DELETE FROM friend_profiles WHERE space='live' AND id=?").run(id);}
});
