import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from './db/index.js';
import { agencySettings, staff, profiles, properties, analytics, contracts, crmEntries, neighborhoods, propertyDetailsMv, facingDirectionEnum, type PendingChangesPayload } from './db/schema.js';
import { eq, desc, and, or, sql, inArray, ilike, count, asc } from 'drizzle-orm';
import { requireAuth, optionalAuth, requireRole, type AuthRequest } from './middleware/auth.js';
import { generatePropertyCode } from './utils/propertyCode.js';
import { translatePropertyTexts } from './utils/geminiTranslate.js';
import { ensureTestUsers } from './ensureTestUsers.js';
import {
  listSalesTeamMembers,
  createSalesTeamMember,
  updateSalesTeamMember,
  updateSalesTeamPassword,
  deactivateSalesTeamMember,
  reorderSalesTeamMembers,
  emailToUsername,
} from './salesTeam.js';
import { createSupabaseAdmin } from './supabaseAdmin.js';
import {
  ADMIN_LIST_COLUMNS,
  PUBLIC_LIST_COLUMNS,
  PUBLIC_STATUSES,
  buildDrizzlePropertyWhere,
  maskPropertyForPublic,
} from './utils/propertyQueries.js';
import { toPublicListingCard, syncPropertyMedia } from './utils/propertyMedia.js';
import { resolveVideoThumbnail, fetchVideoThumbnailBuffer } from './utils/videoThumbnail.js';
import {
  getListingCache,
  setListingCache,
  listingCacheKey,
  invalidateListingCache,
} from './utils/listingCache.js';

function param(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

const wrap = <T extends express.Request = express.Request>(
  fn: (req: T, res: express.Response, next: express.NextFunction) => Promise<unknown>
): express.RequestHandler => {
  return (req, res, next) => {
    Promise.resolve(fn(req as T, res, next)).catch(next);
  };
};

const app = express();
const PORT = Number(process.env.PORT) || 3002;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ——— Agency ———
app.get('/api/agency', wrap(async (_req, res) => {
  const [settings] = await db.select().from(agencySettings).where(eq(agencySettings.id, 'default'));
  res.json(settings || null);
}));

app.put('/api/agency', requireAuth, requireRole('ADMIN'), wrap(async (req: AuthRequest, res) => {
  const { id, socialLinks, ...rest } = req.body ?? {};
  const cleanSocialLinks = Array.isArray(socialLinks)
    ? socialLinks
        .filter((s: any) => s && typeof s.url === 'string' && s.url.trim())
        .map((s: any, idx: number) => ({
          id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `social-${Date.now()}-${idx}`,
          platform: typeof s.platform === 'string' && s.platform.trim() ? s.platform.trim() : 'website',
          label: typeof s.label === 'string' ? s.label.trim() : '',
          url: s.url.trim(),
        }))
    : undefined;

  const updateData = {
    ...rest,
    ...(cleanSocialLinks !== undefined ? { socialLinks: cleanSocialLinks } : {}),
  };

  const [settings] = await db.insert(agencySettings)
    .values({
      id: 'default',
      name: String(rest.name || 'Houseland Real Estate'),
      phonePrimary: String(rest.phonePrimary || ''),
      whatsapp: String(rest.whatsapp || ''),
      address: String(rest.address || ''),
      ...updateData,
    })
    .onConflictDoUpdate({
      target: agencySettings.id,
      set: updateData,
    })
    .returning();
  res.json(settings);
}));

// ——— Staff / Sales Team ———
app.get('/api/staff', wrap(async (_req, res) => {
  const staffList = await db
    .select({
      id: staff.id,
      name: staff.name,
      photoUrl: staff.photoUrl,
      position: staff.position,
      phoneNumber: staff.phoneNumber,
      bio: staff.bio,
      active: staff.active,
      showOnProperties: staff.showOnProperties,
    })
    .from(staff)
    .where(and(eq(staff.active, true), eq(staff.showOnProperties, true)))
    .orderBy(asc(staff.sortOrder), asc(staff.id));
  res.json(staffList);
}));

app.get('/api/admin/sales-team', requireAuth, requireRole('ADMIN'), wrap(async (_req, res) => {
  const members = await listSalesTeamMembers();
  res.json(members);
}));

app.put('/api/admin/sales-team/reorder', requireAuth, requireRole('ADMIN'), wrap(async (req, res) => {
  const orderedIds = Array.isArray(req.body?.orderedIds) ? (req.body.orderedIds as string[]) : [];
  await reorderSalesTeamMembers(orderedIds);
  res.json({ ok: true });
}));

app.post('/api/staff', requireAuth, requireRole('ADMIN'), wrap(async (req, res) => {
  const member = await createSalesTeamMember(req.body);
  res.status(201).json(member);
}));

app.put('/api/staff/:id', requireAuth, requireRole('ADMIN'), wrap(async (req, res) => {
  const member = await updateSalesTeamMember(param(req.params.id), req.body);
  res.json(member);
}));

app.put('/api/staff/:id/password', requireAuth, requireRole('ADMIN'), wrap(async (req, res) => {
  await updateSalesTeamPassword(param(req.params.id), String(req.body?.password ?? ''));
  res.json({ ok: true });
}));

app.delete('/api/staff/:id', requireAuth, requireRole('ADMIN'), wrap(async (req, res) => {
  await deactivateSalesTeamMember(param(req.params.id));
  res.json({ ok: true });
}));

// ——— Neighborhoods ———
app.get('/api/neighborhoods', wrap(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const list = await db.select().from(neighborhoods);

  const counts = await db.select({
    neighborhood: properties.neighborhood,
    count: count()
  }).from(properties).groupBy(properties.neighborhood);

  const countMap = Object.fromEntries(counts.map(c => [c.neighborhood, c.count]));

  const sorted = list
    .map(n => ({ ...n, propertyCount: countMap[n.name] || 0 }))
    .sort((a, b) => b.propertyCount - a.propertyCount || a.name.localeCompare(b.name));

  res.json(sorted);
}));

// ——— Neighborhoods (Admin) ———
app.get('/api/admin/neighborhoods', requireAuth, requireRole('ADMIN'), wrap(async (_req, res) => {
  const list = await db.select().from(neighborhoods).orderBy(neighborhoods.name);
  
  const counts = await db.select({
    neighborhood: properties.neighborhood,
    count: count()
  }).from(properties).groupBy(properties.neighborhood);
  
  const countMap = Object.fromEntries(counts.map(c => [c.neighborhood, c.count]));
  
  res.json(list.map(n => ({
    ...n,
    propertyCount: countMap[n.name] || 0
  })));
}));

app.post('/api/admin/neighborhoods', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (req, res) => {
  const { name, city, nameEn, nameKu, nameAr, latitude, longitude, aliases } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'Valid latitude and longitude are required' });
  }

  try {
    const [created] = await db.insert(neighborhoods).values({
      name: name.trim(),
      city: typeof city === 'string' && city.trim() ? city.trim() : 'sulaymaniyah',
      nameEn: nameEn ?? null,
      nameKu: nameKu ?? null,
      nameAr: nameAr ?? null,
      latitude: lat,
      longitude: lng,
      aliases: Array.isArray(aliases) ? aliases : [],
    }).returning();
    res.status(201).json(created);
  } catch (error: any) {
    const code = error?.code || error?.cause?.code;
    const msg = error?.message || error?.cause?.message || '';
    if (code === '23505' || msg.includes('unique constraint')) {
      return res.status(400).json({ error: 'A neighborhood with this name already exists.' });
    }
    throw error;
  }
}));

app.put('/api/admin/neighborhoods/:id', requireAuth, requireRole('ADMIN'), wrap(async (req, res) => {
  const { name, city, nameEn, nameKu, nameAr, latitude, longitude, aliases } = req.body;
  const id = param(req.params.id);
  
  const [existing] = await db.select().from(neighborhoods).where(eq(neighborhoods.id, id));
  if (!existing) return res.status(404).json({ error: 'Not found' });

  const cityValue =
    typeof city === 'string' && city.trim() ? city.trim() : existing.city || 'sulaymaniyah';
  
  try {
    const [updated] = await db.update(neighborhoods)
      .set({
        name,
        city: cityValue,
        nameEn,
        nameKu,
        nameAr,
        latitude,
        longitude,
        aliases,
      })
      .where(eq(neighborhoods.id, id))
      .returning();
      
    if (existing.name !== name) {
      await db.update(properties)
        .set({ neighborhood: name })
        .where(eq(properties.neighborhood, existing.name));
    }
    
    res.json(updated);
  } catch (error: any) {
    const code = error?.code || error?.cause?.code;
    const msg = error?.message || error?.cause?.message || '';
    if (code === '23505' || msg.includes('unique constraint')) {
      return res.status(400).json({ error: 'A neighborhood with this name already exists. Please use the merge feature instead of renaming.' });
    }
    throw error;
  }
}));

