import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const SESSION_COOKIE_NAME = 'tagana_session';

const ROLE_HOME_PATHS: Record<string, string> = {
  ADMIN_UTAMA: '/dashboard/command',
  ADMIN_BENDAHARA: '/dashboard/keuangan',
  ADMIN_LOGISTIK: '/dashboard/logistik',
  ADMIN_LAPORAN: '/dashboard/laporan',
  ANGGOTA: '/dashboard/anggota',
};

const ROUTE_ALLOWED_ROLES: Array<{ prefix: string; roles: string[] }> = [
  { prefix: '/dashboard/command', roles: ['ADMIN_UTAMA'] },
  { prefix: '/dashboard/keuangan', roles: ['ADMIN_UTAMA', 'ADMIN_BENDAHARA'] },
  { prefix: '/dashboard/pengguna', roles: ['ADMIN_UTAMA', 'ADMIN_BENDAHARA'] },
  { prefix: '/dashboard/logistik', roles: ['ADMIN_UTAMA', 'ADMIN_LOGISTIK'] },
  { prefix: '/dashboard/laporan', roles: ['ADMIN_UTAMA', 'ADMIN_LAPORAN'] },
  { prefix: '/dashboard/geofence', roles: ['ADMIN_UTAMA'] },
  { prefix: '/dashboard/audit', roles: ['ADMIN_UTAMA'] },
  { prefix: '/dashboard/anggota', roles: ['ADMIN_UTAMA', 'ANGGOTA'] },
];

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    'dev-only-tagana-bandung-internal-secret-key-min-32-chars';
  return new TextEncoder().encode(secret);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith('/dashboard')) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const role = String(payload.role || '');

    if (!ROLE_HOME_PATHS[role]) {
      const loginUrl = new URL('/login', request.url);
      return NextResponse.redirect(loginUrl);
    }

    if (pathname === '/dashboard' || pathname === '/dashboard/') {
      return NextResponse.redirect(new URL(ROLE_HOME_PATHS[role], request.url));
    }

    for (const rule of ROUTE_ALLOWED_ROLES) {
      if (pathname.startsWith(rule.prefix) && !rule.roles.includes(role)) {
        return NextResponse.redirect(new URL(ROLE_HOME_PATHS[role], request.url));
      }
    }

    return NextResponse.next();
  } catch {
    const loginUrl = new URL('/login', request.url);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }
}

export const config = {
  matcher: ['/dashboard/:path*'],
};
