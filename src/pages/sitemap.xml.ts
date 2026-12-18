import { site } from '../data/siteData.mjs';
const pages = [
  { path: '/', priority: '1.0', freq: 'weekly' },
  { path: '/soirees-comedy-club/', priority: '0.9', freq: 'weekly' },
  { path: '/la-carte/', priority: '0.9', freq: 'monthly' },
  { path: '/privatisation-salle-privee/', priority: '0.8', freq: 'monthly' },
  { path: '/acces-infos-pratiques/', priority: '0.8', freq: 'monthly' },
  { path: '/reservation/', priority: '0.7', freq: 'monthly' },
  { path: '/mentions-legales/', priority: '0.1', freq: 'yearly' },
];
export function GET() {
  const lastmod = new Date().toISOString().slice(0, 10);
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${site.url}${p.path}</loc><lastmod>${lastmod}</lastmod><changefreq>${p.freq}</changefreq><priority>${p.priority}</priority></url>`).join('\n')}
</urlset>`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