app.delete('/api/admin/neighborhoods/:id', requireAuth, requireRole('ADMIN'), wrap(async (req, res) => {
  const id = param(req.params.id);
  await db.delete(neighborhoods).where(eq(neighborhoods.id, id));
  res.json({ ok: true });
}));

app.post('/api/admin/neighborhoods/merge', requireAuth, requireRole('ADMIN'), wrap(async (req, res) => {
  const { primaryId, duplicateIds, newName, nameEn, nameKu, nameAr } = req.body;
  
  const [primary] = await db.select().from(neighborhoods).where(eq(neighborhoods.id, primaryId));
  if (!primary) return res.status(404).json({ error: 'Primary not found' });
  
  const duplicates = await db.select().from(neighborhoods).where(inArray(neighborhoods.id, duplicateIds));
  if (duplicates.length === 0) return res.status(400).json({ error: 'No duplicates found' });
  
  const duplicateNames = duplicates.map(d => d.name);
  // Collect all aliases: primary's existing + duplicate names + all duplicate aliases
  const newAliases = new Set([...primary.aliases, ...duplicateNames]);
  for (const d of duplicates) {
    d.aliases.forEach(a => newAliases.add(a));
  }
  // If renaming, also save the old primary name as an alias
  const finalName = (newName && newName.trim()) ? newName.trim() : primary.name;
  const isRenaming = finalName !== primary.name;
  if (isRenaming) {
    newAliases.add(primary.name);
  }
  // Don't include the final name itself as an alias
  newAliases.delete(finalName);
  
  await db.transaction(async (tx) => {
    // Move duplicate properties to the final name (covering both rename + old primary name)
    const allOldNames = [...duplicateNames];
    if (isRenaming) allOldNames.push(primary.name);

    if (allOldNames.length > 0) {
      await tx.update(properties)
        .set({ neighborhood: finalName })
        .where(inArray(properties.neighborhood, allOldNames));
    }
      
    const updateData: any = { name: finalName, aliases: Array.from(newAliases) };
    if (isRenaming) {
      if (nameEn !== undefined) updateData.nameEn = nameEn;
      if (nameKu !== undefined) updateData.nameKu = nameKu;
      if (nameAr !== undefined) updateData.nameAr = nameAr;
    }

    await tx.update(neighborhoods)
      .set(updateData)
      .where(eq(neighborhoods.id, primaryId));
      
    if (duplicateIds.length > 0) {
      await tx.delete(neighborhoods).where(inArray(neighborhoods.id, duplicateIds));
    }
  });
  
  res.json({ ok: true });
}));

// ——— Properties (public) ———
function getPropertyOrderClause(sortParam?: unknown) {
  const s = String(sortParam || '').toLowerCase();
  if (s === 'code_asc') {
    return sql`CASE WHEN ${properties.code} ~ '^[0-9]+$' THEN (${properties.code})::bigint ELSE 999999999 END ASC, ${properties.code} ASC, ${properties.createdAt} ASC`;
  }
  if (s === 'price_asc') {
    return sql`${properties.price} ASC`;
  }
  if (s === 'price_desc') {
    return sql`${properties.price} DESC`;
  }
  if (s === 'created_desc') {
    return desc(properties.createdAt);
  }
  // Default: Bumped/refreshed properties first (newest bump on top), then by property code numerically descending
  return sql`${properties.bumpedAt} DESC NULLS LAST, CASE WHEN ${properties.code} ~ '^[0-9]+$' THEN (${properties.code})::bigint ELSE 0 END DESC, ${properties.code} DESC, ${properties.createdAt} DESC`;
}

app.get('/api/properties', wrap(async (req, res) => {
  const isAdmin = req.query.status !== undefined;
  const whereCond = buildDrizzlePropertyWhere(req.query as Record<string, unknown>, isAdmin);
  
  const limitRaw = Number(req.query.limit);
  const take = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 50;
  
  const pageRaw = Number(req.query.page);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const offset = (page - 1) * take;

  const orderClause = getPropertyOrderClause(req.query.sort);

  if (isAdmin) {
    let countQuery = db.select({ count: sql<number>`count(*)::int` }).from(properties);
    if (whereCond) countQuery = countQuery.where(whereCond) as any;

    let listQuery = db.select(ADMIN_LIST_COLUMNS).from(properties);
    if (whereCond) listQuery = listQuery.where(whereCond) as any;
    listQuery = listQuery.orderBy(orderClause).limit(take).offset(offset) as any;

    // Run count + page fetch in parallel — sequential was making tab switches feel slow
    const [[{ count: totalCount }], results] = await Promise.all([countQuery, listQuery]);
    const totalPages = Math.ceil(totalCount / take) || 1;
    res.json({ data: results, meta: { totalCount, totalPages, currentPage: page } });
    return;
  }

  const cacheKey = listingCacheKey({ ...req.query, page, limit: take } as Record<string, unknown>);
  const cached = getListingCache(cacheKey);
  if (cached) {
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.json(cached);
    return;
  }

  let countQuery = db.select({ count: sql<number>`count(*)::int` }).from(properties);
  if (whereCond) countQuery = countQuery.where(whereCond) as any;

  let query = db.select(PUBLIC_LIST_COLUMNS).from(properties);
  if (whereCond) query = query.where(whereCond) as any;
  query = query.orderBy(orderClause).limit(take).offset(offset) as any;

  const [[{ count: totalCount }], results] = await Promise.all([countQuery, query]);
  const totalPages = Math.ceil(totalCount / take);

  const payload = {
    data: results.map((p) => maskPropertyForPublic(toPublicListingCard(p))),
    meta: { totalCount, totalPages, currentPage: page }
  };
  
  setListingCache(cacheKey, payload);
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
  res.json(payload);
}));

app.get('/api/my-properties', requireAuth, wrap(async (req: AuthRequest, res) => {
  const results = await db
    .select({
      id: properties.id,
      code: properties.code,
      title: properties.title,
      description: properties.description,
      propertyType: properties.propertyType,
      transactionType: properties.transactionType,
      areaSqm: properties.areaSqm,
      price: properties.price,
      currency: properties.currency,
      neighborhood: properties.neighborhood,
      images: properties.images,
      thumbnailUrl: properties.thumbnailUrl,
      imageCount: properties.imageCount,
      videoLink: properties.videoLink,
      status: properties.status,
      submitterId: properties.submitterId,
      pendingChanges: properties.pendingChanges,
      createdAt: properties.createdAt,
      updatedAt: properties.updatedAt,
      bumpedAt: properties.bumpedAt,
    })
    .from(properties)
    .where(eq(properties.submitterId, req.userId as string))
    .orderBy(desc(properties.updatedAt));

  res.json(results.map((p) => ({ ...p, isOwner: true })));
}));

