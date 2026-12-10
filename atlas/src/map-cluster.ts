import type { Camera } from './classify';

/** Catalog order is stable; plugin traversal order, hidden rows and duplicate IDs are not membership. */
export function clusterCameras(cameras: readonly Camera[], ids: Iterable<string>): Camera[] {
  const wanted = new Set(ids), seen = new Set<string>();
  return cameras.filter(camera => {
    if (camera.hidden || !wanted.has(camera.id) || seen.has(camera.id)) return false;
    seen.add(camera.id);
    return true;
  });
}
