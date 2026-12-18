/* Topic 12 & 13 · Fractions — shared question bank
   The student worksheet (index.html) and the Teacher Dashboard (teacher.html) both load this file,
   so they always show the same questions, pictures and answer key.
   To change a question or the answer key, change it here. */
(function(global){
const ID='topic-12-13-fractions',TITLE='Topic 12 & 13 · Fractions',VERSION=1,COUNT=23;
const REWRITTEN_STEMS={"1": "Madison must divide her paper into 4 equal parts. Which model shows four equal parts?", "2": "Which square is divided into equal parts?", "3": "What fraction of the whole is shaded?", "4": "The triangle shown is 1/4 of a figure. Which picture represents the whole figure?", "5": "Which point is 6/8 on the number line?", "6": "What fraction of the model is NOT shaded?", "7": "Which TWO fractions name the shaded part of Cory’s model?", "8": "Which statement is true?", "9": "The rectangle shows 3/4 shaded. Which fraction is equivalent to 3/4?", "10": "In which pair of rectangles is the same amount shaded?", "11": "Drag <, >, or = into the circle to make the comparison true.", "12": "Lance drew a model of 6/1. Which model could he have drawn?", "13": "Explain how you know 2/2 represents one whole.", "14": "There was 3/6 of the veggie pizza left and 4/6 of the cheese pizza left. Choose TWO true comparisons.", "15": "Divide the number line into 6 equal parts. Mark and label 4/6.", "16": "Which statement correctly compares the students’ travel times and explains why?", "17": "Which fractions name the shaded part of Tami’s model? Select ALL that apply.", "18": "Which fractions are equivalent to 1? Select ALL that apply.", "19": "Write two fractions equivalent to 1/2. Enter a numerator and denominator for each fraction.", "20": "Santino used 5/8 cup of sugar and Elyse used 6/8 cup. Who used more? Compare using <, >, or = and explain your thinking.", "21": "56 bananas are shared equally among 8 boxes. How many bananas go in each box?", "22": "James makes 70 bookmarks using 6 inches of ribbon for each. How many inches of ribbon does he use?", "23": "What fraction of the design is shaded?"};
const META={"1": {"type": "single", "choices": ["A", "B", "C"], "key": ["A"]}, "2": {"type": "single", "choices": ["A", "B", "C"], "key": ["B"]}, "3": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["C"]}, "4": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["D"]}, "5": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["C"]}, "6": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["C"]}, "7": {"type": "multi", "choices": ["A", "B", "C", "D"], "key": ["B", "D"]}, "8": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["C"]}, "9": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["A"]}, "10": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["B"]}, "11": {"type": "written", "choices": [], "key": []}, "12": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["A"]}, "13": {"type": "written", "choices": [], "key": []}, "14": {"type": "multi", "choices": ["A", "B", "C", "D"], "key": ["A", "D"]}, "15": {"type": "written", "choices": [], "key": []}, "16": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["B"]}, "17": {"type": "multi", "choices": ["A", "B", "C", "D", "E"], "key": ["D", "E"]}, "18": {"type": "multi", "choices": ["A", "B", "C", "D", "E"], "key": ["A", "B", "E"]}, "19": {"type": "written", "choices": [], "key": []}, "20": {"type": "single", "choices": ["<", "=", ">"], "key": ["<"]}, "21": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["A"]}, "22": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["C"]}, "23": {"type": "single", "choices": ["A", "B", "C", "D"], "key": ["B"]}};
const VCOL='#4e65cf';
function svg(body,w=420,h=145){return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Fraction diagram" xmlns="http://www.w3.org/2000/svg">${body}</svg>`}
function rectParts(n,shaded=0,w=240,h=54,vertical=false){let out='';for(let i=0;i<n;i++){let x=vertical?0:i*w/n,y=vertical?i*h/n:0,ww=vertical?w:w/n,hh=vertical?h/n:h;out+=`<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="${i<shaded?'#93a8f6':'#fff'}" stroke="#334155" stroke-width="1.7"/>`}return svg(out,w+2,h+2)}
function pizza(n,shaded,color='#a78bfa'){let a='';for(let i=0;i<n;i++){let a1=-Math.PI/2+2*Math.PI*i/n,a2=-Math.PI/2+2*Math.PI*(i+1)/n;let x1=75+58*Math.cos(a1),y1=72+58*Math.sin(a1),x2=75+58*Math.cos(a2),y2=72+58*Math.sin(a2);a+=`<path d="M75 72 L${x1} ${y1} A58 58 0 0 1 ${x2} ${y2} Z" fill="${i<shaded?color:'#fff'}" stroke="#6c7287" stroke-width="1.4"/>`}return svg(a,150,145)}
function modelRows(cols,rows,shaded){let a='',w=250/cols,h=90/rows;for(let i=0;i<cols*rows;i++){let x=(i%cols)*w,y=Math.floor(i/cols)*h;a+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${i<shaded?'#f2a457':'white'}" stroke="#334155" stroke-width="1.6"/>`}return svg(a,252,92)}
function triangle(n){let x=12,y=110,step=60,a='';for(let i=0;i<n;i++){let xx=x+i*step;a+=`<polygon points="${xx},110 ${xx+30},58 ${xx+60},110" fill="#a9b8ef" stroke="#334155" stroke-width="2"/>`}return svg(a,Math.max(110,n*60+20),132)}
function circleGrid(count,quartered){let a='';for(let i=0;i<count;i++){let x=42+(i%3)*96,y=43+Math.floor(i/3)*95;a+=`<circle cx="${x}" cy="${y}" r="32" fill="#a9b8ef" stroke="#334155" stroke-width="2"/>`;if(quartered)a+=`<path d="M${x-32} ${y} H${x+32} M${x} ${y-32} V${y+32}" stroke="#334155" stroke-width="2"/>`;}return svg(a,310,count>3?175:85)}
function sixQuarterCircles(){return circleGrid(6,true)}
function fourWholeCircles(){return circleGrid(4,false)}
function numberPoints(){let a='<line x1="22" y1="68" x2="438" y2="68" stroke="#334155" stroke-width="3"/>';for(let i=0;i<=8;i++){let x=22+i*52;a+=`<line x1="${x}" y1="57" x2="${x}" y2="79" stroke="#334155" stroke-width="2"/>`;}for(let [l,i] of [['A',3],['B',5],['C',6],['D',7]]){let x=22+i*52;a+=`<circle cx="${x}" cy="68" r="6" fill="#4e65cf"/><text x="${x}" y="44" font-size="17" text-anchor="middle" fill="#283450">${l}</text>`}a+='<text x="22" y="105" font-size="17" text-anchor="middle">0</text><text x="438" y="105" font-size="17" text-anchor="middle">1</text>';return svg(a,460,120)}
function squareVariant(n){let a='<rect x="8" y="8" width="100" height="100" fill="white" stroke="#334155" stroke-width="2"/>';if(n===0)a+='<path d="M8 58 L108 58 M8 8 L108 108" stroke="#334155" stroke-width="2"/>';if(n===1)a+='<path d="M8 8 L108 108 M108 8 L8 108" stroke="#334155" stroke-width="2"/>';if(n===2)a+='<path d="M8 40 L108 40" stroke="#334155" stroke-width="2"/>';return svg(a,118,118)}
function shadedDesign(){let a='';for(let i=0;i<4;i++){let x=10+i*70;a+=`<rect x="${x}" y="15" width="70" height="70" fill="white" stroke="#334155" stroke-width="2"/><path d="M${x} 15 L${x+70} 85 L${x} 85 Z" fill="${i===1?'#fff':'#94a3b8'}" stroke="#334155" stroke-width="2"/>`}return svg(a,300,100)}
const VISUALS={3:svg('<polygon points="85,15 145,50 145,120 85,155 25,120 25,50" fill="white" stroke="#334155" stroke-width="2"/><path d="M85 15 L85 155 M25 50 L145 120 M145 50 L25 120" stroke="#334155" stroke-width="2"/><path d="M85 15 L25 50 L85 85 Z M25 120 L85 155 L85 85 Z" fill="#9da9dc"/>',180,170),4:triangle(1),5:numberPoints(),6:modelRows(4,2,5),7:rectParts(6,4),9:rectParts(4,3,240,66),14:`<div class="visual-pair"><div><b>Veggie pizza · 3/6 left</b>${pizza(6,3)}</div><div><b>Cheese pizza · 4/6 left</b>${pizza(6,4,'#fbbf24')}</div></div>`,16:'<table class="mini-table"><thead><tr><th>Student</th><th>Time (hours)</th></tr></thead><tbody><tr><td>1</td><td><span class="fraction"><span>1</span><span>6</span></span></td></tr><tr><td>2</td><td><span class="fraction"><span>4</span><span>6</span></span></td></tr><tr><td>3</td><td><span class="fraction"><span>3</span><span>6</span></span></td></tr></tbody></table>',17:modelRows(2,3,2),23:shadedDesign()};
const OPTION_LABELS={
1:{A:modelRows(2,2,0),B:rectParts(3,0,90,90,true),C:rectParts(5,0,90,90,true)},
2:{A:squareVariant(0),B:squareVariant(1),C:squareVariant(2)},
3:{A:'1/2',B:'3/6',C:'2/6',D:'4/6'},
4:{A:triangle(1),B:triangle(3),C:triangle(2),D:triangle(4)},
5:{A:'Point A',B:'Point B',C:'Point C',D:'Point D'},
6:{A:'5/8',B:'1/8',C:'3/8',D:'3/5'},
7:{A:'1/3',B:'2/3',C:'2/6',D:'4/6'},
8:{A:'2/3 = 3/4',B:'1 < 7/8',C:'1/2 < 1',D:'1/3 > 1'},
9:{A:rectParts(8,6,240,66),B:rectParts(8,4,240,66),C:rectParts(4,2,240,66),D:rectParts(6,2,240,66)},
10:{A:rectParts(2,1,200,56)+rectParts(3,1,200,56),B:rectParts(8,4,200,56)+rectParts(4,2,200,56),C:rectParts(8,3,200,56)+rectParts(2,1,200,56),D:rectParts(4,2,200,56)+rectParts(4,1,200,56)},
12:{A:sixQuarterCircles(),B:fourWholeCircles(),C:rectParts(6,0,240,58),D:rectParts(6,1,240,58)},
14:{A:'3/6 < 4/6',B:'4/6 < 3/6',C:'4/6 = 3/6',D:'4/6 > 3/6'},
16:{A:'1/6 > 3/6 because 1 is less than 6',B:'4/6 > 3/6 because 4 is greater than 3',C:'1/6 < 4/6 because numerators are less than denominators',D:'1/6 < 4/6 because both have the same denominator'},
17:{A:'4/6',B:'1/2',C:'2/4',D:'2/6',E:'1/3'},
18:{A:'8/8',B:'3/3',C:'3/6',D:'4/8',E:'6/6'},
21:{A:'7 bananas',B:'8 bananas',C:'9 bananas',D:'10 bananas'},
22:{A:'64 inches',B:'76 inches',C:'420 inches',D:'480 inches'},
23:{A:'3/5',B:'3/8',C:'5/8',D:'8/3'}
};
function stackedFractions(text){return String(text).replace(/(\d+)\/(\d+)/g,(_,a,b)=>'<span class="fraction" aria-label="'+a+' over '+b+'"><span>'+a+'</span><span>'+b+'</span></span>')}
/* ---------- Interactive questions, answer key and scoring ----------
   The worksheet and the Teacher Dashboard both use these functions, so a student's
   score is always worked out the same way in both places. */
const SPECIAL={
  11:{kind:'symbol',left:'1/2',right:'3/6',correct:'='},
  13:{kind:'text'},
  15:{kind:'numberline',parts:6,numerator:4},
  19:{kind:'fractions',num:1,den:2},
  20:{kind:'symbol',left:'5/8',right:'6/8',correct:'<',explain:true}
};
const LINE_TOLERANCE=.032;
function fmt(x){return (Math.round(Number(x)*100)/100).toFixed(2)}
function cleanLine(line){const o=line&&typeof line==='object'?line:{};const ticks=Array.isArray(o.ticks)?o.ticks.map(Number).filter(Number.isFinite):[];const p=Number(o.point);return{ticks,point:(o.point===null||o.point===undefined||o.point===''||!Number.isFinite(p))?null:p}}
function lineCorrect(line,parts,numerator){let o=cleanLine(line);let t=[...(o.ticks||[])].sort((a,b)=>a-b);if(t.length!==parts-1||o.point===null||o.point===undefined)return false;return t.every((x,i)=>Math.abs(x-(i+1)/parts)<=LINE_TOLERANCE)&&Math.abs(o.point-numerator/parts)<=LINE_TOLERANCE}
function lineDiagnosis(line,parts,numerator){
  const o=cleanLine(line);const t=[...o.ticks].sort((a,b)=>a-b);const need=parts-1;const out=[];
  if(!t.length)out.push({ok:false,text:'No tick marks placed'});
  else if(t.length!==need)out.push({ok:false,text:t.length+' of '+need+' tick marks placed, which makes '+(t.length+1)+' parts instead of '+parts});
  else{const off=t.map((x,i)=>({x,want:(i+1)/parts})).filter(z=>Math.abs(z.x-z.want)>LINE_TOLERANCE);
    out.push(off.length?{ok:false,text:'Parts are not equal: '+off.map(z=>'a tick at '+fmt(z.x)+' should be at '+fmt(z.want)).join('; ')}:{ok:true,text:parts+' equal parts'})}
  if(o.point===null||o.point===undefined)out.push({ok:false,text:'Point not placed'});
  else if(Math.abs(o.point-numerator/parts)<=LINE_TOLERANCE)out.push({ok:true,text:'Point at '+numerator+'/'+parts});
  else out.push({ok:false,text:'Point at '+fmt(o.point)+' (about '+Math.round(o.point*parts)+'/'+parts+'); '+numerator+'/'+parts+' is at '+fmt(numerator/parts)});
  return out}
function fractionPairs(raw){const v=String(raw||'').split(',').map(s=>s.trim());return[[v[0]||'',v[1]||''],[v[2]||'',v[3]||'']]}
function isHalf(n,d){if(String(n).trim()===''||String(d).trim()==='')return false;n=Number(n);d=Number(d);return Number.isInteger(n)&&Number.isInteger(d)&&n>=0&&d>0&&n*2===d}
function q19Correct(rawText){let raw=String(rawText||'').split(',');if(raw.length!==4||raw.some(x=>x.trim()===''))return false;let v=raw.map(Number);return v.length===4&&v.every((x,j)=>Number.isInteger(x)&&x>=0&&(j%2===0||x>0))&&v[0]*2===v[1]&&v[2]*2===v[3]&&(v[0]!==v[2]||v[1]!==v[3])}
function isSvgLabel(label){return /^\s*</.test(String(label||''))}
function choiceText(i,letter){const label=OPTION_LABELS[i]&&OPTION_LABELS[i][letter];if(!label||isSvgLabel(label))return letter;if(label==='Point '+letter)return label;return letter+' ('+label+')'}
function grade(i,r){
  r=r||{};const answers=r.answers||{},writing=r.writing||{},lines=r.lines||{},symbols=r.symbols||{};
  const m=META[i],sp=SPECIAL[i];const res={q:i,auto:true,correct:false,answered:false,text:'',needsTeacher:false};
  if(sp&&sp.kind==='text'){const t=String(writing[i]||'').trim();res.auto=false;res.correct=null;res.answered=!!t;res.text=t;res.needsTeacher=!!t;return res}
  if(sp&&sp.kind==='symbol'){const v=symbols[i]||'';res.answered=!!v;res.correct=v===sp.correct;res.text=v?sp.left+' '+v+' '+sp.right:'';
    if(sp.explain){const t=String(writing[i]||'').trim();res.explanation=t;res.needsTeacher=!!t}return res}
  if(sp&&sp.kind==='numberline'){const o=cleanLine(lines[i]);const t=[...o.ticks].sort((a,b)=>a-b);const hasPoint=o.point!==null;
    res.answered=t.length>0||hasPoint;res.correct=lineCorrect(o,sp.parts,sp.numerator);
    res.text=res.answered?t.length+' tick mark'+(t.length===1?'':'s')+(t.length?' at '+t.map(fmt).join(', '):'')+'; point '+(hasPoint?'at '+fmt(o.point):'not placed'):'';return res}
  if(sp&&sp.kind==='fractions'){const p=fractionPairs(writing[i]);res.answered=p.some(f=>f[0]!==''||f[1]!=='');res.correct=q19Correct(writing[i]);
    res.text=res.answered?p.map(f=>(f[0]||'?')+'/'+(f[1]||'?')).join(' and '):'';return res}
  const a=Array.isArray(answers[i])?answers[i]:[];res.answered=a.length>0;
  res.correct=m.type==='multi'?(a.length===m.key.length&&m.key.every(k=>a.includes(k))):(a.length===1&&m.key.includes(a[0]));
  res.text=[...a].sort().map(l=>choiceText(i,l)).join(', ');return res}
function scoreAll(r){const details=[];let correct=0,answered=0,total=0,needsTeacher=0;
  for(let i=1;i<=COUNT;i++){const g=grade(i,r);details.push(g);if(g.needsTeacher)needsTeacher++;if(!g.auto)continue;total++;if(g.answered)answered++;if(g.correct)correct++}
  return{correct,total,answered,needsTeacher,percent:total?Math.round(correct/total*100):0,details}}
function keyText(i){const sp=SPECIAL[i];
  if(sp&&sp.kind==='text')return 'Teacher graded';
  if(sp&&sp.kind==='symbol')return sp.left+' '+sp.correct+' '+sp.right;
  if(sp&&sp.kind==='numberline')return sp.parts+' equal parts with the point at '+sp.numerator+'/'+sp.parts;
  if(sp&&sp.kind==='fractions')return 'Any two different fractions equal to 1/2 (like 2/4 and 3/6)';
  return META[i].key.map(l=>choiceText(i,l)).join(', ')}
global.FractionsBank={id:ID,title:TITLE,version:VERSION,count:COUNT,stems:REWRITTEN_STEMS,meta:META,visuals:VISUALS,options:OPTION_LABELS,special:SPECIAL,tolerance:LINE_TOLERANCE,stackedFractions,svg,fmt,cleanLine,lineCorrect,lineDiagnosis,fractionPairs,isHalf,q19Correct,isSvgLabel,choiceText,grade,scoreAll,keyText,
  draw:{rectParts,pizza,modelRows,triangle,circleGrid,sixQuarterCircles,fourWholeCircles,numberPoints,squareVariant,shadedDesign}};
})(typeof window!=='undefined'?window:globalThis);
