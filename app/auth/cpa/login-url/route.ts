import { NextRequest, NextResponse } from 'next/server';
import { PROVIDERS, challengeOf, cpaConfig, newVerifier, sealState } from '@/lib/cpa';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const cfg = cpaConfig();
  if (!cfg.enabled || !cfg.clientId) {
    return NextResponse.json({ error: 'ยังไม่ได้เปิดใช้งาน CPA SSO' }, { status: 503 });
  }
  const provider = req.nextUrl.searchParams.get('provider');
  if (provider && !(PROVIDERS as readonly string[]).includes(provider)) {
    return NextResponse.json({ error: 'provider ไม่ถูกต้อง' }, { status: 400 });
  }

  const verifier = newVerifier();
  const state = sealState(verifier);
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    scope: cfg.scope,
    state,
    code_challenge: challengeOf(verifier),
    code_challenge_method: 'S256',
  });
  if (provider) q.set('provider', provider);

  return NextResponse.json({ url: `${cfg.base}/auth/authorize?${q}`, state });
}
