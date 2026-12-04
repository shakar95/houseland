import fs from 'fs';
import path from 'path';
import os from 'os';

const API_URL = 'https://houseland-2kbm.onrender.com';
const SUPABASE_URL = 'https://dauxpyyuppqcxxhvfyrk.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRhdXhweXl1cHBxY3h4aHZmeXJrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk4MDM4NzAsImV4cCI6MjA5NTM3OTg3MH0.B2IDoSokrnBb7Zfmoc4IxwgQi4poP5esa7sE0Nc2E-4';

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

function getBestPropertyImages(images: string[]): string[] {
  if (!Array.isArray(images) || images.length === 0) return [];
  const seen = new Set<string>();
  const filtered: string[] = [];

  for (const url of images) {
    if (!url || typeof url !== 'string') continue;
    if (/\/t\d+[\.\-_]\d+-1\//.test(url) || url.includes('-1/')) continue;
    if (url.includes('122221054478513708')) continue;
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

async function updateProperty(code: string, data: any, token: string) {
  const res = await fetch(`${API_URL}/api/properties/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error(`⚠️ نوێکردنەوەی پۆست #${code} سەرکەوتوو نەبوو:`, text);
    return false;
  }
  return true;
}

async function main() {
  console.log('🔑 لۆگینی ئەدمین دەکرێت...');
  const token = await getAdminToken();
  console.log('✅ لۆگینی ئەدمین سەرکەوتوو بوو!');

  const jsonFile = path.join(os.homedir(), 'Downloads', 'fb_batch_batch_256_1795530214348.json');
  if (!fs.existsSync(jsonFile)) {
    console.error('❌ فایلی JSON نەدۆزرایەوە:', jsonFile);
    return;
  }

  const batchData: any[] = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
  console.log(`📂 خوێندنەوەی ${batchData.length} موڵک لە فایلی بەچ.`);

  const infectedCodes = [
    '7328', '7327', '7326', '7324', '7321', '7320', '7318', '7316', '7315',
    '7310', '7300', '7288', '7265', '7248', '7232', '7215', '6911', '6776',
    '5899', '5519', '4292', '3558', '3325', '3258'
  ];

  let fixedCount = 0;

  for (const code of infectedCodes) {
    const post = batchData.find((p) => p.code === code);
    if (!post) {
      console.log(`⚠️ کۆدی #${code} لە ناو فایلی بەچ نەدۆزرایەوە!`);
      continue;
    }

    console.log(`🛠️ چاککردنی وێنەکانی پۆستی #${code} (${post.title})...`);
    console.log(`   وێنە نوێیە ڕاستەقینەکانی فەیسبووک: ${post.images?.length || 0} دانە`);

    let finalImages: string[] = [];
    if (Array.isArray(post.images) && post.images.length > 0) {
      finalImages = await uploadImagesToSupabase(post.images, token);
    }

    if (finalImages.length === 0) {
      console.error(`❌ نەتوانرا وێنەکانی کۆدی #${code} ئەپلۆد بکرێن!`);
      continue;
    }

    const payload = {
      images: finalImages,
      thumbnailUrl: finalImages[0],
      imageCount: finalImages.length,
      videoLink: null, // دڵنیابوونەوە کە وەک ڤیدیۆ دانانرێت
    };

    const ok = await updateProperty(code, payload, token);
    if (ok) {
      fixedCount++;
      console.log(`✅ [${fixedCount}/${infectedCodes.length}] کۆدی #${code} سەرکەوتووانە بە ${finalImages.length} وێنەی ڕاستەقینە نوێکرایەوە! وێنەی دووبارەی پێشوو سڕایەوە.`);
    }
  }

  console.log(`\n🎉 تەواو بوو! سەرجەم ${fixedCount} موڵکە تووشبووەکە بە تەواوی چاککرانەوە و وێنە دووبارەکان سڕانەوە.`);
}

main().catch(console.error);
