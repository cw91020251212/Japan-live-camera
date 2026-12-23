import previewJson from '../data/mascot-link-previews.json?raw';
import { getArticlePhotos, type ArticlePhoto } from './article-photos';
import { appendMascotStaticEmbed } from './mascot-static-embeds';

export type MascotSourcePreview = { url: string; sourceUrl: string };

export function getMascotLinkPreviews(): Record<string, MascotSourcePreview> {
  return JSON.parse(previewJson).items as Record<string, MascotSourcePreview>;
}

export function findMascotGuideArticlePhoto(code: string, title: string): ArticlePhoto | undefined {
  return getArticlePhotos(code).find(item => item.kind === 'guide' && item.title === title);
}

export function appendMascotPreviewStaticEmbed(holder: HTMLElement, code: string, title: string): boolean {
  return appendMascotStaticEmbed(holder, code, title, 'mascot');
}
