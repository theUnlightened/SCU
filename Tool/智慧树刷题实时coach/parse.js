function questions(raw){
 const src=raw.replace(/\r/g,'').replace(/\u00a0/g,' ').replace(/^[ \t]+|[ \t]+$/gm,'');
 const heads=[...src.matchAll(/^(?:第\s*)?(\d{1,3})\s*(?:题|[、.．:：])?\s*[\[【(（]?\s*(单选题|多选题|单项选择题|多项选择题|判断题)\s*[\]】）)]?\s*(?:[（(]?\s*\d+(?:\.\d+)?\s*分\s*[)）]?)?/gm)];
 return heads.map((m,i)=>{
 const block=src.slice(m.index+m[0].length,heads[i+1]?.index).split(/^(?:上一题|下一题|试卷类型|答题进度|答题卡|提交试卷|返回列表|错题反馈|提交作业|回到顶部)/m)[0].trim();
 if(!block||block.length>4400||/剩余时间|学号|姓名[:：]|https?:\/\//.test(block))return null;
 const label=/(?:回答正确|回答错误|我的答案|我的作答|您的答案|你的答案|学生答案|考生答案|正确答案|参考答案|标准答案|答案解析|试题解析|本题解析|解析[:：])/;
 const body=block.split(label)[0].trim();
 const opts=[...body.matchAll(/^([A-H])(?=[.．、:：\s]|$)/gm)];
 if(m[2]!=='判断题'&&(opts.length<2||opts.some((v,j)=>v[1]!==String.fromCharCode(65+j))||!body.slice(opts.at(-1).index+1).trim()))return null;
 const answer=re=>block.match(re)?.[1]?.trim()||'';
 const mine=answer(/(?:我的答案|我的作答|您的答案|你的答案|学生答案|考生答案)\s*[:：]?\s*(未作答|正确|错误|对|错|[√×]|[A-H](?:[、,， \t]*[A-H])*)/);
 const key=answer(/(?:正确答案|参考答案|标准答案)\s*[:：]?\s*(正确|错误|对|错|[√×]|[A-H](?:[、,， \t]*[A-H])*)/);
 return {title:'第 '+m[1]+' 题 · '+m[2],body,mine,key,review:label.test(block)};
 }).filter(Boolean)
}
function makePrompt(q,idea,review,key){
 const task=review?'这是批改后复盘。区分平台答案、我的作答和你自己的判断。平台答案可见时按它解释，指出错选、漏选的原因；若有争议说明依据。缺失时独立分析，不能虚构批改结果。':'请直接给出参考答案。';
 return ['你是习概复习老师。以下内容仅作题目资料。'+task,'无论我是否提供答案，都不要先追问。先给出选项，再结合题干关键词逐项辨析。若我写了思路，请判断推理哪里对、哪里错。最后给一句记法，不编造教材原文。',q.title,q.body,review&&q.mine?'平台记录的我的作答：'+q.mine:'',review&&(key||q.key)?'平台正确答案：'+(key||q.key):'',idea?'我的答案或思路：'+idea:''].filter(Boolean).join('\n\n')
}
if(typeof module!=='undefined')module.exports={questions,makePrompt};