app.get('/api/properties/:idOrCode', optionalAuth, wrap(async (req: AuthRequest, res) => {
  const key = param(req.params.idOrCode);
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(key);
  const isAdminOrStaff = req.userRole === 'ADMIN' || req.userRole === 'STAFF';
  const hasAuthUser = Boolean(req.userId);
  const isPublicLookup = !isAdminOrStaff && !hasAuthUser && req.query.admin !== 'true';

  if (isPublicLookup) {
    const detailCacheKey = `detail:pub:${key}`;
    const cachedDetail = getListingCache(detailCacheKey);
    if (cachedDetail) {
      const cachedId = (cachedDetail as { id?: string }).id;
      if (cachedId) {
        void db.insert(analytics)
          .values({ propertyId: cachedId, viewsCount: 1 })
          .onConflictDoUpdate({
            target: analytics.propertyId,
            set: { viewsCount: sql`${analytics.viewsCount} + 1` }
          })
          .catch(() => {});
      }
      res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      res.json(cachedDetail);
      return;
    }
  }

  let row: Record<string, any> | undefined;

  // Fast path: read from indexed materialized view (property_details_mv) first
  const mvMatchCond = isUuid
    ? or(eq(propertyDetailsMv.id, key), eq(propertyDetailsMv.code, key))
    : eq(propertyDetailsMv.code, key);

  const [mvRow] = await db
    .select()
    .from(propertyDetailsMv)
    .where(
      isPublicLookup
        ? and(mvMatchCond, inArray(propertyDetailsMv.status, PUBLIC_STATUSES))
        : mvMatchCond,
    )
    .limit(1)
    .catch(() => []);

  if (mvRow) {
    const isOwner = Boolean(req.userId && mvRow.submitterId === req.userId);
    const canViewNonPublic = isAdminOrStaff || isOwner || req.query.admin === 'true';
    if (canViewNonPublic || PUBLIC_STATUSES.includes(mvRow.status)) {
      if (isAdminOrStaff || isOwner) {
        // Attach pendingChanges (not in MV) with a fast indexed PK lookup
        const [metaRow] = await db
          .select({ pendingChanges: properties.pendingChanges })
          .from(properties)
          .where(eq(properties.id, mvRow.id))
          .limit(1);
        row = { ...mvRow, pendingChanges: metaRow?.pendingChanges ?? null };
      } else {
        row = mvRow;
      }
    }
  } else {
    // Fallback if MV doesn't have the row yet (e.g. just created)
    const directMatch = isUuid
      ? or(eq(properties.id, key), eq(properties.code, key))
      : eq(properties.code, key);
    const [p] = await db.select().from(properties).where(directMatch).limit(1);
    if (p) {
      const isOwner = Boolean(req.userId && p.submitterId === req.userId);
      const canViewNonPublic = isAdminOrStaff || isOwner || req.query.admin === 'true';
      if (canViewNonPublic || PUBLIC_STATUSES.includes(p.status)) {
        const [a] = await db.select().from(analytics).where(eq(analytics.propertyId, p.id)).limit(1);
        row = {
          ...p,
          viewsCount: a?.viewsCount ?? 0,
          phoneClicks: a?.phoneClicks ?? 0,
          whatsappClicks: a?.whatsappClicks ?? 0,
          saleContractsCount: a?.saleContractsCount ?? 0,
          rentContractsCount: a?.rentContractsCount ?? 0,
        };
      }
    }
  }

  if (!row) return res.status(404).json({ error: 'Not found' });

  const { viewsCount, phoneClicks, whatsappClicks, saleContractsCount, rentContractsCount, ...baseProperty } = row;
  const isOwner = Boolean(req.userId && baseProperty.submitterId === req.userId);
  const fullProperty: Record<string, any> = {
    ...baseProperty,
    isOwner,
    analytics: {
      propertyId: baseProperty.id,
      viewsCount,
      phoneClicks,
      whatsappClicks,
      saleContractsCount,
      rentContractsCount,
    },
  };

  if (fullProperty.videoLink) {
    const proxyThumb = `/api/video-thumbnail?url=${encodeURIComponent(fullProperty.videoLink)}`;
    if (fullProperty.thumbnailUrl && (fullProperty.thumbnailUrl.includes('fbcdn.net') || fullProperty.thumbnailUrl.includes('facebook.com'))) {
      fullProperty.thumbnailUrl = proxyThumb;
    }
    if (Array.isArray(fullProperty.images)) {
      fullProperty.images = fullProperty.images.map((img: string) =>
        (img && (img.includes('fbcdn.net') || img.includes('facebook.com'))) ? proxyThumb : img
      );
    }
  }

  if (isAdminOrStaff) {
    res.json(fullProperty);
    return;
  }

  if (isOwner) {
    const masked = maskPropertyForPublic(fullProperty);
    res.json({
      ...masked,
      isOwner: true,
      latitude: fullProperty.latitude,
      longitude: fullProperty.longitude,
      pendingChanges: fullProperty.pendingChanges ?? null,
    });
    return;
  }

  const maskedPublic = maskPropertyForPublic(fullProperty);
  if (isPublicLookup) {
    setListingCache(`detail:pub:${key}`, maskedPublic);
    if (baseProperty.code && baseProperty.code !== key) {
      setListingCache(`detail:pub:${baseProperty.code}`, maskedPublic);
    }
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
  }
  void db.insert(analytics)
    .values({ propertyId: baseProperty.id, viewsCount: 1 })
    .onConflictDoUpdate({
      target: analytics.propertyId,
      set: { viewsCount: sql`${analytics.viewsCount} + 1` }
    })
    .catch(() => {});
  return res.json(maskedPublic);
}));

function sanitizePropertyInput(body: Record<string, unknown>) {
  const numOrNull = (val: unknown) => {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  };
  const intOrNull = (val: unknown) => {
    const n = numOrNull(val);
    return n !== null ? Math.round(n) : null;
  };
  const strOrNull = (val: unknown) => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
  };

  return {
    title: String(body.title || 'Untitled'),
    description: String(body.description || ''),
    propertyType: body.propertyType as any,
    transactionType: body.transactionType as any,
    areaSqm: Number(body.areaSqm) || 0,
    price: Number(body.price) || 0,
    currency: body.currency === 'IQD' ? ('IQD' as const) : ('USD' as const),
    neighborhood: String(body.neighborhood || ''),
    frontageMeters: numOrNull(body.frontageMeters),
    streetWidth: numOrNull(body.streetWidth),
    streetWidth2: body.isCorner ? numOrNull(body.streetWidth2) : null,
    isCorner: Boolean(body.isCorner),
    nearestLandmark: strOrNull(body.nearestLandmark),
    dimensions: strOrNull(body.dimensions),
    floors: intOrNull(body.floors),
    bedrooms: intOrNull(body.bedrooms),
    bathrooms: intOrNull(body.bathrooms),
    facing: body.facing && (facingDirectionEnum.enumValues as readonly string[]).includes(String(body.facing)) ? (body.facing as any) : null,
    videoLink: strOrNull(body.videoLink),
    latitude: typeof body.latitude === 'number' ? body.latitude : Number(body.latitude) || 35.556,
    longitude: typeof body.longitude === 'number' ? body.longitude : Number(body.longitude) || 45.432,
  };
}

const FB_RESOLVE_UA =
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

