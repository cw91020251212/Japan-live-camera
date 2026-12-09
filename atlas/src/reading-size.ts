import {getReadingSize, saveReadingSize, normalizeReadingSize, memoryEnabled, type ReadingSize} from './memory';

export function applyReadingSize(size:ReadingSize):void {
  document.documentElement.dataset.readingSize=size;
  window.dispatchEvent(new CustomEvent('atlas-reading-change',{detail:{size}}));
}

/** Always available, even when recording is disabled or storage is blocked. */
export function bindReadingSize(trigger:HTMLButtonElement):void {
  applyReadingSize(getReadingSize());
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-controls','reading-options');
  const dialog=document.createElement('dialog');
  dialog.id='reading-options'; dialog.className='reading-dialog';
  dialog.setAttribute('aria-labelledby','reading-title');
  dialog.innerHTML=`<div class="reading-inner"><header><h2 id="reading-title">字體大小</h2><button type="button" class="reading-close" aria-label="關閉字體設定">關閉</button></header><fieldset><legend>選擇字體大小，即時套用</legend><label><input type="radio" name="atlas-reading-size" value="small"><span>細</span></label><label><input type="radio" name="atlas-reading-size" value="large"><span>中</span></label><label><input type="radio" name="atlas-reading-size" value="xl"><span>大</span></label></fieldset><div class="reading-example"><span>試讀 · 預設為「中」</span><p>去北海道，看札幌街頭。</p></div><button class="reading-done" type="button">完成</button><p role="status" class="reading-feedback"></p></div>`;
  document.body.append(dialog);
  const options=Array.from(dialog.querySelectorAll<HTMLInputElement>('input[type=radio]'));
  const feedback=dialog.querySelector<HTMLElement>('.reading-feedback')!;
  function sync(){options.forEach(x=>{x.checked=x.value===normalizeReadingSize(document.documentElement.dataset.readingSize);});}
  function fromStore(){applyReadingSize(getReadingSize());sync();}
  sync();
  for(const opt of options){opt.addEventListener('change',()=>{
    if(!opt.checked)return;const size:ReadingSize=normalizeReadingSize(opt.value);
    applyReadingSize(size);const saved=saveReadingSize(size);sync();
    feedback.textContent=saved?'已套用並記住。':memoryEnabled()?'已套用到本頁；此瀏覽器無法保存設定。':'已套用到本頁；本機紀錄已關閉。';
  });}
  trigger.addEventListener('click',()=>{sync();feedback.textContent='';dialog.showModal();options.find(x=>x.checked)?.focus();});
  const close=()=>dialog.close();
  dialog.querySelector('.reading-done')!.addEventListener('click',close);
  dialog.querySelector('.reading-close')!.addEventListener('click',close);
  dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
  dialog.addEventListener('close',()=>trigger.focus());
  // Explicitly turning recording off removes stored preferences, not the current zoom.
  window.addEventListener('atlas-memory-change',e=>{if((e as CustomEvent).detail?.enabled===true)saveReadingSize(normalizeReadingSize(document.documentElement.dataset.readingSize));});
  window.addEventListener('storage',e=>{if(memoryEnabled()&&(e.key===null || e.key==='machi-atlas.preferences.v1')&&getReadingSize()!==document.documentElement.dataset.readingSize)fromStore();});
  window.addEventListener('pageshow',e=>{if(e.persisted&&memoryEnabled())fromStore();});
}
