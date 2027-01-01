import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { ROLE_HOME_PATHS } from '@/lib/format';

export default async function DashboardIndexPage() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }
  redirect(ROLE_HOME_PATHS[session.role]);
}
