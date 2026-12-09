/** Coordinate only players owned by this article; never cancel browser-wide speech. */
let owner: (() => void) | undefined;

export function claimArticlePlayback(stop: () => void): () => void {
  owner?.();
  owner = stop;
  return () => { if (owner === stop) owner = undefined; };
}
