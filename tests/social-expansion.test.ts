import {test} from 'node:test';
import assert from 'node:assert/strict';
import {socialAction,socialHome} from '../src/lib/social';
import {read,uid} from '../src/lib/store';
function circle(){const space='test-expanded:'+uid(),journal='test-expanded-journal:'+uid();const act=(me:string,action:string,b:any={})=>socialAction(space,me,action,b,journal,true) as any;const p=(id:string,visibility='private',confirmPublic=false)=>act(id,'profile',{handle:'person_'+id,name:'Person '+id,bio:'A profile bio',discoverable:true,visibility,confirmPublic});for(const id of ['a','b','c'])p(id);const friends=(a:string,b:string)=>{act(a,'request',{id:b});act(b,'accept',{id:a});};return {space,journal,act,p,friends};}
test('public/private account and per-post audiences are both enforced, including old posts and discover',()=>{
 const {space,act,p,friends}=circle();
 act('a','publish',{kind:'progress',period:'2026-11',text:'An old friends-only update',sticker:'rest',confirmed:true});
 assert.throws(()=>p('a','public'),/Confirm/);p('a','public',true);
 assert.equal(act('c','view',{id:'a'}).posts.length,0);assert.equal(socialHome(space,'c').discover.length,0);
 act('a','publish',{kind:'progress',period:'2026-11',text:'An intentionally public update',sticker:'cheering',confirmed:true,audience:'public'});
 assert.equal(act('c','view',{id:'a'}).posts.length,1);assert.equal(socialHome(space,'c').discover.length,1);assert.equal(socialHome(space,'c').feed.length,0);
 const post=socialHome(space,'c').discover[0];act('c','react',{id:post.id,sticker:'cheering'});
 p('a','private');assert.equal(act('c','view',{id:'a'}).posts.length,0);assert.equal(socialHome(space,'c').discover.length,0);assert.throws(()=>act('c','react',{id:post.id,sticker:'rest'}),/no longer/);
 assert.throws(()=>act('a','publish',{kind:'progress',period:'2026-11',text:'Not permitted public post',sticker:'rest',confirmed:true,audience:'public'}),/Public posts require/);
 friends('a','b');assert.equal(act('b','view',{id:'a'}).posts.length,2);act('a','remove',{id:'b'});assert.equal(act('b','view',{id:'a'}).posts.length,0);
 assert.throws(()=>p('a','public'),/Confirm/);p('a','public',true);assert.equal(act('c','view',{id:'a'}).posts.length,1);
});
test('tags require accepted friends and tagged-user approval; they do not grant access',()=>{
 const {space,act,p,friends}=circle();friends('a','b');
 assert.throws(()=>act('a','publish',{kind:'progress',period:'2026-11',text:'Bad tag',sticker:'rest',confirmed:true,tags:['c']}),/accepted friends/);
 act('a','publish',{kind:'progress',period:'2026-11',text:'A shared moment with my friend',sticker:'rest',confirmed:true,tags:['b']});
 const post=socialHome(space,'a').feed[0];assert.equal(post.tags.length,0);assert.equal(socialHome(space,'b').tagRequests.length,1);assert.equal(socialHome(space,'c').tagRequests.length,0);
 act('a','tag-accept',{id:post.id});assert.equal(socialHome(space,'a').feed[0].tags.length,0);
 act('b','tag-accept',{id:post.id});assert.equal(socialHome(space,'b').tagged.length,1);assert.equal(socialHome(space,'a').feed[0].tags[0].id,'b');assert.equal(act('c','view',{id:'a'}).posts.length,0);
 act('b','tag-remove',{id:post.id});assert.equal(socialHome(space,'a').feed[0].tags.length,0);
 p('a','public',true);act('a','publish',{kind:'progress',period:'2026-11',text:'A public tag invitation',sticker:'rest',confirmed:true,tags:['b'],audience:'public'});const pub=socialHome(space,'b').tagRequests[0].post;assert.equal(pub.audience,'public');act('b','tag-accept',{id:pub.id});assert.equal(socialHome(space,'c').discover[0].tags[0].id,'b');
});
test('blends require an accepted invitation, isolate contributions, and derive overlap only from explicit themes',()=>{
 const {space,journal,act,friends,p}=circle();friends('a','b');p('a','public',true);p('b','public',true);
 act('a','blend-create',{partner:'b',title:'Our month together',period:'2026-11'});let blend=socialHome(space,'a').blends[0];assert.equal(blend.status,'invited');assert.equal(socialHome(space,'c').blends.length,0);
 assert.throws(()=>act('a','blend-accept',{id:blend.id}),/invited friend/);assert.throws(()=>act('a','blend-contribute',{id:blend.id}),/accept the blend/);act('b','blend-accept',{id:blend.id});
 const contribution={id:blend.id,note:'My selected perspective',themes:['Creativity','Rest'],photos:[],confirmed:true};assert.throws(()=>act('a','blend-contribute',{...contribution,confirmed:false}),/Confirm/);act('a','blend-contribute',contribution);
 assert.throws(()=>act('c','blend-contribute',contribution),/no longer/);assert.throws(()=>act('b','blend-contribute',{...contribution,themes:['Inferred happiness']}),/themes/);
 const photos=read(journal,true).photos;act('b','blend-contribute',{...contribution,note:'My friend’s chosen perspective',themes:['Creativity','Outdoors'],photos:[{id:photos[0].id,caption:'The detail I chose to share'}]});
 blend=socialHome(space,'a').blends[0];assert.deepEqual(blend.sharedThemes,['Creativity']);assert.equal(blend.contributions.a.note,'My selected perspective');assert.equal(blend.contributions.b.photos.length,1);assert.equal(socialHome(space,'c').discover.length,0);
 act('b','blend-contribute',{...contribution,note:'An edited note',themes:['Creativity'],keepPhotos:true});assert.equal(socialHome(space,'b').blends[0].contributions.b.photos.length,1);
 act('a','remove',{id:'b'});assert.equal(socialHome(space,'b').blends.length,0);assert.throws(()=>act('b','blend-contribute',contribution),/no longer/);
});
