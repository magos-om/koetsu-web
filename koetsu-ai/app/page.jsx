import {cookies} from 'next/headers';
import {cookieName, validUntil, configured} from '../lib/access.mjs';
import Editor, {Login} from './Editor.jsx';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const jar=await cookies();
  const expires=validUntil(jar.get(cookieName())?.value);
  if (!expires) return <Login enabled={configured()} />;
  return <Editor expires={expires} />;
}
