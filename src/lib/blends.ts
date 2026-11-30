import {db,uid,read} from './store';
import {AccountError} from './accounts';
import {blendThemes,type FriendProfile,type FriendBlend,type BlendContribution} from './social-types';
db.exec('CREATE TABLE IF NOT EXISTS friend_blends(space TEXT NOT NULL,id TEXT NOT NULL,creator TEXT NOT NULL,partner TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(space,id))');
type Row={id:string;creator:string;partner:string;body:string};
const linked=(space:string,a:string,b:string)=>!!db.prepare("SELECT 1 FROM friend_links WHERE space=? AND a=? AND b=? AND status='accepted'").get(space,...[a,b].sort());
function person(space:string,id:string){const p=db.prepare('SELECT id,handle,name,bio,discoverable,visibility FROM friend_profiles WHERE space=? AND id=?').get(space,id) as any;return p?{...p,discoverable:!!p.discoverable} as FriendProfile:null;}
function format(space:string,row:Row):FriendBlend{const body=JSON.parse(row.body);const values=Object.values(body.contributions) as BlendContribution[];return {...body,id:row.id,creator:row.creator,partner:row.partner,people:[person(space,row.creator),person(space,row.partner)].filter(Boolean),sharedThemes:values.length===2?values[0].themes.filter(t=>values[1].themes.includes(t)):[]};}
export function blendHome(space:string,me:string){const rows=db.prepare('SELECT * FROM friend_blends WHERE space=? AND (creator=? OR partner=?) ORDER BY created DESC LIMIT 30').all(space,me,me) as Row[];return rows.filter(r=>linked(space,r.creator,r.partner)).map(r=>format(space,r));}
export function blendAction(space:string,me:string,action:string,b:any,journalId:string,demo:boolean){
 if(action==='blend-create'){
  if(typeof b.partner!=='string'||!linked(space,me,b.partner)||!person(space,me))throw new AccountError('Choose an accepted friend for your blend.');
  if(typeof b.title!=='string'||!b.title.trim()||b.title.length>70||typeof b.period!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(b.period))throw new AccountError('Add a short blend title and a valid month.');
  const count=db.prepare('SELECT count(*) AS n FROM friend_blends WHERE space=? AND (creator=? OR partner=?)').get(space,me,me) as {n:number};if(count.n>=30)throw new AccountError('Your blend shelf is full. Leave an older blend to make room.');
  const duplicate=blendHome(space,me).find(r=>r.period===b.period&&[r.creator,r.partner].includes(b.partner));if(duplicate)throw new AccountError('You already have a blend with this friend for this month.');
  db.prepare('INSERT INTO friend_blends VALUES (?,?,?,?,?,?)').run(space,uid(),me,b.partner,JSON.stringify({title:b.title.trim(),period:b.period,status:'invited',contributions:{}}),Date.now());return;
 }
 const row=db.prepare('SELECT * FROM friend_blends WHERE space=? AND id=? AND (creator=? OR partner=?)').get(space,b.id,me,me) as Row|undefined;
 if(!row||!linked(space,row.creator,row.partner))throw new AccountError('This blend is no longer available.',404);
 const body=JSON.parse(row.body);
 if(action==='blend-leave'){db.prepare('DELETE FROM friend_blends WHERE space=? AND id=?').run(space,row.id);return;}
 if(action==='blend-accept'){if(row.partner!==me||body.status!=='invited')throw new AccountError('Only the invited friend can accept this blend.');body.status='active';}
 else if(action==='blend-contribute'){
  if(body.status!=='active')throw new AccountError('Your friend needs to accept the blend first.');
  if(b.confirmed!==true)throw new AccountError('Confirm sharing this contribution with your blend partner.');
  if(typeof b.note!=='string'||!b.note.trim()||b.note.length>400)throw new AccountError('Add a note of up to 400 characters.');
  if(!Array.isArray(b.themes)||b.themes.length>6||b.themes.some((t:any)=>!blendThemes.includes(t))||new Set(b.themes).size!==b.themes.length)throw new AccountError('Choose your blend themes.');
  if(!Array.isArray(b.photos)||b.photos.length>3||new Set(b.photos.map((p:any)=>p.id)).size!==b.photos.length)throw new AccountError('Choose up to three different photos.');
  const state=read(journalId,demo);const photos=b.photos.map((m:any)=>{const p=state.photos.find(p=>p.id===m.id);if(!p)throw new AccountError('A selected photo is no longer in your library.');if(typeof m.caption!=='string'||!m.caption.trim()||m.caption.length>120)throw new AccountError('Write a short caption for each blend photo.');return {url:p.url,caption:m.caption.trim()};});
  body.contributions[me]={note:b.note.trim(),themes:b.themes,photos:b.keepPhotos===true?(body.contributions[me]?.photos||[]):photos};
 }else throw new AccountError('Not found.',404);
 db.prepare('UPDATE friend_blends SET body=? WHERE space=? AND id=?').run(JSON.stringify(body),space,row.id);
}
export function seedDemoBlend(space:string){
 const id='demo-blend-november';if(db.prepare('SELECT 1 FROM friend_blends WHERE space=? AND id=?').get(space,id))return;
 db.prepare('INSERT INTO friend_blends VALUES (?,?,?,?,?,?)').run(space,id,'demo-me','demo-robin',JSON.stringify({title:'Small things, side by side',period:'2026-11',status:'active',contributions:{'demo-robin':{note:'I kept coming back to my sketchbook and a little time outside. What stayed with you?',themes:['Creativity','Outdoors'],photos:[{url:'/memories/creative.jpg',caption:'A little room to create.'}]}}}),Date.now());
}
