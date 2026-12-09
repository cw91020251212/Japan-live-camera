const CATEGORY_NAMES: Record<string, string> = {
  highlight: '地方特色', highlights: '地方特色', festival: '祭典', season: '四季', seasonal: '四季',
  food: '飲食', craft: '工藝', castle: '城郭古蹟', history: '歷史', people: '人物', athlete: '運動員', mascot: '吉祥物', walk: '散步',
};

export function categoryName(category: string): string {
  const key = category.trim();
  return Object.hasOwn(CATEGORY_NAMES, key) ? CATEGORY_NAMES[key] : key;
}
