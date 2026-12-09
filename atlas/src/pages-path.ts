/** Resolve an app pathname without changing the browser URL, query or fragment. */
export function appPathname(pathname: string, base = import.meta.env.BASE_URL): string {
  if (base === '/') return pathname;
  if (pathname === base.slice(0, -1)) return '/';
  return pathname.startsWith(base) ? '/' + pathname.slice(base.length) : pathname;
}
