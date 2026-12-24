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
const settings=fs.readFileSync(path.join(__dirname,'..','settings.js'),'utf8').replace(/\r\n/g,'\n');
const LIVE=vm.runInNewContext(`${settings};SETTINGS`);
const COURSES=Object.keys(LIVE.courses).filter(c=>LIVE.courses[c].published);
const PAGES=['','services/','formations/',...COURSES.map(c=>`formations/${c}/`),'about/','projects/','contact/','legal/'];
const ROUTES=LOCALES.flatMap(l=>PAGES.map(p=>`${l}/${p}`));
const read=(dir,file)=>fs.readFileSync(path.join(dir,file),'utf8').replace(/\r\n/g,'\n');
const app=read(ROOT,'app.js');
// Behaviour tests use blank settings, so real prices or numbers in settings.js never break them.
const BLANK={whatsapp:'',formId:'',social:{facebook:'',linkedin:'',tiktok:''},partners:['CodeXtreme','ChadNova'],courses:Object.fromEntries(['web','social-media','english','mikrotik'].map(c=>[c,{published:true,price:0,duration:{fr:'',en:'',ar:''},sessions:[]}]))};
const withSettings=change=>{const S=structuredClone(BLANK);change(S);return `const SETTINGS=${JSON.stringify(S)};\n${app}`};
const source=withSettings(()=>{});
const pageOf=route=>route.split('/').slice(1).filter(Boolean).join('/')||'home';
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
    const l=route.slice(0,2),d=site[l],page=pageOf(route);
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

