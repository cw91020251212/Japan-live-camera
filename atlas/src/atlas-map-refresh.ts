const refreshIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11a8 8 0 0 0-14.8-3L3 11"/><path d="M3 5v6h6"/><path d="M4 13a8 8 0 0 0 14.8 3L21 13"/><path d="M21 19v-6h-6"/></svg>';

export function atlasMapRefreshMarkup(label='更新地圖'):string{
  return `<button type="button" class="atlas-map-refresh" aria-label="${label}" title="${label}">${refreshIcon}</button>`;
}

export function createAtlasMapRefreshButton():HTMLButtonElement{
  const button=document.createElement('button');
  button.type='button';button.className='atlas-map-refresh';button.setAttribute('aria-label','更新地圖');button.title='更新地圖';button.innerHTML=refreshIcon;
  return button;
}

export function resetAtlasMapToInitialState(params=new URLSearchParams()):void{
  const query=params.toString();
  window.history.replaceState(null,'',`${window.location.pathname}${query?`?${query}`:''}`);
  window.location.reload();
}

export function bindAtlasMapRefresh(button:HTMLButtonElement,reset:()=>void|Promise<void>=()=>resetAtlasMapToInitialState()):()=>void{
  let resetting=false;
  const onClick=()=>{
    if(resetting)return;
    resetting=true;
    button.disabled=true;
    try{
      const result=reset();
      if(result&&typeof result.then==='function')void result.catch(()=>undefined).finally(()=>{resetting=false;button.disabled=false;});
      else{resetting=false;button.disabled=false;}
    }catch(error){resetting=false;button.disabled=false;throw error;}
  };
  button.addEventListener('click',onClick);
  return()=>button.removeEventListener('click',onClick);
}
