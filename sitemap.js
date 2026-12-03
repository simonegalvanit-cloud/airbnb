// sitemap.xml with every language version linked to the others
import { loadContent, langsOf, urlFor } from './_content.js';

export default async function handler(req, res) {
  const d = await loadContent(req).catch(() => ({ languages: ['it'], defaultLanguage: 'it' }));
  const ls = langsOf(d);
  const alts = ls.map(l => `    <xhtml:link rel="alternate" hreflang="${l}" href="${urlFor(d, l)}"/>`).join('\n');
  const today = new Date().toISOString().slice(0, 10);
  const urls = ls.map(l => `  <url>\n    <loc>${urlFor(d, l)}</loc>\n    <lastmod>${today}</lastmod>\n${alts}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${urlFor(d, ls.includes(d.defaultLanguage) ? d.defaultLanguage : ls[0])}"/>\n  </url>`).join('\n');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`);
}
