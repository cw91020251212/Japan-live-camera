import guideJson from '../data/local-guides.json?raw';
import supplementalJson from '../data/mascot-directory.json?raw';
import previewJson from '../data/mascot-link-previews.json?raw';
import { getArticlePhotos, type ArticlePhoto } from './article-photos';
import { appendMascotStaticEmbed } from './mascot-static-embeds';
import type { GuideCard } from './local-guide-data';
import type { MascotDirectoryData, MascotEntry } from './mascot-directory';

export type MascotSourcePreview = { url: string; sourceUrl: string };

export function loadMascotDirectoryBoot(
  build: (guides: Record<string, GuideCard>, data: MascotDirectoryData) => MascotEntry[],
): { data: MascotDirectoryData; entries: MascotEntry[] } {
  const data = JSON.parse(supplementalJson) as MascotDirectoryData;
  return { data, entries: build(JSON.parse(guideJson) as Record<string, GuideCard>, data) };
}

export function getMascotLinkPreviews(): Record<string, MascotSourcePreview> {
  return JSON.parse(previewJson).items as Record<string, MascotSourcePreview>;
}

export function findMascotGuideArticlePhoto(code: string, title: string): ArticlePhoto | undefined {
  return getArticlePhotos(code).find(item => item.kind === 'guide' && item.title === title);
}

export function appendMascotPreviewStaticEmbed(holder: HTMLElement, code: string, title: string): boolean {
  return appendMascotStaticEmbed(holder, code, title, 'mascot');
}
