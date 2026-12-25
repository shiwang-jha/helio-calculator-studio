/* Offline UI verification. No persistent profile, server or foreground browser window. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'), entry=path.join(root,'index.html');
const exe=process.env.HELIO_BROWSER||[
  path.join(process.env.ProgramFiles||'', 'Google','Chrome','Application','chrome.exe'),
  path.join(process.env['ProgramFiles(x86)']||'', 'Microsoft','Edge','Application','msedge.exe')
].find(fs.existsSync);
if(!exe)throw Error('Set HELIO_BROWSER to a Chromium-family browser executable.');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'helio-test-'));
const artifacts=path.join(__dirname,'artifacts');fs.mkdirSync(artifacts,{recursive:true});
try{
  for(const file of ['index.html','style.css','helio.svg','math.js','studio.js'])fs.copyFileSync(path.join(root,file),path.join(tmp,file));
  fs.copyFileSync(path.join(__dirname,'smoke-checks.js'),path.join(tmp,'smoke-checks.js'));
  // Headless desktop Chromium can enforce a 500px minimum layout width. A real
  // same-origin nested viewport makes the mobile screenshot and checks truly 390px.
  const escapeAttr=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  function viewportHTML(width,height,tests,previewSetup="") {
    const source=fs.readFileSync(entry,'utf8')
      .replace('<link rel="stylesheet" href="style.css">','<style>'+fs.readFileSync(path.join(root,'style.css'),'utf8')+'</style>')
      .replace('<script defer src="math.js"></script>','')
      .replace('<script defer src="studio.js"></script>','');
    const script=file=>'<script>'+fs.readFileSync(file,'utf8')+'</script>';
    const main=[script(path.join(root,'math.js')),script(path.join(root,'studio.js'))].join('\n');
    const wrap=extra=>source.replace('</body>',()=>main+extra+'</body>');
    const src=wrap(tests?script(path.join(__dirname,'smoke-checks.js')):previewSetup?'<script>'+previewSetup+'</script>':'');
    const reload=JSON.stringify(wrap('')).replaceAll('<','\\u003c');
    const check=tests?`<script>
      function finished(f){
        const n=f.contentDocument.getElementById("test-report");if(!n)return;
        const results=JSON.parse(n.textContent),second=document.createElement("iframe");
        second.width=f.width;second.height=f.height;
        second.onload=()=>{
          const d=second.contentDocument,query=s=>d.querySelector(s);
          const theme=d.documentElement.dataset.theme;
          results.push({name:"theme selection survives a fresh local document",ok:theme==="ocean"&&query("#theme-name").textContent==="Ocean"&&query('[name="theme-choice"][value="ocean"]').checked});
          results.push({name:"theme reload preserves independent settings",ok:query('[data-angle="RAD"]').getAttribute("aria-pressed")==="true"&&query("#memory-flag").textContent==="M: 56"});
          const target=document.createElement("pre");target.id="test-report";target.textContent=JSON.stringify(results);document.body.append(target);
        };
        second.srcdoc=${reload};f.remove();document.body.append(second);
      }
    </script>`:'';
    return '<!doctype html><meta charset="utf-8"><style>*{margin:0}body{background:#f4f2eb}iframe{display:block;border:0}</style>'+check+
      '<iframe '+(tests?'onload="finished(this)" ':'')+'width="'+width+'" height="'+height+'" srcdoc="'+escapeAttr(src)+'"></iframe>';
  }
  for(const [name,width,height] of [['desktop',1440,1050],['mobile',390,1100],['system-dark',1000,940]]){
    const fixture=path.join(tmp,'test-'+name+'.html'),preview=path.join(tmp,'preview-'+name+'.html');
    fs.writeFileSync(fixture,viewportHTML(width,height,true));
    fs.writeFileSync(preview,viewportHTML(width,height,false));
    let flags=['--headless=new','--disable-extensions','--disable-sync','--disable-background-networking','--no-first-run','--no-default-browser-check',
      '--disable-component-update','--metrics-recording-only','--hide-scrollbars','--force-device-scale-factor=1',
      '--user-data-dir='+path.join(tmp,'profile-'+name),'--window-size='+width+','+height];
    if(name==='system-dark')flags.push('--force-dark-mode');
    function launch(args){const r=spawnSync(exe,[...flags,...args],{windowsHide:true,encoding:'utf8',maxBuffer:4*1024*1024,timeout:45000});if(r.error||r.status!==0)throw Error(String(r.error||r.stderr).slice(0,700));return r.stdout;}
    const dom=launch(['--virtual-time-budget=2200','--dump-dom',pathToFileURL(fixture).href]);
    const m=/<pre id="test-report">([^<]+)<\/pre>/.exec(dom);
    if(!m)throw Error('Browser test did not complete.');
    const results=JSON.parse(m[1].replaceAll('&quot;','"').replaceAll('&amp;','&'));const fail=results.filter(q=>!q.ok);
    console.log(name+': '+(results.length-fail.length)+'/'+results.length+' checks passed.');
    if(fail.length){console.log(fail);process.exitCode=1;}
    if(name==='system-dark'){
      if(!results.some(r=>r.name==='system starts with the OS palette / dark'&&r.ok))throw Error('Dark OS preference was not exercised.');
      continue;
    }
    flags=flags.filter(x=>!x.startsWith('--user-data-dir='));flags.push('--user-data-dir='+path.join(tmp,'clean-'+name));
    if(name==='desktop'){const doc=launch(['--dump-dom',pathToFileURL(entry).href]);if(!doc.includes('aria-label="Evaluate and save to history"')||!doc.includes('A clean slate.')||!doc.includes('data-theme-preference="system"'))throw Error('Real local file entry point failed.');console.log('Actual file entry point: OK');}
    launch(['--virtual-time-budget=1000','--screenshot='+path.join(artifacts,name+'.png'),pathToFileURL(preview).href]);
    const variant=path.join(tmp,'variant-'+name+'.html');
    const value=name==='desktop'?'ocean':'contrast';
    const selectVariant='const get=s=>document.querySelector(s);get("#theme").click();get(\'[name="theme-choice"][value="'+value+'"]\').click();';
    const variantSetup=name==='desktop'?selectVariant+'get("#theme").click();get(\'[data-view="graph"]\').click();':selectVariant;
    fs.writeFileSync(variant,viewportHTML(width,height,false,variantSetup));
    launch(['--virtual-time-budget=1000','--screenshot='+path.join(artifacts,name+'-themes.png'),pathToFileURL(variant).href]);
  }
}finally{
  // Only this exact temporary test directory was created by this run.
  if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('helio-test-'))
    try{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:4,retryDelay:250});}catch{console.warn('Temporary browser profile still locked; test artifacts remain isolated.');}
}
