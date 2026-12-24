// Pick a local backend before starting the engine. Never reload a working document.
(()=>{
 const params=new URLSearchParams(location.search);
 const manual=params.get('mode');
 const tried=new Set((params.get('tried')||'').split(',').filter(Boolean));
 const key='studio5.backend';
 let mode,done=false,failed=false,timer;
 const status=document.querySelector('#status');
 const splash=document.querySelector('#splash');
 const modes=['webgl','compact','auto'];
 const read=()=>{try{return localStorage.getItem(key)}catch{return null}};
 const remember=v=>{try{localStorage.setItem(key,v)}catch{}};
 function choose(){
  if(modes.includes(manual))return manual;
  const saved=params.has("reset")?null:read();if(modes.includes(saved))return saved;
  try{
   const gl=document.createElement('canvas').getContext('webgl2',{antialias:false});
   if(!gl)return 'auto';
   const max=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
   gl.getExtension('WEBGL_lose_context')?.loseContext();
   return max<8192?'compact':'webgl';
  }catch{return 'auto'}
 }
 function fail(){
  if(done||failed)return;
  failed=true;clearTimeout(timer);remember('');
  tried.add(mode);
  const next=['compact','auto','webgl'].find(m=>!tried.has(m));
  if(next&&tried.size<3){
   location.replace('index.html?mode='+next+'&tried='+[...tried].join(','));return;
  }
  status.textContent='Could not start the editor. Update Android System WebView or try another mode.';
  document.querySelector('#progress').hidden=true;
  document.querySelector('#recovery').hidden=false;
 }
 document.querySelector('#again').onclick=()=>location.replace('index.html');
 document.querySelector('#settings').onclick=()=>window.PocketFiles?.options?.();
 document.querySelector('#settings').hidden=!window.PocketFiles;
 mode=choose();
 window.studioBackend=mode;
 // The WebAssembly app reads ?webgl once at startup.
 history.replaceState(null,'',location.pathname+'?mode='+mode+(mode==='auto'?'':'&webgl'));
 const watch=new MutationObserver(()=>{
  if(document.getElementById('figcraft_stopped')||document.getElementById('figcraft_loading')?.textContent.includes('failed to start'))fail();
 });
 watch.observe(document.body,{childList:true,subtree:true});
 window.studioLoaded=()=>{
  if(failed||done)return;
  done=true;clearTimeout(timer);watch.disconnect();remember(mode);
  requestAnimationFrame(()=>requestAnimationFrame(()=>splash.remove()));
 };
 timer=setTimeout(fail,12000);
 (async()=>{
  const file=mode==='compact'?'studio-4096.wasm':'figcraft-web-7c2672a1fabf0e32_bg.wasm';
  const response=fetch('./'+file);
  const bindings=await import('./figcraft-web-46858eec654a3805.js');
  const wasm=await bindings.default({module_or_path:await response});
  window.wasmBindings=bindings;
  dispatchEvent(new CustomEvent('TrunkApplicationStarted',{detail:{wasm}}));
 })().catch(fail);
})();
