const sites={
 deepseek:['https://chat.deepseek.com/','DeepSeek',/^\/(?:a\/chat\/s\/[\w-]+\/?)?$/],
 doubao:['https://www.doubao.com/chat/','豆包',/^\/(?:chat(?:\/[\w-]+)*\/?)?$/],
 qianwen:['https://www.qianwen.com/','千问',/^\/(?:(?:chat|c|s|conversation)(?:\/[\w-]+)*\/?)?$/]
};
function config(key='deepseek'){
 if(!Object.hasOwn(sites,key))throw Error('provider');
 const [url,name,path]=sites[key],origin=new URL(url).origin,suffix=key==='deepseek'?'':'_'+key;
 const valid=u=>{try{const a=new URL(u);return a.origin===origin&&path.test(a.pathname)}catch{return false}};
 return {url,name,valid,pattern:origin+'/*',tk:'studyTab'+suffix,uk:'studyUrl'+suffix};
}
const allowed=t=>['https://examloop.zhihuishu.com/','https://ai-smart-course-student-pro.zhihuishu.com/'].some(prefix=>t?.url?.startsWith(prefix));
const opening=new Set();
chrome.action.onClicked.addListener(async t=>{
 const tabId=t.id;
 if(opening.has(tabId))return;
 opening.add(tabId);
 try{
 if(!allowed(t)){await chrome.tabs.create({url:chrome.runtime.getURL('help.html')});return}
 const [frame]=await chrome.scripting.executeScript({target:{tabId},files:['parse.js','coach.js']});
 if(frame?.result!=='ready')throw Error('Panel unavailable');
 await chrome.action.setBadgeText({tabId,text:''});
 await chrome.action.setTitle({tabId,title:'开启或收起习概陪练'});
 }catch(err){
 console.warn('Panel launch failed',err.message);
 await Promise.allSettled([
 chrome.action.setBadgeText({tabId,text:'!'}),
 chrome.action.setTitle({tabId,title:'请检查智慧树站点权限，保存进度并刷新页面后重试'})
 ]);
 }finally{opening.delete(tabId)}
});
async function draft(text,expected,name){
 if(location.href!==expected)return '对话已切换，请确认后重新带入。';
 const visible=b=>b.getClientRects().length&&!b.disabled&&b.getAttribute('aria-disabled')!=='true';
 const buttons=()=>[...document.querySelectorAll('button,[role="button"],[data-testid="send_button"],[data-testid="send-button"]')].filter(visible);
 const label=b=>(b.getAttribute('aria-label')||b.getAttribute('title')||b.getAttribute('data-tooltip')||b.innerText||'').trim();
 if(buttons().some(b=>/^(停止生成|停止回答|Stop generating|Stop)$/i.test(label(b))))return '上一题仍在生成，请稍后带入。';
 const boxes=[...document.querySelectorAll('textarea:not([readonly]),[contenteditable="true"],[contenteditable="plaintext-only"]')].filter(b=>visible(b)&&!b.closest('[role=search],[role=dialog]'));
 const preferred=boxes.filter(b=>/DeepSeek|豆包|千问|发送|输入|消息|message|ask|提问|说点|问问|发给|Qwen/i.test([b.placeholder,b.getAttribute('aria-label'),b.getAttribute('data-placeholder'),b.dataset.testid].join(' ')));
 const box=preferred.length===1?preferred[0]:boxes.length===1?boxes[0]:null;
 if(!box||!box.getClientRects().length)return '请在右侧登录或等输入框出现，再点一次带入。';
 if((box.value||box.innerText||'').trim())return '右侧已有草稿，请先发送或清空，避免覆盖。';
 box.focus();
 const plain=box instanceof HTMLTextAreaElement;
 const read=()=>(plain?box.value:box.innerText||'').replace(/[\s\u200b]/g,'');
 if(plain){
 Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(box,text);
 box.dispatchEvent(new Event('input',{bubbles:true}));
 box.setSelectionRange(text.length,text.length);
 }else{
 if(!document.execCommand('insertText',false,text)&&!read()){
 box.textContent=text;
 box.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));
 }
 }
 await new Promise(r=>setTimeout(r,110));
 if(read()!==text.replace(/[\s\u200b]/g,''))return '未能确认填入，请检查右侧，必要时用复制备用。';
 if(location.href!==expected||!box.isConnected)return '对话已变化，未自动发送。';
 const send=buttons().filter(b=>/^(发送|发送消息|Send|Send message)(?:\s*[（(]Enter[）)])?$/i.test(label(b))||/^send[-_]button$/.test(b.dataset.testid||'')&&!/停止|stop/i.test(label(b)));
 if(send.length===1)send[0].click();
 else {
 const opt={key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true,composed:true};
 box.dispatchEvent(new KeyboardEvent('keydown',opt));
 box.dispatchEvent(new KeyboardEvent('keyup',opt));
 }
 for(let i=0;i<15;i++){
 await new Promise(r=>setTimeout(r,100));
 if(box.isConnected&&!read())return '已发送到 '+name+'。';
 }
 return '未确认发送，请查看右侧。若仍是草稿，按 Enter 即可，勿重复带入。';
}
chrome.tabs.onUpdated.addListener(async(id,info)=>{
 if(!info.url)return;
 for(const key of Object.keys(sites)){
 const {valid,tk,uk}=config(key);
 if(valid(info.url)&&(await chrome.storage.session.get(tk))[tk]===id)await chrome.storage.local.set({[uk]:info.url});
 }
});
async function run(m,t){
 const {valid,url,name,tk,uk,pattern}=config(m.provider);
 const remember=tab=>valid(tab.url)&&chrome.storage.local.set({[uk]:tab.url});
 const session=chrome.storage.session;
 const {[tk]:studyTab,pair}=await session.get([tk,'pair']);
 if(m.poll){
 if(!/^[a-f0-9]{16}$/.test(m.poll)||!studyTab)return '';
 const tab=await chrome.tabs.get(studyTab);
 if(!valid(tab.url))return '';
 const [r]=await chrome.scripting.executeScript({target:{tabId:studyTab},args:[m.poll],func:(id)=>{
 return new Promise(resolve=>{
 let timer,dead,done=false;
 const re=new RegExp('DS'+id+'\\s*[:：]\\s*([A-H]{1,8}|NONE)\\s*[#＃]','gi');
 const observer=new MutationObserver(()=>{if(!timer)timer=setTimeout(check,85)});
 function finish(s){done=true;clearTimeout(timer);clearTimeout(dead);observer.disconnect();resolve(s)}
 function check(){
 timer=0;if(done)return;
 const nodes=document.querySelectorAll('.ds-markdown,.markdown-body,[data-message-author-role="assistant"]');
 const last=nodes[nodes.length-1]?.textContent||'';
 const tail=(last.includes(id)?last:document.body.innerText).slice(-6000);
 const found=[...tail.matchAll(re)];
 if(found.length===1)finish(found[0][1].toUpperCase());
 }
 observer.observe(document.body,{subtree:true,characterData:true,childList:true});
 dead=setTimeout(()=>finish(''),8000);check();
 });
 }});
 return (await session.get(tk))[tk]===studyTab?r.result||'':'';
 }
 if(m.close){
 if(pair?.left===t.windowId){
 await chrome.windows.update(pair.left,pair.before).catch(()=>{});
 await session.remove('pair');
 }return '已保留对话。'
 }
 let tab=studyTab?await chrome.tabs.get(studyTab).catch(()=>null):null;
 if(m.list){
 let tabs=await chrome.tabs.query({url:pattern});
 return tabs.filter(a=>valid(a.url)).map(a=>({id:a.id,title:a.title||name,selected:a.id===studyTab}));
 }
 if(m.choose){
 tab=await chrome.tabs.get(m.choose);
 if(!valid(tab.url))return '请重新选择对话。';
 }
 if(m.fresh||!tab||!valid(tab.url)){
 const {[uk]:studyUrl}=await chrome.storage.local.get(uk);
 const target=m.fresh||!valid(studyUrl)?url:studyUrl;
 if(!m.fresh&&target!==url)tab=(await chrome.tabs.query({url:pattern})).find(x=>x.url===target);
 else tab=null;
 if(!tab){
 const w=await chrome.windows.get(t.windowId);
 const {left,top,width,height}=m.area;
 const rw=Math.max(370,Math.round(width*.36));
 if(width>=1120&&['normal','maximized'].includes(w.state)&&pair?.left!==w.id){
 const before=w.state==='maximized'?{state:w.state}:{left:w.left,top:w.top,width:w.width,height:w.height};
 if(w.state==='maximized')await chrome.windows.update(w.id,{state:'normal'});
 await chrome.windows.update(w.id,{left,top,width:width-rw,height});
 await session.set({pair:{left:w.id,before}});
 }
 const right=await chrome.windows.create({type:'popup',url:target,left:left+width-rw,top,width:rw,height});
 tab=right.tabs[0];
 await session.set({[tk]:tab.id});
 await remember({url:target});
 if(!m.text){
 if(m.background)await chrome.windows.update(t.windowId,{focused:true});
 return '右侧为当前对话，登录后可连续带入。';
 }
 for(let i=0;i<24;i++){await new Promise(r=>setTimeout(r,250));tab=await chrome.tabs.get(tab.id);if(tab.status==='complete'&&valid(tab.url))break}
 }
 }
 if(!valid(tab.url))return '请在右侧完成登录并打开对话，再带入。';
 await session.set({[tk]:tab.id});await remember(tab);
 if(!m.text||tab.windowId!==t.windowId)await chrome.tabs.update(tab.id,{active:true});
 if(!m.text&&!m.background)await chrome.windows.update(tab.windowId,{focused:true});
 if(m.background&&t.windowId!==tab.windowId)await chrome.windows.update(t.windowId,{focused:true});
 if(!m.text)return '当前对话：'+(tab.title||name);
 if(tab.status==='loading'||tab.pendingUrl)return '对话正在加载，请稍后带入。';
 const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:draft,args:[m.text,tab.url,name]});
 return r.result||'请检查右侧发送状态。';
}
let busy=false;
chrome.runtime.onMessage.addListener((m,s,send)=>{
 if(!allowed(s.tab))return;
 if(m.poll){run(m,s.tab).then(send).catch(()=>send(''));return true}
 if(busy){send('正在处理上一操作，请稍候。');return}
 busy=true;
 run(m,s.tab).then(send).catch(()=>send('请检查所选平台的登录和对话窗口。')).finally(()=>{busy=false});return true;
});