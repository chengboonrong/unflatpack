// Who is signed in: the Bearer token from a request, checked by Supabase. Env is read per call.
export async function userFrom(header) {
  const token = header?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return null;
  const res = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, {
    headers: { authorization: `Bearer ${token}`, apikey: process.env.SUPABASE_ANON_KEY },
    signal: AbortSignal.timeout(5000),
  });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`supabase auth answered ${res.status}`);
  const { id, email } = await res.json();
  if (!id) throw new Error("supabase auth returned no user");
  return { id, email };
}
