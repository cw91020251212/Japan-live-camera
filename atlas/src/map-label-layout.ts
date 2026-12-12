export const PREFECTURE_LABEL_FONT=15;
export type MapLabelBox={code:string;left:number;top:number;right:number;bottom:number};
/** Keep the selected label and progressively admit readable, non-overlapping names. */
export function visibleMapLabels(boxes:readonly MapLabelBox[],selected:string|null,minFontPx=14):Set<string>{
  const priority=[...boxes].sort((a,b)=>Number(b.code===selected)-Number(a.code===selected));
  const accepted:MapLabelBox[]=[];
  const visible=new Set<string>();
  for(const box of priority){
    if(box.code!==selected && box.bottom-box.top<minFontPx)continue;
    if(box.code!==selected && accepted.some(other=>box.left<other.right+3&&box.right>other.left-3&&box.top<other.bottom+2&&box.bottom>other.top-2))continue;
    visible.add(box.code);accepted.push(box);
  }
  return visible;
}