function cleanFacebookTrackingParams(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    ['rdid', 'share_url', 'ref', 'mibextid', 'sfnsn', 'fs', 's', 'extid', '__tn__', 'locale', '_rdr', 'fbclid'].forEach(
      (p) => parsed.searchParams.delete(p),
    );
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/** Prefer a stable Facebook embed URL: /reel/{id}/ or /videos/.../{id}/ */
function canonicalizeFacebookVideoUrl(rawUrl: string): string {
  try {
    const u = rawUrl.trim();
    const reel = u.match(/facebook\.com\/(?:reel|reels)\/(\d+)/i);
    if (reel) return `https://www.facebook.com/reel/${reel[1]}/`;

    const videos = u.match(/facebook\.com\/(?:[^/?#]+\/)?videos\/(?:[^/?#]+\/)?(\d+)/i);
    if (videos) return `https://www.facebook.com/watch/?v=${videos[1]}`;

    const watch = u.match(/[?&]v=(\d{10,})/);
    if (watch && u.includes('facebook.com')) return `https://www.facebook.com/watch/?v=${watch[1]}`;

    return cleanFacebookTrackingParams(u);
  } catch {
    return rawUrl;
  }
}

function extractFacebookUrlFromHtml(html: string): string | null {
  const patterns = [
    /property=["']og:url["']\s+content=["']([^"']+)["']/i,
    /content=["']([^"']+)["']\s+property=["']og:url["']/i,
    /rel=["']canonical["']\s+href=["']([^"']+)["']/i,
    /href=["']([^"']+)["']\s+rel=["']canonical["']/i,
    /https:\/\/(?:www\.)?facebook\.com\/(?:reel|reels)\/\d+/i,
    /https:\/\/(?:www\.)?facebook\.com\/[^"'\\\s]+\/videos\/[^"'\\\s]+/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (!m) continue;
    const raw = m[1] || m[0];
    if (raw && /facebook\.com/i.test(raw)) return raw;
  }
  return null;
}

export async function resolveVideoUrl(rawUrl: string | null | undefined): Promise<string | null> {
  if (!rawUrl) return null;
  let currentUrl = rawUrl.trim();
  if (!currentUrl) return null;

  if (!currentUrl.includes('facebook.com') && !currentUrl.includes('fb.watch')) {
    return currentUrl;
  }

  // Already a reel/video/watch URL — just canonicalize
  if (
    /facebook\.com\/(?:reel|reels)\//i.test(currentUrl) ||
    /facebook\.com\/.*\/videos\//i.test(currentUrl) ||
    /facebook\.com\/watch/i.test(currentUrl)
  ) {
    return canonicalizeFacebookVideoUrl(currentUrl);
  }

  try {
    // Share shortlinks (/share/r/, /share/v/, fb.watch) need GET+follow — HEAD often returns 400
    if (currentUrl.includes('/share/') || currentUrl.includes('fb.watch/')) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent': FB_RESOLVE_UA,
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      // Final URL after redirects (e.g. /reel/123...)
      if (res.url && res.url !== currentUrl) {
        currentUrl = res.url;
      }

      // If still a share link, parse HTML meta (og:url / canonical)
      if (currentUrl.includes('/share/') || currentUrl.includes('fb.watch')) {
        const html = await res.text();
        const fromHtml = extractFacebookUrlFromHtml(html);
        if (fromHtml) currentUrl = fromHtml;
      }
    } else if (!currentUrl.includes('/reel/') && !currentUrl.includes('/videos/')) {
      // Numeric id → try watch redirect
      const numericIdMatch = currentUrl.match(/(\d{10,})/);
      if (numericIdMatch) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 8000);
          const watchRes = await fetch(`https://www.facebook.com/watch/?v=${numericIdMatch[1]}`, {
            method: 'GET',
            redirect: 'follow',
            headers: { 'User-Agent': FB_RESOLVE_UA, Accept: 'text/html' },
            signal: controller.signal,
          });
          clearTimeout(timeout);
          if (watchRes.url) currentUrl = watchRes.url;
        } catch {
          /* keep current */
        }
      }
    }

    return canonicalizeFacebookVideoUrl(currentUrl);
  } catch (e) {
    console.warn('[VideoResolver] Could not resolve video URL redirect:', e);
    return canonicalizeFacebookVideoUrl(currentUrl);
  }
}

app.get('/api/resolve-video-url', wrap(async (req, res) => {
  const url = String(req.query.url || '');
  if (!url) {
    res.json({ resolvedUrl: '' });
    return;
  }
  const resolved = await resolveVideoUrl(url);
  res.json({ resolvedUrl: resolved || url });
}));

app.get('/api/video-thumbnail', wrap(async (req, res) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) {
    res.redirect(302, 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800');
    return;
  }

  const result = await fetchVideoThumbnailBuffer(rawUrl);
  if (result) {
    res.set({
      'Content-Type': result.contentType,
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
    });
    res.send(result.buffer);
    return;
  }

  res.redirect(302, 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800');
}));

async function attachPropertyOwner(
  propCode: string,
  ownerData: { customerName?: string; phone?: string; email?: string | null; profileId?: string | null; contactId?: string; notes?: string } | null
) {
  if (!ownerData || !propCode) return null;
  const ownerTag = `OWNER_OF:${propCode}`;

  try {
    const allCrm = await db.select().from(crmEntries);

    // Remove existing owner tag from any CRM entries for this property
    for (const item of allCrm) {
      if (item.propertyInterests?.includes(ownerTag)) {
        const updated = item.propertyInterests.filter((t) => t !== ownerTag);
        await db.update(crmEntries).set({ propertyInterests: updated }).where(eq(crmEntries.id, item.id));
      }
    }

    const customerName = ownerData.customerName?.trim();
    const phone = ownerData.phone?.trim();
    if (!customerName || !phone) return null;

    if (ownerData.contactId) {
      const existing = allCrm.find((c) => c.id === ownerData.contactId);
      if (existing) {
        const interests = Array.from(new Set([...(existing.propertyInterests || []), 'ROLE:SELLER', ownerTag]));
        const [updated] = await db
          .update(crmEntries)
          .set({
            customerName,
            phone,
            email: ownerData.email ?? existing.email,
            profileId: ownerData.profileId ?? existing.profileId,
            propertyInterests: interests,
          })
          .where(eq(crmEntries.id, ownerData.contactId))
          .returning();
        return updated;
      }
    }

    // Check by profileId, phone, or email
    const existingMatch =
      (ownerData.profileId ? allCrm.find((c) => c.profileId === ownerData.profileId) : undefined) ||
      allCrm.find((c) => c.phone?.trim() === phone) ||
      (ownerData.email ? allCrm.find((c) => c.email?.toLowerCase() === ownerData.email?.toLowerCase()) : undefined);

    if (existingMatch) {
      const interests = Array.from(new Set([...(existingMatch.propertyInterests || []), 'ROLE:SELLER', ownerTag]));
      const [updated] = await db
        .update(crmEntries)
        .set({
          customerName,
          phone,
          email: ownerData.email ?? existingMatch.email,
          profileId: ownerData.profileId ?? existingMatch.profileId,
          propertyInterests: interests,
        })
        .where(eq(crmEntries.id, existingMatch.id))
        .returning();
      return updated;
    }

    // Otherwise insert new CRM entry
    const [created] = await db
      .insert(crmEntries)
      .values({
        profileId: ownerData.profileId ?? null,
        customerName,
        phone,
        email: ownerData.email ?? null,
        notes: ownerData.notes || `خاوەنی موڵکی #${propCode}`,
        propertyInterests: ['ROLE:SELLER', ownerTag],
        status: 'LEAD',
      })
      .returning();
    return created;
  } catch (err) {
    console.warn('[AttachPropertyOwner] Error attaching owner:', err);
    return null;
  }
}

async function upsertProfileCrmContact(profile: {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
}) {
  try {
    const phone = profile.phone.trim();
    const customerName = profile.fullName.trim();
    if (!phone || !customerName) return null;

    const allCrm = await db.select().from(crmEntries);
    const existing =
      allCrm.find((c) => c.profileId === profile.id) ||
      allCrm.find((c) => c.phone?.trim() === phone) ||
      (profile.email ? allCrm.find((c) => c.email?.toLowerCase() === profile.email?.toLowerCase()) : undefined);

    if (existing) {
      const interests = Array.from(new Set([...(existing.propertyInterests || []), 'ROLE:SELLER']));
      const [updated] = await db
        .update(crmEntries)
        .set({
          profileId: profile.id,
          customerName,
          phone,
          email: profile.email ?? existing.email,
          propertyInterests: interests,
        })
        .where(eq(crmEntries.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(crmEntries)
      .values({
        profileId: profile.id,
        customerName,
        phone,
        email: profile.email ?? null,
        notes: 'هەژماری شەخسی تۆمارکراو',
        propertyInterests: ['ROLE:SELLER'],
        status: 'LEAD',
      })
      .returning();
    return created;
  } catch (err) {
    console.warn('[UpsertProfileCrmContact] Error:', err);
    return null;
  }
}

const TRACKED_EDIT_FIELDS = [
  'title',
  'description',
  'propertyType',
  'transactionType',
  'areaSqm',
  'price',
  'currency',
  'neighborhood',
  'frontageMeters',
  'streetWidth',
  'streetWidth2',
  'isCorner',
  'nearestLandmark',
  'dimensions',
  'floors',
  'bedrooms',
  'bathrooms',
  'facing',
  'videoLink',
  'images',
] as const;

function valuesEqual(a: unknown, b: unknown): boolean {
  const norm = (v: unknown) => {
    if (v === undefined || v === '') return null;
    return v;
  };
  const na = norm(a);
  const nb = norm(b);
  if (Array.isArray(na) && Array.isArray(nb)) {
    return na.length === nb.length && na.every((v, i) => v === nb[i]);
  }
  return na === nb;
}

app.post('/api/properties', requireAuth, wrap(async (req: AuthRequest, res) => {
  const isStaffOrAdmin = req.userRole === 'ADMIN' || req.userRole === 'STAFF';

  let submitterProfile: typeof profiles.$inferSelect | undefined;
  if (!isStaffOrAdmin) {
    const [p] = await db.select().from(profiles).where(eq(profiles.id, req.userId as string)).limit(1);
    submitterProfile = p;
    if (!p?.phone?.trim()) {
      res.status(400).json({ error: 'PHONE_REQUIRED' });
      return;
    }
  }

  let code = isStaffOrAdmin && typeof req.body.code === 'string' ? req.body.code.trim() : '';
  if (code) {
    const existing = await db.select({ id: properties.id }).from(properties).where(eq(properties.code, code)).limit(1);
    if (existing.length > 0) {
      res.status(400).json({ error: 'Property code already exists (ئەم کۆدە پێشتر بەکارهاتووە)' });
      return;
    }
  } else {
    code = await generatePropertyCode();
  }

  const sanitized = sanitizePropertyInput(req.body);
  const images = Array.isArray(req.body.images) ? (req.body.images as string[]).filter(Boolean) : [];
  const resolvedVideoLink = await resolveVideoUrl(sanitized.videoLink);

  if (!images.length && !resolvedVideoLink) {
    res.status(400).json({ error: 'At least one photo or a video link is required' });
    return;
  }

  const videoThumb =
    images.length === 0 && resolvedVideoLink
      ? await resolveVideoThumbnail(resolvedVideoLink)
      : null;
  const media = syncPropertyMedia(images, videoThumb);

  // Staff/admin listings go live immediately; personal/client submissions wait for admin approval
  const status = isStaffOrAdmin ? 'APPROVED' : 'PENDING';

  const [property] = await db
    .insert(properties)
    .values({
      ...sanitized,
      videoLink: resolvedVideoLink,
      ...media,
      code,
      status,
      submitterId: req.userId,
    })
    .returning();

  if (isStaffOrAdmin && req.body.ownerContact) {
    await attachPropertyOwner(property.code, req.body.ownerContact);
  } else if (!isStaffOrAdmin && submitterProfile?.phone) {
    await attachPropertyOwner(property.code, {
      profileId: submitterProfile.id,
      customerName: submitterProfile.fullName,
      phone: submitterProfile.phone,
      email: submitterProfile.email,
      notes: `خاوەنی موڵکی #${property.code}`,
    });
  }

  await db.insert(analytics).values({ propertyId: property.id });
  invalidateListingCache();
  res.json(property);

  // Translate Kurdish description & nearestLandmark into Arabic & English in the background
  // so the user gets an instant response on Submit without waiting for Gemini.
  void translatePropertyTexts({
    description: sanitized.description,
    nearestLandmark: sanitized.nearestLandmark,
  })
    .then(async (translations) => {
      if (
        translations.descriptionAr ||
        translations.descriptionEn ||
        translations.nearestLandmarkAr ||
        translations.nearestLandmarkEn
      ) {
        await db.update(properties).set(translations).where(eq(properties.id, property.id));
        invalidateListingCache();
      }
    })
    .catch((err) => console.warn('[GeminiTranslate] Background create translation error:', err));
}));

app.post('/api/properties/:id/bump', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (req, res) => {
  const target = param(req.params.id);
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(target);
  const matchCond = isUuid
    ? or(eq(properties.id, target), eq(properties.code, target))
    : eq(properties.code, target);

  const [existing] = await db.select({ id: properties.id }).from(properties).where(matchCond).limit(1);
  if (!existing) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }

  const now = new Date();
  await db.update(properties).set({ bumpedAt: now }).where(eq(properties.id, existing.id));
  invalidateListingCache();
  res.json({ ok: true, bumpedAt: now.toISOString() });
}));

app.patch('/api/properties/:id', requireAuth, wrap(async (req: AuthRequest, res) => {
  const target = param(req.params.id);
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(target);
  const matchCond = isUuid
    ? or(eq(properties.id, target), eq(properties.code, target))
    : eq(properties.code, target);

  const [existing] = await db.select().from(properties).where(matchCond).limit(1);
  if (!existing) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }

  const isStaffOrAdmin = req.userRole === 'ADMIN' || req.userRole === 'STAFF';
  const isOwner = Boolean(req.userId && existing.submitterId === req.userId);
  if (!isStaffOrAdmin && !isOwner) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const body = { ...req.body } as Record<string, unknown>;
  const updateData: Record<string, unknown> = {};

  if (isStaffOrAdmin && typeof body.code === 'string' && body.code.trim()) {
    const newCode = body.code.trim();
    if (newCode !== existing.code) {
      const codeCheck = await db.select({ id: properties.id }).from(properties).where(eq(properties.code, newCode)).limit(1);
      if (codeCheck.length > 0) {
        res.status(400).json({ error: 'Property code already exists (ئەم کۆدە پێشتر بەکارهاتووە)' });
        return;
      }
      updateData.code = newCode;
    }
  }

  const numOrNull = (val: unknown) => {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  };
  const intOrNull = (val: unknown) => {
    const n = numOrNull(val);
    return n !== null ? Math.round(n) : null;
  };
  const strOrNull = (val: unknown) => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
  };

  if (body.title !== undefined) updateData.title = String(body.title || '');
  if (body.description !== undefined) updateData.description = String(body.description || '');
  if (body.propertyType !== undefined) updateData.propertyType = body.propertyType as any;
  if (body.transactionType !== undefined) updateData.transactionType = body.transactionType as any;
  if (body.areaSqm !== undefined) updateData.areaSqm = Number(body.areaSqm) || 0;
  if (body.price !== undefined) updateData.price = Number(body.price) || 0;
  if (body.currency !== undefined) updateData.currency = body.currency === 'IQD' ? 'IQD' : 'USD';
  if (body.neighborhood !== undefined) updateData.neighborhood = String(body.neighborhood || '');
  if (body.frontageMeters !== undefined) updateData.frontageMeters = numOrNull(body.frontageMeters);
  if (body.streetWidth !== undefined) updateData.streetWidth = numOrNull(body.streetWidth);
  if (body.isCorner !== undefined) updateData.isCorner = Boolean(body.isCorner);
  if (body.streetWidth2 !== undefined) updateData.streetWidth2 = body.isCorner ? numOrNull(body.streetWidth2) : null;
  if (body.nearestLandmark !== undefined) updateData.nearestLandmark = strOrNull(body.nearestLandmark);
  if (body.dimensions !== undefined) updateData.dimensions = strOrNull(body.dimensions);
  if (body.floors !== undefined) updateData.floors = intOrNull(body.floors);
  if (body.bedrooms !== undefined) updateData.bedrooms = intOrNull(body.bedrooms);
  if (body.bathrooms !== undefined) updateData.bathrooms = intOrNull(body.bathrooms);
  if (body.facing !== undefined) {
    updateData.facing = body.facing && (facingDirectionEnum.enumValues as readonly string[]).includes(String(body.facing)) ? (body.facing as any) : null;
  }
  if (body.latitude !== undefined) updateData.latitude = typeof body.latitude === 'number' ? body.latitude : Number(body.latitude) || 35.556;
  if (body.longitude !== undefined) updateData.longitude = typeof body.longitude === 'number' ? body.longitude : Number(body.longitude) || 45.432;

  if (isStaffOrAdmin && body.status !== undefined && ['PENDING', 'APPROVED', 'REJECTED', 'SOLD', 'RENTED'].includes(String(body.status))) {
    updateData.status = body.status as any;
  }

  if (body.videoLink !== undefined) {
    if (typeof body.videoLink === 'string' && body.videoLink.trim()) {
      updateData.videoLink = await resolveVideoUrl(body.videoLink);
    } else {
      updateData.videoLink = null;
    }
  }

  if (Array.isArray(body.images)) {
    const images = (body.images as string[]).filter(Boolean);
    let videoThumb: string | null = null;
    if (images.length === 0) {
      const link =
        updateData.videoLink !== undefined
          ? (updateData.videoLink as string | null)
          : (existing.videoLink ?? null);
      videoThumb = await resolveVideoThumbnail(link);
    }
    Object.assign(updateData, syncPropertyMedia(images, videoThumb));
  }

  let finalUpdateData: Record<string, unknown> = updateData;

  if (!isStaffOrAdmin) {
    // Personal owner edit -> track field diffs for admin review
    const prevChanges = (existing.pendingChanges as PendingChangesPayload | null)?.changes ?? {};
    const mergedChanges: PendingChangesPayload['changes'] = { ...prevChanges };

    for (const field of TRACKED_EDIT_FIELDS) {
      if (!(field in updateData)) continue;
      const originalBefore = field in prevChanges ? prevChanges[field].before : (existing as any)[field];
      const nextAfter = updateData[field];
      if (!valuesEqual(originalBefore, nextAfter)) {
        mergedChanges[field] = { before: originalBefore ?? null, after: nextAfter ?? null };
      } else {
        delete mergedChanges[field];
      }
    }

    const nextPendingPayload: PendingChangesPayload | null =
      Object.keys(mergedChanges).length > 0
        ? {
            editedAt: new Date().toISOString(),
            editedById: req.userId as string,
            wasApproved:
              existing.status === 'APPROVED' ||
              Boolean((existing.pendingChanges as PendingChangesPayload | null)?.wasApproved),
            changes: mergedChanges,
          }
        : null;

    if (existing.status === 'PENDING') {
      // Never approved yet -> update draft columns directly while remaining PENDING
      finalUpdateData.status = 'PENDING';
      finalUpdateData.pendingChanges = nextPendingPayload;
    } else {
      // Already live (e.g. APPROVED) -> keep live columns & status untouched until office approves
      finalUpdateData = {
        pendingChanges: nextPendingPayload,
        updatedAt: new Date(),
      };
    }
  } else {
    // Admin/Staff approval of a PENDING or edited property applies staged changes, bumps to top & clears diff
    if (updateData.status === 'APPROVED' || body.approvePendingChanges === true) {
      const staged = (existing.pendingChanges as PendingChangesPayload | null)?.changes;
      const hasExplicitFieldEdits = TRACKED_EDIT_FIELDS.some((f) => f in updateData);

      if (staged && !hasExplicitFieldEdits) {
        for (const [field, diff] of Object.entries(staged)) {
          if ((TRACKED_EDIT_FIELDS as readonly string[]).includes(field)) {
            finalUpdateData[field] = diff.after;
          }
        }
        if ('images' in finalUpdateData || 'videoLink' in finalUpdateData) {
          const nextImages = Array.isArray(finalUpdateData.images)
            ? (finalUpdateData.images as string[]).filter(Boolean)
            : (existing.images ?? []);
          const nextVideo =
            'videoLink' in finalUpdateData
              ? (finalUpdateData.videoLink as string | null)
              : (existing.videoLink ?? null);
          const videoThumb =
            nextImages.length === 0 && nextVideo
              ? await resolveVideoThumbnail(nextVideo)
              : null;
          Object.assign(finalUpdateData, syncPropertyMedia(nextImages, videoThumb));
        }
      }

      finalUpdateData.status = 'APPROVED';
      if (existing.status === 'PENDING' || existing.pendingChanges) {
        finalUpdateData.bumpedAt = new Date();
      }
      finalUpdateData.pendingChanges = null;
    }
    if (body.ownerContact !== undefined) {
      await attachPropertyOwner(existing.code, body.ownerContact as any);
    }
  }

  const nextDesc =
    'description' in finalUpdateData
      ? String(finalUpdateData.description ?? '')
      : existing.description;
  const nextLandmark =
    'nearestLandmark' in finalUpdateData
      ? (finalUpdateData.nearestLandmark as string | null)
      : existing.nearestLandmark;
  const descChanged = 'description' in finalUpdateData && nextDesc !== existing.description;
  const landmarkChanged =
    'nearestLandmark' in finalUpdateData && nextLandmark !== existing.nearestLandmark;

  if (descChanged) {
    finalUpdateData.descriptionAr = null;
    finalUpdateData.descriptionEn = null;
  }
  if (landmarkChanged) {
    finalUpdateData.nearestLandmarkAr = null;
    finalUpdateData.nearestLandmarkEn = null;
  }

  const [property] = await db.update(properties)
    .set(finalUpdateData)
    .where(eq(properties.id, existing.id))
    .returning();
  invalidateListingCache();
  res.json(property);

  // Re-translate changed text in the background so edits return immediately
  if (descChanged || landmarkChanged) {
    void translatePropertyTexts({
      description: descChanged ? nextDesc : null,
      nearestLandmark: landmarkChanged ? nextLandmark : null,
    })
      .then(async (translated) => {
        const patch: Record<string, unknown> = {};
        if (descChanged) {
          patch.descriptionAr = translated.descriptionAr;
          patch.descriptionEn = translated.descriptionEn;
        }
        if (landmarkChanged) {
          patch.nearestLandmarkAr = translated.nearestLandmarkAr;
          patch.nearestLandmarkEn = translated.nearestLandmarkEn;
        }
        await db.update(properties).set(patch).where(eq(properties.id, existing.id));
        invalidateListingCache();
      })
      .catch((err) => console.warn('[GeminiTranslate] Background update translation error:', err));
  }
}));

// On-demand translation for existing properties that were created before Gemini translation was enabled
app.post('/api/properties/:id/translate', wrap(async (req, res) => {
  const target = param(req.params.id);
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(target);
  const matchCond = isUuid
    ? or(eq(properties.id, target), eq(properties.code, target))
    : eq(properties.code, target);

  const [existing] = await db.select().from(properties).where(matchCond).limit(1);
  if (!existing) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }

  const needsDesc = Boolean(existing.description?.trim()) && (!existing.descriptionAr || !existing.descriptionEn);
  const needsLandmark =
    Boolean(existing.nearestLandmark?.trim()) && (!existing.nearestLandmarkAr || !existing.nearestLandmarkEn);

  if (!needsDesc && !needsLandmark) {
    res.json({
      descriptionAr: existing.descriptionAr ?? null,
      descriptionEn: existing.descriptionEn ?? null,
      nearestLandmarkAr: existing.nearestLandmarkAr ?? null,
      nearestLandmarkEn: existing.nearestLandmarkEn ?? null,
    });
    return;
  }

  const translated = await translatePropertyTexts({
    description: needsDesc ? existing.description : null,
    nearestLandmark: needsLandmark ? existing.nearestLandmark : null,
  });

  const patch: Record<string, unknown> = {};
  if (needsDesc && (translated.descriptionAr || translated.descriptionEn)) {
    patch.descriptionAr = translated.descriptionAr;
    patch.descriptionEn = translated.descriptionEn;
  }
  if (needsLandmark && (translated.nearestLandmarkAr || translated.nearestLandmarkEn)) {
    patch.nearestLandmarkAr = translated.nearestLandmarkAr;
    patch.nearestLandmarkEn = translated.nearestLandmarkEn;
  }

  if (Object.keys(patch).length > 0) {
    await db.update(properties).set(patch).where(eq(properties.id, existing.id));
    invalidateListingCache();
  }

  res.json({
    descriptionAr: (patch.descriptionAr as string | null) ?? existing.descriptionAr ?? null,
    descriptionEn: (patch.descriptionEn as string | null) ?? existing.descriptionEn ?? null,
    nearestLandmarkAr: (patch.nearestLandmarkAr as string | null) ?? existing.nearestLandmarkAr ?? null,
    nearestLandmarkEn: (patch.nearestLandmarkEn as string | null) ?? existing.nearestLandmarkEn ?? null,
  });
}));

app.delete('/api/properties/:id', requireAuth, requireRole('ADMIN'), wrap(async (req, res) => {
  const target = param(req.params.id);
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(target);
  const matchCond = isUuid 
    ? or(eq(properties.id, target), eq(properties.code, target))
    : eq(properties.code, target);

  const [existing] = await db.select({ id: properties.id }).from(properties).where(matchCond);
  if (!existing) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }
  await db.delete(analytics).where(eq(analytics.propertyId, existing.id));
  await db.delete(contracts).where(eq(contracts.propertyId, existing.id));
  await db.delete(properties).where(eq(properties.id, existing.id));
  invalidateListingCache();
  res.json({ success: true });
}));

app.post('/api/properties/:id/analytics', wrap(async (req, res) => {
  const { event } = req.body as { event: 'phone' | 'whatsapp' };
  const field = event === 'phone' ? analytics.phoneClicks : analytics.whatsappClicks;
  await db.update(analytics)
    .set({ [event === 'phone' ? 'phoneClicks' : 'whatsappClicks']: sql`${field} + 1` })
    .where(eq(analytics.propertyId, param(req.params.id)));
  res.json({ ok: true });
}));

// ——— CRM ———
app.get('/api/crm', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (_req, res) => {
  const entries = await db.select().from(crmEntries).orderBy(desc(crmEntries.updatedAt));
  res.json(entries);
}));

app.post('/api/crm', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (req, res) => {
  const [entry] = await db.insert(crmEntries).values(req.body).returning();
  res.json(entry);
}));

app.patch('/api/crm/:id', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (req, res) => {
  const [entry] = await db.update(crmEntries)
    .set(req.body)
    .where(eq(crmEntries.id, param(req.params.id)))
    .returning();
  res.json(entry);
}));

app.delete('/api/crm/:id', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (req, res) => {
  await db.delete(crmEntries).where(eq(crmEntries.id, param(req.params.id)));
  res.json({ ok: true });
}));

