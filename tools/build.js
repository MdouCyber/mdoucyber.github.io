// Writes the complete static site.
//   node tools/build.js <folder> [https://site-address]
//   node tools/build.js .          refreshes the committed pages after editing app.js or index.html
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const ROOT=path.join(__dirname,'..');
const LOCALES=['fr','en','ar'];
const ASSETS=['styles.css','settings.js','theme.js','fonts','favicon.png','images','.nojekyll'];
const fail=message=>{console.error(message);process.exit(1)};
const read=file=>fs.readFileSync(path.join(ROOT,file),'utf8').replace(/\r\n/g,'\n');

function siteAddress(value){
  let url;
  try{url=new URL(value)}catch{fail(`Not a valid site address: ${value}`)}
  if(!/^https?:$/.test(url.protocol)||url.pathname!=='/'||url.search||url.hash)
    fail(`Site address must be a bare https address with no folder: ${value}\nFor GitHub Pages, name the repository <username>.github.io or use a custom domain.`);
  return `https://${url.host}`;
}

const out=process.argv[2]?path.resolve(process.argv[2]):fail('Usage: node tools/build.js <folder> [https://site-address]');
const script=read('app.js');
const current=script.match(/^const SITE_URL='([^']+)';/m)[1];
const address=siteAddress(process.argv[3]||current);
const withAddress=text=>text.replaceAll(current,address);
const template=read('index.html');
const settings=read('settings.js');

function write(file,text){
  const target=path.join(out,file);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,withAddress(text));
}
const route=(locale,page)=>`/${locale}/${page==='home'?'':`${page}/`}`;
const attr=text=>text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
function swap(html,pattern,replacement){
  if(!pattern.test(html))fail(`index.html no longer contains ${pattern}`);
  return html.replace(pattern,(...m)=>replacement(...m));
}

// Runs the real app.js for one address and collects what it would draw.
function render(pathname){
  const elements={};
  const element=()=>({attributes:{},dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this.attributes[k]=v}});
  const get=key=>elements[key]??=element();
  const document={documentElement:element(),body:element(),querySelector:get,querySelectorAll:()=>[],getElementById:id=>/form$/.test(id)?null:get(`#${id}`),addEventListener(){}};
  const {paths,site}=vm.runInNewContext(`${settings}\n${script}\n;({paths,site})`,{document,location:{pathname,search:'',hash:''},window:{addEventListener(){}},localStorage:{getItem(){return null}}});
  return {document,get,paths,site};
}
const PAGES=[...render('/fr/').paths];

