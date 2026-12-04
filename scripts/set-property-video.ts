import fs from 'fs';
import path from 'path';

const API_URL = 'https://houseland-2kbm.onrender.com';
const SUPABASE_URL = 'https://dauxpyyuppqcxxhvfyrk.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRhdXhweXl1cHBxY3h4aHZmeXJrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk4MDM4NzAsImV4cCI6MjA5NTM3OTg3MH0.B2IDoSokrnBb7Zfmoc4IxwgQi4poP5esa7sE0Nc2E-4';

async function getAdminToken(): Promise<{ token: string; userId: string }> {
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

  const data: any = await res.json();
  const token = data.access_token;
  const payloadBase64 = token.split('.')[1];
  const payload = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf-8'));
  return { token, userId: payload.sub };
}

async function uploadPosterIfUrl(urlOrPath: string, code: string, userId: string, token: string): Promise<string> {
  if (urlOrPath.includes('supabase.co')) {
    return urlOrPath; // Already uploaded
  }

  let buffer: Buffer;
  if (urlOrPath.startsWith('http://') || urlOrPath.startsWith('https://')) {
    const res = await fetch(urlOrPath, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      },
    });
    if (!res.ok) throw new Error(`Failed to download poster image: ${res.statusText}`);
    buffer = Buffer.from(await res.arrayBuffer());
  } else {
    buffer = fs.readFileSync(path.resolve(urlOrPath));
  }

  const storagePath = `${userId}/video-poster-${code}-${Date.now()}.jpg`;
  const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/property-images/${storagePath}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'image/jpeg',
    },
    body: buffer,
  });

  if (!uploadRes.ok) {
    throw new Error(`Upload failed: ${uploadRes.status} ${await uploadRes.text()}`);
  }

  return `${SUPABASE_URL}/storage/v1/object/public/property-images/${storagePath}`;
}

async function main() {
  const code = process.argv[2] || '7323';
  const videoLink = process.argv[3];
  const posterInput = process.argv[4];

  if (!videoLink) {
    console.log('بەکارھێنان: npx tsx scripts/set-property-video.ts <کۆد> <لینکی_ڤیدیۆ> [وێنەی_پۆستەر]');
    process.exit(1);
  }

  console.log(`🎬 نوێکردنەوەی پۆستی #${code} وەک ڤیدیۆ...`);
  const { token, userId } = await getAdminToken();

  // Fetch current property
  const pRes = await fetch(`${API_URL}/api/properties/${encodeURIComponent(code)}`);
  if (!pRes.ok) throw new Error(`Property #${code} not found: ${pRes.statusText}`);
  const prop = await pRes.json();

  let finalPoster = prop.thumbnailUrl || (prop.images && prop.images[0]) || '';
  if (posterInput) {
    console.log('📸 ئەپڵۆدکردنی سەمبنەیلی یەکەم فرەیم...');
    finalPoster = await uploadPosterIfUrl(posterInput, code, userId, token);
  }

  console.log(`💾 پاشەکەوتکردن لە داتابەیس...`);
  const patchRes = await fetch(`${API_URL}/api/properties/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      videoLink: videoLink.trim(),
      images: [finalPoster],
      thumbnailUrl: finalPoster,
      imageCount: 0,
    }),
  });

  if (!patchRes.ok) throw new Error(`PATCH failed: ${patchRes.status} ${await patchRes.text()}`);
  const result = await patchRes.json();
  console.log(`🎉 سەرکەوتووانە پۆستی #${code} کرا بە ڤیدیۆ!`);
  console.log(`   لینکی ڤیدیۆ: ${result.videoLink}`);
  console.log(`   سەمبنەیل: ${result.thumbnailUrl}`);
  console.log(`   ژمارەی وێنە: ${result.images?.length} (تەنها یەکەم فرەیم)`);
}

main().catch(console.error);
