import fs from 'fs';
import path from 'path';

const API_URL = 'https://api.houseland.app';
const SUPABASE_URL = 'https://supabase.houseland.app';
const SUPABASE_ANON_KEY =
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

async function updatePropertyData(code: string, data: any, token: string) {
  const res = await fetch(`${API_URL}/api/properties/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }

  return await res.json();
}

async function main() {
  console.log('====================================================');
  console.log('✨ Houseland Clean Descriptions & Types Updater دەستیپێکرد');
  console.log('====================================================\n');

  const possiblePaths = [
    path.resolve(process.env.USERPROFILE || '', 'Downloads', 'houseland_clean_descriptions (1).json'),
    path.resolve(process.cwd(), 'houseland_clean_descriptions.json'),
    path.resolve(process.env.USERPROFILE || '', 'Downloads', 'houseland_clean_descriptions.json'),
  ];

  let filePath = '';
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      filePath = p;
      break;
    }
  }

  if (!filePath) {
    console.error('❌ فایلی houseland_clean_descriptions.json نەدۆزرایەوە!');
    process.exit(1);
  }

  console.log(`📂 خوێندنەوەی فایل لە: ${filePath}`);
  const items = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

  console.log('🔑 لۆگینی ئەدمین دەکرێت...');
  const token = await getAdminToken();
  console.log('✅ لۆگینی ئەدمین سەرکەوتوو بوو!\n');

  let updated = 0;
  for (const item of items) {
    if (!item.code) continue;

    const TYPE_NAMES_KU: Record<string, string> = {
      HOUSE: 'خانوو',
      LAND: 'زەوی',
      APARTMENT: 'شوقە',
      SHOP: 'دوکان',
      VILLA: 'ڤێلا',
      FARM: 'کێڵگە',
      COMMERCIAL: 'بینای بازرگانی',
    };

    const propType = item.propertyType || 'HOUSE';
    const typeKu = TYPE_NAMES_KU[propType] || 'خانوو';

    let cleanDesc = (item.description || '').replace(/See less/gi, '').trim();

    const updateBody: any = {
      propertyType: propType,
      description: cleanDesc,
    };

    let cleanLandmark = (item.nearestLandmark || '').replace(/^[:\-\s]+/, '').trim();
    if (cleanLandmark) {
      updateBody.nearestLandmark = cleanLandmark;
    }

    // Set elegant Kurdish title
    let loc = item.neighborhood || '';
    if (!loc && cleanLandmark) {
      loc = cleanLandmark.split('-')[0].trim();
    }
    if (loc) {
      updateBody.title = `${typeKu} — ${loc}`;
    } else {
      updateBody.title = typeKu;
    }

    try {
      await updatePropertyData(item.code, updateBody, token);
      updated++;
      console.log(`✅ [${updated}] کۆدی #${item.code} نوێکرایەوە -> جۆر: ${typeKu} (${propType}) | ناونیشان: ${updateBody.title}`);
    } catch (err: any) {
      console.error(`⚠️ هەڵە لە کۆد #${item.code}:`, err.message);
    }
  }

  console.log(`\n🎉 سەرجەم ${updated} موڵک بە دەقی ڕێک و جۆری دروست نوێکرانەوە!`);
}

main().catch(console.error);