// ——— Property Owner Contact (Admin & Staff Only) ———
app.get('/api/properties/:id/owner', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (req, res) => {
  const target = param(req.params.id);
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(target);
  const matchCond = isUuid 
    ? or(eq(properties.id, target), eq(properties.code, target))
    : eq(properties.code, target);

  const [prop] = await db.select({ id: properties.id, code: properties.code }).from(properties).where(matchCond).limit(1);
  if (!prop) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }

  const allCrm = await db.select().from(crmEntries);
  const owner = allCrm.find((e) =>
    e.propertyInterests?.includes(`OWNER_OF:${prop.code}`) ||
    e.propertyInterests?.includes(`OWNER_OF:${prop.id}`)
  ) || null;

  res.json({ owner });
}));

app.post('/api/properties/:id/owner', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (req, res) => {
  const target = param(req.params.id);
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(target);
  const matchCond = isUuid 
    ? or(eq(properties.id, target), eq(properties.code, target))
    : eq(properties.code, target);

  const [prop] = await db.select({ id: properties.id, code: properties.code }).from(properties).where(matchCond).limit(1);
  if (!prop) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }

  const owner = await attachPropertyOwner(prop.code, req.body);
  res.json({ ok: true, owner });
}));

// ——— Contracts ———
app.get('/api/contracts', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (_req, res) => {
  const results = await db.query.contracts.findMany({
    with: { property: true },
    orderBy: (contracts, { desc }) => [desc(contracts.date)],
  });
  res.json(results);
}));

