import config from './config.js';
import template from './workspace-template.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut,setPersistence,browserLocalPersistence} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {initializeFirestore,doc,getDocFromServer,collection,getDocs,runTransaction,setDoc,deleteDoc,serverTimestamp,onSnapshot} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
const app=initializeApp(config,'jpwork-channels');
const auth=getAuth(app);
const db=initializeFirestore(app,{experimentalAutoDetectLongPolling:true});
async function readServer(ref){let timer;try{return await Promise.race([getDocFromServer(ref),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error('讀取逾時，登入仍保留，請檢查網路後重新同步。'),{code:'deadline-exceeded'})),20000);})]);}finally{clearTimeout(timer);}}
const ownerEmail='kevin99102002@gmail.com';
const host=window.document.getElementById('pwa-embedded-workspace');
const gate=window.document.querySelector('.pwa-shared-gate');
const login=window.document.getElementById('pwa-shared-login');
const gateStatus=window.document.createElement('p');gateStatus.className='hint';gateStatus.setAttribute('role','status');gate.append(gateStatus);
let generation=0,stopMember=()=>{},stopChannels=()=>{},applyRole=()=>{};
const email=()=>String(auth.currentUser?.email||'').toLowerCase();
function clearSession(){generation++;stopMember();stopChannels();applyRole=()=>{};host.shadowRoot?.replaceChildren();host.hidden=true;gate.hidden=false;}
function messageFor(error){if(error.code==='auth/popup-blocked')return '瀏覽器阻擋了登入視窗，請允許此網站開啟彈出視窗後再登入。';if(error.code==='unavailable'||error.code==='deadline-exceeded')return '目前無法連線至共用資料服務，請檢查網路；登入仍保留，無須重新登入。';if(error.code==='permission-denied')return '這個 Gmail 尚未受邀，或權限已被移除。請管理者加入名單後再試。';if(error.code==='auth/popup-closed-by-user')return '登入視窗已關閉，請再按 Google 登入。';return error.message||String(error);}
login.addEventListener('click',async event=>{event.preventDefault();try{await setPersistence(auth,browserLocalPersistence);const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await signInWithPopup(auth,provider);}catch(e){gateStatus.textContent=messageFor(e);}});
async function handleUser(user){clearSession();if(!user){gateStatus.textContent='請使用管理者已邀請的 Google 帳號登入。';return;}const current= generation;gateStatus.textContent='正在確認受邀權限…';try{const member=await readServer(doc(db,'members',email()));if(current!==generation)return;if(!member.exists()||!['owner','reader','editor'].includes(member.data().role)){gateStatus.textContent='此帳號未受邀：'+email()+'。請管理者將你的 Gmail 加入名單。';return;}mount(current);stopMember=onSnapshot(doc(db,'members',email()),snap=>{if(current!==generation)return;if(!snap.exists()){clearSession();gateStatus.textContent='你的使用權限已被管理者移除。';return;}applyRole(snap.data().role);},error=>{clearSession();gateStatus.textContent=messageFor(error);});}catch(e){if(current===generation)gateStatus.textContent=messageFor(e);}}
onAuthStateChanged(auth,handleUser);
const reconnect=window.document.createElement('button');reconnect.type='button';reconnect.textContent='重新連線';reconnect.className='secondary-button';reconnect.onclick=()=>handleUser(auth.currentUser);gate.append(reconnect);
window.addEventListener('online',()=>{if(host.hidden&&auth.currentUser)handleUser(auth.currentUser);});
async function checkedMember(){const snap=await readServer(doc(db,'members',email()));if(!snap.exists())throw Error('此帳號未受邀或權限已被移除。');return snap.data();}
const canonical=rows=>JSON.stringify(rows.map(({id,name,url})=>({id,name,url})));
function mount(current){
 const realDocument=window.document,shadow=host.shadowRoot||host.attachShadow({mode:'open'});shadow.innerHTML=template;host.hidden=false;gate.hidden=true;
 const document={getElementById:id=>shadow.getElementById(id),querySelectorAll:s=>shadow.querySelectorAll(s),createElement:t=>realDocument.createElement(t),execCommand:(...a)=>realDocument.execCommand(...a)};
 const relogin={hidden:true};
 async function perform(action,args){
  if(action==='loadEditor'){const role=await checkedMember();const snap=await readServer(doc(db,'workspace','channels'));return {...snap.data(),email:email(),canEdit:['editor','owner'].includes(role.role)};}
  if(action==='authorizeTokenQuery'){await checkedMember();return {uid:args[0]};}
  if(action==='saveChannels'){
   const next=window.PwaUrlModel.validate(args[0]);const expected=args[1];const ref=doc(db,'workspace','channels');
   await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(snap.data().revision!==expected)throw Error('共用渠道已被其他人修改，請重新同步後再編輯。');tx.update(ref,{channels:next,revision:expected+1,updatedAt:serverTimestamp(),updatedBy:email()});});
   const saved=await readServer(ref);if(saved.data().revision!==expected+1||canonical(saved.data().channels)!==canonical(next))throw Error('儲存後資料已有變動，請重新同步確認。');return saved.data();
  }
  throw Error('不支援此操作。');
 }
 function runner(success=()=>{},failure=()=>{}){const chain={withSuccessHandler:fn=>runner(fn,failure),withFailureHandler:fn=>runner(success,fn)};for(const action of ['loadEditor','saveChannels','authorizeTokenQuery'])chain[action]=(...args)=>{perform(action,args).then(data=>{if(current===generation)success(data);}).catch(error=>{if(current===generation)failure(new Error(messageFor(error)));});};return chain;}
 const google={script:{get run(){return runner();},url:{getLocation:fn=>fn({hash:'firebase-session'})},history:{replace(){}}}};
