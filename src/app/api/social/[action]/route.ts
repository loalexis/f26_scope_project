import {NextRequest,NextResponse} from 'next/server';
import {cookies} from 'next/headers';
import {accountCookie,accountForToken,accountOwner,appOrigin,AccountError,requireSafeAccountOrigin} from '@/lib/accounts';
import {uid} from '@/lib/store';
import {socialAction,seedSocialDemo} from '@/lib/social';
export const runtime='nodejs';
export async function POST(req:NextRequest,{params}:{params:Promise<{action:string}>}){
 try{
  if(req.headers.get('origin')!==new URL(appOrigin()).origin)throw new AccountError('Request origin did not match APP_URL.',403);
  requireSafeAccountOrigin();const raw=await req.text();if(raw.length>8192)throw new AccountError('This sharing request is too large.');const b=JSON.parse(raw||'{}');const jar=await cookies();const demo=req.nextUrl.searchParams.get('mode')!=='live';
  let guest=jar.get('retroscope-session')?.value;if(!guest||!/^[a-f0-9-]{36}$/.test(guest)){guest=uid();jar.set('retroscope-session',guest,{httpOnly:true,sameSite:'lax',secure:appOrigin().startsWith('https:'),path:'/',maxAge:31536000});}
  const account=accountForToken(jar.get(accountCookie)?.value);if(!demo&&!account)throw new AccountError('Sign in to find friends and share your scrapbook.',401);
  if(!demo&&b.accountId!==account!.id)throw new AccountError('Your sign-in changed. Refresh before sharing.',401);
  const me=demo?'demo-me':account!.id,space=demo?'demo:'+guest:'live';if(demo)seedSocialDemo(space);
  const {action}=await params;const journalId=demo?guest+':demo':accountOwner(account!)+':live';
  return NextResponse.json(socialAction(space,me,action,b,journalId,demo),{headers:{'Cache-Control':'no-store'}});
 }catch(e){return NextResponse.json({error:e instanceof AccountError?e.message:'Could not complete this friend request. Please try again.'},{status:e instanceof AccountError?e.status:400,headers:{'Cache-Control':'no-store'}});}
}