app.post('/api/contracts', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (req, res) => {
  const [contract] = await db.insert(contracts).values({
    ...req.body,
    date: req.body.date ? new Date(req.body.date) : new Date(),
  }).returning();
  
  const analyticsField = req.body.contractType === 'SALE' ? analytics.saleContractsCount : analytics.rentContractsCount;
  
  await db.update(analytics)
    .set({ [req.body.contractType === 'SALE' ? 'saleContractsCount' : 'rentContractsCount']: sql`${analyticsField} + 1` })
    .where(eq(analytics.propertyId, req.body.propertyId));

  const newStatus = req.body.contractType === 'SALE' ? 'SOLD' : 'RENTED';
  await db.update(properties)
    .set({ status: newStatus })
    .where(eq(properties.id, req.body.propertyId));

  res.json(contract);
}));

// ——— Analytics dashboard ———
app.get('/api/analytics/dashboard', requireAuth, requireRole('ADMIN', 'STAFF'), wrap(async (_req, res) => {
  const all = await db.query.analytics.findMany({
    with: {
      property: {
        columns: { code: true, title: true, status: true }
      }
    }
  });

  const [{ count: sold }] = await db.select({ count: count() }).from(properties).where(eq(properties.status, 'SOLD'));
  const [{ count: rented }] = await db.select({ count: count() }).from(properties).where(eq(properties.status, 'RENTED'));
  const [{ count: pending }] = await db
    .select({ count: count() })
    .from(properties)
    .where(or(eq(properties.status, 'PENDING'), sql`${properties.pendingChanges} IS NOT NULL`));
  const [{ count: active }] = await db.select({ count: count() }).from(properties).where(eq(properties.status, 'APPROVED'));

  const totals = all.reduce(
    (acc, a) => ({
      views: acc.views + a.viewsCount,
      phone: acc.phone + a.phoneClicks,
      whatsapp: acc.whatsapp + a.whatsappClicks,
    }),
    { views: 0, phone: 0, whatsapp: 0 }
  );

  const topProperties = [...all]
    .sort((a, b) => b.viewsCount - a.viewsCount)
    .slice(0, 10);

  res.json({ totals, sold, rented, pending, active, topProperties });
}));

