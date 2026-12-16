import historyJson from '../data/history-articles.json?raw';
import { normalizeArticlePhotos } from './article-photos';
import { renderHistoryArticles, type HistoryArticle } from './history-article-render';
import { getPlaceLocation } from './place-locations';

export type { HistoryArticle };

const records: HistoryArticle[] = JSON.parse(historyJson);

/** Exact titles and stable IDs are mandatory. No fuzzy DOM matching, county panels, or replacement of legacy images. */
export function bindHistoryArticles(page: HTMLElement, code: string, input: readonly HistoryArticle[] = records): void {
  renderHistoryArticles(
    page,
    code,
    input,
    (id, title) => getPlaceLocation(id, title),
    article => normalizeArticlePhotos([article])[0],
  );
}

export function getHistoryArticles(): readonly HistoryArticle[] { return records; }
