import { readFile } from 'node:fs/promises';
import { list } from '@vercel/blob';
import { blobAuth, blobConfigured } from './_blob.js';

const ROOT = new URL('../', import.meta.url);

export async function readSiteFile(name, req) {
  try {
    return await readFile(new URL(name, ROOT), 'utf8');
  } catch (err) {
    // Fallback: fetch the static file from this same deployment
    const host = req?.headers?.['x-forwarded-host'] || req?.headers?.host;
    if (!host) throw err;
    const r = await fetch(`https://${host}/${name}`);
    if (!r.ok) throw err;
    return r.text();
  }
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
export function withDefaults(saved, def) {
  if (!isObj(saved) || !isObj(def)) return saved === undefined ? def : saved;
  const out = { ...saved };
  for (const k of Object.keys(def)) out[k] = k in saved ? withDefaults(saved[k], def[k]) : def[k];
  return out;
}

// Latest content saved by the owner, completed with the starter content
export async function loadContent(req) {
  const defaults = JSON.parse(await readSiteFile('content/site.json', req));
  if (!blobConfigured(req)) return defaults;
  try {
    const { blobs } = await list({ prefix: 'content/', limit: 1000, ...blobAuth(req) });
    if (!blobs.length) return defaults;
    blobs.sort((a, b) => (a.pathname < b.pathname ? 1 : -1));
    const r = await fetch(blobs[0].url);
    if (!r.ok) return defaults;
    return withDefaults(await r.json(), defaults);
  } catch (_) {
    return defaults;
  }
}

export const SITE = 'https://gildadilanga.it';
export const langsOf = d => (Array.isArray(d.languages) && d.languages.length ? d.languages : ['it']);
export const mainOf = d => (langsOf(d).includes(d.defaultLanguage) ? d.defaultLanguage : langsOf(d)[0]);
export const urlFor = (d, l) => (l === mainOf(d) ? `${SITE}/` : `${SITE}/${l}/`);
