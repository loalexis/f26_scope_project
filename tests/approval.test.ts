import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execute,validateProposal } from '../src/lib/calendar';
import type { State,Proposal } from '../src/lib/store';
function fixture(){const start=new Date(Date.now()+86400000).toISOString();const p:Proposal={id:'01234567-89ab-cdef-0123-456789abcdef',title:'Creative hour',start,end:new Date(Date.parse(start)+3600000).toISOString(),timezone:'America/Los_Angeles',status:'pending'};const s:State={intentions:[],photos:[],reflections:[],proposals:[p],messages:[],events:[],reviewDay:1,trace:[]};return {s,p};}
test('the execution tool cannot bypass approval',async()=>{const {s,p}=fixture();await assert.rejects(execute(s,true,p),/approval/);assert.equal(s.events.length,0);});
test('approved demo writes stay local and retries cannot duplicate an event',async()=>{const {s,p}=fixture();p.status='approved';await execute(s,true,p);await execute(s,true,p);assert.equal(s.events.length,1);assert.equal(p.status,'done');assert.equal(s.events[0].summary,p.title);});
test('event validation rejects missing offsets, invalid zones and past proposals',()=>{const {p}=fixture();assert.throws(()=>validateProposal({...p,start:'2026-11-30T10:00:00'}),/offset/);assert.throws(()=>validateProposal({...p,timezone:'Invalid/Zone'}));assert.throws(()=>validateProposal({...p,start:'2020-01-01T10:00:00Z',end:'2020-01-01T11:00:00Z'}),/future/);});
