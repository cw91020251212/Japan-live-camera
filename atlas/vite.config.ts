import { defineConfig } from 'vitest/config';
import { pagesPlugin } from './scripts/pages-plugin';
import { editorialQuotationsPlugin } from './scripts/editorial-quotations-plugin';
import { publicPhotoEvidencePlugin } from './scripts/public-photo-evidence-plugin';
export default defineConfig({
  plugins:[publicPhotoEvidencePlugin(), pagesPlugin(), editorialQuotationsPlugin()],
  server:{allowedHosts:true},
  build:{rollupOptions:{
    input:{main:'index.html',credits:'photo-credits.html'},
    output:{manualChunks(id){if(id.endsWith('/src/camera-land.json'))return 'camera-geography';}},
  }},
  test:{environment:'node'}
});