let loginTicket='';const $=id=>document.getElementById(id);let channels=[],draft=[],revision='',editingRevision='',canEdit=false,busy=false,requestId=0,queriedUid='';
function message(text){$('status').textContent=text;}function toggle(b){busy=b;$('reload').disabled=b;$('save').disabled=b;$('add').disabled=b;$('manage').disabled=b||!canEdit;document.querySelectorAll('#rows input,#rows button').forEach(e=>e.disabled=b);}
applyRole=role=>{canEdit=['owner','editor'].includes(role);toggle(busy);if(!canEdit)$('editor').hidden=true;$('account').textContent='已登入：'+email()+' · '+(canEdit?'可編輯':'僅檢視');};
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
function load(){if(busy)return;if(!$('editor').hidden&&!confirm('重新同步會放棄未儲存的渠道修改，繼續？'))return;$('editor').hidden=true;toggle(true);message('正在確認受邀權限並同步渠道…');google.script.run.withSuccessHandler(data=>{relogin.hidden=true;channels=data.channels;revision=data.revision;canEdit=data.canEdit;$('account').textContent='已登入：'+data.email+' · '+(canEdit?'可編輯':'僅檢視');$('builder').hidden=false;populate();toggle(false);message('已同步 '+channels.length+' 個共用渠道。');}).withFailureHandler(e=>{$('account').textContent='尚未完成權限驗證，請重試。';channels=[];revision='';canEdit=false;$('builder').hidden=true;$('editor').hidden=true;$('token').value='';$('output').value='';requestId++;toggle(false);message(e.message||String(e));}).loadEditor(loginTicket);}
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
$('manage').onclick=()=>{draft=structuredClone(channels);editingRevision=revision;draw();$('editor').hidden=false;$('edit-status').textContent='';$('editor').scrollIntoView({behavior:'smooth'});};$('cancel').onclick=()=>{$('editor').hidden=true;};$('add').onclick=()=>{draft.push({id:'pwa-'+crypto.randomUUID(),name:'',url:'https://'});draw();$('rows').lastChild.querySelector('input').focus();};$('save').onclick=()=>{toggle(true);$('edit-status').textContent='儲存中…';google.script.run.withSuccessHandler(data=>{channels=data.channels;revision=data.revision;populate();toggle(false);$('editor').hidden=true;message('已儲存共用渠道，線上的同事會自動同步。');}).withFailureHandler(e=>{toggle(false);$('edit-status').textContent=e.message||String(e);}).saveChannels(draft,editingRevision,loginTicket);};$('reload').onclick=load;google.script.url.getLocation(location=>{loginTicket=location.hash||'';google.script.history.replace({}, {}, '');if(loginTicket)load();else message('請從儀表板按「Google 登入共用版」進入。');});


 $('logout').onclick=()=>signOut(auth);
 $('members-open').hidden=email()!==ownerEmail;
 $('member-close').onclick=()=>{$('member-panel').hidden=true;};
 async function listMembers(){const snapshot=await getDocs(collection(db,'members'));$('member-list').replaceChildren();for(const member of snapshot.docs){const row=document.createElement('div');row.className='row';const label=document.createElement('span');label.textContent=member.id;label.style.flex='1';row.append(label);if(member.id===ownerEmail){const badge=document.createElement('span');badge.textContent='管理者';row.append(badge);}else{const role=document.createElement('select');role.add(new Option('檢視者','reader'));role.add(new Option('編輯者','editor'));role.value=member.data().role;const save=document.createElement('button');save.textContent='儲存權限';save.onclick=()=>mutateMember(member.id,role.value);const remove=document.createElement('button');remove.textContent='移除';remove.onclick=async()=>{if(!confirm('移除 '+member.id+' 的使用權限？'))return;try{await deleteDoc(doc(db,'members',member.id));await listMembers();$('member-status').textContent='已移除成員。';}catch(e){$('member-status').textContent=messageFor(e);}};row.append(role,save,remove);}$('member-list').append(row);}}
 async function mutateMember(address,role){try{if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@gmail\.com$/i.test(address))throw Error('請輸入完整 Gmail。');if(address===ownerEmail)throw Error('管理者權限不能在此修改。');await setDoc(doc(db,'members',address),{email:address,role,updatedAt:serverTimestamp()});const saved=await readServer(doc(db,'members',address));if(saved.data().role!==role)throw Error('權限讀回核對失敗。');await listMembers();$('member-status').textContent='已更新受邀名單。請對方使用此 Gmail 登入。';}catch(e){$('member-status').textContent=messageFor(e);}}
 $('member-add').onclick=()=>mutateMember($('member-email').value.trim().toLowerCase(),$('member-role').value);
 $('members-open').onclick=async()=>{$('member-panel').hidden=false;try{await listMembers();}catch(e){$('member-status').textContent=messageFor(e);}};
 stopChannels=onSnapshot(doc(db,'workspace','channels'),snap=>{if(current!==generation||!snap.exists())return;const next=snap.data();if(next.revision===revision)return;if(!$('editor').hidden){message('其他人已更新渠道；你的修改仍保留，請重新同步後再編輯。');return;}channels=next.channels;revision=next.revision;populate();},error=>{if(current!==generation)return;$('builder').hidden=true;$('token').value='';$('output').value='';message(messageFor(error));});
}
