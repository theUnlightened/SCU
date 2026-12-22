(()=>{
 const old=document.getElementById('study-zh-ds');
 if(old&&old===globalThis.studyPanel160?.el){
 globalThis.studyPanel160.toggle();
 return 'ready';
 }
 old?.remove();
 const el=document.createElement('div');el.id='study-zh-ds';el.style='position:fixed;bottom:76px;right:14px;z-index:2147483646;display:none';
 const root=el.attachShadow({mode:'closed'});document.body.append(el);
 root.innerHTML=`<style>
 *{box-sizing:border-box}input:not([type=checkbox]),textarea,select{width:100%;box-sizing:border-box;padding:7px;border:1px solid #cfdaef;border-radius:9px;margin:4px 0;font:13px/1.5 system-ui}textarea{resize:vertical}label{font-size:13px}section{max-height:80vh;overflow:auto;background:#fff;color:#1d2b46;border:1px solid #d8e2f3;box-shadow:0 8px 40px #14264b24;border-radius:18px;padding:15px;width:282px;font:14px/1.6 "Microsoft YaHei",sans-serif}
 header,footer{display:flex;align-items:center;justify-content:space-between}strong{font-size:15px}i{color:#4169ef;font-style:normal}button{cursor:pointer;border:0;border-radius:9px;padding:6px;background:#eef3ff;color:#2854bc;font:inherit}button:hover{filter:brightness(.94)}button:disabled{opacity:.5}
 #send{background:#315fec;color:white;width:100%;padding:9px;margin:8px 0}summary{cursor:pointer;color:#385075}details{margin:10px 0 2px}pre{font:13px/1.55 sans-serif;white-space:pre-wrap;overflow:auto;max-height:28vh}footer button{font-size:12px}p{font-size:12px;color:#50617c;margin:8px 0 0}section.fold{width:auto;padding:6px}section.fold main,section.fold strong{display:none}
 </style><section><header><strong><i>◈</i> 习概陪练 · 1.6.0</strong><button id="fold">收起</button></header><main><select id="provider" aria-label="解析平台"><option value="deepseek">DeepSeek</option><option value="doubao">豆包</option><option value="qianwen">千问</option></select><select id="pick" hidden></select><details><summary>检查题目</summary><pre></pre></details><textarea id="idea" rows="2" placeholder="我的答案或思路（选填）&#10;Enter 发送 · Shift+Enter 换行"></textarea><label><input type="checkbox" id="review"> 批改后复盘</label><input id="key" hidden maxlength="40" placeholder="平台正确答案（可选）"><header><button id="switch">切换对话</button><button id="new">＋ 新对话</button></header><select id="chats" hidden></select><label style="display:block;margin-top:8px"><input id="auto" type="checkbox" checked> 解析后自动勾选本题</label><label style="display:block"><input type="checkbox" id="next" checked> 自动翻页<span id="when"></span></label><button id="cancel" hidden>停止自动操作</button><button id="send">带入本题并发送 →</button><footer><button id="sel">用选中文本</button><button id="copy">复制备用</button><button id="save">收藏</button><button id="exit">退出</button></footer><p>答案可留空。</p></main></section>`;
 const $=s=>root.querySelector(s),say=s=>$('p').textContent=s;
 let question='',last='',timer,rows=[],current=null;
 const pick=$('#pick'),idea=$('#idea'),rev=$('#review'),key=$('#key');
 const next=$('#next');
 const site=$('#provider');
 const init=chrome.storage.local.get('provider').then(x=>{if(['doubao','qianwen'].includes(x.provider))site.value=x.provider});
 site.onchange=()=>{
 stopWait();chats.hidden=true;
 chrome.storage.local.set({provider:site.value});
 connect();
 };
 let changed=false;
 chrome.storage.local.get('autoNext').then(x=>{if(!changed)next.checked=x.autoNext!==false});
 next.onchange=()=>{changed=true;chrome.storage.local.set({autoNext:next.checked})};
 function syncNext(){
 const review=rev.checked||current?.review;
 next.disabled=false;
 $('#when').textContent=review||!$('#auto').checked?'（确认发送后）':'（确认勾选后）';
 }
 function mode(){
 key.hidden=!rev.checked;$('#auto').disabled=rev.checked||!!current?.review;syncNext();stopWait();
 $('#send').textContent=rev.checked?'带入并发送复盘 →':'带入本题并发送 →';
 }
 rev.onchange=mode;
 function render(q){
 current=q;idea.value='';rev.checked=!!q?.review;rev.disabled=!!q?.review;key.value=q?.key||'';mode();
 question=q?[q.title,q.body,q.mine?'我的作答：'+q.mine:'',q.key?'正确答案：'+q.key:''].filter(Boolean).join('\n'):'';
 $('summary').textContent=q?.title||'未识别到完整题目';
 $('pre').textContent=question||'请划选题干和选项，再点「用选中文本」。';
 $('#send').disabled=$('#copy').disabled=$('#save').disabled=!q;
 say(!q?'可划选一道题，含批改信息。':q.review?'请核对平台答案，可手动补充。':'思路选填，留空直接解析。');
 }
 pick.onchange=()=>render(rows[+pick.value]);
 function update(){
 const all=questions(document.body.innerText),hash=JSON.stringify(all);
 if(last===hash)return;
 stopWait();
 last=hash;rows=all;pick.hidden=rows.length<2;pick.replaceChildren(...rows.map((r,i)=>new Option(r.title+'  '+r.body.slice(0,15),String(i))));
 let n=rows.findIndex(r=>current&&r.title===current.title&&r.body===current.body);
 if(n<0)n=0;
 pick.value=String(n);
 if(!current||JSON.stringify(current)!==JSON.stringify(rows[n]))render(rows[n]);
 }
 async function connect(opts={}){
 const provider=site.value;
 try{const reply=await chrome.runtime.sendMessage({provider,area:{left:screen.availLeft||0,top:screen.availTop||0,width:screen.availWidth,height:screen.availHeight},...opts});if(provider===site.value)say(reply);return reply}catch{say('连接失败，请重新打开陪练。')}
 }
 function prompt(){return makePrompt(current,idea.value.trim(),rev.checked,key.value.trim())}
 let tick=0;
 const watch=new MutationObserver(()=>{if(!tick)tick=setTimeout(()=>{tick=0;update()},95)});
 function exit(){stopWait();watch.disconnect();clearTimeout(tick);tick=0;clearInterval(timer);el.style.display='none';connect({close:true})}
 function toggle(){if(el.style.display!=='none')return exit();el.style.display='block';last='';update();watch.observe(document.body,{subtree:true,characterData:true,childList:true});timer=setInterval(update,6000);init.then(()=>{if(el.style.display!=='none')connect({background:true})})}
 const chats=$('#chats');
 $('#switch').onclick=async()=>{
 const provider=site.value;
 const list=await chrome.runtime.sendMessage({list:true,provider});
 if(site.value!==provider)return;
 if(!Array.isArray(list))return say(list);
 if(!list.length)return connect();
 chats.replaceChildren(new Option('选择已打开的对话…',''),...list.map((a,i)=>new Option((a.selected?'✓ ':'')+(i+1)+' · '+a.title,a.id)));
 chats.hidden=false;say('也可直接在右侧选择历史对话。');
 };
 chats.onchange=()=>{if(chats.value){stopWait();connect({choose:Number(chats.value)});chats.hidden=true}};
 $('#new').onclick=()=>{stopWait();chats.hidden=true;connect({fresh:true})};
 $('#exit').onclick=exit;
 $('#fold').onclick=()=>{$('#fold').textContent=$('section').classList.toggle('fold')?'◈ 陪练':'收起'};
 $('#sel').onmousedown=e=>e.preventDefault();
 $('#sel').onclick=()=>{const s=window.getSelection().toString().trim();if(!s||s.length>4200)return say('请先划选一道题的题干和选项。');render({title:'手选题目',body:s,review:/答案|解析|批改/.test(s)||rev.checked});$('details').open=true;say('核对手选内容后再带入。')};
 
 let job='';
 function stopWait(){job='';$('#cancel').hidden=true;$('#send').disabled=!current}
 $('#cancel').onclick=()=>{stopWait();say('已停止自动操作。')};
 $('#auto').onchange=()=>{syncNext();if(!$('#auto').checked)stopWait()};
 const compact=s=>s.replace(/\s+/g,'').replace(/^([A-H])[.．、:：]/,'$1');
 function locate(q){
 const labels=[...q.body.matchAll(/^([A-H])(?=[.．、:：\s]|$)/gm)];
 if(labels.length<2)return [];
 const pool=[...document.querySelectorAll('label,li,div,p,span,button,[role="radio"],[role="checkbox"]')].filter(n=>n.children.length<16&&n.getClientRects().length);
 return labels.map((m,i)=>{
 const want=compact(q.body.slice(m.index,labels[i+1]?.index));
 const hits=pool.filter(n=>compact(n.innerText||'')===want);
 const top=hits.filter(n=>!hits.some(a=>a!==n&&a.contains(n)));
 if(top.length!==1)return null;
 const n=top[0];
 if(n.closest('a,[disabled],[aria-disabled=true]')||n.querySelector('a,button[type=submit]')||n.matches('button:not([type=button])'))return null;
 const control=n.querySelector('input[type=checkbox],input[type=radio]');
 const marked=[n,...n.querySelectorAll('[aria-checked],[aria-selected],[data-state],[class]')].some(a=>a.getAttribute('aria-checked')==='true'||a.getAttribute('aria-selected')==='true'||a.getAttribute('data-state')==='checked'||/(?:^|[\s_-])(checked|selected|active|ischecked|isactive|isselected|chosen|on|cur)(?:$|[\s_-])/i.test(a.getAttribute('class')||''));
 return {n,letter:m[1],checked:control?control.checked:marked};
 });
 }
 function onQuestion(q){
 if(location.hostname!=='examloop.zhihuishu.com'||!location.pathname.startsWith('/exam/'))return false;
 const all=questions(document.body.innerText);
 return all.length===1&&all[0].title===q.title&&all[0].body===q.body&&all[0].review===q.review;
 }
 function same(q){
 return !!job&&$('#auto').checked&&!rev.checked&&!q.review&&onQuestion(q);
 }
 function plan(q,ans,opts){
 if(!/^[A-H]{1,8}$/.test(ans)||new Set(ans).size!==ans.length||(!q.title.includes('多')&&ans.length!==1)||opts.some(o=>!o)||[...ans].some(a=>!opts.some(o=>o.letter===a)))return null;
 if(opts.some(o=>o.checked&&!ans.includes(o.letter)))return null;
 return opts.filter(o=>ans.includes(o.letter)&&!o.checked).map(o=>o.letter)
 }
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 function findNext(){
 const isNext=n=>{
 const norm=s=>(s||'').replace(/\s/g,'');
 const labels=[n.textContent,n.getAttribute('aria-label'),n.getAttribute('title')].map(norm);
 return labels.some(s=>/^下一题[>›»→❯》＞]*$/.test(s))&&!labels.some(s=>/提交|交卷|完成|结束|确认|保存|下一页/.test(s));
 };
 const links=[...document.querySelectorAll('button,a,[role="button"],span,div,li')].filter(n=>n.childElementCount<=4&&n.textContent.length<24&&isNext(n)&&n.getClientRects().length);
 const inner=links.filter(n=>!links.some(a=>a!==n&&n.contains(a)));
 if(inner.length!==1)return null;
 const btn=inner[0].closest('button,a,[role=button]')||inner[0].querySelector('button,a,[role=button]')||inner[0];
 if(btn.closest('[disabled],[aria-disabled=true],[inert],[hidden],[class*="disabled"],[class*="is-last"],[role=dialog],button[type=submit],form button:not([type])')||btn.querySelector('[disabled],[aria-disabled=true]')||!isNext(btn)||btn.closest('button,a,[role=button]')&&!isNext(btn.closest('button,a,[role=button]'))||getComputedStyle(btn).pointerEvents==='none'||getComputedStyle(btn).visibility!=='visible')return null;
 return btn;
 }
 // A confirmed review send can advance without reading or editing any option.
 async function advance(q,ans,id){
 const valid=()=>job===id&&onQuestion(q);
 const msg=ans?'已勾选 '+ans+'。':'已发送。';
 if(!next.checked)return msg+'自动翻页已关闭。';
 say(msg+'正在查找下一题…');
 for(let i=0;i<22;i++){
 if(!next.checked||!valid())return msg+'已取消翻页。';
 const btn=findNext();
 if(btn){
 if(ans&&(!same(q)||plan(q,ans,locate(q))?.length!==0))return msg+'选项已变化，未翻页。';
 btn.click();
 if(root.activeElement===null&&document.activeElement===el)idea.focus({preventScroll:true});
 for(let j=0;j<25&&job===id;j++){
 await pause(100);
 if(!onQuestion(q)){update();return msg+'页面已变化。'}
 }
 return msg+'未检测到换题，请手动检查。';
 }
 await pause(100);
 }
 return msg+'未找到唯一可用的下一题，可能已到末题。';
 }
 async function apply(q,ans,id){
 const steps=plan(q,ans,locate(q));
 if(!steps)return '参考答案：'+ans+'。选项或原作答不匹配，请手动核对。';
 for(const a of steps){
 if(job!==id||!same(q))return '题目变化，已停止。';
 const opts=locate(q),todo=plan(q,ans,opts);
 if(!todo)return '页面有变化，请核对 '+ans;
 if(todo.includes(a)){
 const row=opts.find(o=>o.letter===a).n;
 (row.querySelector('label,[role=radio],[role=checkbox]')||row).click();
 // Wait for a delayed framework update before selecting another option.
 let confirmed=false;
 for(let i=0;i<20;i++){
 await pause(85);
 if(job!==id||!same(q))return '题目已变化，已停止。';
 const left=plan(q,ans,locate(q));
 if(left&&!left.includes(a)){confirmed=true;break}
 }
 if(!confirmed)return '参考答案 '+ans+'。未确认 '+a+' 已选中，已停止翻页。';
 }
 }
 return advance(q,ans,id);
 }
 async function waitAnswer(q,id){
 const deadline=Date.now()+150000;
 while(Date.now()<deadline&&job===id){
 if(job!==id||!same(q))break;
 const ans=await chrome.runtime.sendMessage({poll:id,provider:site.value});
 if(job!==id)return;
 if(ans&&/^(NONE|[A-H]{1,8})$/.test(ans)){
 const msg=ans==='NONE'?'模型未给出确定答案，请自行判断。':await apply(q,ans,id);
 if(job===id)say(msg);return;
 }
 await pause(250);
 }
 if(job===id)say('未取得可核对的答案，已停止等待。')
 }
 $('#send').onclick=async()=>{const prev=question;update();if(prev!==question||!question)return say('题目已变化，请重新确认。');if(job)return;
 const id=crypto.randomUUID().replaceAll('-','').slice(0,16);job=id;
 const q=current,auto=same(q)&&/[单多]/.test(q.title);
 $('#send').disabled=true;say('正在发送…');
 const suffix=auto?'\n\n本题解析全部结束后，最后单独一行输出 DS'+id+' 加英文冒号再加最终答案字母（多选连写），最后紧跟一个半角井号 # 作为结束符。不确定请用 NONE 代替字母。只输出一次该标记。':'';
 try{
 const reply=await connect({text:prompt()+suffix});
 if(job!==id||!/^(已发送|未确认发送)/.test(reply))return;
 if(!auto){
 if(!next.checked||!/^已发送/.test(reply))return;
 if(!onQuestion(q))return say('已发送。仅智慧树单题页支持自动翻页。');
 $('#cancel').hidden=false;
 const result=await advance(q,null,id);
 if(job===id)say(result);
 return;
 }
 $('#cancel').hidden=false;
 say($('p').textContent+' 正在等待解析。');
 await waitAnswer(q,id);
 }catch{if(job===id)say('自动勾选已停止，请查看右侧。')}finally{if(job===id)stopWait()}};
 $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(prompt());say('已复制，可在右侧粘贴。')}catch{say('请展开题目预览后手动复制。')}};
 $('#save').onclick=async()=>{const {notes=[]}=await chrome.storage.local.get('notes');if(!notes.includes(question))notes.unshift(question);await chrome.storage.local.set({notes});say('已在本机收藏 '+notes.length+' 题。右键插件 → 选项查看。')};
 // Handle plain Enter only on this panel or the idle question page.
 function sendOnEnter(e){
 if(!el.isConnected||el.style.display==='none'||$('section').classList.contains('fold'))return;
 if(e.key!=='Enter'||e.isComposing||e.keyCode===229||e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented)return;
 const target=e.target===el?root.activeElement:e.target;
 if(target!==idea&&target!==key&&target!==$('#send')&&target!==document.body&&target!==document.documentElement)return;
 if([...document.querySelectorAll('dialog[open],[aria-modal=true]:not([hidden])')].some(n=>n.getClientRects().length)||!current)return;
 e.preventDefault();
 e.stopPropagation();
 if(!e.repeat&&!job&&!$('#send').disabled)$('#send').click();
 }
 document.addEventListener('keydown',sendOnEnter,true);
 globalThis.studyPanel160={el,toggle};
 toggle();
 return 'ready';
})();