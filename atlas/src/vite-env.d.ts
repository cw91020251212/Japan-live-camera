/// <reference types="vite/client" />

declare module 'virtual:prefecture-pronunciations' {
  const sources: Record<string, { ja: string; kana: string }>;
  export default sources;
}

declare module 'virtual:place-locations/mountain' {
  const data: import('./place-locations-ui').PlaceLocationData;
  export default data;
}

declare module 'virtual:place-locations/castle' {
  const data: import('./place-locations-ui').PlaceLocationData;
  export default data;
}

declare module 'virtual:place-locations/heritage' {
  const data: import('./place-locations-ui').PlaceLocationData;
  export default data;
}

declare module 'virtual:prefecture-bundle/*' {
  const bundle: import('./prefecture-slot').PrefectureBundle;
  export default bundle;
}
