// r83 (S-74): safe document navigation fallback — return only fully validated HTML; on truncated/error response fall back to verified cache.
// m77 (T20270101-024): a document is whole only when, after the trailing white space, it really ends with the closing html tag.
// The same words inside the game code (about 5.37 MB in) no longer count as the end. A cached copy is checked again before use.
const CACHE41='carlife-up41',END41='</'+'html>';
const whole41=t=>typeof t==='string'&&t.length>50000&&t.replace(/\s+$/,'').slice(-END41.length).toLowerCase()===END41&&/VER41='[0-9a-f]{12}'/.test(t);
const page41=t=>new Response(t,{status:200,headers:{'Content-Type':'text/html; charset=utf-8'}});
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.mode!=='navigate'||req.destination!=='document')return;
  e.respondWith((async()=>{
    const key=req.url.split('#')[0];
    try{
      const res=await fetch(req);
      if(res&&res.ok){
        const txt=await res.text();
        if(whole41(txt)){
          try{const c=await caches.open(CACHE41);await c.put(key,page41(txt))}catch(_){}
          return page41(txt);
        }
      }
    }catch(_){}
    try{
      const c=await caches.open(CACHE41);
      const hit=await c.match(key);
      if(hit){
        const txt=await hit.text();
        if(whole41(txt))return page41(txt);
        try{await c.delete(key)}catch(_){} // a cut copy stored by an older build is thrown away, never shown
      }
    }catch(_){}
    // nothing whole to show: a small page that lets the player try again (saved game data is untouched)
    // the same three lines are in data/lang/add_m77.tsv; this page runs outside the game, so it picks the browser language itself
    return page41('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>NANGMAN</title><body style="margin:0;display:grid;place-items:center;height:100vh;background:#0d1117;color:#eee;font:16px sans-serif;text-align:center"><div><p id="a">게임 파일을 끝까지 받지 못했습니다.</p><p id="b">저장된 기록은 그대로입니다.</p><button id="c" onclick="location.reload()" style="min-height:48px;padding:0 24px;font-size:16px">다시 불러오기</button></div><script>'+
      'var L=(navigator.language||"").toLowerCase(),T={en:["The game file did not arrive in full.","Your saved progress is unchanged.","Reload"],ja:["ゲームファイルを最後まで受け取れませんでした。","保存された記録はそのままです。","再読み込み"],zhs:["未能完整接收游戏文件。","已保存的记录保持不变。","重新加载"],zht:["未能完整接收遊戲檔案。","已儲存的紀錄保持不變。","重新載入"]},'+
      'k=/^ko/.test(L)?"":/^ja/.test(L)?"ja":/^zh-(tw|hk|mo|hant)/.test(L)?"zht":/^zh/.test(L)?"zhs":"en";if(k)["a","b","c"].forEach(function(i,n){document.getElementById(i).textContent=T[k][n]})'+
      '</'+'script>');
  })());
});
