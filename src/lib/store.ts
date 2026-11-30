import type { JournalAnswer } from './journal/types';
import type { MonthlyRecap } from './recap-types';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
export type Proposal = { id:string; title:string; start:string; end:string; timezone:string; status:'pending'|'approved'|'done'|'declined'; eventId?:string; feedback?:string };
export type State = { intentions:string[]; photos:{id:string;url:string;caption:string;description?:string}[]; reflections:{id:string;period:string;text:string;source:string;kind?:'daily'|'monthly'|'yearly';note?:string}[]; proposals:Proposal[]; messages:{role:'user'|'assistant';content:string;period?:string;view?:string}[]; events:{id:string;summary:string;start:string;end:string}[]; tokens?:{access_token:string;refresh_token?:string;expires_at:number}; oauthState?:string; reviewDay:number; due?:boolean; trace:string[]; revision?:number;recaps?:MonthlyRecap[];journalAnswers?:JournalAnswer[] };
const dir=process.env.RETROSCOPE_DATA_DIR||'./data'; mkdirSync(dir,{recursive:true,mode:0o700});
export const db=new DatabaseSync(path.join(dir,'retroscope.sqlite')); chmodSync(path.join(dir,'retroscope.sqlite'),0o600);
db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
db.exec('BEGIN IMMEDIATE');
try {
 db.exec('CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, body TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0)');
 if(!(db.prepare('PRAGMA table_info(sessions)').all() as {name:string}[]).some(c=>c.name==='revision'))db.exec('ALTER TABLE sessions ADD COLUMN revision INTEGER NOT NULL DEFAULT 0');
 db.exec('COMMIT');
} catch(error) { db.exec('ROLLBACK'); throw error; }
const runtimeState=globalThis as typeof globalThis & {retroscopeStateLocks?:Set<string>};
export const stateLocks=runtimeState.retroscopeStateLocks??=new Set<string>();
export const demoPhotos=[{id:'coast',url:'/memories/forest.jpg',caption:'A slower Sunday · Nov 8'},{id:'studio',url:'/memories/creative.jpg',caption:'A little room to create · Nov 14'},{id:'sea',url:'/memories/coast.jpg',caption:'Out by the water · Nov 21'}];
export function initial(demo:boolean):State {return {intentions:demo?['Make room for creativity','Spend more time outside']:[],photos:demo?demoPhotos:[],reflections:demo?[{id:'oct',period:'2026-10',source:'sample',text:'October held a few small beginnings. You told us that the Saturday sketch session felt restorative, and wanted to make room for another. Your calendar included one creative session and two outdoor plans. Those are plans, rather than a record of attendance.'}]:[],proposals:demo?[{id:'previous',title:'An hour with the sketchbook',start:'2026-11-14T10:00:00-08:00',end:'2026-11-14T11:00:00-08:00',timezone:'America/Los_Angeles',status:'done',eventId:'demo-previous'}]:[],messages:[],events:demo?[{id:'e1',summary:'Sketchbook morning',start:'2026-11-07T10:00:00-08:00',end:'2026-11-07T11:00:00-08:00'},{id:'e2',summary:'An hour with the sketchbook',start:'2026-11-14T10:00:00-08:00',end:'2026-11-14T11:00:00-08:00'},{id:'e3',summary:'Coastal walk',start:'2026-11-21T09:00:00-08:00',end:'2026-11-21T10:30:00-08:00'}]:[],reviewDay:1,trace:[]};}
export function read(id:string,demo:boolean):State {const row=db.prepare('SELECT body,revision FROM sessions WHERE id=?').get(id) as {body:string;revision:number}|undefined;if(row){const s:State={...JSON.parse(row.body),revision:row.revision};if(demo)for(const p of s.photos){const original=demoPhotos.find(d=>d.id===p.id);if(original&&p.url.startsWith('https://images.unsplash.com/'))p.url=original.url;}return s;}const s=initial(demo);save(id,s);return s;}
export function save(id:string,s:State){const result=db.prepare('INSERT INTO sessions (id,body,revision) VALUES (?,?,1) ON CONFLICT(id) DO UPDATE SET body=excluded.body,revision=sessions.revision+1 RETURNING revision').get(id,JSON.stringify(s)) as {revision:number};s.revision=result.revision;}
export const uid=()=>randomUUID();
export function markDue(){const rows=db.prepare('SELECT id,body FROM sessions').all() as {id:string;body:string}[]; let count=0;for(const r of rows){const s:State=JSON.parse(r.body);if(new Date().getUTCDate()===s.reviewDay){s.due=true;save(r.id,s);count++;}}return count;}
