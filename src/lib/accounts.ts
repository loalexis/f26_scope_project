import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { db, initial, uid, type State } from './store';

export type Account = {id:string;email:string;name:string};
type UserRow = Account & {password_hash:string;recovery_hash:string};
export const accountCookie='retroscope-account';
export const sessionAge=60*60*24*30;
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
const recoveryDigest=(value:string)=>digest(value.replaceAll('-','').toLowerCase());
const options={N:32768,r:8,p:1,maxmem:64*1024*1024};
function derive(password:string,salt:string){return new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,options,(err,key)=>err?reject(err):resolve(key)));}
function recoveryCode(){return randomBytes(24).toString('hex').match(/.{8}/g)!.join('-');}
export class AccountError extends Error { constructor(message:string,public status=400){super(message);} }

db.exec(`CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,
  password_hash TEXT NOT NULL,recovery_hash TEXT NOT NULL,created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS account_sessions (
  token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS account_sessions_user ON account_sessions(user_id);
CREATE TABLE IF NOT EXISTS auth_attempts (key TEXT PRIMARY KEY,count INTEGER NOT NULL,window_start INTEGER NOT NULL);`);

export function appOrigin(){return process.env.APP_URL||'http://localhost:3000';}
export function requireSafeAccountOrigin(){const u=new URL(appOrigin());if(u.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw new AccountError('Accounts require HTTPS at your hosted Retroscope address.',503);}
export function emailValue(value:unknown){if(typeof value!=='string'||value.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(value.trim()))throw new AccountError('Enter a valid email address.');return value.trim().toLowerCase();}
export function passwordValue(value:unknown){if(typeof value!=='string'||value.length<12||value.length>128)throw new AccountError('Use a password between 12 and 128 characters.');return value;}
function limited(key:string,limit:number,windowMs:number){const now=Date.now();db.prepare('DELETE FROM auth_attempts WHERE window_start<?').run(now-86400000);const row=db.prepare('SELECT count,window_start FROM auth_attempts WHERE key=?').get(key) as {count:number;window_start:number}|undefined;if(row&&now-row.window_start<windowMs){if(row.count>=limit)throw new AccountError('Too many attempts. Please try again in 15 minutes.',429);db.prepare('UPDATE auth_attempts SET count=count+1 WHERE key=?').run(key);}else db.prepare('INSERT INTO auth_attempts VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=1,window_start=excluded.window_start').run(key,now);}
export function accountForToken(token:string|undefined):Account|null {if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;const row=db.prepare('SELECT a.id,a.email,a.name FROM accounts a JOIN account_sessions s ON a.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').get(digest(token),Date.now()) as Account|undefined;return row||null;}
export function revokeSession(token:string|undefined){if(token)db.prepare('DELETE FROM account_sessions WHERE token_hash=?').run(digest(token));}
export function createSession(userId:string){const now=Date.now();db.prepare('DELETE FROM account_sessions WHERE expires_at<=?').run(now);const token=randomBytes(32).toString('base64url');db.prepare('INSERT INTO account_sessions VALUES (?,?,?,?)').run(digest(token),userId,now+sessionAge*1000,now);return token;}
export async function registerAccount(email:string,password:string,name:string){limited('register:global',30,900000);limited('register:'+digest(email),5,900000);if(!name.trim()||name.trim().length>60)throw new AccountError('Use a name of up to 60 characters.');const salt=randomBytes(16).toString('hex');const hash=await derive(password,salt);const recovery=recoveryCode();const id=uid();try{db.prepare('INSERT INTO accounts VALUES (?,?,?,?,?,?)').run(id,email,name.trim(),`scrypt1:${salt}:${hash.toString('hex')}`,recoveryDigest(recovery),Date.now());}catch(e){if(String(e).includes('UNIQUE'))throw new AccountError('An account could not be created with these details. Try signing in if you already have one.');throw e;}return {account:{id,email,name:name.trim()},recovery};}
export async function signIn(email:string,password:string){const key='login:'+digest(email);limited(key,6,900000);const row=db.prepare('SELECT * FROM accounts WHERE email=?').get(email) as UserRow|undefined;const [,salt,stored]=(row?.password_hash||`scrypt1:${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');const actual=await derive(password,salt);const expected=Buffer.from(stored,'hex');if(!row||expected.length!==actual.length||!timingSafeEqual(actual,expected))throw new AccountError('The email or password is incorrect.',401);db.prepare('DELETE FROM auth_attempts WHERE key=?').run(key);return {id:row.id,email:row.email,name:row.name};}
export async function recoverAccount(email:string,code:unknown,password:string){limited('recover:'+digest(email),6,900000);const row=db.prepare('SELECT * FROM accounts WHERE email=?').get(email) as UserRow|undefined;const input=typeof code==='string'&&code.length<100?recoveryDigest(code):digest('invalid');const expected=row?.recovery_hash||digest('missing');if(!timingSafeEqual(Buffer.from(input,'hex'),Buffer.from(expected,'hex'))||!row)throw new AccountError('The email or recovery code is incorrect.',401);const salt=randomBytes(16).toString('hex');const hash=await derive(password,salt);const recovery=recoveryCode();db.exec('BEGIN IMMEDIATE');try{const result=db.prepare('UPDATE accounts SET password_hash=?,recovery_hash=? WHERE id=? AND recovery_hash=?').run(`scrypt1:${salt}:${hash.toString('hex')}`,recoveryDigest(recovery),row.id,row.recovery_hash);if(!result.changes)throw new AccountError('This recovery code has already been used.',401);db.prepare('DELETE FROM account_sessions WHERE user_id=?').run(row.id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return {account:{id:row.id,email:row.email,name:row.name},recovery};}
export const accountOwner=(account:Account)=>'account:'+account.id;
function storedJournal(id:string):State|undefined{const row=db.prepare('SELECT body FROM sessions WHERE id=?').get(id) as {body:string}|undefined;return row?JSON.parse(row.body):undefined;}
function meaningful(s:State|undefined){return !!s&&(!!s.intentions.length||!!s.photos.length||!!s.reflections.length||!!s.proposals.length||!!s.messages.length||!!s.tokens||!!s.recaps?.length||!!s.journalAnswers?.length||s.reviewDay!==1);}
export function importStatus(guest:string,account:Account|null){return {guestJournalAvailable:meaningful(storedJournal(guest+':live')),canImportGuest:!!account&&!meaningful(storedJournal(accountOwner(account)+':live'))};}
export function importGuestJournal(guest:string,account:Account){const source=guest+':live',target=accountOwner(account)+':live';db.exec('BEGIN IMMEDIATE');try{const s=storedJournal(source);if(!meaningful(s))throw new AccountError('There is no personal guest journal to move. Demo data is never imported.');if(meaningful(storedJournal(target)))throw new AccountError('Your account already has a journal. The guest journal has been kept on this device; importing would replace account entries, so nothing was moved.',409);delete s!.oauthState;delete s!.revision;db.prepare('INSERT INTO sessions (id,body,revision) VALUES (?,?,1) ON CONFLICT(id) DO UPDATE SET body=excluded.body,revision=sessions.revision+1').run(target,JSON.stringify(s||initial(false)));db.prepare('DELETE FROM sessions WHERE id=?').run(source);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
