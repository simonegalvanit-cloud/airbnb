// Serves the public pages already filled with text, one address per language:
//   /  (main language)   /en/   /de/   /fr/ ...
// Search engines then read every word without running any script, and each
// language can be found in its own country. The page's script still runs
// afterwards for visitors (animations, gallery, language switch...).
import { readSiteFile, loadContent, langsOf, mainOf, urlFor, SITE } from './_content.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = (o, p) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
const isTr = v => v && typeof v === 'object' && !Array.isArray(v);
const LOCALES = { it: 'it_IT', en: 'en_GB', de: 'de_DE', fr: 'fr_FR', es: 'es_ES', nl: 'nl_NL', pt: 'pt_PT', pl: 'pl_PL', sv: 'sv_SE', da: 'da_DK', no: 'nb_NO', cs: 'cs_CZ', ru: 'ru_RU', zh: 'zh_CN', ja: 'ja_JP', ko: 'ko_KR', ar: 'ar_AR', he: 'he_IL' };
const NAMES = { it: 'Italiano', en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español', nl: 'Nederlands', pt: 'Português', pl: 'Polski', sv: 'Svenska', da: 'Dansk', no: 'Norsk', cs: 'Čeština', ru: 'Русский', zh: '中文', ja: '日本語', ko: '한국어', ar: 'العربية', he: 'עברית' };

export function renderPage(tpl, d, lang, pathLang = false) {
  const main = mainOf(d);
  const t = path => {
    const v = get(d, path);
    if (isTr(v)) return v[lang] || v[main] || v.en || Object.values(v).find(Boolean) || '';
    return v ?? '';
  };
  const abs = u => (!u ? '' : /^https?:/.test(u) ? u : SITE + u);
  const paras = s => String(s).split(/\n\s*\n/).filter(Boolean).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  const digits = n => String(n || '').replace(/[^\d+]/g, '');
  let h = tpl;

  // ---- <head>: title, description, language versions, social preview, structured data ----
  const title = t('meta.seoTitle') || t('meta.siteTitle');
  const desc = t('meta.seoDescription');
  const url = urlFor(d, lang);
  const heroImg = abs(get(d, 'hero.image'));
  const alternates = langsOf(d).map(l => `  <link rel="alternate" hreflang="${l}" href="${urlFor(d, l)}">`).join('\n')
    + `\n  <link rel="alternate" hreflang="x-default" href="${urlFor(d, main)}">`;
  const people = get(d, 'contact.people') || [];
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'VacationRental',
    '@id': `${SITE}/#rental`,
    name: t('meta.siteTitle'),
    description: desc,
    url,
    inLanguage: lang,
    image: [get(d, 'hero.image'), ...(d.gallery || []).map(g => g.image)].filter(Boolean).map(abs).slice(0, 8),
    telephone: people[0] ? digits(people[0].phone) : undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Via Pico della Mirandola 7',
      addressLocality: 'Roddi',
      postalCode: '12060',
      addressRegion: 'CN',
      addressCountry: 'IT'
    },
    containsPlace: {
      '@type': 'Accommodation',
      additionalType: 'EntirePlace',
      occupancy: { '@type': 'QuantitativeValue', maxValue: 4 },
      numberOfBedrooms: 1,
      numberOfBathroomsTotal: 1,
      amenityFeature: (d.amenities || []).map((a, i) => ({ '@type': 'LocationFeatureSpecification', name: t(`amenities.${i}.label`), value: true }))
    },
    knowsLanguage: langsOf(d)
  };
  const faq = (d.faq || []).map((_, i) => ({ '@type': 'Question', name: t(`faq.${i}.question`), acceptedAnswer: { '@type': 'Answer', text: t(`faq.${i}.answer`) } })).filter(q => q.name && q.acceptedAnswer.text);
  const ldFaq = faq.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq } : null;
  const ldJson = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

  h = h.replace(/<html lang="[^"]*"/, `<html lang="${lang}"${['ar', 'he'].includes(lang) ? ' dir="rtl"' : ''}${pathLang ? ` data-path-lang="${lang}"` : ''}`);
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  h = h.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`);
  h = h.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">\n${alternates}`);
  h = h.replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`);
  h = h.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`);
  h = h.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  h = h.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(heroImg)}">`);
  h = h.replace(/<meta property="og:locale" content="[^"]*">/, `<meta property="og:locale" content="${LOCALES[lang] || lang}">`);
  h = h.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, ldJson(ld) + (ldFaq ? '\n  ' + ldJson(ldFaq) : ''));
  h = h.replace('</head>', `${heroImg ? `  <link rel="preload" as="image" href="${esc(get(d, 'hero.image'))}" fetchpriority="high">\n` : ''}</head>`);

  // ---- Simple texts, links and pictures ----
  h = h.replace(/<(\w+)([^>]*?)\sdata-text="([^"]+)"([^>]*)><\/\1>/g, (m, tag, a, path, b) => `<${tag}${a} data-text="${path}"${b}>${esc(t(path))}</${tag}>`);
  h = h.replace(/<a([^>]*?)\sdata-href="([^"]+)"([^>]*)>/g, (m, a, path, b) => `<a${a} data-href="${path}" href="${esc(t(path) || '#contatti')}"${b}>`);
  h = h.replace(/<img([^>]*?)\sdata-src="([^"]+)"([^>]*)>/g, (m, a, path, b) => {
    const src = t(path);
    const alt = path === 'hero.image' ? `${t('meta.siteTitle')} – ${t('gallery.0.caption') || t('hero.title')}` : path === 'about.image' ? t('about.heading') : '';
    const extra = path === 'hero.image' ? ' fetchpriority="high"' : '';
    return src ? `<img${a.replace(/\salt="[^"]*"/, '')} data-src="${path}" src="${esc(src)}" alt="${esc(alt)}"${extra}${b.replace(/\salt="[^"]*"/, '')}>` : m;
  });

  // ---- Sections built from lists ----
  const fill = (id, html) => { h = h.replace(new RegExp(`(<[^>]+id="${id}"[^>]*>)(</\\w+>)`), `$1${html}$2`); };
  fill('about-body', paras(t('about.body')));
  fill('stats', (d.stats || []).map((s, i) => `<div class="stat item"><b>${esc(t(`stats.${i}.value`))}</b><span>${esc(t(`stats.${i}.label`))}</span></div>`).join(''));
  const photos = d.gallery || [];
  fill('gallery-grid', photos.map((g, i) => `
    <figure class="g-item item reveal" data-i="${i}">
      <img loading="lazy" decoding="async" src="${esc(g.image)}" ${g.thumb ? `srcset="${esc(g.thumb)} 825w, ${esc(g.image)} 1500w" sizes="${i === 0 || i === 3 ? '(max-width: 900px) 100vw, 700px' : '(max-width: 900px) 50vw, 340px'}"` : ''} alt="${esc(t(`gallery.${i}.caption`))}">
      ${t(`gallery.${i}.caption`) ? `<figcaption>${esc(t(`gallery.${i}.caption`))}</figcaption>` : ''}
    </figure>`).join(''));
  fill('amenities-list', (d.amenities || []).map((a, i) => `<li class="item reveal"><i data-lucide="${esc(a.icon || 'check')}"></i><span>${esc(t(`amenities.${i}.label`))}</span></li>`).join(''));
  const info = (d.info || []).map((it, i) => ({ it, i })).filter(({ i }) => t(`info.${i}.value`).trim());
  fill('info-list', info.map(({ it, i }) => `
    <div class="info-item item reveal"><i data-lucide="${esc(it.icon || 'info')}"></i>
      <div class="info-text"><b>${esc(t(`info.${i}.label`))}</b><p>${esc(t(`info.${i}.value`))}</p></div></div>`).join(''));
  fill('rules-list', (d.rules || []).map((_, i) => `<li class="item"><i data-lucide="check"></i><span>${esc(t(`rules.${i}`))}</span></li>`).join(''));
  fill('faq-list', (d.faq || []).map((_, i) => `<details><summary>${esc(t(`faq.${i}.question`))}</summary><p>${esc(t(`faq.${i}.answer`))}</p></details>`).join(''));
  fill('people', people.map((p, i) => `
    <div class="person item">
      <div class="avatar">${esc((p.name || '?').trim().charAt(0))}</div>
      <b class="p-name">${esc(p.name)}</b>
      <a class="p-phone" href="tel:${esc(digits(p.phone))}">${esc(p.phone)}</a>
      <div class="p-actions">
        <a class="btn btn-sm" href="tel:${esc(digits(p.phone))}"><i data-lucide="phone"></i><span>${esc(t('labels.call'))}</span></a>
        ${get(d, 'contact.whatsapp') === false ? '' : `<a class="btn btn-sm btn-wa" href="https://wa.me/${esc(digits(p.phone).replace(/^\+/, ''))}" target="_blank" rel="noopener"><i data-lucide="message-circle"></i>WhatsApp</a>`}
      </div>
    </div>`).join(''));
  fill('privacy-body', paras(t('privacy.text')));
  // Language menu as real links, so search engines find every version
  fill('lang-menu', langsOf(d).map(l => `<a href="${urlFor(d, l).replace(SITE, '')}" data-lang="${l}" hreflang="${l}" class="${l === lang ? 'on' : ''}">${NAMES[l] || l}</a>`).join(''));
  fill('lang-current', lang.toUpperCase());

  // Hide what is empty (the script does the same for visitors)
  const hide = id => { h = h.replace(new RegExp(`(<[^>]*\\sid="${id}")`), '$1 style="display:none"'); };
  const rv = d.reviews || [], rules = d.rules || [], fq = d.faq || [];
  if (!rv.length) hide('reviews');
  if (!rules.length) hide('rules-col');
  if (!fq.length) hide('faq-col');
  if (!rules.length && !fq.length) hide('faq');
  if (!info.length) hide('info');
  if (!photos.length) hide('gallery');
  if (!get(d, 'contact.email')) hide('contact-email-wrap');
  if (!get(d, 'location.address')) h = h.replace('class="footer-addr"', 'class="footer-addr" style="display:none"');
  const cin = get(d, 'meta.cin'), cir = get(d, 'meta.cir');
  if (!cin && !cir) hide('cin-line');
  if (!cin) hide('cin-wrap');
  if (!cir) hide('cir-wrap');
  if (!(cin && cir)) hide('codes-sep');
  if (!get(d, 'booking.priceFrom')) h = h.replace(/class="([^"]*\bprice-wrap\b[^"]*)"/g, 'class="$1" style="display:none"');
  if ((rules.length && !fq.length) || (!rules.length && fq.length)) h = h.replace('class="container two-col"', 'class="container two-col one-col"');

  return h;
}

export default async function handler(req, res) {
  let tpl = '';
  try {
    tpl = await readSiteFile('page.html', req);
    const d = await loadContent(req);
    const wanted = String(req.query?.lang || '').toLowerCase();
    if (wanted && !langsOf(d).includes(wanted)) {
      res.setHeader('Location', '/'); return res.status(302).end();
    }
    const lang = wanted || mainOf(d);
    if (wanted && wanted === mainOf(d)) { res.setHeader('Location', '/'); return res.status(301).end(); }
    const html = renderPage(tpl, d, lang, Boolean(wanted));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // Fast for visitors; owner edits appear within about a minute
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=86400');
    res.status(200).send(html);
  } catch (err) {
    // Never show an error page: fall back to the plain page (the script fills it in)
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(tpl || '<!doctype html><meta http-equiv="refresh" content="0;url=/page.html">');
  }
}
