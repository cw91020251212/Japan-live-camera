import guideJson from '../data/local-guides.json?raw';
import supplementalJson from '../data/mascot-directory.json?raw';
import type { GuideCard } from './local-guide-data';
import type { MascotDirectoryData, MascotEntry } from './mascot-directory';

export function loadMascotDirectoryBoot(
  build: (guides: Record<string, GuideCard>, data: MascotDirectoryData) => MascotEntry[],
): { data: MascotDirectoryData; entries: MascotEntry[] } {
  const data = JSON.parse(supplementalJson) as MascotDirectoryData;
  return { data, entries: build(JSON.parse(guideJson) as Record<string, GuideCard>, data) };
}
