(()=>{
 'use strict';
 const realDocument=window.document,host=realDocument.getElementById('pwa-embedded-workspace'),gate=realDocument.querySelector('.pwa-shared-gate');
 const hash=new URLSearchParams(location.hash.slice(1));let ticket=hash.get('pwa-session')||'';
 if(!ticket)return;
 history.replaceState(null,'',location.pathname+location.search);
 // Credentials remain only in memory. Every API action rechecks signed identity and folder ACL.
 const shadow=host.attachShadow({mode:'open'});shadow.innerHTML="<style>\n*{box-sizing:border-box}:host{margin:0;padding:24px;background:#f4efe7;color:#222;font-family:Arial,\"Microsoft JhengHei\",sans-serif}main{max-width:1120px;margin:auto}header,.card{background:#fffdf8;border:1px solid #e8e0d5;border-radius:18px;padding:24px;margin-bottom:18px}h1{font-size:26px;margin:0 0 10px}h2{font-size:20px;margin:0}p{line-height:1.6;color:#6a6257}button,a,input,select,textarea{font:inherit}button{padding:11px 16px;border:0;border-radius:9px;cursor:pointer;background:#eee3d4}button:disabled{opacity:.45;cursor:default}.primary{background:#244f78;color:white}input,select,textarea{width:100%;min-width:0;padding:12px;border:1px solid #d7ccbe;border-radius:8px;background:white;color:#222}label{display:block;font-weight:700;font-size:14px;margin:0 0 8px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:22px}.full{grid-column:1/-1}.row{display:flex;align-items:center;gap:10px}.row input{flex:1;min-width:0}.row button{white-space:nowrap}.toolbar{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.toolbar p{flex:1}.status{color:#244f78;white-space:pre-wrap;font-size:13px}.hint{font-size:13px}a{color:#244f78}#rows>div{display:grid;grid-template-columns:1fr 1.8fr 60px;gap:10px;margin:10px 0}footer{position:sticky;bottom:0;background:#fffdf8;padding:15px 0;display:flex;gap:10px}#builder[hidden],#editor[hidden],[hidden]{display:none!important}#result{background:#eaf0f5}textarea{resize:vertical;min-height:100px}#source{width:auto;padding:6px 8px;font-size:12px;margin-left:auto}#query-status{min-height:20px;margin-bottom:0}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #244f78;outline-offset:2px}@media(max-width:650px){:host{padding:10px}header,.card{padding:18px}.grid{grid-template-columns:1fr}#rows>div{grid-template-columns:1fr 60px}#rows input:nth-child(2){grid-column:1/-1;grid-row:2}.row button{padding:11px 9px}}\n</style><main>\n<header><h1>PWA 共用 URL 拼接</h1><p id=\"account\" class=\"hint\">正在驗證 Google 資料夾權限…</p><div class=\"toolbar\"><button id=\"reload\">重新同步渠道</button><button id=\"manage\" disabled>管理共用渠道</button><a href=\"https://docs.google.com/spreadsheets/d/1q0fj4U4wxAyQNyZA_U9Gldz5ffz7e0K_rh5YDMs2NAE/edit\" target=\"_blank\" rel=\"noopener\">開啟共用 Google Sheet</a><button id=\"logout\" type=\"button\">登出共用版</button></div><p id=\"status\" class=\"status\" role=\"status\"></p></header>\n<section id=\"builder\" hidden><div class=\"card grid\"><div><div class=\"row\"><label for=\"channel\">渠道</label><select id=\"source\" aria-label=\"渠道來源\"><option value=\"shared\">共用渠道</option><option value=\"manual\">手動網址</option></select></div><select id=\"channel\"></select><input id=\"custom\" placeholder=\"https://你的渠道網址\" aria-label=\"手動渠道網址\" hidden><p id=\"domain\" class=\"hint\"></p></div><div><label for=\"aid\">AID</label><input id=\"aid\" inputmode=\"numeric\" placeholder=\"例如：135010119\" autocomplete=\"off\"></div><div class=\"full\"><label for=\"uid\">UID</label><div class=\"row\"><input id=\"uid\" inputmode=\"numeric\" placeholder=\"例如：101025912\" autocomplete=\"off\"><button id=\"query\">查詢 TOKEN</button></div><p id=\"query-status\" class=\"status\" role=\"status\"></p></div><div class=\"full\"><label for=\"token\">TOKEN（可自動查詢或手動貼上）</label><input id=\"token\" autocomplete=\"off\" spellcheck=\"false\"></div></div><div id=\"result\" class=\"card\"><label for=\"output\">完整網址</label><textarea id=\"output\" readonly></textarea><div class=\"toolbar\"><p id=\"result-status\" class=\"status\" role=\"status\"></p><button id=\"clear\">清空輸入</button><button id=\"copy\" class=\"primary\" disabled>複製網址</button></div></div></section>\n<section id=\"editor\" class=\"card\" hidden><h2>管理共用渠道</h2><p class=\"hint\">新增、修改或刪除後儲存。其他同事按「重新同步渠道」即可看到。</p><div id=\"rows\"></div><footer><button id=\"add\">＋ 新增渠道</button><button id=\"cancel\">取消</button><button id=\"save\" class=\"primary\">儲存共用清單</button></footer><p id=\"edit-status\" class=\"status\" role=\"status\"></p></section>\n</main>";
 host.hidden=false;gate.hidden=true;realDocument.querySelector('[data-view="url-builder"]')?.click();
 const document={getElementById:id=>shadow.getElementById(id),querySelectorAll:selector=>shadow.querySelectorAll(selector),createElement:tag=>realDocument.createElement(tag),execCommand:(...args)=>realDocument.execCommand(...args)};
 const relogin=document.createElement('a');relogin.id='relogin';relogin.textContent='重新 Google 登入';relogin.href=realDocument.getElementById('pwa-shared-login').href;relogin.hidden=true;relogin.className='primary';relogin.style.cssText='display:inline-block;padding:12px 18px;border-radius:9px;text-decoration:none;margin-top:8px;';relogin.target='_self';
 shadow.getElementById('status').after(relogin);
 relogin.addEventListener('click',event=>{if(!shadow.getElementById('editor').hidden&&!confirm('重新登入會離開此頁，尚未儲存的渠道修改不會保留。繼續？'))event.preventDefault();});
 function showServiceError(error,action){
  const text=String(error?.message||error).replace(/^Error: /,'');
  relogin.hidden=false;relogin.textContent='重新 Google 登入';
  let title='共用服務暫時無法讀取',help='1. 請按「重新同步渠道」，等待約 30 秒（包含自動重試），不要連續點擊。\n2. 若自動重試仍失敗，請稍後再試或檢查是否能連上 Google；只有提示登入過期時才需要重新登入。\n3. 仍無法讀取時，按 Ctrl + Shift + R 強制重新整理，再登入；若仍失敗，請提供完整錯誤訊息。';
  if(/登入已過期或無效/.test(text)){title='登入已過期';help='請按下方「重新 Google 登入」，完成後會回到 URL 拼接，不需要先登出。';}
  else if(/未列在指定資料夾|此帳號沒有共用表權限|你只有檢視權限/.test(text)){title='目前帳號沒有此操作的權限';relogin.textContent='切換 Google 帳號';help='請確認登入的是已授權帳號；若帳號正確，請管理者檢查「05_系統開發」資料夾及共用表的分享權限。\n讀取使用需要「檢視者」，修改渠道需要「編輯者」。重新整理無法補上權限。';}
  else if(/已移出授權資料夾/.test(text)){title='共用表位置異常';relogin.hidden=true;help='請管理者確認共用表仍放在指定的「05_系統開發」資料夾。重新登入無法修復資料表位置。';}
  else if(action==='saveChannels'){title='渠道尚未確認儲存成功';help='先保留尚未儲存的修改內容。若是逾時或連線中斷，請先重新同步確認結果，不要直接重複儲存。\n重新同步、重新登入或重新整理前，請先複製需要保留的修改。';}
  shadow.getElementById('account').textContent=title;
  shadow.getElementById('status').textContent=title+'\n'+help+'\n錯誤訊息：'+text;
 }
 async function sharedRequest(action,args){
  const readOnly=action==='loadEditor'||action==='authorizeTokenQuery';
  const attempts=readOnly?3:1;
  for(let attempt=1;attempt<=attempts;attempt++){
   if(!ticket)throw Error('已登出共用版。');
   const controller=new AbortController();let timer;
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();const e=new Error(readOnly?'Google 共用服務連續連線逾時，已自動重試 2 次。':'儲存回應逾時，結果尚未確認。請先重新同步確認資料，勿直接重複儲存。');e.retryable=true;reject(e);},readOnly?10000:20000);});
   try{return await Promise.race([timeout,(async()=>{
    const response=await fetch('https://script.google.com/macros/s/AKfycbygB6VvngKTmor2lGrRDFCr9S21wVmDFLR1wNxRKBbTXbXedzr13TfdvT46PLhwQXYd7g/exec',{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,body:JSON.stringify({action,args})});
    if(!response.ok){const e=new Error('共用服務回應 HTTP '+response.status+'，請稍後重試。');e.retryable=response.status===429||response.status>=500;throw e;}
    let result;try{result=await response.json();}catch(e){if(controller.signal.aborted)throw e;throw Error('共用服務未回傳有效資料，請重新登入後再試。');}
    if(!result.ok)throw Error(result.error||'讀取共用資料失敗。');return result.data;
   })()]);}catch(error){
    const retryable=error.retryable||error instanceof TypeError||controller.signal.aborted;
    if(readOnly&&retryable&&attempt<attempts&&ticket){
     const status=shadow.getElementById(action==='loadEditor'?'status':'query-status');
     status.textContent='連線未完成，正在自動重試（'+attempt+'/2），請稍候，不必重複點擊。';
     await new Promise(resolve=>setTimeout(resolve,500));continue;
    }
    if(error instanceof TypeError)throw Error('無法連線至 Google 共用服務，請檢查網路後按「重新同步渠道」。');throw error;
   }finally{clearTimeout(timer);}
  }
 }
 function runner(success=()=>{},failure=()=>{}){const chain={withSuccessHandler:fn=>runner(fn,failure),withFailureHandler:fn=>runner(success,fn)};for(const action of ['loadEditor','saveChannels','authorizeTokenQuery'])chain[action]=(...args)=>{const activeTicket=ticket;sharedRequest(action,args).then(data=>{if(ticket===activeTicket)success(data);}).catch(error=>{if(ticket!==activeTicket)return;failure(error);showServiceError(error,action);});};return chain;}
 const google={script:{get run(){return runner();},url:{getLocation:fn=>fn({hash:ticket})},history:{replace(){}}}};
 
