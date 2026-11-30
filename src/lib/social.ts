import {db,uid,read} from './store';
import {blendHome,blendAction,seedDemoBlend} from './blends';
import {AccountError} from './accounts';
import type {FriendProfile,FriendPost,SocialHome} from './social-types';
import {stickers} from './social-types';

db.exec(`CREATE TABLE IF NOT EXISTS friend_profiles(space TEXT NOT NULL,id TEXT NOT NULL,handle TEXT NOT NULL,name TEXT NOT NULL,bio TEXT NOT NULL,discoverable INTEGER NOT NULL,PRIMARY KEY(space,id),UNIQUE(space,handle));
CREATE TABLE IF NOT EXISTS friend_links(space TEXT NOT NULL,a TEXT NOT NULL,b TEXT NOT NULL,sender TEXT NOT NULL,status TEXT NOT NULL,PRIMARY KEY(space,a,b));
CREATE TABLE IF NOT EXISTS friend_posts(space TEXT NOT NULL,id TEXT NOT NULL,owner TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(space,id));
CREATE TABLE IF NOT EXISTS friend_reactions(space TEXT NOT NULL,post TEXT NOT NULL,owner TEXT NOT NULL,sticker TEXT NOT NULL,PRIMARY KEY(space,post,owner));`);
// Existing profiles stay private during the migration.
db.exec('BEGIN IMMEDIATE');try{if(!(db.prepare('PRAGMA table_info(friend_profiles)').all() as {name:string}[]).some(c=>c.name==='visibility'))db.exec("ALTER TABLE friend_profiles ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private'");db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
db.exec("CREATE TABLE IF NOT EXISTS friend_tags(space TEXT NOT NULL,post TEXT NOT NULL,user TEXT NOT NULL,status TEXT NOT NULL,PRIMARY KEY(space,post,user))");
function profile(space:string,id:string):FriendProfile|null{const p=db.prepare('SELECT id,handle,name,bio,discoverable,visibility FROM friend_profiles WHERE space=? AND id=?').get(space,id) as any;return p?{...p,discoverable:!!p.discoverable}:null;}
function pair(a:string,b:string){return [a,b].sort();}
function link(space:string,me:string,id:string){return db.prepare('SELECT sender,status FROM friend_links WHERE space=? AND a=? AND b=?').get(space,...pair(me,id)) as {sender:string;status:string}|undefined;}
function allowed(space:string,me:string,id:string){return id===me||link(space,me,id)?.status==='accepted';}
function needProfile(space:string,me:string){if(!profile(space,me))throw new AccountError('Save your friend profile first.');}
function text(value:unknown,max:number,empty=false){if(typeof value!=='string'||value.length>max||(!empty&&!value.trim()))throw new AccountError('Add a short name, caption or note.');return value.trim();}
function sticker(value:unknown){if(!stickers.some(s=>s.id===value))throw new AccountError('Choose a Moona sticker.');return value as string;}
type PostRow={id:string;owner:string;body:string;created:number};
function canSeePost(space:string,me:string,row:PostRow){const body=JSON.parse(row.body);return allowed(space,me,row.owner)||(body.audience==='public'&&profile(space,row.owner)?.visibility==='public');}
function present(space:string,me:string,r:PostRow):FriendPost|null{
 if(!canSeePost(space,me,r))return null;const author=profile(space,r.owner);if(!author)return null;
 const reactions:Record<string,number>={};let myReaction:string|null=null;
 const rr=db.prepare('SELECT owner,sticker FROM friend_reactions WHERE space=? AND post=?').all(space,r.id) as {owner:string;sticker:string}[];
 for(const reaction of rr){if(!canSeePost(space,reaction.owner,r))continue;reactions[reaction.sticker]=(reactions[reaction.sticker]||0)+1;if(reaction.owner===me)myReaction=reaction.sticker;}
 const tags=(db.prepare("SELECT user FROM friend_tags WHERE space=? AND post=? AND status='accepted'").all(space,r.id) as {user:string}[]).flatMap(t=>{const p=profile(space,t.user);return p?[p]:[];});
 return {...JSON.parse(r.body),audience:JSON.parse(r.body).audience||'friends',tags,id:r.id,owner:r.owner,createdAt:new Date(r.created).toISOString(),author,reactions,myReaction};
}
function posts(space:string,me:string,owner?:string,discover=false):FriendPost[]{
 const relationship="(p.owner=? OR EXISTS (SELECT 1 FROM friend_links l WHERE l.space=p.space AND l.status='accepted' AND ((l.a=? AND l.b=p.owner) OR (l.b=? AND l.a=p.owner))))";
 const publicPost="(a.visibility='public' AND json_extract(p.body,'$.audience')='public')";
 const scope=owner?`(${relationship} OR ${publicPost})`:discover?`(NOT ${relationship} AND ${publicPost})`:relationship;
 const rows=db.prepare(`SELECT p.* FROM friend_posts p JOIN friend_profiles a ON a.space=p.space AND a.id=p.owner WHERE p.space=? AND ${scope} ${owner?'AND p.owner=?':''} ORDER BY p.created DESC LIMIT 60`).all(...(owner?[space,me,me,me,owner]:[space,me,me,me])) as PostRow[];
 return rows.filter(r=>owner|| (discover?!allowed(space,me,r.owner):allowed(space,me,r.owner))).flatMap(r=>{const p=present(space,me,r);return p?[p]:[];}).slice(0,60);
}
function taggedPosts(space:string,me:string,status:string){return (db.prepare('SELECT p.* FROM friend_posts p JOIN friend_tags t ON t.space=p.space AND t.post=p.id WHERE p.space=? AND t.user=? AND t.status=? ORDER BY p.created DESC LIMIT 60').all(space,me,status) as PostRow[]).flatMap(r=>{const p=present(space,me,r);return p?[p]:[];});}

export function socialHome(space:string,me:string,demo=false):SocialHome{
 const rows=db.prepare('SELECT a,b,sender,status FROM friend_links WHERE space=? AND (a=? OR b=?)').all(space,me,me) as {a:string;b:string;sender:string;status:string}[];
 const list=(status:string,incoming?:boolean)=>rows.filter(r=>r.status===status&&(incoming===undefined||((r.sender!==me)===incoming))).flatMap(r=>{const p=profile(space,r.a===me?r.b:r.a);return p?[p]:[];});
 return {me:profile(space,me),friends:list('accepted'),incoming:list('pending',true),outgoing:list('pending',false),feed:posts(space,me),discover:posts(space,me,undefined,true),tagRequests:taggedPosts(space,me,'pending').map(post=>({post,status:'pending'})),tagged:taggedPosts(space,me,'accepted'),blends:blendHome(space,me),demo};
}
export function seedSocialDemo(space:string){
 if(profile(space,'demo-robin')){seedDemoBlend(space);seedSocialExtras(space);return;}
 const insert=db.prepare('INSERT INTO friend_profiles(space,id,handle,name,bio,discoverable) VALUES (?,?,?,?,?,?)');
 db.exec('BEGIN IMMEDIATE');try{
 insert.run(space,'demo-me','your_demo','Your scrapbook','A little space for things worth keeping.',1);
 insert.run(space,'demo-robin','robin_draws','Robin','Making things, slowly. Fictional demo friend.',1);
 insert.run(space,'demo-jules','jules_outside','Jules','More sky, fewer tabs. Fictional demo friend.',1);
 db.prepare('INSERT INTO friend_links VALUES (?,?,?,?,?)').run(space,...pair('demo-me','demo-robin'),'demo-robin','accepted');
 db.prepare('INSERT INTO friend_links VALUES (?,?,?,?,?)').run(space,...pair('demo-me','demo-jules'),'demo-jules','pending');
 const samples=[{owner:'demo-robin',kind:'moments',text:'November, in three little moments.',photos:[{url:'/memories/creative.jpg',caption:'An afternoon with pen and paper.'},{url:'/memories/forest.jpg',caption:'Made time for a little green.'},{url:'/memories/coast.jpg',caption:'Kept this bit of sky.'}],sticker:'little-steps'},{owner:'demo-robin',kind:'progress',text:'Making room for creativity: I picked up my sketchbook again. One small beginning.',photos:[],sticker:'cheering'}];
 samples.forEach((p,i)=>db.prepare('INSERT INTO friend_posts VALUES (?,?,?,?,?)').run(space,uid(),p.owner,JSON.stringify({...p,period:'2026-11'}),Date.now()-i*60000));db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}seedDemoBlend(space);seedSocialExtras(space);
}
export function socialAction(space:string,me:string,action:string,b:any,journalId:string,demo:boolean){
 if(action==='home')return socialHome(space,me,demo);
 if(action.startsWith('blend-')){blendAction(space,me,action,b,journalId,demo);return socialHome(space,me,demo);}
 if(action==='profile'){
  const handle=text(b.handle,24).toLowerCase();if(!/^[a-z0-9_]{3,24}$/.test(handle))throw new AccountError('Use 3–24 letters, numbers or underscores for your username.');
  const name=text(b.name,60),bio=text(b.bio,160,true);if(typeof b.discoverable!=='boolean')throw new AccountError('Choose whether friends can find your profile.');
  const previous=profile(space,me);const visibility=b.visibility??previous?.visibility??'private';if(!['private','public'].includes(visibility))throw new AccountError('Choose a public or private account.');if(visibility==='public'&&previous?.visibility!=='public'&&b.confirmPublic!==true)throw new AccountError('Confirm making your profile and public-audience posts visible to all signed-in Retroscope users.');
  try{db.prepare('INSERT INTO friend_profiles(space,id,handle,name,bio,discoverable,visibility) VALUES (?,?,?,?,?,?,?) ON CONFLICT(space,id) DO UPDATE SET handle=excluded.handle,name=excluded.name,bio=excluded.bio,discoverable=excluded.discoverable,visibility=excluded.visibility').run(space,me,handle,name,bio,b.discoverable?1:0,visibility);}catch(e){if(String(e).includes('UNIQUE'))throw new AccountError('That username is taken. Try another.');throw e;}

 }else if(action==='search'){
  needProfile(space,me);const q=text(b.q,40).toLowerCase().replace(/^@/,'');if(q.length<2)return {results:[]};
  const results=db.prepare('SELECT id,handle,name,bio,discoverable,visibility FROM friend_profiles WHERE space=? AND discoverable=1 AND id!=? AND (instr(handle,?)>0 OR instr(lower(name),?)>0) LIMIT 20').all(space,me,q,q) as any[];
  return {results:results.map(p=>({...p,discoverable:true,relationship:link(space,me,p.id)?.status||'none',incoming:link(space,me,p.id)?.sender!==me}))};
 }else if(action==='view'){
  needProfile(space,me);const target=profile(space,text(b.id,80));if(!target||(!target.discoverable&&target.visibility!=='public'&&!allowed(space,me,target.id)))throw new AccountError('Profile not found.',404);
  return {profile:target,relationship:target.id===me?'self':link(space,me,target.id)?.status||'none',posts:posts(space,me,target.id)};
 }else if(['request','accept','remove'].includes(action)){
  needProfile(space,me);const id=text(b.id,80);if(id===me)throw new AccountError('Choose a friend’s profile.');const existing=link(space,me,id);
  if(action==='remove'){db.prepare('DELETE FROM friend_links WHERE space=? AND a=? AND b=?').run(space,...pair(me,id));}
  else if(action==='accept'){if(!existing||existing.status!=='pending'||existing.sender===me)throw new AccountError('This request is no longer available.');db.prepare("UPDATE friend_links SET status='accepted' WHERE space=? AND a=? AND b=?").run(space,...pair(me,id));}
  else {const target=profile(space,id);if(!target?.discoverable)throw new AccountError('This profile isn’t accepting search requests.');if(existing)throw new AccountError('A friendship or request already exists.');const count=db.prepare("SELECT count(*) AS n FROM friend_links WHERE space=? AND sender=? AND status='pending'").get(space,me) as {n:number};if(count.n>=30)throw new AccountError('You have 30 pending requests. Wait for friends to reply.');db.prepare('INSERT INTO friend_links VALUES (?,?,?,?,?)').run(space,...pair(me,id),me,'pending');}
 }else if(action==='publish'){
  needProfile(space,me);if(b.confirmed!==true)throw new AccountError('Preview your post and confirm sharing with accepted friends.');
  const kind=b.kind;if(!['moments','progress'].includes(kind))throw new AccountError('Choose a post type.');const period=text(b.period,7);if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw new AccountError('Choose a valid month.');
  const audience=b.audience??'friends';if(!['friends','public'].includes(audience)||(audience==='public'&&profile(space,me)?.visibility!=='public'))throw new AccountError('Public posts require a public account.');
  const tagged=b.tags??[];if(!Array.isArray(tagged)||tagged.length>5||new Set(tagged).size!==tagged.length||tagged.some(id=>typeof id!=='string'||id===me||!allowed(space,me,id)))throw new AccountError('Tag up to five accepted friends.');
  const message=text(b.text,400),chosen=sticker(b.sticker);let photos:{url:string;caption:string}[]=[];
  if(kind==='moments'){
   if(!Array.isArray(b.moments)||b.moments.length!==3||new Set(b.moments.map((p:any)=>p.id)).size!==3)throw new AccountError('Choose three different photos for your three moments.');
   const state=read(journalId,demo);photos=b.moments.map((m:any)=>{const p=state.photos.find(p=>p.id===m.id);if(!p)throw new AccountError('A selected photo is no longer in your library.');return {url:p.url,caption:text(m.caption,120)};});
  }
  const count=db.prepare('SELECT count(*) AS n FROM friend_posts WHERE space=? AND owner=?').get(space,me) as {n:number};if(count.n>=50)throw new AccountError('Your scrapbook has 50 posts. Remove an older post to make room.');
  const id=uid();db.prepare('INSERT INTO friend_posts VALUES (?,?,?,?,?)').run(space,id,me,JSON.stringify({kind,period,text:message,sticker:chosen,photos,audience}),Date.now());
  for(const friend of tagged)db.prepare("INSERT INTO friend_tags VALUES (?,?,?,'pending')").run(space,id,friend);
 }else if(action==='delete-post'){
  const id=text(b.id,80);db.prepare('DELETE FROM friend_posts WHERE space=? AND id=? AND owner=?').run(space,id,me);db.prepare('DELETE FROM friend_reactions WHERE space=? AND post=? AND NOT EXISTS (SELECT 1 FROM friend_posts WHERE space=? AND id=?)').run(space,id,space,id);
  db.prepare('DELETE FROM friend_tags WHERE space=? AND post=? AND NOT EXISTS (SELECT 1 FROM friend_posts WHERE space=? AND id=?)').run(space,id,space,id);
 }else if(action==='tag-accept'||action==='tag-remove'){
  const id=text(b.id,80);const row=db.prepare('SELECT * FROM friend_posts WHERE space=? AND id=?').get(space,id) as PostRow|undefined;
  if(action==='tag-remove'){db.prepare('DELETE FROM friend_tags WHERE space=? AND post=? AND user=?').run(space,id,me);}
  else {if(!row||!canSeePost(space,me,row))throw new AccountError('This post is no longer shared with you.',404);db.prepare("UPDATE friend_tags SET status='accepted' WHERE space=? AND post=? AND user=? AND status='pending'").run(space,id,me);}
 }else if(action==='react'){
  needProfile(space,me);const id=text(b.id,80),chosen=sticker(b.sticker);const post=db.prepare('SELECT * FROM friend_posts WHERE space=? AND id=?').get(space,id) as PostRow|undefined;if(!post||!canSeePost(space,me,post))throw new AccountError('This post is no longer shared with you.',404);
  if(b.remove===true)db.prepare('DELETE FROM friend_reactions WHERE space=? AND post=? AND owner=?').run(space,id,me);
  else db.prepare('INSERT INTO friend_reactions VALUES (?,?,?,?) ON CONFLICT(space,post,owner) DO UPDATE SET sticker=excluded.sticker').run(space,id,me,chosen);
 }else throw new AccountError('Not found.',404);
 return socialHome(space,me,demo);
}

function seedSocialExtras(space:string){
 const result=db.prepare("INSERT OR IGNORE INTO friend_profiles(space,id,handle,name,bio,discoverable,visibility) VALUES (?,?,?,?,?,1,'public')").run(space,'demo-luna','luna_collects','Luna','Collecting skies and small beginnings. Fictional public profile.');
 if(!result.changes)return;
 db.prepare('INSERT INTO friend_posts VALUES (?,?,?,?,?)').run(space,'demo-discover-luna','demo-luna',JSON.stringify({kind:'moments',period:'2026-11',text:'Three little reminders to look up, slow down, and make something.',photos:[{url:'/memories/coast.jpg',caption:'A sky worth keeping.'},{url:'/memories/forest.jpg',caption:'Taking the scenic way.'},{url:'/memories/creative.jpg',caption:'Something made by hand.'}],sticker:'rest',audience:'public'}),Date.now()-120000);
 const post=db.prepare("SELECT id FROM friend_posts WHERE space=? AND owner='demo-robin' ORDER BY created DESC LIMIT 1").get(space) as {id:string}|undefined;
 if(post)db.prepare("INSERT OR IGNORE INTO friend_tags VALUES (?,?,?,'pending')").run(space,post.id,'demo-me');
}
