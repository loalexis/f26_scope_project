import { NextRequest,NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { accountCookie,accountForToken,accountOwner,appOrigin,AccountError,createSession,emailValue,importGuestJournal,passwordValue,recoverAccount,registerAccount,requireSafeAccountOrigin,revokeSession,sessionAge,signIn } from '@/lib/accounts';
import { stateLocks,uid } from '@/lib/store';
export const runtime='nodejs';
export async function POST(req:NextRequest,{params}:{params:Promise<{action:string}>}){let locks:string[]=[];try{
 if(req.headers.get('origin')!==new URL(appOrigin()).origin)throw new AccountError('Request origin did not match APP_URL.',403);
 requireSafeAccountOrigin();
 const {action}=await params;const text=await req.text();if(text.length>8192)throw new AccountError('The account request was too large.');const b=JSON.parse(text||'{}');
 const jar=await cookies();const oldToken=jar.get(accountCookie)?.value;const current=accountForToken(oldToken);
 let guest=jar.get('retroscope-session')?.value;if(!guest||!/^[a-f0-9-]{36}$/.test(guest)){guest=uid();jar.set('retroscope-session',guest,{httpOnly:true,sameSite:'lax',secure:appOrigin().startsWith('https:'),maxAge:31536000,path:'/'});}
 if(action==='logout'){revokeSession(oldToken);jar.set(accountCookie,'',{maxAge:0,path:'/',httpOnly:true,sameSite:'lax',secure:appOrigin().startsWith('https:')});return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});}
 if(action==='import-guest'){if(!current)throw new AccountError('Sign in to move your journal.',401);locks=[guest+':live',accountOwner(current)+':live'];if(locks.some(k=>stateLocks.has(k))){locks=[];throw new AccountError('A reflection is in progress. Try again when it finishes.',409);}locks.forEach(k=>stateLocks.add(k));importGuestJournal(guest,current);return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});}
 if(!['register','login','recover'].includes(action))throw new AccountError('Not found.',404);
 if(current)throw new AccountError('Sign out before using a different account.',409);
 const email=emailValue(b.email),password=passwordValue(b.password);
 let account;let recovery:string|undefined;
 if(action==='register'){
  if(b.importGuest===true){locks=[guest+':live'];if(stateLocks.has(locks[0])){locks=[];throw new AccountError('A reflection is in progress. Try again when it finishes.',409);}stateLocks.add(locks[0]);}
  const result=await registerAccount(email,password,typeof b.name==='string'?b.name:'');account=result.account;recovery=result.recovery;
  if(b.importGuest===true)try{importGuestJournal(guest,account);}catch(e){if(!(e instanceof AccountError&&e.message.startsWith('There is no personal')))throw e;}
 }else if(action==='recover'){const result=await recoverAccount(email,b.code,password);account=result.account;recovery=result.recovery;}
 else account=await signIn(email,password);
 revokeSession(oldToken);const token=createSession(account.id);jar.set(accountCookie,token,{httpOnly:true,sameSite:'lax',secure:appOrigin().startsWith('https:'),path:'/',maxAge:sessionAge});
 return NextResponse.json({account,...(recovery?{recoveryCode:recovery}:{})},{headers:{'Cache-Control':'no-store'}});
 }catch(e){const status=e instanceof AccountError?e.status:400;return NextResponse.json({error:e instanceof AccountError?e.message:'Could not complete the account request. Please try again.'},{status,headers:{'Cache-Control':'no-store'}});}finally{locks.forEach(k=>stateLocks.delete(k));}}