let loginTicket='';const $=id=>document.getElementById(id);let channels=[],draft=[],revision='',editingRevision='',canEdit=false,busy=false,requestId=0,queriedUid='';
function message(text){$('status').textContent=text;}function toggle(b){busy=b;$('reload').disabled=b;$('save').disabled=b;$('add').disabled=b;$('manage').disabled=b||!canEdit;document.querySelectorAll('#rows input,#rows button').forEach(e=>e.disabled=b);}
function domain(raw){
 let value=String(raw||'').trim();if(!value||/\s/.test(value))throw Error('請輸入有效的渠道網址，網址內不能包含空白。');
 if(value.startsWith('//'))value='https:'+value;
 else if(!/^[a-z][a-z0-9+.-]*:/i.test(value))value='https://'+value;
 const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname)throw Error('渠道網址須使用 http 或 https，且不能包含帳號密碼。');
 return u;
}
function update(){
 let url=null,error='';const manual=$('source').value==='manual';
 try{const raw=manual?$('custom').value.trim():channels.find(r=>r.id===$('channel').value)?.url||'';if(raw)url=domain(raw);}catch(e){error=e.message==='Invalid URL'?'請輸入有效的渠道網址。':e.message;}
 const aid=$('aid').value.trim(),token=$('token').value.trim();$('domain').textContent=error||(url?url.href:'');
 if(!error){if(!url)error=manual?'請填入渠道網址。':'請選擇渠道。';else if(!aid)error='請填入 AID。';else if(!/^\d+$/.test(aid))error='AID 請填入純數字。';else if(!token)error='請查詢或填入 TOKEN。';else if(/\s/.test(token))error='TOKEN 不能包含空白或換行。';}
 let output='';if(!error){url.searchParams.set('aid',aid);url.searchParams.set('login_token',token);output=url.href;}
 $('output').value=output;$('copy').disabled=!output;$('result-status').textContent=error;
}
function populate(){const selected=$('channel').value;$('channel').replaceChildren(...channels.map(r=>new Option(r.name,r.id)));if(channels.some(r=>r.id===selected))$('channel').value=selected;update();}
function draw(){$('rows').replaceChildren();draft.forEach((row,index)=>{const wrap=document.createElement('div'),name=document.createElement('input'),url=document.createElement('input'),remove=document.createElement('button');name.value=row.name;name.placeholder='渠道名稱';name.setAttribute('aria-label','渠道名稱 '+(index+1));url.value=row.url;url.placeholder='https://';url.setAttribute('aria-label','渠道網址 '+(index+1));name.oninput=()=>row.name=name.value;url.oninput=()=>row.url=url.value;remove.textContent='刪除';remove.disabled=draft.length<=1;remove.onclick=()=>{draft.splice(index,1);draw();};wrap.append(name,url,remove);$('rows').append(wrap);});}
function load(){if(busy)return;if(!$('editor').hidden&&!confirm('重新同步會放棄未儲存的渠道修改，繼續？'))return;$('editor').hidden=true;toggle(true);message('正在驗證資料夾權限並讀取渠道，連線失敗會自動重試 2 次，約 30 秒內完成，請勿連續點擊…');google.script.run.withSuccessHandler(data=>{relogin.hidden=true;channels=data.channels;revision=data.revision;canEdit=data.canEdit;$('account').textContent='已登入：'+data.email+' · '+(canEdit?'可編輯':'僅檢視');$('builder').hidden=false;populate();toggle(false);message('已同步 '+channels.length+' 個共用渠道。');}).withFailureHandler(e=>{$('account').textContent='尚未完成權限驗證，請重試。';channels=[];revision='';canEdit=false;$('builder').hidden=true;$('editor').hidden=true;$('token').value='';$('output').value='';requestId++;toggle(false);message(e.message||String(e));}).loadEditor(loginTicket);}
$('source').onchange=()=>{const manual=$('source').value==='manual';$('channel').hidden=manual;$('custom').hidden=!manual;update();};for(const id of ['channel','custom','aid','token'])$(id).addEventListener('input',update);
$('uid').oninput=()=>{requestId++;$('query').disabled=false;if(queriedUid){$('token').value='';queriedUid='';update();}$('query-status').textContent='';};$('token').addEventListener('input',()=>{requestId++;$('query').disabled=false;queriedUid='';$('query-status').textContent='手動輸入 TOKEN。';});
$('query').onclick=async()=>{
 const uid=$('uid').value.trim();if(!/^\d+$/.test(uid)){$('query-status').textContent='請填入純數字 UID。';return;}
 const id=++requestId;$('token').value='';queriedUid='';update();$('query').disabled=true;$('query-status').textContent='查詢中…';
 let timer,controller;
 try{
  await new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).authorizeTokenQuery(uid,loginTicket));
  if(id!==requestId)return;
  controller=new AbortController();timer=setTimeout(()=>controller.abort(),15000);
  const response=await fetch('https://cchttps.twelvepacks.top/?func=uid_token&form=csv&uid='+encodeURIComponent(uid),{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
  if(!response.ok)throw new Error('TOKEN 查詢服務回應 HTTP '+response.status+'，請稍後重試。');
  const text=await response.text();
  const matches=text.split(/\r?\n/).map(line=>line.trim().match(/^#?\s*(\d+)\s*[:,：]\s*([a-fA-F0-9]{32})\s*$/)).filter(row=>row&&row[1]===uid).map(row=>row[2]);
  const tokens=[...new Set(matches)];if(tokens.length!==1)throw new Error('查不到此 UID 的唯一有效 TOKEN，請確認 UID。');
  if(id!==requestId)return;$('token').value=tokens[0];queriedUid=uid;$('query-status').textContent='已取得 UID '+uid+' 的 TOKEN。';update();
 }catch(e){if(id!==requestId)return;$('query-status').textContent=e.name==='AbortError'?'TOKEN 查詢逾時，請再按一次「查詢 TOKEN」；若仍失敗，請檢查網路或稍後再試。':e instanceof TypeError?'無法連線至 TOKEN 查詢網站，請確認網路後重試。':String(e.message||e).replace(/^Error: /,'');}
 finally{clearTimeout(timer);if(id===requestId)$('query').disabled=false;}
};$('uid').onkeydown=e=>{if(e.key==='Enter'){$('query').click();e.preventDefault();}};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('output').value);$('result-status').textContent='已複製網址。';}catch{$('output').focus();$('output').select();$('result-status').textContent=document.execCommand('copy')?'已複製網址。':'請按 Ctrl+C 複製。';}};$('clear').onclick=()=>{requestId++;queriedUid='';for(const id of ['aid','uid','token','custom'])$(id).value='';$('query').disabled=false;$('query-status').textContent='';update();};
$('manage').onclick=()=>{draft=structuredClone(channels);editingRevision=revision;draw();$('editor').hidden=false;$('edit-status').textContent='';$('editor').scrollIntoView({behavior:'smooth'});};$('cancel').onclick=()=>{$('editor').hidden=true;};$('add').onclick=()=>{draft.push({id:'pwa-'+crypto.randomUUID(),name:'',url:'https://'});draw();$('rows').lastChild.querySelector('input').focus();};$('save').onclick=()=>{toggle(true);$('edit-status').textContent='儲存中…';google.script.run.withSuccessHandler(data=>{channels=data.channels;revision=data.revision;populate();toggle(false);$('editor').hidden=true;message('已儲存共用渠道，其他同事重新同步即可看到。');}).withFailureHandler(e=>{toggle(false);$('edit-status').textContent=e.message||String(e);}).saveChannels(draft,editingRevision,loginTicket);};$('reload').onclick=load;google.script.url.getLocation(location=>{loginTicket=location.hash||'';google.script.history.replace({}, {}, '');if(loginTicket)load();else message('請從儀表板按「Google 登入共用版」進入。');});

 document.getElementById('logout').onclick=()=>{ticket='';loginTicket='';requestId++;shadow.replaceChildren();host.hidden=true;gate.hidden=false;};
})();
