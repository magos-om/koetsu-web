import {handle} from '../../../lib/dify.mjs';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(request) {
  return handle(request);
}
