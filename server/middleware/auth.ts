import type { Request, Response, NextFunction } from 'express';
import { eq, or, sql } from 'drizzle-orm';
import { db, profiles } from '../db/index.js';
import { createSupabaseServerClient } from '../supabaseAdmin.js';

const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

let cachedSupabaseClient: ReturnType<typeof createSupabaseServerClient> | null = null;
function getSupabaseClient() {
  if (!cachedSupabaseClient && supabaseKey) {
    cachedSupabaseClient = createSupabaseServerClient(supabaseKey);
  }
  return cachedSupabaseClient;
}

const TOKEN_CACHE_TTL_MS = 60_000;
const TOKEN_CACHE_MAX = 500;
const tokenCache = new Map<string, { userId: string; userRole: string; expiresAt: number }>();

function getCachedToken(token: string) {
  const hit = tokenCache.get(token);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    tokenCache.delete(token);
    return null;
  }
  return hit;
}

function setCachedToken(token: string, userId: string, userRole: string) {
  if (tokenCache.size >= TOKEN_CACHE_MAX) {
    const firstKey = tokenCache.keys().next().value;
    if (firstKey) tokenCache.delete(firstKey);
  }
  tokenCache.set(token, { userId, userRole, expiresAt: Date.now() + TOKEN_CACHE_TTL_MS });
}

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    const cached = getCachedToken(token);
    if (cached) {
      req.userId = cached.userId;
      req.userRole = cached.userRole;
      return next();
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      return res.status(503).json({ error: 'Auth not configured' });
    }

    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ error: 'Invalid token' });

    const userEmail = data.user.email ?? '';
    const lookupConditions = [eq(profiles.googleAuthId, data.user.id)];
    if (userEmail) {
      lookupConditions.push(sql`lower(${profiles.email}) = lower(${userEmail})`);
    }

    let [profile] = await db
      .select()
      .from(profiles)
      .where(or(...lookupConditions))
      .limit(1);

    if (!profile) {
      const resolvedEmail = data.user.email?.trim() || `${data.user.id}@apple.houseland.local`;
      const fallbackName = resolvedEmail.includes('@') ? resolvedEmail.split('@')[0] : 'User';
      const metaName =
        data.user.user_metadata?.full_name ??
        data.user.user_metadata?.name ??
        fallbackName;
      const metaPhone =
        typeof data.user.user_metadata?.phone === 'string' && data.user.user_metadata.phone.trim()
          ? data.user.user_metadata.phone.trim()
          : null;
      const [created] = await db
        .insert(profiles)
        .values({
          email: resolvedEmail,
          fullName: String(metaName || 'User').trim(),
          phone: metaPhone,
          googleAuthId: data.user.id,
        })
        .onConflictDoNothing()
        .returning();
      profile = created;

      if (!profile) {
        const lookupAfterConflict = [eq(profiles.googleAuthId, data.user.id)];
        if (resolvedEmail) {
          lookupAfterConflict.push(sql`lower(${profiles.email}) = lower(${resolvedEmail})`);
        }
        const [existing] = await db
          .select()
          .from(profiles)
          .where(or(...lookupAfterConflict))
          .limit(1);
        if (existing && !existing.googleAuthId) {
          const [updated] = await db
            .update(profiles)
            .set({ googleAuthId: data.user.id })
            .where(eq(profiles.id, existing.id))
            .returning();
          profile = updated;
        } else {
          profile = existing;
        }
      }
    } else if (profile && !profile.googleAuthId) {
      const [updated] = await db
        .update(profiles)
        .set({ googleAuthId: data.user.id })
        .where(eq(profiles.id, profile.id))
        .returning();
      profile = updated;
    }

    if (!profile) return res.status(401).json({ error: 'Profile not found' });

    setCachedToken(token, profile.id, profile.role);
    req.userId = profile.id;
    req.userRole = profile.role;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return next();

    const cached = getCachedToken(token);
    if (cached) {
      req.userId = cached.userId;
      req.userRole = cached.userRole;
      return next();
    }

    const supabase = getSupabaseClient();
    if (!supabase) return next();

    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return next();

    const userEmail = data.user.email ?? '';
    const lookupConditions = [eq(profiles.googleAuthId, data.user.id)];
    if (userEmail) {
      lookupConditions.push(sql`lower(${profiles.email}) = lower(${userEmail})`);
    }

    const [profile] = await db
      .select()
      .from(profiles)
      .where(or(...lookupConditions))
      .limit(1);

    if (profile) {
      setCachedToken(token, profile.id, profile.role);
      req.userId = profile.id;
      req.userRole = profile.role;
    }
    next();
  } catch {
    next();
  }
}

export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.userRole || !roles.includes(req.userRole)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}
