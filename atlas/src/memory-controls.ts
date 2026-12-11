import {clearMemory,memoryEnabled,setMemoryEnabled} from './memory';
export function bindMemoryControls(dialog:HTMLDialogElement):void {
  let disclosure=dialog.querySelector<HTMLDetailsElement>('.guide-memory');
  if(!disclosure){
    disclosure=document.createElement('details');disclosure.className='guide-memory';
    disclosure.innerHTML='<summary>這部裝置的紀錄</summary>';
    (dialog.querySelector('.guide-wrap')??dialog).append(disclosure);
  }
  const panel=document.createElement('section');panel.className='memory-controls';
  panel.setAttribute('aria-label','本機紀錄設定');
  panel.innerHTML=`<label><input type="checkbox" aria-describedby="memory-note"> 記住我的偏好</label><p id="memory-note">只保存於這個瀏覽器：字級、相簿與播放偏好、上次鏡頭和篩選，以及地方、山峰和遺產的已看進度。</p><button type="button" class="clear-open" aria-expanded="false" aria-controls="memory-clear-prompt">清除全部紀錄</button><div class="clear-prompt" id="memory-clear-prompt" hidden><p class="clear-message"></p><div class="clear-choice"><button type="button" class="clear-cancel">保留紀錄</button><button type="button" class="clear-confirm">清除並返回首頁</button></div></div><p role="status" class="memory-status"></p>`;
  disclosure.append(panel);
  const checkbox=panel.querySelector('input')!,status=panel.querySelector<HTMLElement>('.memory-status')!;
  const open=panel.querySelector<HTMLButtonElement>('.clear-open')!,prompt=panel.querySelector<HTMLElement>('.clear-prompt')!,cancel=panel.querySelector<HTMLButtonElement>('.clear-cancel')!,confirm=panel.querySelector<HTMLButtonElement>('.clear-confirm')!;
  let mode:'clear'|'disable'='clear';
  let returnFocus:HTMLElement=open;
  const refresh=()=>{checkbox.checked=memoryEnabled();};refresh();
  const reset=()=>{prompt.hidden=true;open.setAttribute('aria-expanded','false');refresh();};
  const ask=(action:'clear'|'disable',opener:HTMLElement)=>{
    mode=action;returnFocus=opener;
    panel.querySelector<HTMLElement>('.clear-message')!.textContent=action==='clear'?'清除全部紀錄？會返回首頁，字級回到預設的「中」。':'停止記錄並刪除已保存偏好？目前字級不變。';
    confirm.textContent=action==='clear'?'清除並返回首頁':'停止並清除';
    prompt.hidden=false;open.setAttribute('aria-expanded','true');cancel.focus();
  };
  checkbox.addEventListener('change',()=>{
    const requested=checkbox.checked;refresh();
    if(!requested){ask('disable',checkbox);return;}
    const ok=setMemoryEnabled(true);refresh();
    status.textContent=ok?'已開啟本機紀錄。':'此瀏覽器不允許更改儲存設定。';
    if(ok)window.dispatchEvent(new CustomEvent('atlas-memory-change',{detail:{enabled:true}}));
  });
  open.onclick=()=>{if(!prompt.hidden){reset();return;}ask('clear',open);};
  cancel.onclick=()=>{reset();returnFocus.focus();};
  prompt.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();reset();returnFocus.focus();}});
  dialog.addEventListener('close',reset);
  disclosure.addEventListener('toggle',()=>{if(!disclosure!.open)reset();});
  confirm.onclick=()=>{
    if(mode==='clear'){
      if(clearMemory())window.location.assign('/');else status.textContent='此瀏覽器不允許清除本站儲存。';
      return;
    }
    const ok=setMemoryEnabled(false);reset();
    status.textContent=ok?'已停止記錄，並清除本站保存的偏好。':'此瀏覽器不允許更改儲存設定。';
    checkbox.focus();
    if(ok)window.dispatchEvent(new CustomEvent('atlas-memory-change',{detail:{enabled:false}}));
  };
  window.addEventListener('storage',refresh);
}
