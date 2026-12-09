import raw from '../data/cantonese-paragraphs.json?raw';
import {cantoneseTextId} from './cantonese-text-id';

const byTextId: Record<string,string> = JSON.parse(raw);
export function getCantoneseAudioUrl(text: string): string | undefined {
  const id = cantoneseTextId(text);
  const code = byTextId[id];
  return code && /^\d{2}$/.test(code) ? `${import.meta.env.BASE_URL}audio/yue/${code}/${id}.mp3` : undefined;
}
