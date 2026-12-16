import { chromium } from 'playwright';
import fs from 'node:fs';

const url='https://new.q3c.tw/mall/goods-list';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1100,height:850}});
let all=[];
try {
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator('div[currentpage="list"]').first().waitFor({timeout:60000});
  await page.getByText('型號',{exact:true}).click();
  const models=page.getByText(/^\d+ Pro Max$/);
  const modelCount=await models.count();
  if(!modelCount) throw new Error('無法讀取 Pro Max 型號篩選選項');
  for(let i=0;i<modelCount;i++) await models.nth(i).click();
  await page.getByText('確認',{exact:true}).click();
  await page.waitForTimeout(3000);
  let stable=0,last=0;
  for(let i=0;i<1000 && stable<8;i++) {
    const count=await page.locator('div[currentpage="list"]').count();
    stable=count===last ? stable+1 : 0; last=count;
    await page.locator('div[currentpage="list"]').last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1800);
  }
  all=await page.locator('div[currentpage="list"]').evaluateAll(cards=>cards.map(card=>({name:card.querySelector('img')?.alt||'',text:card.innerText})));
  if(all.length<10) throw new Error(`商品卡片只有 ${all.length} 筆，可能載入失敗`);
  const listings=[];
  for(const c of all){
    const m=c.name.match(/iPhone\s+(\d+)\s+Pro\s+Max\b.*?\b(256|512)G\b/i);
    if(!m) continue;
    const lines=c.text.split('\n').map(x=>x.trim()).filter(Boolean);
    const idx=lines.findIndex(x=>x===c.name), price=c.text.match(/NT\$\s*([\d,]+)/i);
    const id=lines.find(x=>/^\d{5,8}$/.test(x));
    if(!price||!id||idx<0) throw new Error('目標商品欄位無法辨識：'+c.name);
    listings.push({model:`iPhone ${m[1]} Pro Max`,capacity:Number(m[2]),name:c.name,id,price:Number(price[1].replaceAll(',','')),condition:lines.slice(0,idx).filter(x=>x!==id).join(' '),description:lines.slice(idx+1,-3).join(' '),store:lines.at(-3)||'',url});
  }
  if(!listings.length) throw new Error('未辨識到任何目標商品，請確認網站版面或選擇器');
  const now=new Date(); const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  let history=[]; try{history=JSON.parse(fs.readFileSync('data/history.json','utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
  const latest={date,checkedAt:now.toISOString(),source:url,coverage:'清單已捲動至連續多次無新卡片；網站未提供可驗證的總數，完整性尚未確認。',listings};
  history=history.filter(x=>x.date!==date); history.push(latest);
  fs.mkdirSync('data',{recursive:true});fs.mkdirSync('docs',{recursive:true});
  fs.writeFileSync('data/history.json',JSON.stringify(history,null,2));
  fs.writeFileSync('docs/data.json',JSON.stringify(history));
  console.log(`已記錄 ${all.length} 個商品卡片，其中 ${listings.length} 筆符合條件。清單完整性未能驗證。`);
} finally {await browser.close()}
