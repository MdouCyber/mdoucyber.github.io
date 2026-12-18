// Run with: node --test
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync,spawnSync}=require('node:child_process');

const ROOT=path.join(__dirname,'..');
const BUILD=path.join(ROOT,'tools','build.js');
const LOCALES=['fr','en','ar'];
const PAGES=['','about/','services/','projects/','contact/'];
const ROUTES=LOCALES.flatMap(l=>PAGES.map(p=>`${l}/${p}`));
const read=(dir,file)=>fs.readFileSync(path.join(dir,file),'utf8').replace(/\r\n/g,'\n');
const source=read(ROOT,'app.js');
const site=vm.runInNewContext(`${source.slice(0,source.indexOf('\nconst paths='))};site`);
const withoutYear=s=>s.replace(/© \d{4}/g,'© YEAR');

let built;
function build(){
  if(!built){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hv-'));execFileSync(process.execPath,[BUILD,dir,'https://example.org']);built=dir}
  return built;
}
test.after(()=>{if(built)fs.rmSync(built,{recursive:true,force:true})});

test('every language has the same content fields and list lengths',()=>{
  const shape=v=>Array.isArray(v)?v.map(shape):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,shape(v[k])])):typeof v;
  const want=JSON.stringify(shape(site.fr));
  for(const l of ['en','ar'])assert.equal(JSON.stringify(shape(site[l])),want,l);
});

test('each page is delivered in its own language with its own title and description',()=>{
  for(const route of ROUTES){
    const html=read(build(),`${route}index.html`);
    const [l,p]=route.split('/');const d=site[l],page=p||'home';
    assert.match(html,new RegExp(`<html lang="${l}" dir="${d.dir}">`),route);
    assert.ok(html.includes(`<title>${d.titles[page]} | HANANA VISION</title>`),route);
    assert.ok(html.includes(`<meta name="description" content="${d.descriptions[page]}"`),route);
  }
});

test('page content is readable without JavaScript',()=>{
  for(const route of ROUTES){
    const main=read(build(),`${route}index.html`).match(/<main[^>]*>([\s\S]*)<\/main>/)[1];
    assert.equal((main.match(/<h1/g)||[]).length,1,route);
    assert.doesNotMatch(main,/undefined|\[object/,route);
  }
});

test('the chosen address is used everywhere and the sample one nowhere',()=>{
  const dir=build();
  for(const f of [...ROUTES.map(r=>`${r}index.html`),'index.html','app.js','sitemap.xml','robots.txt']){
    const s=read(dir,f);
    assert.ok(!s.includes('https://hananavision.com'),f);
    assert.ok(s.includes('https://example.org'),f);
  }
  for(const route of ROUTES)assert.ok(read(dir,`${route}index.html`).includes(`<link rel="canonical" href="https://example.org/${route}"`),route);
});

test('the sitemap lists exactly the 15 pages',()=>{
  const urls=[...read(build(),'sitemap.xml').matchAll(/<loc>([^<]+)/g)].map(m=>m[1]).sort();
  assert.deepEqual(urls,ROUTES.map(r=>`https://example.org/${r}`).sort());
});

test('every internal link and file reference exists',()=>{
  const dir=build();
  for(const route of [...ROUTES,'']){
    for(const [,href] of read(dir,`${route}index.html`).matchAll(/(?:href|src)="(\/[^"]*)"/g)){
      const [file,hash]=href.split('#');
      const target=path.join(dir,file.endsWith('/')?`${file}index.html`:file);
      assert.ok(fs.existsSync(target),`${route} -> ${href}`);
      if(hash)assert.ok(fs.readFileSync(target,'utf8').includes(`id="${hash}"`),`${route} -> ${href}`);
    }
  }
});

test('an unknown address gets a not-found page that search engines skip',()=>{
  assert.match(read(build(),'404.html'),/<meta name="robots" content="noindex"/);
});

test('only public files are built',()=>{
  assert.deepEqual(fs.readdirSync(build()).sort(),['.nojekyll','404.html','app.js','ar','en','favicon.png','fr','images','index.html','robots.txt','sitemap.xml','styles.css','theme.js']);
});

test('a content security policy blocks foreign and inline scripts',()=>{
  for(const route of [...ROUTES,'']){
    const html=read(build(),`${route}index.html`);
    const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]||'';
    assert.match(csp,/default-src 'self'/,route);
    assert.match(csp,/script-src 'self'(;|$)/,route);
    assert.doesNotMatch(csp,/unsafe-/,route);
    assert.doesNotMatch(html,/ style="| on[a-z]+="/,`${route}: inline code would be blocked`);
  }
});

