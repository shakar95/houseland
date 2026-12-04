// ====================================================================
// 🏠 Facebook Master Property Scraper — 3,000 Properties Edition
// کۆکردنەوەی پۆستەکان بە لیمیتی ٣٠٠٠ موڵک و پاراستنی ٥١٦ کۆدی ئەپ
// ====================================================================

(async function runMasterBatchScraper() {
  const myScraperId = Date.now() + '_' + Math.random();
  window.__hlScraperId = myScraperId;

  console.clear();
  console.log(
    '%c🚀 دەستکرا بە کۆکردنەوەی پۆستەکان (تا ٣,٠٠٠ موڵک بێ دووبارەبوونەوە)...',
    'color: #38bdf8; font-size: 16px; font-weight: bold;'
  );

  const STORAGE_KEY = 'fb_page_posts_2023_to_now';
  const BATCH_STORAGE_KEY = 'fb_current_batch_properties';

  const kurdishDigits = (str) =>
    (str || '').replace(/[٠-٩۰-۹]/g, (d) =>
      '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) > 9
        ? (('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) - 10) % 10).toString()
        : '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString()
    );

  // لیستی تەواوی ٥١٧ کۆدە موڵکەکانی ناو داتابەیسی ئەپ (پارێزراون لە دووبارەبوونەوە)
  const APP_EXISTING_CODES = [
    "8187","7330","7329","7328","7327","7326","7325","7324","7323","7322","7321",
    "7320","7319","7318","7317","7316","7315","7314","7313","7312","7311",
    "7310","7309","7308","7307","7306","7305","7304","7303","7302","7301",
    "7300","7299","7298","7297","7296","7295","7294","7293","7292","7290",
    "7289","7288","7287","7286","7285","7284","7283","7282","7281","7280",
    "7279","7278","7277","7276","7275","7274","7273","7272","7271","7269",
    "7268","7267","7266","7265","7264","7263","7262","7261","7260","7259",
    "7258","7257","7256","7255","7254","7253","7252","7251","7250","7249",
    "7248","7247","7245","7243","7242","7241","7240","7239","7238","7237",
    "7236","7235","7234","7233","7232","7231","7230","7229","7228","7227",
    "7226","7225","7223","7222","7221","7220","7219","7218","7217","7216",
    "7215","7214","7213","7212","7211","7210","7209","7208","7206","7204",
    "7203","7202","7201","7200","7199","7198","7197","7196","7195","7194",
    "7193","7192","7191","7190","7189","7188","7186","7185","7184","7183",
    "7182","7181","7179","7178","7175","7172","7170","7169","7163","7162",
    "7160","7158","7157","7155","7152","7147","7137","7134","7129","7128",
    "7125","7118","7113","7110","7109","7107","7106","7105","7104","7103",
    "7102","7100","7097","7095","7090","7088","7087","7082","7078","7073",
    "7072","7067","7066","7061","7057","7034","7029","7023","7011","7004",
    "7000","6996","6994","6993","6983","6973","6956","6949","6946","6925",
    "6924","6917","6913","6911","6898","6890","6888","6871","6834","6827",
    "6822","6809","6802","6799","6797","6793","6786","6776","6753","6750",
    "6749","6743","6726","6686","6678","6670","6628","6623","6597","6562",
    "6541","6532","6496","6480","6476","6466","6460","6444","6442","6437",
    "6433","6420","6412","6372","6369","6368","6278","6206","6195","6182",
    "5977","5899","5843","5842","5837","5748","5747","5730","5722","5664",
    "5647","5519","5506","5502","5479","5461","5449","5432","5431","5404",
    "5403","5399","5395","5389","5347","5325","5320","5296","5287","5281",
    "5272","5270","5268","5262","5251","5244","5239","5236","5230","5207",
    "5190","5186","5176","5145","5136","5110","5094","5074","5065","5060",
    "5058","5056","5052","5044","5039","5030","5010","4997","4994","4978",
    "4960","4943","4937","4926","4920","4918","4917","4914","4911","4903",
    "4902","4891","4889","4862","4851","4847","4837","4835","4830","4828",
    "4827","4799","4798","4791","4785","4755","4711","4698","4696","4669",
    "4642","4631","4628","4620","4611","4608","4589","4588","4586","4584",
    "4566","4565","4561","4553","4548","4521","4520","4510","4503","4485",
    "4479","4471","4464","4457","4440","4428","4423","4418","4407","4402",
    "4401","4388","4377","4357","4356","4346","4341","4324","4308","4292",
    "4284","4257","4243","4242","4220","4218","4209","4192","4185","4171",
    "4170","4143","4136","4122","4093","4048","4047","4043","4042","3991",
    "3973","3967","3960","3956","3955","3945","3935","3926","3921","3903",
    "3872","3831","3827","3813","3764","3754","3751","3745","3744","3714",
    "3700","3676","3673","3669","3664","3656","3652","3640","3632","3612",
    "3606","3603","3598","3580","3569","3567","3558","3542","3540","3525",
    "3520","3519","3507","3501","3482","3478","3464","3454","3452","3447",
    "3443","3430","3418","3416","3403","3390","3384","3362","3356","3337",
    "3334","3325","3315","3308","3298","3282","3279","3275","3269","3268",
    "3264","3258","3239","3230","3220","3218","3216","3215","3208","3203",
    "3200","3197","3195","3184","3182","3170","3150","3148","3146","3143",
    "3119","3086","3072","3070","3048","3047","3039","3038","3034","3033",
    "3032","3030","3004","2988","2986","2973","2930","2924","2922","2914",
    "2906","2519","2451","2447","622","548"
  ];

  const existingAppCodes = new Set(APP_EXISTING_CODES);
  let skippedAppCount = 0;

  // شێوازە جیاوازەکانی کۆدی موڵک
  const codeRegex =
    /(?:#کۆدی_ژمارە_|کۆدی_ژمارە_|کۆد[یە]?\s*[:\-—#_]?\s*|#\s*)([0-9٠-٩۰-۹]{3,6})/i;

  const MONTHS_MAP = {
    // English
    'january': 1, 'jan': 1, 'february': 2, 'feb': 2, 'march': 3, 'mar': 3,
    'april': 4, 'apr': 4, 'may': 5, 'june': 6, 'jun': 6, 'july': 7, 'jul': 7,
    'august': 8, 'aug': 8, 'september': 9, 'sep': 9, 'sept': 9,
    'october': 10, 'oct': 10, 'november': 11, 'nov': 11, 'december': 12, 'dec': 12,
    // Kurdish (Sorani)
    'کانوونی دووەم': 1, 'کانونی دووەم': 1, 'شوبات': 2, 'ئازار': 3, 'نیسان': 4,
    'ئایار': 5, 'حوزەیران': 6, 'تەمموز': 7, 'تەممووز': 7, 'ئاب': 8,
    'ئەیلول': 9, 'ئەیلوول': 9, 'تشرینی یەکەم': 10, 'تشرینی دووەم': 11,
    'کانوونی یەکەم': 12, 'کانونی یەکەم': 12,
    // Arabic
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'أبريل': 4, 'مايو': 5, 'يونيو': 6,
    'يوليو': 7, 'أغسطس': 8, 'سبتمبر': 9, 'أكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12
  };

  const MONTH_NAMES_KU = [
    '', 'کانوونی دووەم (١)', 'شوبات (٢)', 'ئازار (٣)', 'نیسان (٤)', 'ئایار (٥)',
    'حوزەیران (٦)', 'تەمموز (٧)', 'ئاب (٨)', 'ئەیلول (٩)', 'تشرینی یەکەم (١٠)',
    'تشرینی دووەم (١١)', 'کانوونی یەکەم (١٢)'
  ];

  function detectPropertyType(text) {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const header = lines.slice(0, 8).join(' ');

    if (/خانوو|خانووی/i.test(header)) return 'HOUSE';
    if (/زەوی|پارچە\s*زەوی/i.test(header)) return 'LAND';
    if (/شوقە|شوقەی/i.test(header)) return 'APARTMENT';
    if (/دوکان|دوکانی/i.test(header)) return 'SHOP';
    if (/باخ|ڤێلا|ڤیلا/i.test(header)) return 'VILLA';
    if (/کێڵگە|مەزرەعە/i.test(header)) return 'FARM';
    if (/باڵەخانە|بینا|کۆگا/i.test(header)) return 'COMMERCIAL';
    if (/بازرگانی/i.test(header)) return 'COMMERCIAL';

    const beforeStreet = text.split(/شەقام|پەیوەندی|ژمارە|0770/)[0] || text;
    if (/خانوو/i.test(beforeStreet)) return 'HOUSE';
    if (/زەوی/i.test(beforeStreet)) return 'LAND';
    if (/شوقە/i.test(beforeStreet)) return 'APARTMENT';
    if (/دوکان/i.test(beforeStreet)) return 'SHOP';
    if (/باخ|ڤێلا/i.test(beforeStreet)) return 'VILLA';

    return 'HOUSE';
  }

  function detectTransactionType(text) {
    if (/بۆ\s*کرێ|کرێ/i.test(text) && !/بۆ\s*فرۆشتن/i.test(text)) {
      return 'FOR_RENT';
    }
    return 'FOR_SALE';
  }

  // دەرهێنانی بەروار و ساڵ و مانگی پۆست
  function getPostDateInfo(postCard) {
    const elements = postCard.querySelectorAll(
      'a[role="link"][href*="posts"], a[role="link"][href*="permalink"], a[role="link"][href*="photo"], a[role="link"][href*="video"], a[aria-label], time, abbr, span'
    );
    let foundYear = null;
    let foundMonth = null;
    let labelDate = '';

    for (const el of elements) {
      const aria = el.getAttribute('aria-label') || '';
      const title = el.getAttribute('title') || '';
      const text = el.innerText || '';
      const combined = kurdishDigits(`${aria} ${title} ${text}`).toLowerCase();

      // Check 4-digit year
      if (!foundYear) {
        const ym = combined.match(/\b(202[0-6]|201\d)\b/);
        if (ym) {
          const y = parseInt(ym[1], 10);
          if (y >= 2020 && y <= 2026) foundYear = y;
        }
      }

      // Check month
      if (!foundMonth) {
        for (const [mName, mNum] of Object.entries(MONTHS_MAP)) {
          if (combined.includes(mName)) {
            foundMonth = mNum;
            labelDate = `${MONTH_NAMES_KU[mNum]} ${foundYear || ''}`;
            break;
          }
        }
      }

      if (foundYear && foundMonth) break;
    }

    if (!foundYear) foundYear = 2026;
    if (!foundMonth) foundMonth = 10; // Fallback estimate

    const timeIndex = foundYear * 12 + foundMonth;
    return {
      year: foundYear,
      month: foundMonth,
      labelDate: labelDate || `${foundMonth}/${foundYear}`,
      timeIndex
    };
  }

  // دەرهێنانی داتای پاشەکەوتکراوی پێشوو (فلتەرکردنی هەڵە کۆنەکان)
  const savedData = localStorage.getItem(STORAGE_KEY);
  const allCollectedMap = new Map();
  if (savedData) {
    try {
      const arr = JSON.parse(savedData);
      arr.forEach((item) => {
        // ئەگەر پۆستەکە بە هەڵە بەبێ وێنە و بەبێ وەسف پاشەکەوت کرابوو، فەرامۆشی بکە با دووبارە بە تەواوی وەربگیرێتەوە
        const isCorrupt = (!item.images || item.images.length === 0) && !item.videoLink && (!item.description || item.description.length < 50);
        if (item.code && !existingAppCodes.has(item.code) && !isCorrupt) {
          allCollectedMap.set(item.code, item);
        }
      });
      console.log(`📦 کۆی ${allCollectedMap.size} پۆستی پێشوو لە بیرگە دۆزرایەوە.`);
    } catch (e) {}
  }

  // داتای وەجبەی ئێستا (Current Batch)
  const currentBatchMap = new Map();

  // دەنگێکی کورت بۆ ئاگادارکردنەوەی تەواوبوونی وەجبە
  function playBatchCompleteSound() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {}
  }

  // دروستکردنی شاشەی کۆنتڕۆڵی نوێکراوە
  const existingUI = document.getElementById('houseland-scraper-ui');
  if (existingUI) existingUI.remove();

  const ui = document.createElement('div');
  ui.id = 'houseland-scraper-ui';
  ui.style.position = 'fixed';
  ui.style.bottom = '20px';
  ui.style.right = '20px';
  ui.style.zIndex = '999999';
  ui.style.background = 'rgba(15, 23, 42, 0.96)';
  ui.style.border = '1px solid rgba(234, 179, 8, 0.4)';
  ui.style.borderRadius = '16px';
  ui.style.padding = '16px 20px';
  ui.style.boxShadow = '0 20px 45px rgba(0,0,0,0.7)';
  ui.style.color = '#fff';
  ui.style.fontFamily = 'system-ui, -apple-system, sans-serif';
  ui.style.direction = 'rtl';
  ui.style.width = '340px';
  ui.style.backdropFilter = 'blur(14px)';

  ui.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
      <span style="font-weight: 700; color: #facc15; font-size: 14px;">🏠 سکراپەری هاوسلاند (تا ٣٠٠٠ موڵک)</span>
      <span id="hl-status" style="font-size: 11px; background: #22c55e20; color: #22c55e; padding: 2px 8px; border-radius: 12px; font-weight: 600;">چالاکە</span>
    </div>

    <!-- هەڵبژاردنی جۆری وەجبە -->
    <div style="background: rgba(30, 41, 59, 0.7); border-radius: 8px; padding: 8px 10px; margin-bottom: 10px;">
      <div style="font-size: 11px; color: #94a3b8; margin-bottom: 4px;">شێوازی وەجبە / لیمیت:</div>
      <select id="hl-batch-mode" style="width: 100%; background: #0f172a; color: #f8fafc; border: 1px solid #475569; border-radius: 6px; padding: 6px 8px; font-size: 12px; font-weight: 600; cursor: pointer;">
        <option value="3000_POSTS" selected>🚀 تا ٣,٠٠٠ موڵک (بێ وەستان تا ٣٠٠٠ موڵک)</option>
        <option value="2_MONTHS">📅 وەجبەی ٢ مانگ (خۆی دەوەستێت دوای ٢ مانگ)</option>
        <option value="1000_POSTS">🔢 وەجبەی ١,٠٠٠ موڵک</option>
        <option value="500_POSTS">🔢 وەجبەی ٥٠٠ موڵک</option>
        <option value="200_POSTS">🔢 وەجبەی ٢٠٠ موڵک</option>
        <option value="150_POSTS">🔢 وەجبەی ١٥٠ موڵک</option>
        <option value="100_POSTS">🔢 وەجبەی ١٠٠ موڵک</option>
        <option value="UNLIMITED">♾️ بەردەوام بێ سنوور (تا ٢٠٢٣)</option>
      </select>
    </div>

    <!-- ئامارەکان -->
    <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px;">
      <div>
        <span style="font-size: 24px; font-weight: 800; color: #38bdf8;" id="hl-batch-count">0</span>
        <span style="font-size: 12px; color: #94a3b8;">لە ئەم وەجبەیە</span>
      </div>
      <div style="font-size: 12px; color: #cbd5e1;">
        کۆی گشتی: <b id="hl-total-count" style="color: #facc15;">${allCollectedMap.size}</b>
      </div>
    </div>

    <div id="hl-last-code" style="font-size: 11px; color: #e2e8f0; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">دواین کۆد: دەستپێکردن...</div>
    <div id="hl-date-info" style="font-size: 11px; color: #38bdf8; margin-bottom: 6px;">مێژووی پۆست: چاوەڕوانە...</div>
    <div style="font-size: 10px; color: #34d399; margin-bottom: 2px;">🛡️ لە ئەپدا هەیە: <b>${existingAppCodes.size}</b> موڵک پارێزراون</div>
    <div style="font-size: 10px; color: #f87171; margin-bottom: 10px;">⏭️ فەرامۆشکراوی ناو ئەپ: <b id="hl-skipped-count">0</b> موڵک</div>
    
    <!-- کۆنتڕۆڵی دوگمەکان -->
    <div style="display: flex; gap: 6px; margin-bottom: 8px;">
      <button id="hl-pause-btn" style="flex: 1; background: #334155; border: none; border-radius: 8px; padding: 7px 8px; color: #fff; font-size: 11px; cursor: pointer; font-weight: 600;">وەستاندن</button>
      <button id="hl-next-batch-btn" style="flex: 1; background: #0284c720; border: 1px solid #0284c7; border-radius: 8px; padding: 7px 8px; color: #38bdf8; font-size: 11px; cursor: pointer; font-weight: 600;">وەجبەی نوێ ⏭️</button>
    </div>

    <button id="hl-download-btn" style="width: 100%; background: #eab308; border: none; border-radius: 8px; padding: 9px 12px; color: #000; font-size: 12px; cursor: pointer; font-weight: 700; margin-bottom: 8px;">
      💾 داونلۆدی ئەم وەجبەیە (JSON)
    </button>

    <div id="hl-import-hint" style="display: none; background: #22c55e15; border: 1px solid #22c55e40; border-radius: 8px; padding: 8px; font-size: 11px; color: #86efac; text-align: center;">
      🎉 وەجبەکە داونلۆد کرا! ئێستا لە تێرمیناڵ ئەمە لێبدە:<br>
      <code style="background: #000; padding: 2px 6px; border-radius: 4px; color: #facc15; font-size: 10px; display: inline-block; margin-top: 4px;">npx tsx scripts/import-posts.ts</code>
    </div>
  `;
  document.body.appendChild(ui);

  const batchModeSelect = document.getElementById('hl-batch-mode');
  const batchCountEl = document.getElementById('hl-batch-count');
  const totalCountEl = document.getElementById('hl-total-count');
  const lastCodeEl = document.getElementById('hl-last-code');
  const statusEl = document.getElementById('hl-status');
  const dateInfoEl = document.getElementById('hl-date-info');
  const skippedCountEl = document.getElementById('hl-skipped-count');
  const pauseBtn = document.getElementById('hl-pause-btn');
  const nextBatchBtn = document.getElementById('hl-next-batch-btn');
  const downloadBtn = document.getElementById('hl-download-btn');
  const importHint = document.getElementById('hl-import-hint');

  let isPaused = false;
  let batchMode = batchModeSelect.value;
  batchModeSelect.onchange = () => {
    batchMode = batchModeSelect.value;
  };

  pauseBtn.onclick = () => {
    isPaused = !isPaused;
    pauseBtn.innerText = isPaused ? 'بەردەوامبە' : 'وەستاندن';
    pauseBtn.style.background = isPaused ? '#16a34a' : '#334155';
    statusEl.innerText = isPaused ? 'وەستاوە' : 'چالاکە';
    statusEl.style.color = isPaused ? '#eab308' : '#22c55e';
  };

  function triggerDownloadBatch(batchList, batchLabel) {
    const list = batchList || Array.from(currentBatchMap.values());
    if (list.length === 0) {
      alert('هیچ موڵکێکی نوێ لەم وەجبەیەدا کۆنەکراوەتەوە!');
      return;
    }
    const label = batchLabel || `batch_${list.length}`;
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fb_batch_${label}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    if (importHint) importHint.style.display = 'block';
  }

  downloadBtn.onclick = () => triggerDownloadBatch();

  // دەستپێکردنی وەجبەی نوێ
  nextBatchBtn.onclick = () => {
    currentBatchMap.clear();
    batchCountEl.innerText = '0';
    batchStartMonthIndex = null;
    isPaused = false;
    statusEl.innerText = 'چالاکە';
    statusEl.style.color = '#22c55e';
    pauseBtn.innerText = 'وەستاندن';
    pauseBtn.style.background = '#334155';
    if (importHint) importHint.style.display = 'none';
  };

  let batchStartMonthIndex = null;
  let batchPartIndex = 1;
  let emptyScrolls = 0;
  let olderThan2023Streak = 0;
  let finishedReaching2023 = false;

  const TRANSPARENT_PIXEL =
    'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  // پاککردنەوەی مێمۆریی براوسەر بەبێ تێکدانی React DOM (تا سکرۆڵی فەیسبووک هەرگیز نەوەستێت!)
  function cleanupOffscreenMedia() {
    try {
      const articles = document.querySelectorAll('div[role="article"], div[data-pagelet*="FeedUnit"]');
      for (const art of articles) {
        if (art.getAttribute('data-hl-cleaned') === '1') continue;
        const rect = art.getBoundingClientRect();
        // ئەگەر پۆستەکە زیاتر لە ٢,٥٠٠ پێکسڵ چووەتە سەرووی شاشە
        if (rect.bottom < -2500) {
          art.setAttribute('data-hl-cleaned', '1');
          // مێمۆری وێنەکان بەتاڵ بکە بەبێ سڕینەوەی تاگەکە لە React DOM
          art.querySelectorAll('img').forEach((img) => {
            try {
              img.removeAttribute('srcset');
              img.src = TRANSPARENT_PIXEL;
              img.style.visibility = 'hidden';
            } catch (e) {}
          });
          // ڤیدیۆکان بوەستێنە و مێمۆرییان بەتاڵ بکە بەبێ remove()
          art.querySelectorAll('video').forEach((vid) => {
            try {
              vid.pause();
              vid.removeAttribute('src');
              vid.removeAttribute('poster');
              vid.load();
            } catch (e) {}
          });
          // ڕێگری لە ڕێندەرکردن و پاراستنی بەرزی تا سکرۆڵ تێکنەچێت
          try {
            if (rect.height > 50) art.style.minHeight = `${Math.round(rect.height)}px`;
            art.style.contentVisibility = 'hidden';
          } catch (e) {}
        }
      }
    } catch (e) {}
  }

  function smartScrollBy(deltaY) {
    const beforeY = window.scrollY || window.pageYOffset || 0;
    window.scrollBy({ top: deltaY, left: 0, behavior: 'auto' });
    const afterY = window.scrollY || window.pageYOffset || 0;
    if (Math.abs(afterY - beforeY) < 5 && document.scrollingElement) {
      document.scrollingElement.scrollTop += deltaY;
    }
    window.dispatchEvent(new Event('scroll'));
  }

  async function scanCurrentPosts() {
    if (finishedReaching2023 || isPaused) return { newFound: 0, seenCount: 0 };

    // کلیک لە See more تەنها لەناو پۆستەکانی ناوەرۆکی پەڕە
    const scope = document.querySelector('[role="main"]') || document;
    let expandedAny = false;
    scope.querySelectorAll('div[role="button"], span[role="button"]').forEach((btn) => {
      if (btn.getAttribute('data-hl-clicked') === '1') return;
      const txt = (btn.innerText || btn.textContent || '').trim();
      if (txt === 'See more' || txt === 'زیاتر ببینە' || txt === 'عرض المزيد') {
        btn.setAttribute('data-hl-clicked', '1');
        try {
          btn.click();
          expandedAny = true;
        } catch (e) {}
      }
    });
    if (expandedAny) {
      await new Promise((r) => setTimeout(r, 150));
    }

    // کاندیدە نوێیەکان کە پێشتر چێک نەکراون (بۆ پاراستنی خێرایی و نەوەستانی مێمۆری)
    const rawCandidates = Array.from(
      document.querySelectorAll('div[dir="auto"]:not([data-hl-seen])')
    );

    let postsSeenInTurn = 0;
    let newFoundInTurn = 0;

    for (const el of rawCandidates) {
      el.setAttribute('data-hl-seen', '1');
      const initialText = (el.innerText || '').trim();
      const match = initialText.match(codeRegex);

      // ١. پشکنینی بوونی کۆد
      if (!match) continue;

      const code = kurdishDigits(match[1]).trim();
      if (!code || code.length < 3) continue;

      postsSeenInTurn++;

      // ٢. ئەگەر لەناو ئەپدا هەیە یان پێشتر کۆکراوەتەوە -> فەرامۆشکردن
      if (existingAppCodes.has(code) || allCollectedMap.has(code)) {
        skippedAppCount++;
        if (skippedCountEl) skippedCountEl.innerText = skippedAppCount.toString();
        continue;
      }

      // ٣. دۆزینەوەی دەقی تەواوی پۆستەکە (ئەگەر ئەم بەشە تەنها هێڵی کۆدەکە بوو)
      let fullMessageEl = el;
      let pCur = el.parentElement;
      while (pCur && pCur !== document.body) {
        const pTxt = (pCur.innerText || '').trim();
        if (
          pTxt.includes('ناونیشان') ||
          pTxt.includes('ڕووبەر') ||
          pTxt.includes('پەیوەندی') ||
          pTxt.includes('هاوسلاند') ||
          pTxt.length > (fullMessageEl.innerText || '').length + 50
        ) {
          fullMessageEl = pCur;
          break;
        }
        if (pCur.getAttribute && pCur.getAttribute('data-ad-preview') === 'message') {
          fullMessageEl = pCur;
          break;
        }
        pCur = pCur.parentElement;
      }
      const rawText = (fullMessageEl.innerText || initialText).trim();

      // ٤. دۆزینەوەی کارتی سنوردارکراوی پۆست (کە وێنە و ڤیدیۆکانی تێدایە)
      let postCard = el.closest('div[role="article"], div[data-pagelet*="FeedUnit"]');
      if (!postCard) {
        let cur = fullMessageEl || el;
        while (cur && cur.parentElement && cur.parentElement !== document.body) {
          if (
            cur.querySelector('[aria-label*="Like"], [aria-label*="پێم باشە"], [aria-label*="أعجبني"], [aria-label*="Comment"], [aria-label*="کۆمێنت"]') ||
            cur.querySelector('form, [role="toolbar"], div[data-visualcompletion]')
          ) {
            postCard = cur;
            break;
          }
          cur = cur.parentElement;
        }
        if (!postCard) postCard = cur || el;
      }

      // ٤. دەرهێنانی بەروار و مانگ
      const dateInfo = getPostDateInfo(postCard);
      dateInfoEl.innerText = `مێژووی پۆست: ${dateInfo.labelDate}`;

      // ئەگەر گەیشتە پێش ساڵی ٢٠٢٣
      if (dateInfo.year < 2023) {
        olderThan2023Streak++;
        if (olderThan2023Streak >= 3) {
          console.log('🛑 پیرۆزە! گەیشتینە سەرەتای ساڵی ٢٠٢٣.');
          finishedReaching2023 = true;
          statusEl.innerText = 'کۆتایی (گەیشتە ٢٠٢٣)';
          statusEl.style.color = '#38bdf8';
          triggerDownloadBatch(Array.from(currentBatchMap.values()), 'final_2023');
          playBatchCompleteSound();
          return { newFound: newFoundInTurn, seenCount: postsSeenInTurn };
        }
        continue;
      } else {
        olderThan2023Streak = 0;
      }

      // ڕاگرتن بەپێی وەجبەی ٢ مانگ (2 Months Batching)
      if (batchStartMonthIndex === null) {
        batchStartMonthIndex = dateInfo.timeIndex;
      }

      // ئەگەر بە شێوازی ٢ مانگ بوو و مێژووی پۆستەکە لە ٢ مانگی سەرەتایی تێپەڕی
      if (batchMode === '2_MONTHS' && batchStartMonthIndex !== null) {
        const diffMonths = batchStartMonthIndex - dateInfo.timeIndex;
        if (diffMonths >= 2 && currentBatchMap.size >= 15) {
          console.log(`🎉 وەجبەی ٢ مانگ تەواو بوو (${currentBatchMap.size} موڵک).`);
          isPaused = true;
          statusEl.innerText = 'وەجبەی ٢ مانگ تەواو بوو! 🎉';
          statusEl.style.color = '#facc15';
          pauseBtn.innerText = 'بەردەوامبە';
          triggerDownloadBatch(Array.from(currentBatchMap.values()), `2months_${dateInfo.month}_${dateInfo.year}`);
          playBatchCompleteSound();
          return { newFound: newFoundInTurn, seenCount: postsSeenInTurn };
        }
      }

      // پاشەکەوتکردنی خۆکارانە لە وەجبەی ١٥٠ موڵکیدا (تا هەرگیز ڕام پڕ نەبێت و کارەکە نەفەوتێت)
      const CHUNK_SIZE = (batchMode === '100_POSTS') ? 100 : 150;
      if (currentBatchMap.size >= CHUNK_SIZE) {
        const chunkList = Array.from(currentBatchMap.values());
        console.log(`💾 پاشەکەوتکردنی خۆکارانەی بەشی ${batchPartIndex} (${chunkList.length} موڵک)...`);
        triggerDownloadBatch(chunkList, `part_${batchPartIndex}_${chunkList.length}`);
        playBatchCompleteSound();

        // پاراستنی کۆدەکان تا هەرگیز دووبارە نەبنەوە
        chunkList.forEach((item) => {
          existingAppCodes.add(item.code);
        });

        currentBatchMap.clear();
        batchCountEl.innerText = '0';
        batchPartIndex++;

        statusEl.innerText = `بەشی ${batchPartIndex - 1} پارێزرا! (${allCollectedMap.size} کۆی گشتی)`;
        statusEl.style.color = '#38bdf8';

        // ئەگەر گەیشتە کۆی گشتی دیاریکراو
        const targetTotal = (batchMode === '3000_POSTS') ? 3000 : (batchMode === '1000_POSTS') ? 1000 : (batchMode === '500_POSTS') ? 500 : (batchMode === '200_POSTS') ? 200 : (batchMode === '100_POSTS') ? 100 : null;
        if (targetTotal && allCollectedMap.size >= targetTotal) {
          isPaused = true;
          statusEl.innerText = `پیرۆزە! گەیشتە ${allCollectedMap.size} موڵک 🎉`;
          statusEl.style.color = '#22c55e';
          pauseBtn.innerText = 'تەواو بوو';
          return { newFound: newFoundInTurn, seenCount: postsSeenInTurn };
        }
      }

      // ٥. پشکنینی ڤیدیۆ و دەرهێنانی لینکی دروست بە ئایدی تەواو
      let videoLink = null;
      let videoPoster = null;

      // پشکنینی ئەوەی ئایا پۆستەکە بەڕاستی ڤیدیۆیە (ڤیدیۆ تاگ یان پلەیەر)
      const videoEl = postCard.querySelector('video');
      const hasVideoPlayer = Boolean(
        videoEl ||
        postCard.querySelector('div[data-video-id]') ||
        postCard.querySelector('div[aria-label*="Play"], div[aria-label*="لێدان"]')
      );

      // ١. پشکنینی ڕاستەوخۆی data-video-id لە DOM
      const dataVidEl = postCard.querySelector('[data-video-id]');
      if (dataVidEl) {
        const vidId = dataVidEl.getAttribute('data-video-id');
        if (vidId && /^\d{6,}$/.test(vidId)) {
          videoLink = `https://www.facebook.com/reel/${vidId}/`;
        }
      }

      // ٢. گەڕان بەدوای لینکی ڕاستەقینەی ڤیدیۆ (دەبێت ئایدی ژمارەیی لەخۆبگرێت!)
      if (!videoLink) {
        const vAnchors = Array.from(
          postCard.querySelectorAll('a[href*="/reel/"], a[href*="/videos/"], a[href*="watch"], a[role="link"][href]')
        );

        for (const a of vAnchors) {
          if (a.closest('[role="navigation"], [role="banner"], h1, nav, form')) continue;
          const href = a.href || '';
          if (href.includes('/hashtag/')) continue; // لینکەکانی هاشتاگ وەرناگرین

          const rMatch = href.match(/\/(?:reel|videos)\/(\d{6,})/i);
          if (rMatch) {
            videoLink = `https://www.facebook.com/reel/${rMatch[1]}/`;
            break;
          }

          const wMatch = href.match(/[?&]v=(\d{6,})/i) || href.match(/\/watch\/?\?v=(\d{6,})/i);
          if (wMatch) {
            videoLink = `https://www.facebook.com/watch/?v=${wMatch[1]}`;
            break;
          }
        }
      }

      // ٣. ئەگەر ڤیدیۆ بوو، دەرهێنانی وێنەی یەکەم فرەیم (Poster) بە وردی
      if (videoLink || hasVideoPlayer) {
        if (videoEl && videoEl.getAttribute('poster')) {
          videoPoster = videoEl.getAttribute('poster');
        }

        if (!videoPoster) {
          const vImg = postCard.querySelector(
            'div[data-video-id] img, div[role="presentation"] img, img[style*="object-fit"], img[src*="scontent"]'
          );
          if (vImg) {
            const vSrc = vImg.currentSrc || vImg.src || vImg.getAttribute('data-src') || '';
            if (vSrc && !vSrc.includes('-1/') && !vSrc.includes('122221054478513708')) {
              videoPoster = vSrc;
            }
          }
        }
      }

      // گرنگ: دڵنیابوونەوە لەوەی لینکی ڤیدیۆ ئایدی ژمارەیی هەیە و ساختە نییە
      if (!videoLink || !/\d{6,}/.test(videoLink) || videoLink.includes('hashtag')) {
        videoLink = null;
      }

      // ٦. دەرهێنانی وێنەکان
      const finalImages = [];
      const seenPhotoIds = new Set();
      const isVideoPost = Boolean(videoLink || (hasVideoPlayer && videoPoster));

      if (isVideoPost) {
        // ئەگەر پۆستەکە ڤیدیۆ بوو: تەنها و تەنها ١ وێنە دادەنرێت (یەکەم فرەیم/سەمبنەیل)، نەک وێنەی پۆستی تر!
        if (videoPoster) {
          finalImages.push(videoPoster);
        }
      } else {
        // پۆستی فۆتۆ و ئەلبوم: وێنەکان بە هەمان سکوێنسی فەیسبووک وەربگرە (بەبێ لۆگۆ و بەبێ ئایکۆن)
        const postImgs = Array.from(postCard.querySelectorAll('img'));

        for (const img of postImgs) {
          if (img.closest('[role="heading"], h2, h3, h4, svg, a[role="link"][href*="profile"], form, [aria-label*="کۆمێنت"], [aria-label*="Comment"]')) continue;

          const src = img.currentSrc || img.src || img.getAttribute('data-src') || '';
          if (!src || !src.includes('scontent')) continue;

          if (/\/t\d+[\.\-_]\d+-1\//.test(src) || src.includes('-1/')) continue;
          if (src.includes('122221054478513708')) continue;

          if (
            src.includes('p100x100') ||
            src.includes('p50x50') ||
            src.includes('p32x32') ||
            src.includes('p24x24') ||
            src.includes('p16x16') ||
            src.includes('s160x160') ||
            src.includes('s100x100')
          ) {
            continue;
          }

          if (img.width > 0 && img.width < 140) continue;
          if (img.naturalWidth > 0 && img.naturalWidth < 140) continue;

          const photoIdMatch = src.match(/\/(\d+_\d+_\d+_n\.(?:jpg|png|webp|avif))/i);
          const photoId = photoIdMatch ? photoIdMatch[1] : src.split('?')[0];

          if (!seenPhotoIds.has(photoId)) {
            seenPhotoIds.add(photoId);
            finalImages.push(src);
          }
          if (finalImages.length >= 8) break;
        }
      }

      // زانیارییەکان
      const cleanDesc = rawText.replace(/See less/gi, '').trim();
      const pType = detectPropertyType(cleanDesc);
      const txType = detectTransactionType(cleanDesc);

      let nearestLandmark = '';
      const lm =
        cleanDesc.match(/📍\s*ناونیشان\s*[:\-—]\s*([^\n\r]+)/) ||
        cleanDesc.match(/ناونیشان\s*[:\-—]\s*([^\n\r]+)/);
      if (lm) nearestLandmark = lm[1].replace(/^[:\-\s]+/, '').trim();

      const nMatch =
        cleanDesc.match(/📍\s*#([^\s\n\r_\-]+)/i) || cleanDesc.match(/#([^\s\n\r_\-]+)\s*(?:📍|\n)/i);
      let neighborhood = nMatch ? nMatch[1].replace(/_/g, ' ').trim() : null;
      if (!neighborhood && nearestLandmark) {
        neighborhood = nearestLandmark.split('-')[0].trim();
      }
      if (!neighborhood) neighborhood = 'سلێمانی';

      const areaMatch = cleanDesc.match(/ڕووبەر\s*[:\-—]+\s*([0-9٠-٩]+(?:\.[0-9٠-٩]+)?)/i);
      const areaSqm = areaMatch ? Math.round(Number(kurdishDigits(areaMatch[1]))) : 100;

      let price = 2;
      const priceMatch = cleanDesc.match(
        /نرخ\s*[:\-—]+\s*([0-9٠-٩]+(?:\.[0-9٠-٩]+)?)\s*(دەفتەر|دۆلار|\$)?/i
      );
      if (priceMatch) {
        const val = Number(kurdishDigits(priceMatch[1]));
        if (priceMatch[2]?.includes('دەفتەر')) price = val * 10000;
        else price = val;
      }

      const streetMatch = cleanDesc.match(/شەقام\s*[:\-—]+\s*([0-9٠-٩]+)/i);
      const streetWidth = streetMatch ? Number(kurdishDigits(streetMatch[1])) : null;

      let facing = null;
      const fMatch = cleanDesc.match(/ڕووی\s*[:\-—]+\s*([^\n\r]+)/i);
      if (fMatch) {
        const fStr = fMatch[1];
        if (/ڕۆژهەڵات|شرق/i.test(fStr)) facing = 'EAST';
        else if (/ڕۆژئاوا|غرب/i.test(fStr)) facing = 'WEST';
        else if (/باکوور|شمال/i.test(fStr)) facing = 'NORTH';
        else if (/باشوور|جنوب|قیبلە/i.test(fStr)) facing = 'SOUTH';
      }

      const TYPE_NAMES_KU = {
        HOUSE: 'خانوو',
        LAND: 'زەوی',
        APARTMENT: 'شوقە',
        SHOP: 'دوکان',
        VILLA: 'ڤێلا',
        FARM: 'کێڵگە',
        COMMERCIAL: 'بینای بازرگانی',
      };
      const typeKu = TYPE_NAMES_KU[pType] || 'خانوو';
      const title = neighborhood ? `${typeKu} — ${neighborhood}` : typeKu;

      const postObj = {
        code,
        title,
        propertyType: pType,
        transactionType: txType,
        neighborhood,
        nearestLandmark: nearestLandmark || null,
        areaSqm,
        facing,
        streetWidth,
        price,
        currency: 'USD',
        description: cleanDesc,
        images: finalImages,
        videoLink,
        status: 'APPROVED',
        scrapedYear: dateInfo.year,
        scrapedMonth: dateInfo.month,
      };

      currentBatchMap.set(code, postObj);
      allCollectedMap.set(code, postObj);
      newFoundInTurn++;

      // نوێکردنەوەی شاشەکە
      batchCountEl.innerText = currentBatchMap.size;
      totalCountEl.innerText = allCollectedMap.size;
      lastCodeEl.innerText = `دواین کۆدی نوێ: #${code} (${title})`;
    }

    if (newFoundInTurn > 0) {
      try {
        const codesOnly = Array.from(allCollectedMap.keys());
        localStorage.setItem('fb_saved_codes_summary', JSON.stringify(codesOnly));
      } catch (e) {}
    }

    return { newFound: newFoundInTurn, seenCount: postsSeenInTurn };
  }

  // خولی بەردەوامی سکرۆڵ (بێ وەستانی لەناکاو و پارێزراو لە پڕبوونی مێمۆری)
  let scrollStepCount = 0;
  console.log('🔄 سکرۆڵی خۆکارانە دەستیپێکرد...');

  while (!finishedReaching2023 && window.__hlScraperId === myScraperId) {
    if (!isPaused) {
      try {
        scrollStepCount++;

        // ئەگەر پەنجەرەی پێشاندانی وێنە بە هەڵە کرابووەوە بە ئۆتۆماتیک دایبخە
        const closeDialogBtn = document.querySelector(
          'div[aria-label="Close"], div[aria-label="داخستن"], div[aria-label="إغلاق"]'
        );
        if (closeDialogBtn && closeDialogBtn.closest('[role="dialog"]')) {
          try { closeDialogBtn.click(); } catch (e) {}
        }

        // خاوێنکردنەوەی مێمۆریی ڕامی براوسەر بەبێ تێکدانی سکرۆڵ
        cleanupOffscreenMedia();

        const result = await scanCurrentPosts();
        const newFound = result?.newFound || 0;
        const seenCount = result?.seenCount || 0;

        if (scrollStepCount <= 5 || scrollStepCount % 10 === 0 || newFound > 0) {
          console.log(
            `📊 هەنگاوی سکرۆڵ #${scrollStepCount} | نوێ: ${allCollectedMap.size} | فەرامۆشکراو: ${skippedAppCount} | ئەم جارە: ${seenCount} پۆست بینرا`
          );
        }

        if (seenCount > 0 || newFound > 0) {
          // پۆست دەبینرێت، کەواتە پەڕەکە دەڕوات و نەوەستاوە
          emptyScrolls = 0;
          statusEl.innerText = `چالاکە (${scrollStepCount})`;
          statusEl.style.color = '#22c55e';
          smartScrollBy(900);
          await new Promise((r) => setTimeout(r, 1100));
        } else {
          emptyScrolls++;
          statusEl.innerText = `سکرۆڵ (${emptyScrolls})...`;
          statusEl.style.color = '#38bdf8';

          // هاندانی سکرۆڵی فەیسبووک بۆ لۆدکردنی پۆستی نوێ
          if (emptyScrolls % 4 === 0) {
            smartScrollBy(-400);
            await new Promise((r) => setTimeout(r, 500));
            smartScrollBy(900);
            await new Promise((r) => setTimeout(r, 1500));
          } else {
            smartScrollBy(950);
            await new Promise((r) => setTimeout(r, 1200));
          }

          if (emptyScrolls >= 15 && emptyScrolls % 10 === 0) {
            console.log(`⏳ چاوەڕوانی لۆدبوونی پۆستەکانی فەیسبووک دەکرێت (${emptyScrolls})...`);
            statusEl.innerText = 'چاوەڕوانی فەیسبووک...';
            statusEl.style.color = '#f59e0b';
            await new Promise((r) => setTimeout(r, 2000));
          }
        }
      } catch (loopErr) {
        console.error('⚠️ هەڵەیەکی کاتی ڕوویدا (بەردەوام دەبین):', loopErr);
        await new Promise((r) => setTimeout(r, 1500));
      }
    } else {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
})().catch((err) => console.error('❌ هەڵە لە سکریپتدا:', err));