// ——— Profile ———
app.get('/api/me', requireAuth, wrap(async (req: AuthRequest, res) => {
  res.set('Cache-Control', 'no-store');
  const [profile] = await db.select().from(profiles).where(eq(profiles.id, req.userId as string));
  if (!profile) {
    res.json(null);
    return;
  }
  const [linkedStaff] = await db
    .select({
      photoUrl: staff.photoUrl,
      phoneNumber: staff.phoneNumber,
      position: staff.position,
    })
    .from(staff)
    .where(and(eq(staff.profileId, profile.id), eq(staff.active, true)))
    .limit(1);

  const effectivePhone = profile.phone?.trim() || linkedStaff?.phoneNumber || null;

  res.json({
    ...profile,
    phone: effectivePhone,
    needsProfileCompletion: profile.role === 'CLIENT' && !profile.phone?.trim(),
    username: emailToUsername(profile.email),
    photoUrl: profile.photoUrl || linkedStaff?.photoUrl || null,
    phoneNumber: effectivePhone,
    position: linkedStaff?.position ?? null,
  });
}));

app.put('/api/me/profile', requireAuth, wrap(async (req: AuthRequest, res) => {
  const fullName = String(req.body?.fullName ?? '').trim();
  const phone = String(req.body?.phone ?? '').trim();
  const hasPhotoField = req.body && 'photoUrl' in req.body;
  const photoUrl = hasPhotoField
    ? (typeof req.body.photoUrl === 'string' && req.body.photoUrl.trim() ? req.body.photoUrl.trim() : null)
    : undefined;

  if (fullName.length < 2) {
    res.status(400).json({ error: 'تکایە ناوی تەواوت بنووسە' });
    return;
  }

  const digitsOnly = phone.replace(/\D/g, '');
  if (req.userRole === 'CLIENT' && digitsOnly.length < 7) {
    res.status(400).json({ error: 'تکایە ژمارە تەلەفۆنێکی دروست بنووسە' });
    return;
  }

  const updateFields: Record<string, unknown> = {
    fullName,
    phone: phone || null,
  };
  if (hasPhotoField) {
    updateFields.photoUrl = photoUrl;
  }

  const [updated] = await db
    .update(profiles)
    .set(updateFields)
    .where(eq(profiles.id, req.userId as string))
    .returning();

  if (!updated) {
    res.status(404).json({ error: 'Profile not found' });
    return;
  }

  // Keep linked staff record in sync if user is staff
  if (hasPhotoField || fullName || phone) {
    const staffPatch: Record<string, unknown> = {};
    if (hasPhotoField) staffPatch.photoUrl = photoUrl;
    if (phone) staffPatch.phoneNumber = phone;
    if (Object.keys(staffPatch).length > 0) {
      await db.update(staff).set(staffPatch).where(eq(staff.profileId, updated.id)).catch(() => {});
    }
  }

  // Sync name, phone & avatar into Supabase Auth user_metadata so profile stays hydrated across devices
  if (updated.googleAuthId) {
    try {
      const admin = createSupabaseAdmin();
      const nextMeta: Record<string, unknown> = {
        full_name: updated.fullName,
        phone: updated.phone ?? undefined,
        profile_completed: Boolean(updated.phone?.trim()),
      };
      if (hasPhotoField) {
        nextMeta.avatar_url = photoUrl ?? '';
      }
      await admin.auth.admin.updateUserById(updated.googleAuthId, {
        user_metadata: nextMeta,
      });
    } catch (err) {
      console.warn('[Profile] Supabase user_metadata sync warning:', err);
    }
  }

  // Sync personal account into Customer Contacts (CRM) and attach to any submitted properties
  if (updated.role === 'CLIENT' && updated.phone) {
    await upsertProfileCrmContact({
      id: updated.id,
      fullName: updated.fullName,
      phone: updated.phone,
      email: updated.email,
    });

    const userProps = await db
      .select({ code: properties.code })
      .from(properties)
      .where(eq(properties.submitterId, updated.id));

    for (const p of userProps) {
      await attachPropertyOwner(p.code, {
        profileId: updated.id,
        customerName: updated.fullName,
        phone: updated.phone,
        email: updated.email,
        notes: `خاوەنی موڵکی #${p.code}`,
      });
    }
  }

  res.json({
    ...updated,
    phone: updated.phone ?? null,
    phoneNumber: updated.phone ?? null,
    needsProfileCompletion: updated.role === 'CLIENT' && !updated.phone?.trim(),
    username: emailToUsername(updated.email),
  });
}));

app.put('/api/me/password', requireAuth, wrap(async (req: AuthRequest, res) => {
  const password = String(req.body?.password ?? '');
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters' });
    return;
  }

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, req.userId as string))
    .limit(1);

  if (!profile?.googleAuthId) {
    res.status(400).json({ error: 'Auth account not linked' });
    return;
  }

  const admin = createSupabaseAdmin();
  const { error } = await admin.auth.admin.updateUserById(profile.googleAuthId, {
    password,
    email_confirm: true,
  });
  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.json({ ok: true });
}));

app.delete('/api/me', requireAuth, wrap(async (req: AuthRequest, res) => {
  if (req.userRole === 'ADMIN' || req.userRole === 'STAFF') {
    res.status(403).json({ error: 'ئەکاونتی ئەدمین و تیمی فرۆشتن ناتوانرێت لێرەوە بسڕێتەوە.' });
    return;
  }

  const userId = req.userId as string;
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);

  if (!profile) {
    res.status(404).json({ error: 'Profile not found' });
    return;
  }

  // Ensure client contact and property ownership links remain preserved in CRM for Admin & Sales Team
  const userProps = await db
    .select({ code: properties.code })
    .from(properties)
    .where(eq(properties.submitterId, profile.id));

  if (profile.phone?.trim()) {
    await upsertProfileCrmContact({
      id: profile.id,
      fullName: profile.fullName,
      phone: profile.phone,
      email: profile.email,
    });
    for (const p of userProps) {
      await attachPropertyOwner(p.code, {
        profileId: profile.id,
        customerName: profile.fullName,
        phone: profile.phone,
        email: profile.email,
        notes: `خاوەنی موڵکی #${p.code} (ئەکاونت سڕاوەتەوە)`,
      });
    }
  }

  // Detach profile reference from CRM & properties while keeping all properties and CRM contacts intact
  await db
    .update(crmEntries)
    .set({ profileId: null })
    .where(eq(crmEntries.profileId, profile.id));

  await db
    .update(properties)
    .set({ submitterId: null })
    .where(eq(properties.submitterId, profile.id));

  // Delete profile row
  await db.delete(profiles).where(eq(profiles.id, profile.id));

  // Delete Supabase Auth account so user cannot sign back in with the deleted credentials
  if (profile.googleAuthId) {
    try {
      const admin = createSupabaseAdmin();
      const { error } = await admin.auth.admin.deleteUser(profile.googleAuthId);
      if (error) {
        console.warn('[DeleteAccount] Supabase auth deleteUser warning:', error.message);
      }
    } catch (err) {
      console.warn('[DeleteAccount] Supabase auth deleteUser error:', err);
    }
  }

  res.json({ ok: true });
}));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