test('the build refuses an address the site cannot run at',()=>{
  for(const bad of ['https://example.org/shop','javascript:alert(1)','not a url']){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hv-bad-'));
    const r=spawnSync(process.execPath,[BUILD,dir,bad],{encoding:'utf8'});
    assert.notEqual(r.status,0,bad);assert.match(r.stderr,/address/i,bad);
    fs.rmSync(dir,{recursive:true,force:true});
  }
});

function runApp(pathname,hash,localStorage){
  const els={};const el=()=>({dataset:{},style:{},classList:{add(){},remove(){},toggle(){}},setAttribute(){},addEventListener(){}});
  const get=k=>els[k]??=el();
  const ctx={location:{pathname,hash,search:'',replace(u){ctx.redirect=u}},localStorage,window:{addEventListener(){},scrollTo(){}},history:{},URL,console,
    document:{documentElement:el(),body:el(),querySelector:get,querySelectorAll:()=>[],getElementById:id=>['main','footer','nav-links'].includes(id)?get('#'+id):null,addEventListener(){}}};
  vm.runInNewContext(source,ctx);return ctx;
}
test('a visitor whose browser blocks storage still reaches the French home page',()=>{
  const blocked={getItem(){throw new Error('SecurityError')},setItem(){throw new Error('SecurityError')}};
  assert.equal(runApp('/','',blocked).redirect,'/fr/');
});
test('a malformed link anchor does not crash the page',()=>{
  assert.doesNotThrow(()=>runApp('/fr/services/','#%',{getItem(){return null}}));
});

test('the committed pages match the current content (run: node tools/build.js .)',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hv-now-'));
  execFileSync(process.execPath,[BUILD,dir]);
  for(const f of [...ROUTES.map(r=>`${r}index.html`),'404.html','sitemap.xml','robots.txt'])assert.equal(withoutYear(read(ROOT,f)),withoutYear(read(dir,f)),f);
  fs.rmSync(dir,{recursive:true,force:true});
});

// ---- Colour theme, language switcher, mobile side menu ----
const css=read(ROOT,'styles.css');
const themeBlock=selector=>{const i=css.indexOf(`${selector}{`);assert.ok(i>=0,`missing ${selector}`);return css.slice(i,css.indexOf('}',i))};
const varsIn=block=>[...block.matchAll(/(--[\w-]+):/g)].map(m=>m[1]).sort();

test('the dark theme redefines every colour the light theme defines',()=>{
  const light=varsIn(themeBlock(':root')).filter(v=>!['--serif','--sans'].includes(v));
  assert.ok(light.length>10);
  assert.deepEqual(varsIn(themeBlock(':root[data-theme=dark]')),light);
});

