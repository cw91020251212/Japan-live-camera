// @vitest-environment jsdom
import L from 'leaflet';
import { afterEach, expect, it, vi } from 'vitest';
import { cameraDetailCodes, watchCameraDetail } from '../src/camera-detail';
import { fetchLiveBoundary } from '../src/live-boundary';
vi.mock('../src/live-boundary', () => ({fetchLiveBoundary: vi.fn()}));
const box = (lat: number, lon: number) => L.latLngBounds([lat-.005,lon-.005], [lat+.005,lon+.005]);

afterEach(() => {vi.clearAllMocks();vi.useRealTimers();});

it('finds real island and coastal land, not the length of a prefecture bounding box', () => {
  expect(cameraDetailCodes(box(24.29,153.98))).toContain('13'); // Minamitorishima, Tokyo
  expect(cameraDetailCodes(box(24.45,122.99))).toContain('47'); // Yonaguni, Okinawa
  expect(cameraDetailCodes(box(29,146))).toEqual([]); // ocean inside Tokyo's deceptively large bbox
  expect(cameraDetailCodes(box(31.91,131.42),'45')).not.toContain('45');
  expect(cameraDetailCodes(L.latLngBounds([30,130],[40,142])).length).toBeLessThanOrEqual(4);
});

it('keeps the overview at low zoom, swaps local detail at rest and rejects obsolete responses', async () => {
  vi.useFakeTimers();
  class Events extends L.Evented {}
  const emitter=new Events();let zoom=6,bounds=box(24.29,153.98);
  const map=Object.assign(emitter,{getZoom:()=>zoom,getBounds:()=>bounds}) as unknown as L.Map;
  let finish!: (f:Awaited<ReturnType<typeof fetchLiveBoundary>>) => void;
  const feature={type:'Feature',properties:{code:'13'},geometry:{type:'Polygon',coordinates:[]}} as const;
  const stub=vi.mocked(fetchLiveBoundary);stub.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
  const paint=vi.fn(),stop=watchCameraDetail(map,undefined,paint);
  await vi.advanceTimersByTimeAsync(200);expect(stub).not.toHaveBeenCalled();
  zoom=13;map.fire('moveend');await vi.advanceTimersByTimeAsync(200);expect(stub).toHaveBeenCalledTimes(1);
  bounds=box(29,146);map.fire('moveend');await vi.advanceTimersByTimeAsync(200);
  expect(stub.mock.calls[0][1].aborted).toBe(true);
  finish(structuredClone(feature) as unknown as Awaited<ReturnType<typeof fetchLiveBoundary>>);
  await vi.advanceTimersByTimeAsync(0);expect(paint).not.toHaveBeenCalled();
  bounds=box(24.29,153.98);map.fire('moveend');await vi.advanceTimersByTimeAsync(200);
  finish(structuredClone(feature) as unknown as Awaited<ReturnType<typeof fetchLiveBoundary>>);
  await vi.advanceTimersByTimeAsync(0);expect(paint).toHaveBeenCalledWith('13',feature);
  zoom=7;map.fire('zoomend');await vi.advanceTimersByTimeAsync(200);expect(paint).toHaveBeenLastCalledWith('13',null);
  stop();zoom=13;map.fire('moveend');await vi.advanceTimersByTimeAsync(200);expect(stub).toHaveBeenCalledTimes(2);
});
