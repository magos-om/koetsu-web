import {cookies} from 'next/headers';
import {cookieName, validUntil, reply} from '../../../lib/access.mjs';
import {handle} from '../../../lib/dify.mjs';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(request) {
  const jar=await cookies();
  if (!validUntil(jar.get(cookieName())?.value)) {
    return reply({error:'ログインしてから校閲してください。'},401);
  }
  return handle(request);
}