function page(locale,name){
  const url=route(locale,name);
  const {document,get,site}=render(url);
  const set=(html,pattern,value)=>swap(html,pattern,(all,before,after)=>before+value+after);
  let html=template;
  html=swap(html,/<html lang="fr" dir="ltr">/,()=>`<html lang="${document.documentElement.lang}" dir="${document.documentElement.dir}">`);
  html=swap(html,/<body>/,()=>`<body dir="${document.body.dir}">`);
  html=set(html,/(<title>)[^<]*(<\/title>)/,attr(document.title));
  for(const name of ['name="description"','property="og:title"','property="og:description"','property="og:url"'])
    html=set(html,new RegExp(`(<meta ${name} content=")[^"]*(")`),attr(get(`meta[${name}]`).content));
  html=set(html,/(<link rel="canonical" href=")[^"]*(")/,current+url);
  for(const code of [...LOCALES,'x-default'])
    html=set(html,new RegExp(`(hreflang="${code}" href=")[^"]*(")`),current+route(code==='x-default'?'fr':code,name));
  html=set(html,/(<a class="skip-link"[^>]*>)[^<]*(<)/,get('.skip-link').textContent);
  html=set(html,/(<span class="brand-tag">)(<\/span>)/,get('.brand-tag').textContent);
  if(name.startsWith('formations/')){
    const course=site[locale].courses[name.slice(11)];
    const data={'@context':'https://schema.org','@type':'Course',name:course.name,description:course.text,inLanguage:locale,url:current+url,provider:{'@type':'Organization',name:'HANANA VISION',url:current}};
    html=swap(html,/\n    <script src="\/theme.js">/,all=>`\n    <script type="application/ld+json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>${all}`);
  }
  const brand=get('.site-header .brand').attributes;
  html=swap(html,/<a class="brand" href="[^"]*" aria-label="[^"]*">/,()=>`<a class="brand" href="${brand.href}" aria-label="${attr(brand['aria-label'])}">`);
  html=set(html,/(class="icon-button menu-toggle" type="button" aria-label=")[^"]*(")/,attr(get('.menu-toggle').attributes['aria-label']));
  html=set(html,/(class="main-nav" id="site-menu" aria-label=")[^"]*(")/,attr(get('.main-nav').attributes['aria-label']));
  html=set(html,/(<div class="language-switch">)(<\/div>)/,get('.language-switch').innerHTML);
  html=set(html,/(class="theme-toggle" type="button" aria-label=")[^"]*(")/,attr(get('.theme-toggle').attributes['aria-label']));
  html=set(html,/(class="icon-button menu-close" type="button" aria-label=")[^"]*(")/,attr(get('.menu-close').attributes['aria-label']));
  html=set(html,/(id="nav-links">)(<\/div>)/,get('#nav-links').innerHTML);
  html=set(html,/(<main[^>]*>)[\s\S]*(<\/main>)/,get('#main').innerHTML);
  html=swap(html,/<footer id="footer"><\/footer>/,()=>`<footer id="footer" class="site-footer">${get('#footer').innerHTML}</footer>`);
  return html;
}

const NOT_FOUND=`<section class="page-head"><h1>404</h1><p lang="fr">Cette page n’existe pas. <a class="card-link" href="/fr/">Retour à l’accueil</a></p><p lang="en">This page does not exist. <a class="card-link" href="/en/">Back to home</a></p><p lang="ar" dir="rtl">هذه الصفحة غير موجودة. <a class="card-link" href="/ar/">العودة إلى الرئيسية</a></p></section>`;
function notFound(){
  let html=swap(template,/<title>[^<]*/,()=>'<meta name="robots" content="noindex" />\n    <title>404 | HANANA VISION');
  html=html.replace(/\n    <link rel="(?:canonical|alternate)"[^>]*>/g,'');
  html=swap(html,/\n      <nav class="main-nav"[\s\S]*?<\/nav>/,()=>'');
  html=swap(html,/<button class="icon-button menu-toggle"[\s\S]*?<\/button>/,()=>'');
  html=swap(html,/\n      <div class="nav-backdrop" hidden><\/div>/,()=>'');
  html=swap(html,/(class="theme-toggle" type="button" aria-label=")[^"]*/,(all,start)=>`${start}Mode sombre / Dark mode / الوضع الداكن`);
  html=swap(html,/(<main[^>]*>)[\s\S]*(<\/main>)/,(all,open,close)=>open+NOT_FOUND+close);
  html=swap(html,/\n    <footer id="footer"><\/footer>/,()=>'');
  return swap(html,/\n    <script src="\/settings.js" defer><\/script>\n    <script src="\/app.js" defer><\/script>/,()=>'');
}

const links=name=>LOCALES.map(code=>`<xhtml:link rel="alternate" hreflang="${code}" href="${current}${route(code,name)}"/>`).join('');
const sitemap=`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${PAGES.flatMap(name=>LOCALES.map(locale=>`  <url><loc>${current}${route(locale,name)}</loc>${links(name)}</url>`)).join('\n')}
</urlset>
`;

for(const locale of LOCALES)for(const name of PAGES)write(`${route(locale,name).slice(1)}index.html`,page(locale,name));
write('index.html',template);
write('404.html',notFound());
write('app.js',script);
write('sitemap.xml',sitemap);
write('robots.txt',`User-agent: *\nAllow: /\nSitemap: ${current}/sitemap.xml\n`);
if(out!==ROOT)for(const file of ASSETS)fs.cpSync(path.join(ROOT,file),path.join(out,file),{recursive:true});
console.log(`Built ${LOCALES.length*PAGES.length} pages for ${address} in ${out}`);
