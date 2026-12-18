import { defineConfig } from 'astro/config';
import { site } from './src/data/siteData.mjs';

export default defineConfig({
  site: site.url,
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'always' }, // CSS inline : zéro requête bloquante
  compressHTML: true,
});
