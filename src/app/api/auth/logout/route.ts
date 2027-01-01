import { NextResponse } from 'next/server';
import { clearSessionCookie, getClientIp, getSession, recordAuditLog } from '@/lib/auth';

export async function POST(request: Request) {
  const session = await getSession();
  if (session) {
    await recordAuditLog({
      actorId: session.userId,
      action: 'USER_LOGOUT',
      entityType: 'USER',
      entityId: session.userId,
      ipAddress: getClientIp(request),
    });
  }

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
