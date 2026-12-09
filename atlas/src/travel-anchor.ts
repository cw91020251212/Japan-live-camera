/** Stable across reordering and builds; only the displayed title and its kind determine the fragment. */
export function travelAnchor(kind: 'sight' | 'guide' | 'photo', title: string): string {
  // Prefixes keep sight/guide namespaces separate; the full encoding avoids hash collisions.
  const key = Array.from(title.trim().normalize('NFC'), char => char.codePointAt(0)!.toString(36)).join('-');
  return `travel-${kind}-${key}`;
}

/** One template keeps the slash before # a path continuation in the Pages build. */
export function travelPassageHref(code: string, anchor: string): string {
  return `${import.meta.env.BASE_URL}places/${encodeURIComponent(code)}/#${encodeURIComponent(anchor)}`;
}

/** Send a scoped no-match query to the main search, without recording it. */
export function homeContentSearchHref(query: string): string {
  const params = new URLSearchParams({ q: Array.from(query.trim()).slice(0, 64).join('') });
  return `${import.meta.env.BASE_URL}?${params}#home-search-results`;
}
