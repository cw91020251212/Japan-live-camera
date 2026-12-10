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

/** Nearby/high-density groups open together; broad regional sets still zoom apart.
 * Five kilometres is a geographic limit, not a zoom-dependent pixel approximation. */
export function isNearbyCameraGroup(cameras: readonly Camera[], distance: (a: Camera, b: Camera) => number): boolean {
  if (cameras.length < 2) return false;
  for (let i = 0; i < cameras.length; i++) {
    for (let j = i + 1; j < cameras.length; j++) {
      if (distance(cameras[i], cameras[j]) > 5000) return false;
    }
  }
  return true;
}
