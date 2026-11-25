import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const base=process.env.TEST_URL||'http://localhost:3000';
class Client {
 cookies=new Map<string,string>();
 async request(path:string,body?:unknown){const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{Cookie:[...this.cookies].map(([k,v])=>`${k}=${v}`).join('; '),...(body===undefined?{}:{Origin:base,'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});for(const header of r.headers.getSetCookie()){const [pair]=header.split(';');const index=pair.indexOf('=');const key=pair.slice(0,index),value=pair.slice(index+1);if(!value||/Max-Age=0/i.test(header))this.cookies.delete(key);else this.cookies.set(key,value);}return {status:r.status,body:await r.json(),cache:r.headers.get('cache-control')};}
 async state(){const r=await this.request('/api/state?mode=live');assert.equal(r.status,200);return r.body;}
 async edit(path:string,body:Record<string,unknown>,state:any){return this.request(`/api/${path}?mode=live`,{...body,accountId:state.account?.id,revision:state.revision});}
 clone(){const other=new Client();other.cookies=new Map(this.cookies);return other;}
}

test('accounts share one journal across sessions, isolate users, reject stale writes, and support recovery',async()=>{
 const a=new Client(),b=new Client(),other=new Client();
 await a.state();const anonymous=a.clone();
 await a.request('/api/daily-note?mode=live',{period:'2026-11-24',note:'My guest journal should follow my account.',timezone:'America/Los_Angeles'});
 const email=`sync-${randomUUID()}@example.test`,password='a private notebook password 42!';
 let result=await a.request('/api/account/register',{name:'Sync reviewer',email,password,importGuest:true});
 assert.equal(result.status,200);const recovery=result.body.recoveryCode;assert.ok(recovery);assert.equal(result.body.account.password_hash,undefined);
 let sa=await a.state();assert.equal(sa.account.email,email);assert.equal(sa.reflections.length,1);assert.match(sa.reflections[0].note,/guest journal/);assert.equal(sa.photos.length,0);assert.equal(sa.tokens,undefined);
 const movedGuest=await anonymous.state();assert.equal(movedGuest.reflections.length,0);
 const demo=await a.request('/api/state?mode=demo');assert.equal(demo.body.photos.length,3);assert.equal(demo.body.reflections.some((r:any)=>r.note?.includes('guest journal')),false);
 await b.state();result=await b.request('/api/account/login',{email:email.toUpperCase(),password});assert.equal(result.status,200);
 let sb=await b.state();assert.equal(sb.account.id,sa.account.id);assert.equal(sb.reflections[0].note,sa.reflections[0].note);
 result=await a.edit('intentions',{intentions:['An intention shared between devices']},sa);assert.equal(result.status,200);sa=result.body;
 result=await b.edit('intentions',{intentions:['Stale content must not replace the journal']},sb);assert.equal(result.status,409);
 sb=await b.state();assert.deepEqual(sb.intentions,sa.intentions);
 const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=';
 result=await a.edit('photos',{photos:[{url:pixel,caption:'Selected on device A'}]},sa);assert.equal(result.status,200);sa=result.body;
 sb=await b.state();assert.equal(sb.photos[0].caption,'Selected on device A');
 result=await b.edit('daily-note',{period:'2026-11-23',note:'Written from a second device.',timezone:'America/Los_Angeles'},sb);assert.equal(result.status,200);
 sa=await a.state();assert.equal(sa.reflections.length,2);assert.ok(sa.reflections.some((r:any)=>r.note==='Written from a second device.'));
 await other.state();result=await other.request('/api/account/register',{name:'Another reviewer',email:`other-${randomUUID()}@example.test`,password,importGuest:false});assert.equal(result.status,200);
 const sc=await other.state();assert.notEqual(sc.account.id,sa.account.id);assert.equal(sc.reflections.length,0);assert.equal(sc.photos.length,0);
 result=await other.request('/api/intentions?mode=live',{accountId:sa.account.id,revision:sa.revision,intentions:['Unauthorized']});assert.equal(result.status,401);
 const forged=new Client();forged.cookies.set('retroscope-account','a'.repeat(43));assert.equal((await forged.state()).account,null);
 const revoked=b.clone();result=await b.request('/api/account/logout',{});assert.equal(result.status,200);assert.equal((await revoked.state()).account,null);assert.equal((await a.state()).account.id,sa.account.id);
 const beforeRecovery=a.clone();const reset=new Client();await reset.state();result=await reset.request('/api/account/recover',{email,code:recovery,password:'a changed private notebook password 99!'});assert.equal(result.status,200);assert.notEqual(result.body.recoveryCode,recovery);
 assert.equal((await beforeRecovery.state()).account,null);assert.equal((await reset.state()).reflections.length,2);
 const oldCodeClient=new Client();result=await oldCodeClient.request('/api/account/recover',{email,code:recovery,password:'another valid recovery password'});assert.equal(result.status,401);
 const oldPasswordClient=new Client();result=await oldPasswordClient.request('/api/account/login',{email,password});assert.equal(result.status,401);
 const guestDevice=new Client();await guestDevice.state();await guestDevice.request('/api/daily-note?mode=live',{period:'2026-11-24',note:'Keep this separate guest entry.',timezone:'America/Los_Angeles'});const guestOnly=guestDevice.clone();
 result=await guestDevice.request('/api/account/login',{email,password:'a changed private notebook password 99!'});assert.equal(result.status,200);
 const info=await guestDevice.state();assert.equal(info.guestJournalAvailable,true);assert.equal(info.canImportGuest,false);
 result=await guestDevice.request('/api/account/import-guest',{});assert.equal(result.status,409);assert.equal((await guestOnly.state()).reflections[0].note,'Keep this separate guest entry.');assert.equal((await guestDevice.state()).reflections.length,2);
 const signedOut=guestDevice.clone();await guestDevice.request('/api/account/logout',{});result=await signedOut.edit('intentions',{intentions:['Should never write to guest after expiry']},info);assert.equal(result.status,401);
 result=await (new Client()).request('/api/account/register',{name:'Short password',email:`short-${randomUUID()}@example.test`,password:'short'});assert.equal(result.status,400);
 const csrf=await fetch(base+'/api/account/login',{method:'POST',headers:{Origin:'https://wrong.example','Content-Type':'application/json'},body:JSON.stringify({email,password})});assert.equal(csrf.status,403);
 assert.equal((await reset.request('/api/state?mode=live')).cache,'no-store');
});

test('repeated incorrect sign-in attempts are throttled',async()=>{
 const client=new Client();const email=`missing-${randomUUID()}@example.test`;
 for(let i=0;i<6;i++){const r=await client.request('/api/account/login',{email,password:'definitely not a real password'});assert.equal(r.status,401);}
 const limited=await client.request('/api/account/login',{email,password:'definitely not a real password'});assert.equal(limited.status,429);
});
