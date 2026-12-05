import { env } from '@/lib/runtime';
import { getChatGPTUser } from '../chatgpt-auth';
import { z } from 'zod';
export const OVERPASS_URL = 'https://overpass.private.coffee/api/interpreter';
const OVERPASS_EUROPE_URL = 'https://ovp.dresel.systems/api/interpreter';

export async function overpass(query: string, timeout = 35000) {
  const deadline = AbortSignal.timeout(timeout);
  for (const [index, url] of [OVERPASS_URL, OVERPASS_EUROPE_URL].entries()) {
    try {
      const result = await remote(url, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ data: query }),
        signal: index === 0 ? AbortSignal.any([deadline, AbortSignal.timeout(8000)]) : deadline,
      });
      // Some unhealthy Overpass instances return HTTP 200 with HTML or a
      // runtime-error remark. The regional fallback must actually find data:
      // an empty response cannot establish coverage outside Europe.
      if (!Array.isArray(result.elements) || result.remark || (index > 0 && !result.elements.length)) throw new Error('Invalid Overpass response');
      return result;
    } catch { if (deadline.aborted) break; }
  }
  throw new Error('Place discovery unavailable');
}
export const coordinate=z.tuple([z.number().min(-90).max(90),z.number().min(-180).max(180)]);
export const placeSchema=z.object({id:z.string().min(1).max(100),name:z.string().min(1).max(200),lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180),kind:z.enum(['culture','food','walk']),description:z.string().max(3000),address:z.string().max(300),minutes:z.number().min(1).max(1440),image:z.string().regex(/^\/images\/[a-z-]+\.jpg$/).optional()});
export const routeSchema=z.object({id:z.string().min(1).max(100),title:z.string().min(1).max(200),subtitle:z.string().max(5000),category:z.enum(['culture','food','walk']),image:z.string().regex(/^$|^\/images\/[a-z-]+\.jpg$/),places:z.array(placeSchema).min(1).max(12),duration:z.number().min(1).max(2880),budget:z.string().max(100),city:z.string().min(1).max(100),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),start:coordinate.optional()});
export function db(){if(!env.DB)throw new Error('Database unavailable');return env.DB;}
export function sameOrigin(request:Request){const origin=request.headers.get('origin');if(!origin)return request.headers.get('sec-fetch-site')!=='cross-site';return origin===(env.PUBLIC_ORIGIN||new URL(request.url).origin);}
export async function authenticated(){return getChatGPTUser();}
export const error=(message:string,status=400)=>Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
export async function readBody(request:Request){if(Number(request.headers.get('content-length'))>70000)throw new Error('Body too large');const text=await request.text();if(text.length>70000)throw new Error('Body too large');return JSON.parse(text);}
export async function remote(url:string,options:RequestInit={}):Promise<any>{const response=await fetch(url,{...options,headers:{'User-Agent':'Cicerone/1.0 (https://github.com/gianlucaorlando/cicerone)',...options.headers},signal:options.signal??AbortSignal.timeout(14000)});if(!response.ok)throw new Error('External service unavailable');return response.json();}
