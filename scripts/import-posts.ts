import fs from 'fs';
import path from 'path';

const API_URL = process.env.VITE_API_URL || 'https://api.houseland.app';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://supabase.houseland.app';
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk2MzgzMzQ1LCJleHAiOjE5NTQwNjMzNDV9.mR8mjTuiqbNB6zIWcvgf3i3LuJEJpWvfdBSBcuTBU4E';

async function getAdminToken(): Promise<string> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      email: 'admin@houseland.iq',
      password: 'HouselandAdmin2026!',
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to login as admin: ${await res.text()}`);
  }

  const data = await res.json();
  return data.access_token;
}

async function loadExistingPropertiesMap(): Promise<Map<string, any>> {
  const map = new Map<string, any>();
  try {
    const res = await fetch(`${API_URL}/api/properties?limit=2000`);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.data)) {
        json.data.forEach((p: any) => {
          if (p.code) map.set(p.code, p);
        });
      }
    }
  } catch {}
  return map;
}

function getBestPropertyImages(images: string[]): string[] {
  if (!Array.isArray(images) || images.length === 0) return [];
  const seen = new Set<string>();
  const filtered: string[] = [];

  // NO sorting: Keep EXACT original sequence from Facebook!
  for (const url of images) {
    if (!url || typeof url !== 'string') continue;

    // RULE 1: Never include profile pictures / avatars (-1/)
    if (/\/t\d+[\.\-_]\d+-1\//.test(url) || url.includes('-1/')) continue;
    if (url.includes('122221054478513708')) continue;

    // RULE 2: Never include tiny avatars/icons
    if (
      url.includes('p100x100') ||
      url.includes('p50x50') ||
      url.includes('p32x32') ||
      url.includes('p24x24') ||
      url.includes('p16x16') ||
      url.includes('s160x160') ||
      url.includes('s100x100')
    ) {
      continue;
    }

    // Extract photo ID
    const m = url.match(/\/(\d+_\d+_\d+_n\.(?:jpg|png|webp|avif))/i);
    const id = m ? m[1] : url.split('?')[0];
    if (!seen.has(id)) {
      seen.add(id);
      filtered.push(url);
    }
    if (filtered.length >= 8) break;
  }
  return filtered;
}

async function uploadImagesToSupabase(imageUrls: string[], token: string): Promise<string[]> {
  try {
    const payloadBase64 = token.split('.')[1];
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf-8'));
    const userId = payload.sub;

    const selectedUrls = getBestPropertyImages(imageUrls);
    if (selectedUrls.length === 0) return [];

    const uploadTasks = selectedUrls.map(async (imgUrl) => {
      try {
        const res = await fetch(imgUrl, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          },
        });
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        if (buffer.length < 3000) return null;

        const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.jpg`;
        const storagePath = `${userId}/${filename}`;

        const uploadRes = await fetch(
          `${SUPABASE_URL}/storage/v1/object/property-images/${storagePath}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'image/jpeg',
            },
            body: buffer,
          }
        );

        if (uploadRes.ok) {
          return `${SUPABASE_URL}/storage/v1/object/public/property-images/${storagePath}`;
        }
      } catch {}
      return null;
    });

    const results = await Promise.all(uploadTasks);
    return results.filter((url): url is string => Boolean(url));
  } catch {
    return [];
  }
}

async function postProperty(propertyData: any, token: string) {
  const res = await fetch(`${API_URL}/api/properties`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(propertyData),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }

  return await res.json();
}

async function updateProperty(code: string, data: any, token: string) {
  try {
    const res = await fetch(`${API_URL}/api/properties/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const TYPE_NAMES_KU: Record<string, string> = {
  HOUSE: 'خانوو',
  LAND: 'زەوی',
  APARTMENT: 'شوقە',
  SHOP: 'دوکان',
  VILLA: 'ڤێلا',
  FARM: 'کێڵگە',
  COMMERCIAL: 'بینای بازرگانی',
};

async function main() {
  console.log('====================================================');
  console.log('🚀 Houseland Properties Importer (2023 - 2026 Batch)');
  console.log('====================================================\n');

  // Look for houseland_all_posts*.json or houseland_posts*.json
  const downloadsDir = path.resolve(process.env.USERPROFILE || '', 'Downloads');
  const searchDirs = [process.cwd(), downloadsDir];
  const candidates: string[] = [];

  for (const dir of searchDirs) {
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      for (const f of files) {
        if (
          f.endsWith('.json') &&
          (f.includes('houseland_all_posts') || f.includes('houseland_posts') || f.includes('fb_properties') || f.includes('fb_new_properties') || f.includes('fb_batch'))
        ) {
          candidates.push(path.join(dir, f));
        }
      }
    }
  }

  candidates.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);

  if (candidates.length === 0) {
    console.error('❌ هیچ فایلێکی پۆست نەدۆزرایەوە لە فۆڵدەری پڕۆژە یان Downloads.');
    process.exit(1);
  }

  // ئەگەر چەندین بەشی داونلۆدکراو لە ماوەی ٤ کاتژمێری ڕابردوودا هەبوون، هەموویان تێکەڵ بکە
  const now = Date.now();
  const recentPartFiles = candidates.filter(
    (f) =>
      now - fs.statSync(f).mtimeMs < 4 * 60 * 60 * 1000 &&
      path.basename(f).startsWith('fb_batch_part_')
  );

  let posts: any[] = [];
  if (recentPartFiles.length > 1) {
    console.log(`📂 ${recentPartFiles.length} بەشی نوێی داونلۆدکراو دۆزرانەوە. هەموویان تێکەڵ دەکرێن...`);
    const seenCodes = new Set<string>();
    for (const file of recentPartFiles) {
      try {
        const arr = JSON.parse(fs.readFileSync(file, 'utf-8'));
        if (Array.isArray(arr)) {
          arr.forEach((p) => {
            if (p.code && !seenCodes.has(p.code)) {
              seenCodes.add(p.code);
              posts.push(p);
            }
          });
        }
      } catch {}
    }
  } else {
    const filePath = candidates[0];
    console.log(`📂 خوێندنەوەی نوێترین فایل لە: ${filePath}`);
    const rawData = fs.readFileSync(filePath, 'utf-8');
    posts = JSON.parse(rawData);
  }

  if (!Array.isArray(posts) || posts.length === 0) {
    console.error('❌ فایلەکە هیچ پۆستێکی تێدا نییە.');
    process.exit(1);
  }

  console.log(`📦 سەرجەم ${posts.length} پۆست لە فایلەکەدا دۆزرایەوە.`);
  console.log('🔑 لۆگینی ئەدمین دەکرێت...');
  const token = await getAdminToken();
  console.log('✅ لۆگینی ئەدمین سەرکەوتوو بوو!');

  console.log('📡 هێنانی لیستی موڵکە کۆنەکانی ناو داتابەیس بۆ پشکنینی خێرا...');
  const existingMap = await loadExistingPropertiesMap();
  console.log(`⚡ ${existingMap.size} موڵک لە داتابەیسدا ناسرانەوە.\n`);

  let successCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const seenInBatch = new Set<string>();

  for (let i = 0; i < posts.length; i++) {
    const post = posts[i];

    if (!post.code || seenInBatch.has(post.code)) {
      skippedCount++;
      continue;
    }
    seenInBatch.add(post.code);

    const propType = post.propertyType || 'HOUSE';
    const typeKu = TYPE_NAMES_KU[propType] || 'خانوو';

    let location = post.neighborhood || '';
    if (!location && post.nearestLandmark) {
      location = post.nearestLandmark.split('-')[0].trim();
    }
    const cleanTitle = location ? `${typeKu} — ${location}` : typeKu;
    const cleanDesc = (post.description || '').replace(/See less/gi, '').trim();

    const existing = existingMap.get(post.code);
    if (existing) {
      // پشکنینی ئەوەی ئایا پۆستی نوێ ڤیدیۆیە یان پۆستە کۆنەکە لە داتابەیسدا تێکچوو/بەتاڵ بووە
      const incomingHasVideo = Boolean(
        post.videoLink && /\d{6,}/.test(post.videoLink) && !post.videoLink.includes('hashtag')
      );
      const isCorruptInDb =
        existing.images?.some((img: string) => img.includes('unsplash.com') || img.includes('1795513') || img.includes('03fevwc') || img.includes('d92ejxp')) ||
        !existing.images?.length ||
        existing.title === 'خانوو — سلێمانی';

      if (incomingHasVideo) {
        console.log(`🎬 پۆستی #${post.code} لە ئەپدا هەیە و لەم پۆستەدا لینکی ڤیدیۆی ڕاستەقینە دۆزرایەوە (${post.videoLink})! نوێ دەکرێتەوە...`);
        let posterUrl = existing.thumbnailUrl || (existing.images && existing.images[0]) || '';

        // بۆ پۆستی ڤیدیۆ تەنها و تەنها ١ وێنە دەبێتە سەمبنەیل (یەکەم فرەیم/پۆستەر)
        if (Array.isArray(post.images) && post.images.length > 0) {
          const uploaded = await uploadImagesToSupabase([post.images[0]], token);
          if (uploaded.length > 0) posterUrl = uploaded[0];
        }

        await updateProperty(post.code, {
          videoLink: post.videoLink,
          images: posterUrl ? [posterUrl] : [],
          thumbnailUrl: posterUrl,
          imageCount: 0,
        }, token);
        updatedCount++;
        console.log(`🎉 [${updatedCount} نوێکراوە] کۆدی #${post.code} لە ئەپدا بوو بە ڤیدیۆ و تەنها سەمبنەیلی فرەیمی یەکەمی بۆ دانرا!`);
        continue;
      }

      if (isCorruptInDb) {
        console.log(`🔄 پۆستی #${post.code} پێشتر بە داتای کەم یان وێنەی وەهمی تۆمار کرابوو. بە داتا و وێنەی ڕاستەقینە نوێ دەکرێتەوە...`);
        let finalImages: string[] = [];
        if (Array.isArray(post.images) && post.images.length > 0) {
          finalImages = await uploadImagesToSupabase(post.images, token);
        }
        if (finalImages.length === 0 && Array.isArray(post.images) && post.images.length > 0) {
          finalImages = getBestPropertyImages(post.images);
        }

        await updateProperty(post.code, {
          title: cleanTitle,
          propertyType: propType,
          neighborhood: location || 'سلێمانی',
          nearestLandmark: post.nearestLandmark || null,
          areaSqm: Number(post.areaSqm) || 100,
          frontageMeters: post.frontageMeters ? Number(post.frontageMeters) : null,
          facing: post.facing || null,
          streetWidth: post.streetWidth ? Number(post.streetWidth) : null,
          price: Number(post.price) || 2,
          description: cleanDesc,
          images: finalImages,
          thumbnailUrl: finalImages.length > 0 ? finalImages[0] : null,
          imageCount: finalImages.length,
        }, token);
        updatedCount++;
        console.log(`🎉 [${updatedCount} چاککراوە] کۆدی #${post.code} (${cleanTitle}) سەرجەم وێنە و زانیارییە دروستەکانی بۆ نوێکرایەوە!`);
        continue;
      }

      skippedCount++;
      console.log(`⏭️ [${i + 1}/${posts.length}] کۆدی #${post.code} پێشتر لە ناو ئەپەکەدا هەیە -> فەرامۆش کرا.`);
      continue;
    }

    // Insert new property
    try {
      const isVideo = Boolean(
        post.videoLink && /\d{6,}/.test(post.videoLink) && !post.videoLink.includes('hashtag')
      );
      let finalImages: string[] = [];

      if (isVideo) {
        // پۆستی ڤیدیۆ: تەنها و تەنها ١ وێنەی یەکەم فرەیم ئەپڵۆد دەکرێت
        if (Array.isArray(post.images) && post.images.length > 0) {
          finalImages = await uploadImagesToSupabase([post.images[0]], token);
        }
        if (finalImages.length === 0 && Array.isArray(post.images) && post.images.length > 0) {
          finalImages = [post.images[0]];
        }
      } else {
        // پۆستی فۆتۆ: هەموو وێنەکان بە هەمان سکوێنسی پۆستەکە
        if (Array.isArray(post.images) && post.images.length > 0) {
          finalImages = await uploadImagesToSupabase(post.images, token);
        }
        if (finalImages.length === 0 && Array.isArray(post.images) && post.images.length > 0) {
          finalImages = getBestPropertyImages(post.images);
        }
      }

      if (finalImages.length === 0 && !isVideo) {
        finalImages = [
          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
        ];
      }

      const payload = {
        code: post.code,
        title: cleanTitle,
        propertyType: propType,
        transactionType: post.transactionType || 'FOR_SALE',
        neighborhood: location || 'سلێمانی',
        nearestLandmark: post.nearestLandmark || null,
        areaSqm: Number(post.areaSqm) || 100,
        frontageMeters: post.frontageMeters ? Number(post.frontageMeters) : null,
        facing: post.facing || null,
        streetWidth: post.streetWidth ? Number(post.streetWidth) : null,
        price: Number(post.price) || 2,
        currency: 'USD',
        description: cleanDesc,
        videoLink: isVideo ? post.videoLink : null,
        images: finalImages,
        thumbnailUrl: finalImages.length > 0 ? finalImages[0] : null,
        imageCount: isVideo ? 0 : finalImages.length,
        status: 'APPROVED',
      };

      await postProperty(payload, token);
      successCount++;
      existingMap.set(post.code, payload);
      console.log(`🎉 [${successCount} نوێ] کۆدی #${post.code} (${cleanTitle}) بە سەرکەوتوویی زیاد کرا!`);
    } catch (err: any) {
      console.error(`⚠️ هەڵە لە زیادکردنی کۆد #${post.code}:`, err.message);
    }
  }

  console.log('\n====================================================');
  console.log(`🏁 کۆتایی هات!`);
  console.log(`✨ سەرکەوتووانە: ${successCount} موڵکی نوێ زیادکران | ${skippedCount} موڵک پێشتر لە ناو ئەپدا بوون و فەرامۆشکران.`);
  console.log('====================================================');
}

main().catch(console.error);