test('the sitemap lists exactly the published pages',()=>{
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
  assert.deepEqual(fs.readdirSync(build()).sort(),['.nojekyll','404.html','app.js','ar','en','favicon.png','fonts','fr','images','index.html','robots.txt','settings.js','sitemap.xml','styles.css','theme.js']);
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

// Skipped when publishing: GitHub rebuilds every page itself, so staff can edit settings.js on its own.
test('the committed pages match the current content (run: node tools/build.js .)',{skip:!!process.env.CI},()=>{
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
const withFormId=(src,id)=>src.replace('"formId":""',`"formId":"${id}"`);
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
test('the form id is empty or a plain Formspree id',()=>assert.match(settings,/^  formId: '[a-z0-9]*',/m));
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

// ---- Training catalogue, sign-up, home page ----
function draw(src,pathname){
  const els={};const el=()=>({attrs:{},dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this.attrs[k]=v},addEventListener(){}});
  const get=k=>els[k]??=el();
  vm.runInNewContext(src,{location:{pathname,hash:'',search:'',replace(){}},localStorage:{getItem(){return null}},window:{addEventListener(){},scrollTo(){}},history:{},
    document:{documentElement:el(),body:el(),querySelector:get,querySelectorAll:()=>[],getElementById:id=>/form/.test(id)?null:get('#'+id),addEventListener(){}}});
  return get('#main').innerHTML+get('#footer').innerHTML;
}
test('the settings file is valid',()=>{
  const S=LIVE;
  assert.match(S.whatsapp,/^(\d{8,15})?$/,'whatsapp: digits only, with the country code');
  for(const [k,v] of Object.entries(S.social))assert.match(v,/^(https:\/\/[^\s"<>]+)?$/,`social ${k}`);
  assert.deepEqual(Object.keys(S.courses).sort(),Object.keys(BLANK.courses).sort());
  for(const [id,c] of Object.entries(S.courses)){
    assert.equal(typeof c.published,'boolean',id);
    assert.ok(Number.isInteger(c.price)&&c.price>=0,`${id} price: digits only`);
    assert.deepEqual(Object.keys(c.duration).sort(),['ar','en','fr'],id);
    for(const d of c.sessions){assert.match(d,/^\d{4}-\d\d-\d\d$/,`${id} ${d}`);assert.equal(new Date(d).toISOString().slice(0,10),d,`${id} ${d}`)}
  }
});
test('the home page follows the approved design',()=>{
  for(const l of LOCALES){
    const html=read(build(),`${l}/index.html`);
    const order=['class="hero','class="band','id="services"','id="formations"','id="methode"','id="apropos"','id="contact"'].map(x=>html.indexOf(x));
    assert.ok(order.every((v,i)=>v>0&&(!i||v>order[i-1])),`${l} ${order}`);
    assert.equal((html.match(/class="slide[ "]/g)||[]).length,3);
    assert.equal((html.match(/class="course-card/g)||[]).length,COURSES.length);
    for(const c of COURSES)assert.ok(html.includes(`href="/${l}/formations/${c}/#inscription"`),c);
  }
});
test('no placeholder in brackets reaches visitors',()=>{
  for(const route of ROUTES)assert.doesNotMatch(read(build(),`${route}index.html`).match(/<main[\s\S]*<\/footer>/)[0],/\[[A-ZÉ][^\]]*\]/,route);
});
test('a course page preselects its course and has structured data',()=>{
  for(const l of LOCALES)for(const c of COURSES){
    const html=read(build(),`${l}/formations/${c}/index.html`);
    assert.match(html,new RegExp(`<option value="${c}" selected>`));
    assert.equal((html.match(/ selected>/g)||[]).length,1);
    const data=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
    const course=data.find(x=>x['@type']==='Course');
    assert.equal(course.name,site[l].courses[c].name);assert.equal(course.provider.name,'HANANA VISION');
  }
});
test('price, duration and dates from the settings appear; missing ones say so',()=>{
  const empty=draw(source,'/fr/formations/web/');
  assert.ok(empty.includes(site.fr.priceTbc)&&empty.includes(site.fr.durationTbc));
  const html=draw(withSettings(S=>Object.assign(S.courses.web,{price:50000,duration:{fr:'6 semaines',en:'6 weeks',ar:'٦ أسابيع'},sessions:['2099-02-15','2001-01-01']})),'/fr/formations/web/');
  assert.match(html,/50\s000 FCFA/);assert.ok(html.includes('6 semaines'));assert.ok(html.includes('15 février 2099'));
  assert.ok(!html.includes('2001'),'past sessions are hidden');assert.ok(!html.includes(site.fr.priceTbc));
});
test('an unpublished course disappears from the site',()=>{
  const html=draw(withSettings(S=>{S.courses.english.published=false}),'/fr/');
  assert.ok(!html.includes('/formations/english/'));assert.ok(html.includes('/formations/web/'));
});
test('WhatsApp and social links appear only once their address is known',()=>{
  const none=draw(source,'/fr/');assert.doesNotMatch(none,/wa\.me/);
  const html=draw(withSettings(S=>{S.whatsapp='23500000000';S.social.facebook='https://www.facebook.com/x'}),'/fr/');
  assert.match(html,/href="https:\/\/wa\.me\/23500000000\?text=[^"]+"/);assert.ok(html.includes('https://www.facebook.com/x'));assert.ok(!html.includes('LinkedIn</a>'));
});
const signup={name:'Test Person',phone:'+235 00000000',email:'',course:'web',session:'',message:'',consent:'on',website:''};
function openSignup({formId='',whatsapp='',popup=true,locale='fr',fields=signup,reply,valid=true}={}){
  const els={},calls=[],opened=[];const el=()=>({dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(){},addEventListener(){}});
  const get=k=>els[k]??=el(),button={disabled:false};
  els['#signup-form']={reportValidity:()=>valid,querySelector:()=>button,reset(){this.wasReset=true}};
  const ctx={location:{pathname:`/${locale}/formations/web/`,hash:'',search:'',href:''},localStorage:{getItem(){return null}},window:{addEventListener(){},scrollTo(){},open(url){opened.push(url);return popup?{}:null}},history:{},AbortSignal,
    FormData:class{get(k){return fields[k]??null}},fetch:async(url,options)=>{calls.push(JSON.parse(options.body));if(reply instanceof Error)throw reply;return reply},
    document:{documentElement:el(),body:el(),querySelector:get,querySelectorAll:()=>[],getElementById:id=>['main','footer','nav-links','signup-form','form-status'].includes(id)?get('#'+id):null,addEventListener(){}}};
  vm.runInNewContext(withSettings(S=>Object.assign(S,{formId,whatsapp})),ctx);
  return {ctx,calls,opened,form:els['#signup-form'],button,html:get('#main').innerHTML,status:()=>get('#form-status').textContent||get('#form-status').innerHTML||'',submit:()=>els['#signup-form'].onsubmit({preventDefault(){}})};
}
test('the sign-up form asks for name, phone and consent, with email optional',()=>{
  const {html}=openSignup();
  for(const n of ['name','phone','consent'])assert.match(html,new RegExp(`<input[^>]*name="${n}"[^>]* required`),n);
  assert.doesNotMatch(html.match(/<input[^>]*name="email"[^>]*>/)[0],/required/);
});
test('a sign-up reaches the form service with the course name',async()=>{
  const c=openSignup({formId:'abc123',reply:{ok:true}});await c.submit();
  assert.equal(c.calls.length,1);assert.equal(c.calls[0].course,site.fr.courses.web.name);assert.equal(c.calls[0].phone,signup.phone);
  assert.ok(c.calls[0]._subject.includes(site.fr.courses.web.name));assert.equal('email' in c.calls[0],false,'an empty email is not sent');
  assert.ok(c.status().includes(site.fr.signupSent));assert.ok(c.form.wasReset);
});
test('a failed sign-up keeps the text and offers email; without a service it opens the email app',async()=>{
  const c=openSignup({formId:'abc123',reply:new Error('offline')});await c.submit();
  assert.ok(!c.form.wasReset);assert.match(c.status(),/mailto:hananavisionltd@gmail\.com/);assert.equal(c.button.disabled,false);
  const m=openSignup();await m.submit();assert.match(decodeURIComponent(m.ctx.location.href),/^mailto:.*Développement web[\s\S]*Test Person/);
});
test('spam and incomplete sign-ups are not sent',async()=>{
  for(const o of [{fields:{...signup,website:'x'}},{valid:false}]){const c=openSignup({formId:'abc123',reply:{ok:true},...o});await c.submit();assert.equal(c.calls.length,0)}
});
test('fonts come from the site itself',()=>{
  const html=read(build(),'fr/index.html');assert.doesNotMatch(html+css,/fonts\.(googleapis|gstatic)/);
  for(const [,u] of css.matchAll(/url\("?(\/fonts\/[^")]+)/g))assert.ok(fs.existsSync(path.join(build(),u)),u);
  assert.equal((css.match(/@font-face/g)||[]).length,(css.match(/font-display:swap/g)||[]).length);
});
test('all motion is opt-in for people who accept it',()=>{
  const at=css.indexOf('/* Motion */');assert.ok(at>0);
  assert.doesNotMatch(css.slice(0,at),/animation:/);assert.match(css.slice(at),/^\/\* Motion \*\/\n@media\(prefers-reduced-motion:no-preference\)/);
});
test('with a WhatsApp number the sign-up opens a chat with the details filled in',async()=>{
  for(const locale of LOCALES)for(const popup of [true,false]){
    const c=openSignup({whatsapp:'23500000000',locale,popup,fields:{...signup,message:'Soir & week-end ?'}});await c.submit();
    assert.equal(c.opened.length,1);const url=new URL(c.opened[0]);
    assert.equal(url.origin+url.pathname,'https://wa.me/23500000000');
    const text=url.searchParams.get('text');
    for(const part of [site[locale].courses.web.name,'Test Person','+235 00000000','Soir & week-end ?'])assert.ok(text.includes(part),`${locale} ${part}`);
    assert.ok(c.html.includes(site[locale].waNote)&&!c.html.includes(site[locale].formNote),locale);
    assert.ok(c.status().includes(c.opened[0].replaceAll('&','&amp;'))||c.status().includes(c.opened[0]),'a link to open the chat again');
    assert.match(c.status(),/mailto:hananavisionltd@gmail\.com/);
    assert.equal(c.ctx.location.href,'');assert.ok(!c.form.wasReset,'the text is kept until the visitor has sent it');
  }
});
test('a form service takes priority over WhatsApp, and invalid sign-ups open nothing',async()=>{
  const c=openSignup({whatsapp:'23500000000',formId:'abc123',reply:{ok:true}});await c.submit();assert.equal(c.calls.length,1);assert.equal(c.opened.length,0);
  for(const o of [{valid:false},{fields:{...signup,website:'x'}}]){const x=openSignup({whatsapp:'23500000000',...o});await x.submit();assert.equal(x.opened.length,0)}
});
