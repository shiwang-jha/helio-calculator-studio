/* Runs inside a temporary copy of the real entry point, after its normal scripts. */
(() => {
  const $=id=>document.getElementById(id), results=[];
  const check=(name,fn)=>{try{if(!fn())throw Error('Unexpected result');results.push({name,ok:true});}catch(error){results.push({name,ok:false,error:String(error)});}};
  const enter=()=> $('expression').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
  const set=(id,v)=>{const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));};
  const change=(id,v)=>{const e=$(id);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));};
  const view=name=>document.querySelector('[data-view="'+name+'"]').click();
  const clickText=(area,text)=>[...$(area).querySelectorAll('button')].find(b=>b.textContent===text).click();
  check('keypad and keyboard',()=>{clickText('keypad','7');clickText('keypad','×');clickText('keypad','8');enter();return $('answer').textContent==='56';});
  check('history recorded',()=>$('history').textContent.includes('56'));
  check('memory add and recall',()=>{document.querySelector('[data-mem=mp]').click();clickText('keypad','AC');document.querySelector('[data-mem=mr]').click();return $('answer').textContent==='56';});
  check('angle mode',()=>{document.querySelector('[data-angle=RAD]').click();set('expression','sin(pi/2)');return $('answer').textContent==='1';});
  check('Ans history recall stable',()=>{set('expression','ans+2');enter();const v=$('answer').textContent;set('expression','123');enter();$('history').querySelectorAll('button')[1].click();return v==='58'&&$('answer').textContent==='58';});
  check('helpful invalid expression',()=>{set('expression','sqrt(-7)');return $('calc-note').textContent.includes('real-number');});
  check('graph updates trace',()=>{view('graph');set('fn','x^2');set('xmin','0');set('xmax','10');$('plot').click();set('trace',300);return $('trace-out').textContent==='x 3 · y 9';});
  check('invalid graph clears stale output',()=>{set('fn','x+');$('plot').click();return $('trace-out').textContent==='—'&&$('chart').getAttribute('aria-label').includes('unavailable');});
  check('domain-free curve gives useful error',()=>{set('fn','sqrt(-abs(x)-1)');$('plot').click();return $('graph-note').textContent.includes('No real values');});
  check('converter Fahrenheit',()=>{view('convert');change('family','Temperature');set('quantity','100');return $('converted').textContent==='212 °F';});
  check('swap conversion',()=>{$('swap').click();set('quantity','32');return $('converted').textContent==='0 °C';});
  check('base converter exact',()=>{view('bases');change('radix','16');set('integer','FFFFFFFFFFFFFFFF');return $('base-rows').textContent.includes('18446744073709551615');});
  check('error recovery on invalid base digit',()=>{change('radix','2');set('integer','102');const invalid=$('base-note').textContent.includes('not valid');set('integer','101');return invalid&&$('base-rows').textContent.includes('Decimal / 105');});
  check('responsive tabs and viewport',()=>{const fits=()=>document.documentElement.scrollWidth<=window.innerWidth+1;return ['bases','convert','graph','calculate'].every(v=>{view(v);return fits();});});
  const root=document.documentElement,picker=$('theme-picker'), summary=$('theme');
  const themeInputs=[...picker.querySelectorAll('input[name=theme-choice]')];
  const choose=name=>{if(!picker.open)summary.click();themeInputs.find(input=>input.value===name).click();};
  const css=(key,e=root)=>getComputedStyle(e).getPropertyValue(key).trim();
  const canvasColor=()=>Array.from($('chart').getContext('2d').getImageData(637,2,1,1).data).join();
  check('system starts with the OS palette / '+(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'),()=>root.dataset.themePreference==='system'&&root.dataset.theme===(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
  check('theme menu has eight visible, clearly labelled radio choices and fits the viewport',()=>{
    summary.click();const r=picker.querySelector('.theme-pop').getBoundingClientRect();
    return picker.open&&r.width>250&&r.left>=0&&r.right<=innerWidth&&themeInputs.length===8&&
      themeInputs.every(input=>input.nextElementSibling.textContent.trim()&&input.nextElementSibling.querySelector('.theme-swatch').offsetWidth>=18);
  });
  check('theme Esc dismisses and restores keyboard focus',()=>{
    themeInputs[0].focus();themeInputs[0].dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    return !picker.open&&document.activeElement===summary;
  });
  check('palette selection persists without changing other preferences',()=>{
    choose('plum');const saved=JSON.parse(localStorage.getItem('helio.studio.v1'));
    return root.dataset.theme==='plum'&&saved.theme==='plum'&&saved.angle==='RAD'&&saved.memory===56&&saved.history.length>0&&$('theme-name').textContent==='Plum';
  });
  check('choosing System returns to device colors',()=>{choose('system');return root.dataset.themePreference==='system'&&root.dataset.theme===(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');});
  check('all seven static palettes differ and key text meets normal text contrast',()=>{
    const seen=new Set(),linear=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
    const luminance=hex=>[1,3,5].map(i=>linear(parseInt(hex.slice(i,i+2),16))).reduce((acc,v,i)=>acc+v*[.2126,.7152,.0722][i],0);
    const contrast=(a,b)=>{const aa=luminance(css('--'+a))+.05,bb=luminance(css('--'+b))+.05;return Math.max(aa,bb)/Math.min(aa,bb);};
    for(const input of themeInputs.filter(i=>i.value!=='system')){
      choose(input.value);seen.add(css('--bg'));
      if(root.dataset.theme!==input.value||!input.checked)return false;
      const normal=[['ink','surface'],['sub','surface'],['sub','soft'],['green','soft'],['accent','surface'],['led','display'],['led','display-bottom'],['action','on-action'],['equals','on-equals'],['error','surface'],['screen-error','display']];
      for(const [a,b] of normal)if(contrast(a,b)<4.5)throw Error(input.value+' '+a+'/'+b+' = '+contrast(a,b));
      const ui=[['focus','surface'],['focus','key'],['graph-axis','display'],['graph-curve','display'],['graph-trace','display']];
      for(const [a,b] of ui)if(contrast(a,b)<3)throw Error(input.value+' '+a+'/'+b+' = '+contrast(a,b));
    }return seen.size===7;
  });
  check('themed calculator keypad and error state stay functional',()=>{
    choose('ocean');view('calculate');set('expression','sqrt(-7)');const bad=$('calc-note').dataset.error==='true';
    clickText('keypad','AC');clickText('keypad','7');enter();return bad&&$('answer').textContent==='7'&&$('calc-note').dataset.error==='false';
  });
  check('visible graph recolors without applying an unplotted edit',()=>{
    view('graph');set('fn','x^2');$('plot').click();set('trace',300);const before=canvasColor(),trace=$('trace-out').textContent;
    set('fn','x+');choose('plum');return canvasColor()!==before&&$('trace-out').textContent===trace&&$('fn').value==='x+';
  });
  check('hidden graph redraws on return after switch',()=>{
    const before=canvasColor();view('convert');choose('forest');view('graph');return canvasColor()!==before&&$('trace-out').textContent.includes('y 9');
  });
  check('graph errors remain legible and keep their data after switching palette',()=>{
    $('plot').click();const before=canvasColor(),note=$('graph-note').textContent;choose('contrast');
    return canvasColor()!==before&&$('graph-note').dataset.error==='true'&&$('graph-note').textContent===note&&$('trace-out').textContent==='—';
  });
  check('themed dropdown and conversion error state stay functional',()=>{
    view('convert');const s=$('family');const styled=css('background-color',s)!=='rgba(0, 0, 0, 0)';
    set('quantity','oops');const bad=$('unit-note').dataset.error==='true';set('quantity','2');
    return styled&&bad&&$('unit-note').dataset.error==='false'&&$('converted').textContent!=='-';
  });
  view('calculate');choose('ocean');
  check('history clear',()=>{$('clear-history').click();return $('history').textContent.includes('A clean slate');});
  const report=document.createElement('pre');report.id='test-report';report.textContent=JSON.stringify(results);document.body.append(report);
})();