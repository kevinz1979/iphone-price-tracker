import { chromium } from 'playwright';
import fs from 'node:fs';

const url = 'https://new.q3c.tw/mall/goods-list';
const MAX_ATTEMPTS = 3;

function parseListings(all) {
  const listings = [];
  const skipped = [];

  for (const c of all) {
    const m = c.name.match(/iPhone\s+(\d+)\s+Pro\s+Max\b.*?\b(256|512)G\b/i);
    if (!m) continue;

    const lines = c.text.split('\n').map(x => x.trim()).filter(Boolean);
    const idx = lines.findIndex(x => x === c.name);
    const price = c.text.match(/NT\$\s*([\d,]+)/i);
    const id = lines.find(x => /^\d{5,8}$/.test(x));

    if (!price || !id || idx < 0) {
      skipped.push(c.name || '(未命名商品)');
      continue;
    }

    listings.push({
      model: `iPhone ${m[1]} Pro Max`,
      capacity: Number(m[2]),
      name: c.name,
      id,
      price: Number(price[1].replaceAll(',', '')),
      condition: lines.slice(0, idx).filter(x => x !== id).join(' '),
      description: lines.slice(idx + 1, -3).join(' '),
      store: lines.at(-3) || '',
      url
    });
  }

  if (skipped.length) {
    console.warn(`略過 ${skipped.length} 筆欄位異常的目標商品：${skipped.slice(0, 10).join('、')}`);
  }

  return { listings, skippedCount: skipped.length };
}

async function scrapeOnce() {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 850 } });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('div[currentpage="list"]').first().waitFor({ timeout: 60000 });

    const modelFilter = page.getByText('型號', { exact: true });
    await modelFilter.waitFor({ state: 'visible', timeout: 30000 });
    await modelFilter.click();

    const models = page.getByText(/^\d+ Pro Max$/);
    await models.first().waitFor({ state: 'visible', timeout: 15000 });
    const modelCount = await models.count();
    if (!modelCount) throw new Error('無法讀取 Pro Max 型號篩選選項');

    for (let i = 0; i < modelCount; i++) {
      await models.nth(i).click();
    }

    const confirmBtn = page.getByText('確認', { exact: true });
    await confirmBtn.waitFor({ state: 'visible', timeout: 15000 });
    await confirmBtn.click();
    await page.waitForTimeout(3000);

    let stable = 0;
    let last = 0;
    const cardsLocator = page.locator('div[currentpage="list"]');

    for (let i = 0; i < 1000 && stable < 10; i++) {
      const count = await cardsLocator.count();
      if (count === last) {
        stable++;
      } else {
        stable = 0;
        last = count;
      }

      try {
        if (count > 0) {
          await cardsLocator.last().scrollIntoViewIfNeeded({ timeout: 5000 });
        }
      } catch {
        // 卡片重新渲染時可能短暫無法 scroll，略過後重試下一輪
      }
      await page.waitForTimeout(2000);
    }

    const all = await cardsLocator.evaluateAll(cards =>
      cards.map(card => ({
        name: card.querySelector('img')?.alt || '',
        text: card.innerText || ''
      }))
    );

    if (all.length < 10) {
      throw new Error(`商品卡片只有 ${all.length} 筆，可能載入失敗`);
    }

    const { listings, skippedCount } = parseListings(all);
    if (!listings.length) {
      throw new Error('未辨識到任何目標商品，請確認網站版面或選擇器');
    }

    return { allCount: all.length, listings, skippedCount };
  } finally {
    await browser.close();
  }
}

let result;
let lastError;
for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  try {
    console.log(`開始第 ${attempt}/${MAX_ATTEMPTS} 次查詢...`);
    result = await scrapeOnce();
    break;
  } catch (err) {
    lastError = err;
    console.error(`第 ${attempt} 次查詢失敗：${err?.message || err}`);
    if (attempt < MAX_ATTEMPTS) {
      const waitMs = attempt * 10000;
      console.log(`等待 ${waitMs / 1000} 秒後重試...`);
      await new Promise(resolve => setTimeout(resolve, waitMs));
    }
  }
}

if (!result) {
  throw lastError || new Error('查詢失敗');
}

const now = new Date();
const date = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
}).format(now);

let history = [];
try {
  history = JSON.parse(fs.readFileSync('data/history.json', 'utf8'));
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}

const latest = {
  date,
  checkedAt: now.toISOString(),
  source: url,
  coverage: `清單已捲動至連續多次無新卡片；網站未提供可驗證的總數，完整性尚未確認。${result.skippedCount ? `（略過 ${result.skippedCount} 筆欄位異常商品）` : ''}`,
  listings: result.listings
};

history = history.filter(x => x.date !== date);
history.push(latest);
history.sort((a, b) => a.date.localeCompare(b.date));

fs.mkdirSync('data', { recursive: true });
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('data/history.json', JSON.stringify(history, null, 2));
fs.writeFileSync('docs/data.json', JSON.stringify(history));
console.log(`已記錄 ${result.allCount} 個商品卡片，其中 ${result.listings.length} 筆符合條件（略過 ${result.skippedCount} 筆異常）。清單完整性未能驗證。`);
