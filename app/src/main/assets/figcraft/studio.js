(()=>{
'use strict';
const icons={
 menu:'M4 4h7v7H4z M14 4h6v7h-6z M4 14h7v6H4z M14 14h6v6h-6z',
 frame:'M7 3v18M17 3v18M3 7h18M3 17h18',
 undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
 redo:'M15 5l6 6-6 6M21 11H10q-7 0-7 8',
 fit:'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M8 8h8v8H8z',
 play:'M6 3 20 12 6 21Z',close:'M6 6l12 12M18 6 6 18',
 export:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>';
const make=(tag,id,parent=document.body,txt='')=>{
 const el=document.createElement(tag);if(id)el.id=id;el.textContent=txt;parent.append(el);return el;
};
const run=(k,a={})=>window.figcraft.execute(k,a);
let bar,sheet,msg,timer,design,proto;
function toast(s){clearTimeout(timer);msg.textContent=s;msg.hidden=false;timer=setTimeout(()=>msg.hidden=true,3700)}
function btn(parent,title,html,fn,cls=''){
 const b=make('button','',parent);b.innerHTML=html;b.title=title;b.setAttribute('aria-label',title);b.className=cls;
 b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){if(sheet.open)make('p','',sheet,String(e.message||e));else toast(String(e.message||e))}finally{b.disabled=false}};
 return b;
}
function panel(title){
 sheet.replaceChildren();const h=make('header','',sheet);make('b','',h,title);
 btn(h,'Close',icon('close'),()=>sheet.close());if(!sheet.open)sheet.showModal();
}
function select(label,items){
 const el=make('select','',make('label','',sheet,label));
 for(const [value,name] of items)el.add(new Option(name,value));return el;
}
const action=(text,fn,cls='wide')=>btn(sheet,text,text,fn,cls);
const note=t=>make('p','',sheet,t);
async function state(){
 const doc=await figcraft.docInspect(),page=doc.pages.find(p=>p.id===doc.currentPage);
 const nodes=[],frames=[],owner=new Map();
 function scan(n,f){
  if(n.type==='FRAME'&&!f){frames.push(n);f=n}
  nodes.push(n);owner.set(n.id,f);(n.children||[]).forEach(c=>scan(c,f));
 }
 (page.children||[]).forEach(n=>scan(n,null));
 const selected=nodes.filter(n=>doc.selection.includes(n.id));
 return {doc,page,frames,selected,owner};
}
function highlight(isProto){design.classList.toggle('active',!isProto);proto.classList.toggle('active',isProto)}
async function setMode(isProto){await run(isProto?'view.prototype':'view.design');highlight(isProto)}
async function frame(){
 const {page,frames}=await state();panel('New frame');
 const size=select('Preset',[['390,844','Phone · 390 × 844'],['360,800','Android · 360 × 800'],['768,1024','Tablet · 768 × 1024'],['1440,1024','Desktop · 1440 × 1024']]);
 const name=make('input','',make('label','',sheet,'Frame name'));name.value='Screen '+(frames.length+1);
 action('Create frame',async()=>{
  const [width,height]=size.value.split(',').map(Number);
  const x=(page.children||[]).reduce((r,n)=>Math.max(r,n.absoluteBounds.x+n.absoluteBounds.width+80),0);
  await setMode(false);await run('node.create',{type:'frame',name:name.value.trim()||'Frame',width,height,x,y:0});
  sheet.close();await run('view.zoomSelection');
 },'primary');
}
async function interaction(){
 await setMode(true);
 const {frames,selected,owner}=await state();panel('Prototype');
 const n=selected[0],source=n&&owner.get(n.id);
 if(frames.length<2||selected.length!==1||!source){
  note('Create two frames, then select a button inside one frame or the frame itself. Tap Prototype again.');

  action('New frame',frame);action('Return to canvas',()=>sheet.close(),'primary');return;
 }
 note(source.name+'  /  '+n.name);
 const list=n.interactions||[],index=list.findIndex(i=>i.trigger.type==='onClick'),old=list[index];
 if(old&&(old.actions.length!==1||!['navigate','back'].includes(old.actions[0].type)||!['instant','dissolve','smartAnimate'].includes(old.transition?.type||'instant'))){
  note('This layer already has a custom click interaction. Edit it in the Prototype inspector to preserve its settings.');return;
 }
 note('On click / Tap');
 const dest=select('Navigate to',[...frames.filter(f=>f!==source).map(f=>[f.id,f.name+' · #'+f.id]),['back','Back']]);
 const motion=select('Transition',[['instant','Instant'],['dissolve','Dissolve'],['smartAnimate','Smart animate']]);
 if(old){dest.value=old.actions[0].dest??'back';motion.value=old.transition?.type||'instant'}
 action(old?'Update interaction':'Add interaction',async()=>{
  if(!dest.value)throw Error('Choose a destination');
  const a={id:n.id,actions:[dest.value==='back'?{type:'back'}:{type:'navigate',dest:+dest.value}],transition:{type:motion.value}};
  if(old)a.index=index;else a.trigger={type:'onClick'};
  await run(old?'proto.interaction.set':'proto.interaction.add',a);
  sheet.close();toast('Interaction saved · '+dest.selectedOptions[0].text);
 },'primary');
 if(old)action('Remove interaction',async()=>{await run('proto.interaction.remove',{id:n.id,index});sheet.close();toast('Interaction removed')});
 note('Use Present to test this interaction.');
}
async function present(){
 const {frames,selected,owner}=await state();
 if(!frames.length)return frame();
 const f=owner.get(selected[0]?.id);await run('proto.present',f?{start:f.id}:{});
}
function save(name,data){
 if(!data)throw Error('No export data');
 name=name.replace(/[\\/:*?"<>|\x00-\x1F]/g,'_');
 if(window.PocketFiles){
  if(data.length>44739240)throw Error('File exceeds 32 MB. Choose a smaller scale or a single frame.');
  PocketFiles.save(name,data);return;
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
async function exportsPanel(){
 const {doc,page,frames,selected}=await state();panel('Export');
 const formats=select('Format',[['png','PNG'],['jpg','JPG'],['svg','SVG'],['pdf','PDF'],['webp','WebP'],['pages','PDF · All frames'],['html','HTML · Interactive prototype'],['figcraft','FigCraft · Editable project'],['fig','FIG · Experimental']]);
 const scope=select('Export from',[...(selected.length?[['selection','Selection · '+selected.length]]:[]),['page','Page · '+page.name],...frames.map(f=>[f.id,f.name+' · #'+f.id])]);
 const scale=select('Scale',[1,2,3,4].map(x=>[x,x+'×']));
 const hint=note('');
 const go=action('Export',async()=>{
  const fmt=formats.value,target=scope.value,ids=target==='selection'?doc.selection:target==='page'?(page.children||[]).map(n=>n.id):[+target];
  const whole=scope.parentNode.hidden,ext=fmt==='pages'?'pdf':fmt;
  const name=whole?doc.name:target==='selection'?(selected.length===1?selected[0].name:'Selection'):target==='page'?page.name:frames.find(n=>n.id===+target).name;
  if(!whole&&!ids.length)throw Error('Add a layer first');
  const options={format:fmt};if(!whole)options.ids=ids;
  if(!scale.parentNode.hidden)options.scale=+scale.value;
  const result=fmt==='html'?await run('file.exportPrototypeHtml'):fmt==='pages'?await run('file.exportFramesPdf'):fmt==='figcraft'?await run('file.saveAs',{data:true}):await run('file.export',options);
  if(result.warnings?.length&&!confirm(result.warnings.slice(0,5).join('\n')+'\nContinue export?'))return;
  save(result.name||name+(options.scale>1?'@'+options.scale+'x':'')+'.'+ext,result.data);sheet.close();
 },'primary');
 formats.onchange=()=>{
  const f=formats.value;scope.parentNode.hidden=['fig','figcraft','html','pages'].includes(f);scale.parentNode.hidden=!['png','jpg','webp'].includes(f);
  hint.textContent=({fig:'Experimental. Some layers and interactions may be lost. Keep a FigCraft copy.',html:'Offline playback for this page. Smart animate becomes a dissolve. Some interactions are unsupported.',pages:'One PDF page per frame on this page.',figcraft:'Save this format to continue editing your project.'})[f]||'';
  go.textContent='Export '+(f==='pages'?'PDF':f.toUpperCase());
 };formats.onchange();
}
async function openProject(file){
 if(!file||file.size>33554432)throw Error('Select a project up to 32 MB.');
 const data=await new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onerror=()=>reject(Error('Cannot read project'));
  reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(file);
 });
 const result=await run('file.open',{name:file.name,data});
 sheet.close();await run('view.zoomFit');
 if(result.warnings?.length)alert(result.warnings.slice(0,4).join('\n'));
}
Object.assign(icons,{
 trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
 photo:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 type:'M4 7V4h16v3M12 4v16M8 20h8'
});
let removeLabel,lastIds='',updateTimer;
function schedule(ms=110){
 clearTimeout(updateTimer);
 updateTimer=setTimeout(async()=>{
  try{
   const ui=await figcraft.uiInspect();
   highlight(ui.rightTab==='Prototype');
   if(ui.presenting||ui.home===true){removeLabel.hidden=true;return}
   const {selected,doc}=await state();
   lastIds=doc.id+':'+doc.currentPage+':'+doc.selection.join(',');


   removeLabel.hidden=!selected.length||selected.some(n=>n.locked);
  }catch{removeLabel.hidden=true}
 },ms);
}
async function removeSelection(){
 const {doc,selected}=await state();
 if(!selected.length||lastIds!==doc.id+':'+doc.currentPage+':'+doc.selection.join(',')){
  schedule();return;
 }
 if(selected.some(n=>n.locked)){toast('Unlock the layer first');return}
 const result=await run('edit.delete',{ids:doc.selection});
 const afterDelete=!!(result.deleted?.length||result.hidden?.length);
 if(afterDelete)removeLabel.hidden=true;
 schedule(0);
}
async function placement(){
 const {selected,owner}=await state();
 const frame=selected.length===1?owner.get(selected[0].id):null;
 if(frame)return {parent:frame.id,cx:frame.width/2,cy:frame.height/2,w:frame.width,h:frame.height,bg:frame.fills?.[0]?.color};
 const v=await run('view.get');
 return {cx:v.cx,cy:v.cy,w:v.vw/v.zoom,h:v.vh/v.zoom,bg:'#ffffff'};
}
async function putPhoto(file){
 if(!file)return;
 if(file.size>33554432)throw Error('Choose an image smaller than 32 MB.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const a=await placement(),c=document.createElement('canvas');
  const r=Math.min(1,2048/Math.max(image.naturalWidth,image.naturalHeight));
  c.width=Math.max(1,Math.round(image.naturalWidth*r));c.height=Math.max(1,Math.round(image.naturalHeight*r));
  c.getContext('2d').drawImage(image,0,0,c.width,c.height);
  const s=Math.min(1,.8*a.w/c.width,.8*a.h/c.height);
  const width=Math.max(1,Math.round(c.width*s)),height=Math.max(1,Math.round(c.height*s));
  const data=c.toDataURL(file.type==='image/jpeg'?'image/jpeg':'image/png',.93).split(',')[1];
  await run('image.place',{data,name:file.name,parent:a.parent,x:a.cx-width/2,y:a.cy-height/2,width,height,mode:'fit'});
  if(a.parent)await run('view.zoomSelection');
  schedule();
 }finally{URL.revokeObjectURL(url)}
}
function photo(){
 sheet.close();const input=make('input','',document.body);
 input.type='file';input.accept='image/*';input.hidden=true;
 input.onchange=async()=>{try{await putPhoto(input.files[0])}catch(e){toast('Could not insert the image. Try PNG or JPG.')}finally{input.remove()}};
 input.oncancel=()=>input.remove();input.click();
}
async function textBox(edit=false){
 const {selected}=await state(),n=edit?selected[0]:null;
 if(edit&&n?.type!=='TEXT')return;
 const a=await placement();
 panel(edit?'Edit text':'Add text');
 const input=make('textarea','',sheet);input.dir='auto';input.placeholder='Type here…';input.value=n?.characters||'';
 const size=make('input','',make('label','',sheet,'Font size'));size.type='number';size.value=n?.fontSize||24;size.min=1;size.max=1000;
 const color=make('input','',make('label','',sheet,'Text color'));
 const rgb=(a.bg||'#ffffff').slice(1,7).match(/../g)?.map(x=>parseInt(x,16))||[255,255,255];
 color.type='color';color.value=n?.fills?.[0]?.color?.slice(0,7)||((rgb[0]*.3+rgb[1]*.6+rgb[2]*.1)<133?'#ffffff':'#182238');
 const oldColor=color.value;
 action(edit?'Apply':'Add text',async()=>{
  if(!input.value.trim()||!size.checkValidity()||!size.value){note('Enter text and a valid size.');return}
  const fontSize=+size.value;
  if(edit){
   const props={id:n.id,characters:input.value,fontSize};
   if(color.value!==oldColor)props.fill=color.value;
   if(n.width<3||n.height<3)props.textAutoResize='widthAndHeight';
   await run('node.set',props);
  }else{
   const width=Math.max(20,Math.round(a.w*.8));
   await run('node.create',{type:'text',parent:a.parent,text:input.value,x:a.cx-width/2,y:Math.max(a.parent?0:-Infinity,a.cy-fontSize*.6),width,
    props:{fontFamily:'Inter',fontSize,fill:color.value,textAlign:/^[\s\u0600-\u06ff]*[\u0600-\u06ff]/.test(input.value)?'right':'left',textAutoResize:'height'}});
  }
  sheet.close();schedule();
 },'primary');
 input.focus();
}
function controls(){
 for(const event of ['pointerup','keyup','touchend'])window.addEventListener(event,()=>schedule(),true);
 sheet.addEventListener('close',()=>schedule());
 schedule();
}

const shapes={
 Home:'M2 10L12 2L22 10V22H15V14H9V22H2Z',
 User:'M7 7A5 5 0 1 0 17 7A5 5 0 1 0 7 7Z M2 22C2 10 22 10 22 22Z',
 Search:'M16 14L22 20L20 22L14 16A8 8 0 1 1 16 14Z M15 10A5 5 0 1 0 5 10A5 5 0 1 0 15 10Z',
 Heart:'M12 22L3 13C-4 5 6 -1 12 6C18 -1 28 5 21 13Z',
 Star:'M12 1L15 8L23 9L17 15L19 23L12 19L5 23L7 15L1 9L9 8Z',
 Menu:'M2 4H22V7H2Z M2 11H22V14H2Z M2 18H22V21H2Z',
 Plus:'M10 2H14V10H22V14H14V22H10V14H2V10H10Z',
 Check:'M2 13L5 10L10 15L20 4L23 7L10 21Z',
 Close:'M3 6L6 3L12 9L18 3L21 6L15 12L21 18L18 21L12 15L6 21L3 18L9 12Z',
 Back:'M11 2L14 5L9 10H22V14H9L14 19L11 22L1 12Z',
 Next:'M13 2L23 12L13 22L10 19L15 14H2V10H15L10 5Z',
 Play:'M4 2L22 12L4 22Z',
 Pause:'M4 2H10V22H4Z M14 2H20V22H14Z',
 Chat:'M2 2H22V18H10L3 23V18H2Z',
 Save:'M5 2H19V22L12 17L5 22Z',
 Send:'M1 2L23 12L1 22L4 14L17 12L4 10Z',
 Bell:'M2 18L5 14V10Q5 4 10 4V2H14V4Q19 4 19 10V14L22 18Z M9 20H15Q12 26 9 20Z',
 Download:'M10 1H14V10H19L12 17L5 10H10Z M2 19H22V22H2Z',
 Edit:'M2 22L3 16L15 4L20 9L8 21Z M17 2L19 0L24 5L22 7Z',
 Trash:'M3 4H9V2H15V4H21V7H3Z M5 9H19L18 22H6Z',
 Folder:'M1 4H10L13 7H23V21H1Z',
 Flag:'M3 2H13L15 5H22V16H14L12 13H6V22H3Z',
 Grid:'M2 2H11V11H2Z M13 2H22V11H13Z M2 13H11V22H2Z M13 13H22V22H13Z',
 Bolt:'M14 1L3 14H10L8 23L21 9H13Z'
};
function library(){
 panel('Icons');
 const color=make('input','',make('label','',sheet,'Icon color'));color.type='color';color.value='#27354e';
 const size=select('Size',[16,24,32,48,64,96].map(n=>[n,n+' px']));size.value='32';
 const grid=make('div','',sheet);grid.className='library';
 for(const [name,path] of Object.entries(shapes)){
  btn(grid,name,'<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="'+path+'"/></svg>'+name,async()=>{
   const a=await placement(),s=+size.value;
   const box=grid.querySelector('button[title="'+name+'"] path').getBBox();
   const ratio=s/Math.max(box.width,box.height),width=box.width*ratio,height=box.height*ratio;
   await run('node.create',{type:'vector',name,path,parent:a.parent,width,height,x:a.cx-width/2-box.x,y:a.cy-height/2-box.y,props:{fill:color.value}});
   sheet.close();schedule();
  });
 }
 action('Import SVG',()=>{
  const input=make('input','',document.body);input.type='file';input.accept='image/svg+xml,.svg';input.hidden=true;
  input.oncancel=()=>input.remove();
  input.onchange=async()=>{
   try{
    const file=input.files[0];if(!file)return;
    if(file.size>4194304||!file.name.toLowerCase().endsWith('.svg'))throw Error('Choose an SVG up to 4 MB.');
    const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Unable to read SVG'));reader.readAsDataURL(file)});
    const v=await run('view.get');
    await run('file.import',{name:file.name,data,x:v.cx,y:v.cy,center:true});
    sheet.close();await run('view.zoomSelection');schedule();
   }catch(e){note(String(e.message||e))}finally{input.remove()}
  };
  input.click();
 });
}
async function menu(){
 panel('UCAS Figma');
 action('Icons',library);
 const edit=action('Edit text',()=>textBox(true));edit.hidden=true;
 state().then(({selected})=>{edit.hidden=selected.length!==1||selected[0].type!=='TEXT'}).catch(()=>{});

 action('Place image',photo);action('Add text',()=>textBox());
 action('Try demo · Screen links',async()=>{
  const r=await fetch('./Screen-links.figcraft');
  await openProject(new File([await r.blob()],'Screen links.figcraft'));
 });
 action('Open project',()=>{
  const file=document.createElement('input');file.type='file';
  file.onchange=()=>{if(file.files.length)openProject(file.files[0]).catch(e=>alert(String(e)))};
  file.click();
 });
 action('Save project · FigCraft',async()=>{
  const result=await run('file.saveAs',{data:true});
  save(result.name||'Project.figcraft',result.data);sheet.close();
 });
 if(window.PocketFiles?.options)action('Editor options',()=>{sheet.close();PocketFiles.options()});

 for(const [title,cmd] of [['Undo','edit.undo'],['Redo','edit.redo'],['Zoom to fit','view.zoomFit'],['Zoom to selection','view.zoomSelection'],['Layers','view.layers'],['Assets','view.assets']])action(title,async()=>{sheet.close();await run(cmd)});
 action('New frame',frame);action('Export',exportsPanel);
}
function start(){
 bar=make('nav','studio');sheet=make('dialog','sheet');msg=make('div','msg');msg.hidden=true;msg.role='status';
 sheet.onclick=e=>{if(e.target===sheet&& !sheet.matches(':hover'))sheet.close()};
 btn(bar,'Menu',icon('menu'),menu,'brand');make('strong','',bar,'UCAS Figma');
 design=btn(bar,'Design','Design',()=>setMode(false),'active');proto=btn(bar,'Prototype','Prototype',interaction);
 make('i','',bar);
 btn(bar,'Undo',icon('undo'),async()=>{await run('edit.undo');schedule(0)});btn(bar,'Redo',icon('redo'),()=>run('edit.redo'),'extra');
 btn(bar,'Place image',icon('photo'),photo);
 const slot=make('div','',bar);slot.className='slot';
 removeLabel=btn(slot,'Delete',icon('trash'),removeSelection,'remove');removeLabel.hidden=true;
 btn(bar,'New frame',icon('frame'),frame);btn(bar,'Zoom to fit',icon('fit'),()=>run('view.zoomFit'),'fit');
 btn(bar,'Present',icon('play')+'<span>Present</span>',present);
 btn(bar,'Export',icon('export')+' Export',exportsPanel,'primary');
 document.body.classList.add('ready');dispatchEvent(new Event('resize'));
 controls();
 figcraft.uiInspect().then(()=>{window.studioLoaded();window.PocketFiles?.ready?.()});

}
const wait=setInterval(()=>{if(window.figcraft?.execute){clearInterval(wait);start()}},45);
})();

// Forward native FigCraft downloads, including detached download links, to Android.
if(window.PocketFiles){
 const forward=async a=>{
  const response=await fetch(a.href);
  const blob=await response.blob();
  if(blob.size>33554432){alert('Maximum export size is 32 MB.');return;}
  const reader=new FileReader();
  reader.onload=()=>PocketFiles.save(a.download||'design.figcraft',reader.result.split(',')[1]);
  reader.onerror=()=>alert('Could not read export');
  reader.readAsDataURL(blob);
 };
 const handles=a=>a&&a.hasAttribute('download')&&a.href.startsWith('blob:');
 const click=HTMLAnchorElement.prototype.click;
 HTMLAnchorElement.prototype.click=function(){
  if(handles(this))forward(this).catch(e=>alert(String(e)));
  else click.call(this);
 };
 document.addEventListener('click',e=>{
  const a=e.target.closest?.('a[download]');
  if(handles(a)){e.preventDefault();forward(a).catch(err=>alert(String(err)))}
 },true);
}
