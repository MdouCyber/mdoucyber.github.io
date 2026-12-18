// Applies the colour theme before the page is drawn, then runs the theme button.
// Order of preference: the visitor's saved choice, then the device's light/dark setting.
(function(){
  var KEY='hv-theme',root=document.documentElement;
  var media=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;
  function saved(){try{var v=localStorage.getItem(KEY);return v==='dark'||v==='light'?v:null}catch(e){return null}}
  function save(v){try{localStorage.setItem(KEY,v)}catch(e){}}
  function preferred(){return saved()||(media&&media.matches?'dark':'light')}
  function show(){
    var dark=root.dataset.theme==='dark',button=document.querySelector('.theme-toggle'),meta=document.querySelector('meta[name="theme-color"]');
    if(button)button.setAttribute('aria-pressed',String(dark));
    if(meta)meta.content=dark?'#0b1120':'#f7f8fb';
  }
  function apply(theme){root.dataset.theme=theme;show()}
  apply(preferred());
  if(media&&media.addEventListener)media.addEventListener('change',function(){if(!saved())apply(preferred())});
  document.addEventListener('DOMContentLoaded',show);
  document.addEventListener('click',function(e){
    if(!e.target.closest||!e.target.closest('.theme-toggle'))return;
    var next=root.dataset.theme==='dark'?'light':'dark';save(next);apply(next);
  });
})();
