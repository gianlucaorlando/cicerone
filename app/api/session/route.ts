import { env } from '@/lib/runtime';
import { authenticated, db } from '../shared';
export async function GET(){const user=await authenticated();let profile=null;try{if(user)profile=await db().prepare('SELECT name, interest FROM profiles WHERE user_id = ?').bind(user.userId).first();}catch{}return Response.json({user:user?{displayName:user.displayName,email:user.email,username:user.username}:null,ai:!!env.OPENAI_API_KEY,auth:env.CICERONE_RUNTIME==='render'?'password':'chatgpt',profile},{headers:{'Cache-Control':'private, no-store'}});}
