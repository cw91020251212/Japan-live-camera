import bathSource from './onsen-baths.json';
import locationSource from './onsen-bath-locations.json';
import type {ConfirmedFreeBath} from './onsen-data';

export type BathLocation = {id:string;name:string;address:string;lat:number|null;lon:number|null;google_query?:string;position_note?:string;source_url:string};
export const CONFIRMED_FREE_BATHS: ConfirmedFreeBath[] = bathSource;
export const BATH_LOCATIONS = locationSource as BathLocation[];