if (process.env.NODE_ENV !== 'production') {
  app.post('/api/dev/ensure-test-users', wrap(async (_req, res) => {
    try {
      const results = await ensureTestUsers();
      res.json({ ok: true, results });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Setup failed';
      res.status(500).json({ error: message });
    }
  }));
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const PROPERTY_TYPE_KU: Record<string, string> = {
  HOUSE: 'خانوو',
  APARTMENT: 'شوقە',
  VILLA: 'ڤێلا',
  LAND: 'زەوی',
  COMMERCIAL: 'بازرگانی',
  SHOP: 'دوکان',
  FARM: 'کێڵگە',
};

const TRANSACTION_TYPE_KU: Record<string, string> = {
  FOR_SALE: 'فرۆشتن',
  FOR_RENT: 'کرێ',
  FOR_EXCHANGE: 'گۆڕینەوە',
};

async function buildPropertyOgMeta(codeOrId: string): Promise<{
  title: string;
  description: string;
  image: string;
  url: string;
} | null> {
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(codeOrId);
  const matchCond = isUuid
    ? or(eq(properties.id, codeOrId), eq(properties.code, codeOrId))
    : eq(properties.code, codeOrId);

  const [p] = await db
    .select({
      code: properties.code,
      title: properties.title,
      description: properties.description,
      propertyType: properties.propertyType,
      transactionType: properties.transactionType,
      neighborhood: properties.neighborhood,
      areaSqm: properties.areaSqm,
      price: properties.price,
      currency: properties.currency,
      images: properties.images,
      thumbnailUrl: properties.thumbnailUrl,
      videoLink: properties.videoLink,
    })
    .from(properties)
    .where(and(matchCond, inArray(properties.status, PUBLIC_STATUSES)))
    .limit(1);

  if (!p) return null;

  const typeLabel = PROPERTY_TYPE_KU[p.propertyType] || p.propertyType;
  const txLabel = TRANSACTION_TYPE_KU[p.transactionType] || p.transactionType;
  const ogTitle = `${typeLabel} (${txLabel}) — ${p.neighborhood} · #${p.code}`;
  const priceText =
    p.currency === 'IQD'
      ? `${Number(p.price).toLocaleString('en-US')} IQD`
      : `$${Number(p.price).toLocaleString('en-US')}`;
  const snippet = (p.description || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  const ogDesc = `${priceText} · ${p.areaSqm} m²${snippet ? ` — ${snippet}` : ''}`;

  const rawImg = (Array.isArray(p.images) && p.images.find(Boolean)) || p.thumbnailUrl || '';
  let ogImage = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200';
  if (rawImg && rawImg.startsWith('http') && !rawImg.includes('fbcdn.net') && !rawImg.includes('facebook.com')) {
    ogImage = rawImg;
  } else if (p.videoLink) {
    ogImage = `https://api.houseland.app/api/video-thumbnail?url=${encodeURIComponent(p.videoLink)}`;
  } else if (rawImg && rawImg.startsWith('/')) {
    ogImage = `https://api.houseland.app${rawImg}`;
  }

  return {
    title: ogTitle,
    description: ogDesc,
    image: ogImage,
    url: `https://houseland.app/property/${encodeURIComponent(p.code)}`,
  };
}

function renderOgMetaTags(meta: { title: string; description: string; image: string; url: string }): string {
  const t = escapeHtmlAttr(meta.title);
  const d = escapeHtmlAttr(meta.description);
  const img = escapeHtmlAttr(meta.image);
  const u = escapeHtmlAttr(meta.url);
  return [
    `<title>${t} | Houseland</title>`,
    `<meta name="description" content="${d}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Houseland Real Estate" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:url" content="${u}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    `<meta name="twitter:image" content="${img}" />`,
  ].join('\n    ');
}

app.get('/api/og/property/:code', wrap(async (req, res) => {
  const code = param(req.params.code);
  const meta = await buildPropertyOgMeta(code);
  const targetUrl = meta?.url || `https://houseland.app/property/${encodeURIComponent(code)}`;
  const tags = meta
    ? renderOgMetaTags(meta)
    : `<title>Houseland Real Estate</title><meta property="og:title" content="Houseland Real Estate" />`;

  res.set('Content-Type', 'text/html; charset=utf-8');
  res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  res.send(`<!DOCTYPE html>
<html lang="ku" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    ${tags}
    <meta http-equiv="refresh" content="0;url=${escapeHtmlAttr(targetUrl)}" />
  </head>
  <body>
    <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
  </body>
</html>`);
}));

if (process.env.NODE_ENV === 'production') {
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dist');
  const indexHtmlPath = path.join(dist, 'index.html');
  let cachedIndexHtml: string | null = null;
  const getIndexHtml = () => {
    if (!cachedIndexHtml) {
      cachedIndexHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
    }
    return cachedIndexHtml;
  };

  app.use(express.static(dist));

  app.get('/property/:code', wrap(async (req, res) => {
    try {
      const meta = await buildPropertyOgMeta(param(req.params.code));
      if (meta) {
        const html = getIndexHtml()
          .replace(/<title>[\s\S]*?<\/title>/i, '')
          .replace(/<meta[^>]+property="og:[^"]+"[^>]*>/gi, '')
          .replace(/<meta[^>]+name="twitter:[^"]+"[^>]*>/gi, '')
          .replace(/<meta[^>]+name="description"[^>]*>/gi, '')
          .replace('</head>', `    ${renderOgMetaTags(meta)}\n  </head>`);
        res.set('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
        return;
      }
    } catch {
      /* fallback to default index.html */
    }
    res.sendFile(indexHtmlPath);
  }));

  app.get(['/privacy-policy', '/privacy'], (_req, res) => {
    try {
      const html = getIndexHtml()
        .replace(/<title>[\s\S]*?<\/title>/i, '<title>Privacy Policy — Houseland Real Estate</title>')
        .replace(
          /<meta[^>]+name="description"[^>]*>/i,
          '<meta name="description" content="Privacy Policy for Houseland Real Estate (com.houseland.app) covering data collection, permissions, third-party services, and account deletion." />',
        );
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
      return;
    } catch {
      /* fallback to default index.html */
    }
    res.sendFile(indexHtmlPath);
  });

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(indexHtmlPath);
  });
}

// --- Global Error Handler ---
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = err instanceof Error ? err.message : String(err);
  const cause =
    err && typeof err === 'object' && 'cause' in err && (err as { cause?: unknown }).cause instanceof Error
      ? (err as { cause: Error }).cause.message
      : '';
  console.error('[Houseland API Error]:', message, cause || err);

  try {
    const fs = require('fs');
    fs.appendFileSync(
      'server-error.log',
      `[${new Date().toISOString()}] ${message}${cause ? ` | ${cause}` : ''}\n${err instanceof Error ? err.stack : ''}\n\n`,
    );
  } catch {
    /* ignore */
  }

  if (res.headersSent) return;
  const statusCode =
    err && typeof err === 'object' && 'statusCode' in err && typeof (err as { statusCode?: unknown }).statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : undefined;
  if (statusCode && statusCode >= 400 && statusCode < 500) {
    res.status(statusCode).json({ error: message });
    return;
  }
  const detail = cause || message;
  const isUnique = /unique|duplicate/i.test(detail);
  res.status(isUnique ? 409 : 500).json({
    error: isUnique
      ? 'A record with this value already exists. Please try again.'
      : process.env.NODE_ENV === 'development'
        ? detail || 'Server or database error. Please try again.'
        : 'Server or database error. Please try again.',
  });
});

process.on('unhandledRejection', (reason) => {
  console.error('[Houseland Unhandled Rejection]:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Houseland Uncaught Exception]:', err);
});

app.listen(PORT, () => {
  console.log(`Houseland Real Estate API running on http://localhost:${PORT}`);
  // Background migration for legacy share links
  (async () => {
    try {
      const props = await db.select({ id: properties.id, videoLink: properties.videoLink }).from(properties).where(
        or(
          ilike(properties.videoLink, '%facebook.com/share/%'),
          ilike(properties.videoLink, '%facebook.com/reel/%'),
          ilike(properties.videoLink, '%facebook.com/watch%'),
          ilike(properties.videoLink, '%fb.watch/%')
        )
      );
      for (const prop of props) {
        if (prop.videoLink) {
          const resolved = await resolveVideoUrl(prop.videoLink);
          if (resolved && resolved !== prop.videoLink) {
            await db.update(properties)
              .set({ videoLink: resolved })
              .where(eq(properties.id, prop.id));
            console.log(`[VideoResolver] Auto-migrated property ${prop.id} to canonical reel/video URL: ${resolved}`);
          }
        }
      }
    } catch (e) {
      console.warn('[VideoResolver] Background migration error:', e);
    }
  })();
});
