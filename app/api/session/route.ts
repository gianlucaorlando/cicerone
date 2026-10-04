import { env } from 'cloudflare:workers';
import { authenticated, db } from '../shared';
export async function GET(){const user=await authenticated();let profile=null;try{if(user)profile=await db().prepare('SELECT name, interest FROM profiles WHERE user_id = ?').bind(user.userId).first();}catch{}return Response.json({user:user?{displayName:user.displayName,email:user.email}:null,ai:!!env.OPENAI_API_KEY,profile},{headers:{'Cache-Control':'private, no-store'}});}
