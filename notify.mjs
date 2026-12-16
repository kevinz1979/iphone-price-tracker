import fs from 'node:fs';
const topic=process.env.NTFY_TOPIC;
if(!topic){console.log('未設定 NTFY_TOPIC，跳過通知');process.exit(0)}
if(!/^[A-Za-z0-9_-]{1,64}$/.test(topic)) throw new Error('NTFY_TOPIC 格式不正確');
const ok=process.env.RESULT==='success';
const [owner,repo]=(process.env.REPOSITORY||'/').split('/');
const link=ok?`https://${owner}.github.io/${repo}/`:`${process.env.SERVER}/${process.env.REPOSITORY}/actions`;
let title=ok?'iPhone 價格追蹤已更新':'iPhone 價格追蹤失敗';
let message=ok?'點此查看最新商品及歷史價格圖表。':'請點此查看 GitHub Actions 執行紀錄。';
let priority=ok?3:4;
if(ok){
  const history=JSON.parse(fs.readFileSync('data/history.json','utf8'));
  const latest=history.at(-1);
  if(!latest) throw new Error('沒有最新價格紀錄');
  const matching=day=>day.listings.filter(p=>p.model==='iPhone 17 Pro Max' && p.capacity===512 && Number.isFinite(p.price) && p.price>0);
  const current=matching(latest).sort((a,b)=>a.price-b.price)[0];
  const cutoff=Date.parse(latest.date+'T00:00:00Z')-30*86400000;
  const baselines=history.filter(day=>day.date<latest.date && Date.parse(day.date+'T00:00:00Z')>=cutoff).map(day=>matching(day).reduce((a,p)=>Math.min(a,p.price),Infinity)).filter(Number.isFinite).sort((a,b)=>a-b);
  if(current && baselines.length>=7){
    const i=Math.floor(baselines.length/2);
    const median=baselines.length%2?baselines[i]:(baselines[i-1]+baselines[i])/2;
    if(current.price<=median*0.8){
      title='17 Pro Max 512G 低價提醒';
      message=`NT$${current.price.toLocaleString('en-US')}，${current.store}，${current.condition}，編號 ${current.id}。低於近30天每日最低價中位數至少20%；請查看機況。`;
      priority=4;
    }
  }
  console.log(`低價基準有效天數：${baselines.length}；${baselines.length<7?'累積中':current?'已比較':'本次未找到目標商品'}`);
}
const response=await fetch('https://ntfy.sh/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic,title,message,click:link,priority})});
if(!response.ok) throw new Error(`ntfy 通知失敗：${response.status}`);
