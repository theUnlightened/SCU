// Run with node --test tests/coach.test.cjs. No network or real course data.
const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')

async function simulate({review=true, label='下一题', autoNext=true, reply='已发送到 豆包。', key={}, auto=true, active='#idea', late=false}={}) {
  const els = {}
  const field = s => els[s] ??= {
    checked:s==='#auto' && auto, value:'', replaceChildren(){},
    classList:{contains:()=>false}
  }
  let enter, pending, sends=0, flips=0, edits=0, ticks=0
  const root={querySelector:field,activeElement:field(active)}
  const host={set style(v){this.css={display:'none'}},get style(){return this.css},attachShadow:()=>root,isConnected:true}
  const node = {
    getAttribute:()=>null, closest:()=>null, querySelector:()=>null, querySelectorAll:()=>[],
    children:[], childElementCount:0, contains:()=>false, matches:()=>false, getClientRects:()=>[1]
  }
  const next={...node,textContent:label,click(){flips++;document.body.innerText=document.body.innerText.replace('1、','2、')}}
  const options=['A\n甲','B\n乙'].map(innerText=>{
    const control={get checked(){return innerText[0]==='B' && edits && ticks>=3}}
    return {...node,innerText,querySelector:s=>s.startsWith('input')?control:null,click(){edits++}}
  })
  const document={
    body:{append(){},innerText:'1、\n单选题\n（2分）\n示例题\nA\n甲\nB\n乙\n'+
      (review?'回答错误\n+0分\n参考答案\nB\n答案解析\n示例\n':'')+'上一题\n下一题'},
    getElementById:()=>null,createElement:()=>host,
    addEventListener:(type,fn)=>{enter=fn},
    querySelectorAll:s=>s.startsWith('dialog')?[]:s.startsWith('label')?options:late&&ticks<4?[]:[next]
  }
  const chrome={
    storage:{local:{get:async()=>({autoNext})}},
    runtime:{sendMessage:async m=>{
      if(m.text){sends++;return reply}
      if(m.poll)return 'B'
      return 'ready'
    }}
  }
  const context=vm.createContext({
    document,chrome,screen:{},location:{hostname:'examloop.zhihuishu.com',pathname:'/exam/demo'},
    Option:class{},MutationObserver:class{observe(){}disconnect(){}},crypto:require('node:crypto'),
    setInterval(){},setTimeout(fn){ticks++;fn()},getComputedStyle:()=>({visibility:'visible'})
  })
  for(const file of ['parse.js','coach.js'])vm.runInContext(read(file),context)
  await new Promise(r=>setImmediate(r))
  field('#send').click=()=>{pending=field('#send').onclick()}
  const event={target:host,key:'Enter',preventDefault(){},stopPropagation(){},...key}
  enter(event)
  enter({...event,repeat:true})
  await pending
  if(flips)assert.match(field('summary').textContent,/第 2 题/)
  return [sends,edits,flips]
}

for(const [name,opts,want] of [
  ['review sends once and advances without editing',{},[1,0,1]],
  ['late next button',{late:true},[1,0,1]],
  ['wait for delayed practice selection',{review:false},[1,1,1]],
  ['practice without filling',{review:false,auto:false},[1,0,1]],
  ['disabled navigation',{autoNext:false},[1,0,0]],
  ['last question',{label:'提交试卷'},[1,0,0]],
  ['uncertain delivery',{reply:'未确认发送'},[1,0,0]],
  ['IME',{key:{isComposing:true}},[0,0,0]],
  ['legacy IME',{key:{keyCode:229}},[0,0,0]],
  ['newline',{key:{shiftKey:true}},[0,0,0]],
  ['provider dropdown',{active:'#provider'},[0,0,0]],
  ['held Enter',{key:{repeat:true}},[0,0,0]]
])test(name,async()=>assert.deepEqual(await simulate(opts),want))
