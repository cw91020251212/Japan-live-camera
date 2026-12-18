import type { Camera } from './classify';

/** Catalog order is stable; plugin traversal order, hidden rows and duplicate IDs are not membership. */
export function clusterCameras(cameras: readonly Camera[], ids?: Iterable<string>): Camera[] {
  const wanted = ids ? new Set(ids) : null, seen = new Set<string>();
  return cameras.filter(camera => {
    if (camera.hidden || (wanted && !wanted.has(camera.id)) || seen.has(camera.id)) return false;
    seen.add(camera.id);
    return true;
  });
}
