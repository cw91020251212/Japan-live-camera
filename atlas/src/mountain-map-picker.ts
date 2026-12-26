import type {JapaneseMountain} from './mountain-data';
import {mountainNumber} from './mountain-map-labels';
import {normalize} from './ui';
import './atlas-pref-picker.css';

export type MountainPicker={setCurrent(id:string|null):void;close():void;reset():void;destroy():void};

let nextId=0;

/** In-map, keyboard-accessible listbox following the prefecture map picker pattern. */
export function bindMountainPicker(host:HTMLElement,mountains:readonly JapaneseMountain[],onPick:(id:string)=>void):MountainPicker{
  const doc=host.ownerDocument,win=doc.defaultView;
  const toggle=doc.createElement('button');toggle.type='button';toggle.className='pa-picker-toggle mt-picker-toggle';
  toggle.innerHTML='<span class="mt-picker-mountain" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2 20 8 8l4 7 3-5 7 10H2Z"/><path d="M2 20l6-4 4 2 3-3 7 5"/></svg></span><span class="mt-picker-chevron" aria-hidden="true"></span>';
  toggle.setAttribute('aria-label','選百名山');toggle.title='選百名山';toggle.setAttribute('aria-haspopup','listbox');toggle.setAttribute('aria-expanded','false');
  const panel=doc.createElement('div');panel.className='pa-picker-panel mt-picker-panel';panel.id=`mt-picker-panel-${++nextId}`;panel.setAttribute('role','group');panel.setAttribute('aria-label','日本百名山選單');panel.hidden=true;
  const searchLabel=doc.createElement('label');searchLabel.className='mt-picker-search';
  const search=doc.createElement('input');search.type='search';search.placeholder='搜尋山名或地區';search.autocomplete='off';search.setAttribute('aria-label','搜尋百名山');searchLabel.append(search);
  const list=doc.createElement('div');list.className='mt-picker-list';list.id=`mt-picker-list-${nextId}`;list.setAttribute('role','listbox');list.setAttribute('aria-label','百名山（按编号排序）');toggle.setAttribute('aria-controls',list.id);
  const empty=doc.createElement('p');empty.className='mt-picker-empty';empty.textContent='沒有符合條件的山峰。';empty.hidden=true;
  const sorted=[...mountains].sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)));
  const options=sorted.map(mountain=>{
    const button=doc.createElement('button');button.type='button';button.className='pa-picker-option';button.dataset.mountId=mountain.id;button.dataset.searchText=normalize(`${mountain.name} ${mountain.region} ${mountain.prefecture}`);button.setAttribute('role','option');button.setAttribute('aria-selected','false');button.setAttribute('aria-label',`${mountain.name}，${mountain.region}`);button.tabIndex=-1;
    const number=doc.createElement('span');number.className='pa-picker-code';number.setAttribute('aria-hidden','true');number.textContent=mountainNumber(mountain.id);button.append(number,doc.createTextNode(mountain.name));list.append(button);return button;
  });
  panel.append(searchLabel,list,empty);host.classList.add('pa-picker');host.replaceChildren(toggle,panel);

  let current:string|null=null,activeButton:HTMLButtonElement|null=null,destroyed=false,touchY:number|null=null;
  const visibleOptions=()=>options.filter(option=>!option.hidden);
  function filter(){
    const query=normalize(search.value);let matches=0;
    for(const option of options){const match=!query||option.dataset.searchText!.includes(query);option.hidden=!match;option.tabIndex=-1;if(match)matches++;}
    if(activeButton)activeButton.tabIndex=-1;activeButton=null;empty.hidden=matches>0;
  }
  function measure(){
    if(panel.hidden||destroyed)return;
    const frame=host.closest<HTMLElement>('.mt-map-frame');if(!frame)return;
    const bounds=frame.getBoundingClientRect(),anchor=toggle.getBoundingClientRect();
    if(bounds.height>0){panel.style.setProperty('--pa-sheet-h',`${bounds.height}px`);panel.style.setProperty('--pa-picker-room',`${Math.max(0,bounds.bottom-anchor.bottom-14)}px`);}
    if(bounds.width>0)panel.style.setProperty('--pa-picker-width',`${Math.max(0,bounds.right-anchor.left-8)}px`);
  }
  function focusOption(index:number){
    const items=visibleOptions();if(!items.length){search.focus({preventScroll:true});return;}
    if(activeButton)activeButton.tabIndex=-1;const safe=Math.max(0,Math.min(items.length-1,index));activeButton=items[safe];activeButton.tabIndex=0;activeButton.focus({preventScroll:true});
    const top=activeButton.offsetTop,bottom=top+activeButton.offsetHeight;
    if(top<panel.scrollTop)panel.scrollTop=top;else if(bottom>panel.scrollTop+panel.clientHeight)panel.scrollTop=bottom-panel.clientHeight;
  }
  function open(index?:number){
    if(destroyed)return;panel.hidden=false;toggle.setAttribute('aria-expanded','true');filter();measure();
    const items=visibleOptions(),selectedIndex=items.findIndex(option=>option.dataset.mountId===current);focusOption(index??Math.max(0,selectedIndex));
  }
  function close(restoreFocus=false){
    if(destroyed||panel.hidden)return;panel.hidden=true;toggle.setAttribute('aria-expanded','false');if(activeButton)activeButton.tabIndex=-1;activeButton=null;touchY=null;if(restoreFocus)toggle.focus({preventScroll:true});
  }
  function choose(button:HTMLButtonElement){
    if(destroyed||panel.hidden)return;const id=button.dataset.mountId!;api.setCurrent(id);close(true);search.value='';filter();onPick(id);
  }
  function click(event:MouseEvent){
    event.stopPropagation();if(toggle.contains(event.target as Node)){if(panel.hidden)open();else close(true);return;}
    const button=(event.target as Element).closest<HTMLButtonElement>('[data-mount-id]');if(button&&list.contains(button))choose(button);
  }
  function keydown(event:KeyboardEvent){
    const onToggle=event.target===toggle,onSearch=event.target===search,index=options.indexOf(event.target as HTMLButtonElement),onOption=index>=0;
    if(!onToggle&&!onSearch&&!onOption)return;
    if(event.key==='Escape'&&!panel.hidden){event.preventDefault();event.stopPropagation();close(true);return;}
    if(onSearch){
      if(event.key==='ArrowDown'){event.preventDefault();event.stopPropagation();if(panel.hidden)open(0);else focusOption(0);}
      else if(event.key==='Enter'&&visibleOptions().length===1){event.preventDefault();event.stopPropagation();choose(visibleOptions()[0]);}
      return;
    }
    if(event.key==='Tab')return;
    event.stopPropagation();
    if(event.key==='Enter'||event.key===' '){event.preventDefault();if(onToggle){if(panel.hidden)open();else close(true);}else choose(options[index]);return;}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    event.preventDefault();const items=visibleOptions(),at=onToggle?Math.max(0,items.findIndex(option=>option.dataset.mountId===current)):items.indexOf(options[index]);
    if(panel.hidden){open(event.key==='End'||event.key==='ArrowUp'?items.length-1:0);return;}
    focusOption(event.key==='Home'?0:event.key==='End'?items.length-1:Math.max(0,at+(event.key==='ArrowDown'?1:-1)));
  }
  function outside(event:PointerEvent){if(!event.composedPath().includes(host))close();}
  function focusout(event:FocusEvent){if(event.relatedTarget){if(!host.contains(event.relatedTarget as Node))close();}else queueMicrotask(()=>{if(!destroyed&&!host.contains(doc.activeElement))close();});}
  const stop=(event:Event)=>event.stopPropagation();
  function wheel(event:WheelEvent){event.stopPropagation();const top=panel.scrollTop<=0,bottom=panel.scrollTop+panel.clientHeight>=panel.scrollHeight-1;if((event.deltaY<0&&top)||(event.deltaY>0&&bottom)||event.deltaX!==0)event.preventDefault();}
  function touchstart(event:TouchEvent){event.stopPropagation();touchY=event.touches.length===1?event.touches[0].clientY:null;}
  function touchmove(event:TouchEvent){event.stopPropagation();if(event.touches.length!==1||touchY===null){event.preventDefault();return;}const next=event.touches[0].clientY,delta=touchY-next;touchY=next;if((delta<0&&panel.scrollTop<=0)||(delta>0&&panel.scrollTop+panel.clientHeight>=panel.scrollHeight-1))event.preventDefault();}
  host.addEventListener('click',click);host.addEventListener('keydown',keydown);host.addEventListener('pointerdown',stop);host.addEventListener('focusout',focusout);search.addEventListener('input',filter);
  panel.addEventListener('wheel',wheel,{passive:false});panel.addEventListener('touchstart',touchstart,{passive:true});panel.addEventListener('touchmove',touchmove,{passive:false});doc.addEventListener('pointerdown',outside,true);win?.addEventListener('resize',measure);
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(measure);const frame=host.closest('.mt-map-frame');if(frame)observer?.observe(frame);
  const byId=new Map(options.map(option=>[option.dataset.mountId!,option]));
  const api:MountainPicker={
    setCurrent(id){if(destroyed)return;byId.get(current??'')?.setAttribute('aria-selected','false');current=id&&byId.has(id)?id:null;byId.get(current??'')?.setAttribute('aria-selected','true');const mountain=sorted.find(item=>item.id===current);toggle.setAttribute('aria-label',mountain?`選百名山，目前選擇${mountain.name}`:'選百名山');toggle.title=mountain?`選百名山：${mountain.name}`:'選百名山';},
    close(){close(panel.contains(doc.activeElement));},
    reset(){if(destroyed)return;close(panel.contains(doc.activeElement));search.value='';filter();api.setCurrent(null);},
    destroy(){if(destroyed)return;close(panel.contains(doc.activeElement));destroyed=true;observer?.disconnect();host.removeEventListener('click',click);host.removeEventListener('keydown',keydown);host.removeEventListener('pointerdown',stop);host.removeEventListener('focusout',focusout);search.removeEventListener('input',filter);panel.removeEventListener('wheel',wheel);panel.removeEventListener('touchstart',touchstart);panel.removeEventListener('touchmove',touchmove);doc.removeEventListener('pointerdown',outside,true);win?.removeEventListener('resize',measure);toggle.remove();panel.remove();host.classList.remove('pa-picker');}
  };
  api.setCurrent(null);return api;
}
