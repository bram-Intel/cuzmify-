import { NextResponse } from 'next/server';

const CHALLENGE_TOKEN = '4yM7KST4XXutRmUwzx-57ZYUU_M9xthwjTnHyLo7adE';

export async function GET() {
  return new NextResponse(CHALLENGE_TOKEN, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