test('styles use theme colours instead of fixed ones',()=>{
  const outside=css.replace(themeBlock(':root'),'').replace(themeBlock(':root[data-theme=dark]'),'');
  assert.deepEqual(outside.match(/#[0-9a-f]{3,8}\b|:\s*white\b/gi)||[],[]);
});

function runTheme({saved=null,systemDark=false,blocked=false}={}){
  const store={},listeners={};
  const root={dataset:{}},meta={content:''},button={attrs:{},setAttribute(k,v){this.attrs[k]=v},closest(){return this}};
  const ctx={
    localStorage:{getItem(k){if(blocked)throw new Error('SecurityError');return k==='hv-theme'?saved:null},setItem(k,v){if(blocked)throw new Error('SecurityError');store[k]=v}},
    window:{},matchMedia:()=>({matches:systemDark,addEventListener(){}}),
    document:{documentElement:root,querySelector:s=>s.includes('theme-color')?meta:s==='.theme-toggle'?button:null,addEventListener(t,f){listeners[t]=f}},
  };
  ctx.window.matchMedia=ctx.matchMedia;
  vm.runInNewContext(read(ROOT,'theme.js'),ctx);
  return {root,store,meta,button,click:()=>listeners.click({target:button})};
}
test('the site starts in the visitor’s saved theme',()=>{
  assert.equal(runTheme({saved:'dark'}).root.dataset.theme,'dark');
  assert.equal(runTheme({saved:'light',systemDark:true}).root.dataset.theme,'light');
});
test('without a saved choice the site follows the device setting',()=>{
  assert.equal(runTheme({systemDark:true}).root.dataset.theme,'dark');
  assert.equal(runTheme().root.dataset.theme,'light');
});
test('the theme button switches theme, remembers it and reports its state',()=>{
  const t=runTheme();t.click();
  assert.equal(t.root.dataset.theme,'dark');assert.equal(t.store['hv-theme'],'dark');assert.equal(t.button.attrs['aria-pressed'],'true');
  t.click();assert.equal(t.root.dataset.theme,'light');assert.equal(t.button.attrs['aria-pressed'],'false');
});
test('the theme button still works when the browser blocks storage',()=>{
  const t=runTheme({blocked:true,systemDark:true});
  assert.equal(t.root.dataset.theme,'dark');assert.doesNotThrow(t.click);assert.equal(t.root.dataset.theme,'light');
});

test('every page loads its theme before its styles and has a labelled theme button',()=>{
  for(const route of ROUTES){
    const html=read(build(),`${route}index.html`),d=site[route.slice(0,2)];
    const theme=html.indexOf('<script src="/theme.js"></script>');
    assert.ok(theme>0&&theme<html.indexOf('href="/styles.css"'),route);
    assert.ok(html.includes(`class="theme-toggle" type="button" aria-label="${d.themeLabel}"`),route);
  }
});

test('the language switcher shows the current language and offers only the other two',()=>{
  for(const route of ROUTES){
    const html=read(build(),`${route}index.html`),l=route.slice(0,2),rest=route.slice(2);
    const sw=html.match(/<div class="language-switch">([\s\S]*?)<\/ul><\/div>/)?.[1]||'';
    assert.ok(sw.includes(`<span lang="${l}">${site[l].locale}</span>`),route);
    assert.match(sw,/<ul class="lang-menu" id="lang-menu" hidden>/,route);
    const offered=[...sw.matchAll(/<a href="([^"]+)" lang="(\w+)"/g)].map(m=>[m[1],m[2]]);
    assert.deepEqual(offered,LOCALES.filter(x=>x!==l).map(x=>[`/${x}${rest}`,x]),route);
  }
});

test('the phone menu is a labelled side panel with a close button',()=>{
  for(const route of ROUTES){
    const html=read(build(),`${route}index.html`),d=site[route.slice(0,2)];
    assert.match(html,/menu-toggle" type="button" aria-label="[^"]+" aria-expanded="false" aria-controls="site-menu"/,route);
    assert.match(html,/<nav class="main-nav" id="site-menu"/,route);
    assert.ok(html.includes(`menu-close" type="button" aria-label="${d.close}"`),route);
    assert.match(html,/<div class="nav-backdrop" hidden><\/div>/,route);
  }
});

// ---- Brand: HANANA VISION navy and grey, logo ----
function hue(hex){
  const n=hex.length===4?[...hex.slice(1)].map(c=>parseInt(c+c,16)):[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const [r,g,b]=n.map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
  if(!d)return {h:0,s:0};
  const h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;
  return {h:(h*60+360)%360,s:d/(1-Math.abs(max+min-1))};
}
test('the brand colours are the logo’s navy blue, with no green left',()=>{
  for(const sel of [':root',':root[data-theme=dark]']){
    const block=themeBlock(sel);
    for(const name of ['--accent','--deep','--button-bg']){
      const value=block.match(new RegExp(`${name}:(#[0-9a-f]{3,6})`,'i'))?.[1];
      assert.ok(value,`${sel} ${name}`);
      const {h}=hue(value);assert.ok(h>=210&&h<=235,`${sel} ${name} ${value} hue ${Math.round(h)}`);
    }
    for(const [,hex] of block.matchAll(/(#[0-9a-f]{6})\b/gi)){const {h,s}=hue(hex);assert.ok(!(s>.15&&h>70&&h<180),`${sel} green-looking ${hex}`)}
  }
  assert.doesNotMatch(read(ROOT,'app.js'),/#C9DF78|#85B39A/i,'hero artwork still green');
});
test('the header shows the logo in a version for each theme, the footer the light one',()=>{
  for(const route of ROUTES){
    const html=read(build(),`${route}index.html`);
    const brand=html.match(/<a class="brand"[\s\S]*?<\/a>/)[0];
    assert.match(brand,/<img class="logo logo-on-light" src="\/images\/logo-mark.png" width="\d+" height="\d+" alt="">/,route);
    assert.match(brand,/<img class="logo logo-on-dark" src="\/images\/logo-mark-light.png" width="\d+" height="\d+" alt="">/,route);
    assert.match(html.match(/<footer[\s\S]*<\/footer>/)[0],/src="\/images\/logo-mark-light.png"/,route);
    assert.doesNotMatch(html,/brand-mark/,route);
  }
});
test('the logo is used as tab icon and social sharing picture',()=>{
  for(const route of ROUTES){
    const html=read(build(),`${route}index.html`);
    assert.match(html,/<link rel="icon" href="\/favicon.png" type="image\/png" \/>/,route);
    assert.match(html,/<link rel="apple-touch-icon" href="\/favicon.png" \/>/,route);
    assert.ok(html.includes('<meta property="og:image" content="https://example.org/images/og-image.png" />'),route);
  }
});
test('logo images have transparent backgrounds',()=>{
  for(const f of ['images/logo-mark.png','images/logo-mark-light.png','brand/logo-full.png']){
    const png=fs.readFileSync(path.join(ROOT,f));
    assert.equal(png[25],6,`${f} must be RGBA`); // PNG colour type 6 = RGB + alpha
  }
});

// ---- Contact form ----
const withFormId=(src,id)=>src.replace(/const FORM_ID='[^']*';/,`const FORM_ID='${id}';`);
const filled={name:'Test Person',email:'test@example.org',phone:'',organization:'',subject:'Hello & more',message:'Line one\nLine two',website:''};
function openContact({formId='',locale='en',fields=filled,reply}={}){
  const els={},calls=[];const el=()=>({dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(){},addEventListener(){}});
  const get=k=>els[k]??=el();
  const button={disabled:false};
  const form={reportValidity:()=>!!fields.email,querySelector:()=>button,wasReset:false,reset(){this.wasReset=true}};
  els['#contact-form']=form;
  const ctx={location:{pathname:`/${locale}/contact/`,hash:'',search:'',href:''},localStorage:{getItem(){return null},setItem(){}},window:{addEventListener(){},scrollTo(){}},history:{},URL,console,AbortSignal,
    FormData:class{get(k){return fields[k]}},
    fetch:async(url,options)=>{calls.push({url,options});if(reply instanceof Error)throw reply;return reply},
    document:{documentElement:el(),body:el(),querySelector:get,querySelectorAll:()=>[],getElementById:id=>['main','footer','nav-links','contact-form','form-status'].includes(id)?get('#'+id):null,addEventListener(){}}};
  vm.runInNewContext(withFormId(source,formId),ctx);
  return {ctx,calls,form,button,html:get('#main').innerHTML,status:()=>get('#form-status').textContent||get('#form-status').innerHTML||'',submit:()=>form.onsubmit({preventDefault(){}})};
}
test('the form id is empty or a plain Formspree id',()=>assert.match(source,/^const FORM_ID='[a-z0-9]*';/m));
test('without a form id the form prepares an email as before',async()=>{
  const c=openContact();await c.submit();
  assert.equal(c.calls.length,0);assert.match(c.ctx.location.href,/^mailto:hananavisionltd@gmail\.com\?subject=Hello%20%26%20more/);
});
test('with a form id the message is sent directly to the form service',async()=>{
  const c=openContact({formId:'abc123',reply:{ok:true}});await c.submit();
  assert.equal(c.calls.length,1);assert.equal(c.calls[0].url,'https://formspree.io/f/abc123');
  const {method,headers,body}=c.calls[0].options,sent=JSON.parse(body);
  assert.equal(method,'POST');assert.equal(headers.Accept,'application/json');
  assert.equal(sent.email,filled.email);assert.equal(sent.name,filled.name);assert.equal(sent.message,filled.message);assert.match(sent._subject,/^Hello & more/);
  assert.equal(c.ctx.location.href,'');assert.equal(c.status(),site.en.sent);assert.ok(c.form.wasReset);assert.equal(c.button.disabled,false);
});
test('when sending fails the text is kept and email is offered instead',async()=>{
  for(const reply of [{ok:false,status:429},new Error('offline')]){
    const c=openContact({formId:'abc123',reply});await c.submit();
    assert.ok(c.status().includes(site.en.failed));assert.match(c.status(),/href="mailto:hananavisionltd@gmail\.com\?subject=/);
    assert.equal(c.form.wasReset,false);assert.equal(c.button.disabled,false);
  }
});
test('spam and incomplete messages are not sent',async()=>{
  for(const fields of [{...filled,website:'spam'},{...filled,email:''}]){const c=openContact({formId:'abc123',fields,reply:{ok:true}});await c.submit();assert.equal(c.calls.length,0)}
});
test('the form tells visitors how their message travels, in every language',()=>{
  for(const locale of LOCALES){
    const direct=openContact({formId:'abc123',locale}).html,email=openContact({locale}).html;
    assert.ok(direct.includes(site[locale].directNote)&&!direct.includes(site[locale].formNote),locale);
    assert.match(site[locale].directNote||'',/Formspree/,locale);
    assert.ok(email.includes(site[locale].formNote)&&!email.includes('Formspree'),locale);
  }
});
test('the security policy lets the form reach Formspree only',()=>{
  assert.match(read(build(),'fr/contact/index.html'),/connect-src 'self' https:\/\/formspree\.io;/);
});
