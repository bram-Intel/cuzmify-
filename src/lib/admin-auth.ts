import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

const DEFAULT_FOUNDER_EMAILS = ['cuzmify@gmail.com', 'hello@cuzmify.com'];

export function getAllowedAdminEmails(): Set<string> {
  const fromEnv = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return new Set([...DEFAULT_FOUNDER_EMAILS, ...fromEnv]);
}

export interface AdminActor {
  id: string;
  email: string;
  name: string | null;
}

/**
 * Resolves the signed-in user and verifies they hold founder/admin privileges
 * (either `User.role === 'admin'` in Postgres or email listed in `ADMIN_EMAILS`).
 */
export async function requireAdminActor(): Promise<AdminActor | null> {
  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase();
  const userId = session?.user?.id;

  if (!email && !userId) return null;

  const user = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, name: true, role: true },
      })
    : await prisma.user.findUnique({
        where: { email: email! },
        select: { id: true, email: true, name: true, role: true },
      });

  if (!user?.email) return null;

  const allowed = getAllowedAdminEmails();
  const isAdmin = user.role === 'admin' || allowed.has(user.email.toLowerCase());
  if (!isAdmin) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
  };
}
