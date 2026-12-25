/* Helio Studio – UI state, scientific keypad, graph, conversion and history. */
(() => {
  'use strict';
  const M=globalThis.HelioMath, $=id=>document.getElementById(id);
  const el=(name,cls,text)=>{const n=document.createElement(name);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const field=$('expression'), storageKey='helio.studio.v1';
  let stored={};try{stored=JSON.parse(localStorage.getItem(storageKey)||'{}')||{};}catch{}
  let angle=stored.angle==='RAD'?'RAD':'DEG', last=Number.isFinite(stored.last)?stored.last:0;
  let memory=Number.isFinite(stored.memory)?stored.memory:null, committed=false, answerAtCommit=last, view='calculate', graphed=null;
  let history=Array.isArray(stored.history)?stored.history.filter(h=>h&&typeof h.s==='string'&&h.s.length<=512&&Number.isFinite(h.v)&&['RAD','DEG'].includes(h.a)).slice(0,24):[];
  const root=document.documentElement, systemDark=matchMedia('(prefers-color-scheme: dark)');
  const picker=$('theme-picker'), themeInputs=[...picker.querySelectorAll('input[name=theme-choice]')];
  const themes=new Map(themeInputs.map(input=>[input.value,input.nextElementSibling.lastElementChild.textContent]));
  let selectedTheme=themes.has(stored.theme)?stored.theme:'system', graphTheme='';
  function persist(){try{localStorage.setItem(storageKey,JSON.stringify({angle,last,memory,history,theme:selectedTheme}));}catch{}}
  const say=message=>{$('announce').textContent=message;};
  function applyTheme(){
    root.dataset.theme=selectedTheme==='system'?(systemDark.matches?'dark':'light'):selectedTheme;
    root.dataset.themePreference=selectedTheme;
    themeInputs.forEach(input=>{input.checked=input.value===selectedTheme;});
    $('theme-name').textContent=themes.get(selectedTheme);
    const background=getComputedStyle(root).getPropertyValue("--bg").trim();
    document.querySelector('meta[name="theme-color"]').content=background;
    if(view==='graph')drawGraph();
  }
  applyTheme();
  systemDark.addEventListener('change',()=>{if(selectedTheme==='system')applyTheme();});
  picker.addEventListener('change',event=>{
    if(!themeInputs.includes(event.target))return;
    selectedTheme=event.target.value;applyTheme();persist();
  });
  picker.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&picker.open){event.preventDefault();picker.open=false;$('theme').focus();}
  });
  document.addEventListener('pointerdown',event=>{if(picker.open&&!picker.contains(event.target))picker.open=false;});
  picker.addEventListener('focusout',event=>{if(picker.open&&event.relatedTarget&&!picker.contains(event.relatedTarget))picker.open=false;});
  function note(id,message,error=false){const target=$(id);target.textContent=message;target.dataset.error=String(error);}
  function selectView(name){
    view=name;document.querySelectorAll('.instrument').forEach(e=>e.hidden=e.id!==name);
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));
    if(name==='graph'){if(!graphed)plot();else if(graphTheme!==root.dataset.theme)drawGraph();}
  }
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>selectView(b.dataset.view));
  const angleButtons=[...document.querySelectorAll('[data-angle]')];
  function setAngle(a){angle=a;angleButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.angle===a)));persist();preview();}
  angleButtons.forEach(b=>b.onclick=()=>setAngle(b.dataset.angle));angleButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.angle===angle)));
  function value(){return M.evaluate(field.value,{angle,ans:committed?answerAtCommit:last});}
  function preview(){
    committed=false;const s=field.value.trim();
    if(!s){$('answer').textContent='0';note('calc-note','Ready to calculate');return;}
    try{$('answer').textContent=M.format(value());note('calc-note','Preview · Enter or = to save');}
    catch(e){$('answer').textContent='…';note('calc-note',e.message,true);}
  }
  function renderHistory(){
    const node=$('history');node.replaceChildren();$('clear-history').disabled=!history.length;
    if(!history.length){const empty=el('div','empty');empty.append(el('b','','A clean slate.'),document.createTextNode('Completed calculations appear here.'));node.append(empty);return;}
    const list=el('div','history-list');
    for(const row of history){
      const b=el('button','history-item');b.type='button';b.title='Recall this calculation';
      b.append(el('small','',row.s+' · '+row.a),el('b','','= '+M.format(row.v)));
      b.onclick=()=>{selectView('calculate');angle=row.a;angleButtons.forEach(k=>k.setAttribute('aria-pressed',String(k.dataset.angle===angle)));field.value=row.s;preview();field.focus();};
      list.append(b);
    }node.append(list);
  }
  function equals(){
    try{
      const s=field.value.trim(), v=value(), previousAns=committed?answerAtCommit:last;
      // Store the actual operand so history recall is stable when Ans has changed.
      const material=s.replace(/(?<![a-z])ans(?![a-z])/gi,'('+M.format(previousAns)+')');
      if(!history.length||history[0].s!==material||history[0].a!==angle||history[0].v!==v)history.unshift({s:material,v,a:angle});
      history=history.slice(0,24);last=v;answerAtCommit=previousAns;committed=true;
      $('answer').textContent=M.format(v);note('calc-note','Saved to history');renderHistory();persist();say('Result '+M.format(v));
    }catch(e){note('calc-note',e.message,true);say(e.message);}
  }
  function replaceInput(text){
    let start=field.selectionStart??field.value.length,end=field.selectionEnd??start;
    if(committed){
      if(/^[+\-*/^%!]/.test(text)){field.value=M.format(last);start=end=field.value.length;}
      else{field.value='';start=end=0;}
    }
    if(field.value.length-(end-start)+text.length>512){say('Expression limit reached.');return;}
    field.setRangeText(text,start,end,'end');preview();field.focus();
  }
  function erase(){const end=field.selectionEnd??0,start=field.selectionStart??end;
    field.setRangeText('',start===end?Math.max(0,start-1):start,end,'end');preview();field.focus();}
  function clear(){field.value='';preview();field.focus();}
  function key(container,text,title,callback,style=''){
    const b=el('button',style,text);b.type='button';b.title=title;b.setAttribute('aria-label',title);
    b.onclick=callback;container.append(b);
  }
  const science=[['sin','Sine','sin('],['cos','Cosine','cos('],['tan','Tangent','tan('],['√','Square root','sqrt('],
    ['ln','Natural logarithm','ln('],['log','Base ten logarithm','log('],['xʸ','Raise to a power','^'],['x!','Factorial','!'],
    ['π','Pi','pi'],['e','Euler’s number','e'],['%','Percent (divide by 100)','%'],['Ans','Previous answer','ans']];
  science.forEach(([label,title,text])=>key($('science'),label,title,()=>replaceInput(text)));
  const keys=[
    ['AC','Clear expression',clear,'edit'],['⌫','Delete previous character',erase,'edit'],['(','Open parenthesis','(','op'],[')','Close parenthesis',')','op'],
    ['7','Seven','7'],['8','Eight','8'],['9','Nine','9'],['÷','Divide','/','op'],
    ['4','Four','4'],['5','Five','5'],['6','Six','6'],['×','Multiply','*','op'],
    ['1','One','1'],['2','Two','2'],['3','Three','3'],['−','Subtract','-','op'],
    ['0','Zero','0','zero'],['.','Decimal point','.'],['+','Add','+','op'],
    ['x²','Square','^2','op'],['±','Negate entire expression',()=>{if(!field.value.trim()){replaceInput('-');return;}field.value='-('+field.value+')';preview();field.focus();},'op'],
    ['=','Evaluate and save to history',equals,'equals']
  ];
  keys.forEach(([label,title,action,style])=>key($('keypad'),label,title,typeof action==='function'?action:()=>replaceInput(action),style));
  field.addEventListener('beforeinput',e=>{
    if(committed && e.inputType==='insertText' && e.data){e.preventDefault();replaceInput(e.data);}
  });
  field.addEventListener('pointerdown',()=>{committed=false;});
  field.addEventListener('input',preview);
  field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();equals();}if(e.key==='Escape'){e.preventDefault();clear();}});
  // Permit direct typing from the resting page but preserve native keyboard controls.
  document.addEventListener('keydown',e=>{
    if(view!=='calculate'||e.ctrlKey||e.altKey||e.metaKey||!['BODY','MAIN'].includes(e.target.tagName))return;
    if(/^[\d.+*/^!%(),a-z-]$/i.test(e.key)){e.preventDefault();replaceInput(e.key);}
    else if(e.key==='Enter'){e.preventDefault();equals();}
  });
  function memFlag(){$('memory-flag').textContent=memory===null?'Empty':'M: '+M.format(memory);}
  document.querySelectorAll('[data-mem]').forEach(b=>b.onclick=()=>{
    try{
      if(b.dataset.mem==='mc')memory=null;
      else if(b.dataset.mem==='mr'){if(memory===null){say('Memory is empty.');return;}replaceInput('('+M.format(memory)+')');}
      else{const v=field.value.trim()?value():last,n=(memory??0)+(b.dataset.mem==='mp'?v:-v);M.format(n);memory=n;}
      memFlag();persist();say(memory===null?'Memory cleared':'Memory '+M.format(memory));
    }catch(e){say(e.message);note('calc-note',e.message,true);}
  });
  $('clear-history').onclick=()=>{history=[];persist();renderHistory();say('History cleared.');};
  [['Order of operations','2(3 + 4)^2'],['A right triangle','hypot(3, 4)'],['Percent of a value','80 * 15%']].forEach(([name,s])=>{
    const b=el('button','example-item');b.append(el('small','',name),el('b','',s));b.onclick=()=>{selectView('calculate');field.value=s;preview();field.focus();};$('examples').append(b);
  });memFlag();renderHistory();preview();

  // Graph drawing uses one parsed expression, capped samples and midpoint checks at discontinuities.
  function graphSample(f,x){try{return f({x,angle:'RAD',ans:last});}catch{return NaN;}}
  function plot(){
    if(!$('chart').getContext('2d')){note('graph-note','Canvas is unavailable in this browser.',true);return;}
    const lo=Number($('xmin').value),hi=Number($('xmax').value),s=$('fn').value;
    try{
      if(!$('xmin').value||!$('xmax').value||!Number.isFinite(lo)||!Number.isFinite(hi)||hi<=lo||hi-lo>2e8||Math.max(Math.abs(lo),Math.abs(hi))>1e12)throw Error('Choose a finite increasing x range (width ≤ 200 million).');
      const f=M.compile(s), steps=480, pts=Array.from({length:steps+1},(_,i)=>graphSample(f,lo+(hi-lo)*i/steps));
      const sorted=pts.filter(Number.isFinite).sort((a,b)=>a-b);if(!sorted.length)throw Error('No real values in this range.');
      const at=p=>sorted[Math.floor((sorted.length-1)*p)];
      let bottom=at(.03),top=at(.97),span=top-bottom;
      if(!Number.isFinite(span))throw Error('Range is too large to plot.');
      if(span<1e-9*Math.max(1,Math.abs(top)))span=Math.max(2,Math.abs(top)*.2);
      bottom-=span*.14;top+=span*.14;if(!(top>bottom))throw Error('Range is too small to plot.');
      graphed={f,lo,hi,bottom,top,steps,pts};
      note('graph-note','Approximate sampled curve · y auto-scaled to the central values.');
      drawGraph();
    }catch(e){
      graphed=null;drawGraph();$('trace-out').textContent='—';
      note('graph-note',e.message,true);$('chart').setAttribute('aria-label','Graph unavailable: '+e.message);say(e.message);
    }
  }
  function drawGraph(){
    const canvas=$('chart'),ctx=canvas.getContext('2d');if(!ctx)return;
    const styles=getComputedStyle(root),color=name=>styles.getPropertyValue('--'+name).trim();
    const w=canvas.width,h=canvas.height;
    ctx.fillStyle=color('display');ctx.fillRect(0,0,w,h);graphTheme=root.dataset.theme;
    if(!graphed)return;
    const {f,lo,hi,bottom,top,steps,pts}=graphed;
    const px=x=>(x-lo)/(hi-lo)*w,py=y=>(top-y)/(top-bottom)*h;
    const line=(x1,y1,x2,y2,stroke)=>{ctx.strokeStyle=stroke;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
    const step=(range,count)=>{const base=10**Math.floor(Math.log10(range/count)),n=range/count/base;return (n<2?2:n<5?5:10)*base;};
    const dx=step(hi-lo,9),dy=step(top-bottom,6),grid=color('graph-grid'),axis=color('graph-axis');
    ctx.lineWidth=1;ctx.font='12px Consolas, monospace';ctx.fillStyle=color('led');
    for(let j=0,x=Math.ceil(lo/dx)*dx;j<30&&x<=hi;j++,x+=dx){const k=px(x);line(k,0,k,h,grid);ctx.fillText(M.format(x),Math.min(w-32,k+3),h-7);}
    for(let j=0,y=Math.ceil(bottom/dy)*dy;j<30&&y<=top;j++,y+=dy){const k=py(y);line(0,k,w,k,grid);ctx.fillText(M.format(y),4,Math.max(12,k-3));}
    if(lo<=0&&hi>=0)line(px(0),0,px(0),h,axis);if(bottom<=0&&top>=0)line(0,py(0),w,py(0),axis);
    ctx.strokeStyle=color('graph-curve');ctx.lineWidth=2.8;ctx.beginPath();
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i];if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(py(a)-py(b))>h*1.5)continue;
      const x=lo+(hi-lo)*(i-.5)/steps,m=graphSample(f,x);
      if(!Number.isFinite(m)||Math.abs(py(m)-py((a+b)/2))>h*.18)continue;
      ctx.moveTo((i-1)/steps*w,py(a));ctx.lineTo(i/steps*w,py(b));
    }ctx.stroke();
    Object.assign(graphed,{px,py,w,h,base:ctx.getImageData(0,0,w,h),traceColor:color('graph-trace')});trace();
  }
  function trace(){
    if(!graphed)return;const g=graphed,canvas=$('chart'),ctx=canvas.getContext('2d'),x=g.lo+(g.hi-g.lo)*Number($('trace').value)/1000,y=graphSample(g.f,x);
    ctx.putImageData(g.base,0,0);const yPos=g.py(y);
    if(Number.isFinite(y)&&yPos>=0&&yPos<=g.h){ctx.beginPath();ctx.arc(g.px(x),yPos,5,0,Math.PI*2);ctx.fillStyle=g.traceColor;ctx.fill();}
    $('trace-out').textContent='x '+M.format(x)+' · y '+(Number.isFinite(y)?M.format(y):'undefined');
    canvas.setAttribute('aria-label','Sampled curve, '+$('trace-out').textContent);
  }
  $('trace').oninput=trace;$('plot').onclick=plot;
  ['fn','xmin','xmax'].forEach(id=>$(id).onkeydown=e=>{if(e.key==='Enter')plot();});

  function options(select,values){select.replaceChildren(...values.map(v=>{const opt=el('option','',v);opt.value=v;return opt;}));}
  function convert(){
    try{const raw=$('quantity').value.trim();if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw))throw Error('Enter a finite decimal number.');
      const group=$('family').value,from=$('from').value,to=$('to').value,n=M.convert(Number(raw),group,from,to);
      $('converted').textContent=M.format(n)+' '+to;note('unit-note',group==='Data'?'kB and MB use powers of 1000; KiB and MiB use powers of 1024.':'Fixed definitions · no exchange rates or network requests.');
    }catch(e){$('converted').textContent='—';note('unit-note',e.message,true);}
  }
  function family(){const names=Object.keys(M.units[$('family').value]);options($('from'),names);options($('to'),names);$('to').selectedIndex=1;convert();}
  options($('family'),Object.keys(M.units));family();$('family').onchange=family;['from','to'].forEach(id=>$(id).onchange=convert);$('quantity').oninput=convert;
  $('swap').onclick=()=>{const a=$('from').value;$('from').value=$('to').value;$('to').value=a;convert();};
  function renderBases(){
    const area=$('base-rows');area.replaceChildren();
    try{const out=M.bases($('integer').value,Number($('radix').value));
      [[2,'Binary'],[8,'Octal'],[10,'Decimal'],[16,'Hexadecimal']].forEach(([r,name])=>{const row=el('div','base-pair');row.append(el('dt','',name+' / '+r),el('dd','',out[r]));area.append(row);});note('base-note','Exact integer conversion with BigInt.');
    }catch(e){note('base-note',e.message,true);}
  }
  $('radix').onchange=renderBases;$('integer').oninput=renderBases;renderBases();
})();