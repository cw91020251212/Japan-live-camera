import { setActivePrefectureBundle, type PrefectureBundle } from './prefecture-slot';

const loaders: Record<string, () => Promise<{ default: PrefectureBundle }>> = {
  '01': () => import('virtual:prefecture-bundle/01'),
  '02': () => import('virtual:prefecture-bundle/02'),
  '03': () => import('virtual:prefecture-bundle/03'),
  '04': () => import('virtual:prefecture-bundle/04'),
  '05': () => import('virtual:prefecture-bundle/05'),
  '06': () => import('virtual:prefecture-bundle/06'),
  '07': () => import('virtual:prefecture-bundle/07'),
  '08': () => import('virtual:prefecture-bundle/08'),
  '09': () => import('virtual:prefecture-bundle/09'),
  '10': () => import('virtual:prefecture-bundle/10'),
  '11': () => import('virtual:prefecture-bundle/11'),
  '12': () => import('virtual:prefecture-bundle/12'),
  '13': () => import('virtual:prefecture-bundle/13'),
  '14': () => import('virtual:prefecture-bundle/14'),
  '15': () => import('virtual:prefecture-bundle/15'),
  '16': () => import('virtual:prefecture-bundle/16'),
  '17': () => import('virtual:prefecture-bundle/17'),
  '18': () => import('virtual:prefecture-bundle/18'),
  '19': () => import('virtual:prefecture-bundle/19'),
  '20': () => import('virtual:prefecture-bundle/20'),
  '21': () => import('virtual:prefecture-bundle/21'),
  '22': () => import('virtual:prefecture-bundle/22'),
  '23': () => import('virtual:prefecture-bundle/23'),
  '24': () => import('virtual:prefecture-bundle/24'),
  '25': () => import('virtual:prefecture-bundle/25'),
  '26': () => import('virtual:prefecture-bundle/26'),
  '27': () => import('virtual:prefecture-bundle/27'),
  '28': () => import('virtual:prefecture-bundle/28'),
  '29': () => import('virtual:prefecture-bundle/29'),
  '30': () => import('virtual:prefecture-bundle/30'),
  '31': () => import('virtual:prefecture-bundle/31'),
  '32': () => import('virtual:prefecture-bundle/32'),
  '33': () => import('virtual:prefecture-bundle/33'),
  '34': () => import('virtual:prefecture-bundle/34'),
  '35': () => import('virtual:prefecture-bundle/35'),
  '36': () => import('virtual:prefecture-bundle/36'),
  '37': () => import('virtual:prefecture-bundle/37'),
  '38': () => import('virtual:prefecture-bundle/38'),
  '39': () => import('virtual:prefecture-bundle/39'),
  '40': () => import('virtual:prefecture-bundle/40'),
  '41': () => import('virtual:prefecture-bundle/41'),
  '42': () => import('virtual:prefecture-bundle/42'),
  '43': () => import('virtual:prefecture-bundle/43'),
  '44': () => import('virtual:prefecture-bundle/44'),
  '45': () => import('virtual:prefecture-bundle/45'),
  '46': () => import('virtual:prefecture-bundle/46'),
  '47': () => import('virtual:prefecture-bundle/47'),
};

export async function loadPrefectureBundle(code: string): Promise<void> {
  const loader = loaders[code];
  if (!loader) {
    setActivePrefectureBundle(null);
    return;
  }
  const mod = await loader();
  setActivePrefectureBundle(mod.default);
}
