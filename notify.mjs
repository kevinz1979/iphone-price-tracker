const topic=process.env.NTFY_TOPIC;
if(!topic){console.log('未設定 NTFY_TOPIC，跳過通知');process.exit(0)}
if(!/^[A-Za-z0-9_-]{1,64}$/.test(topic)) throw new Error('NTFY_TOPIC 格式不正確');
const ok=process.env.RESULT==='success';
const [owner,repo]=(process.env.REPOSITORY||'/').split('/');
const link=ok?`https://${owner}.github.io/${repo}/`:`${process.env.SERVER}/${process.env.REPOSITORY}/actions`;
const result=await fetch('https://ntfy.sh/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic,title:ok?'iPhone 價格追蹤已更新':'iPhone 價格追蹤失敗',message:ok?'點此查看最新商品及歷史價格圖表。':'請點此查看 GitHub Actions 執行紀錄。',click:link,priority:ok?3:4})});
if(!result.ok) throw new Error(`ntfy 通知失敗：${result.status}`);
