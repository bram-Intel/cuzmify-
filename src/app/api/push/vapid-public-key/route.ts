import { NextResponse } from 'next/server';
import { getPublicVapidKey } from '@/lib/push-server';

export async function GET() {
  const publicKey = getPublicVapidKey();
  return NextResponse.json(
    { publicKey: publicKey || null, configured: Boolean(publicKey) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
