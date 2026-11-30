const SITE = 'https://labaievitree.fr';
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function imageUrl(value) {
  try { const u = new URL(value, SITE); return ['http:', 'https:'].includes(u.protocol) ? u.href : null; } catch { return null; }
}
export default async function handler(req, res) {
  const slug = typeof req.query.slug === 'string' ? req.query.slug : '';
  try {
    const origin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : SITE;
    const headers = {};
    if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) headers['x-vercel-protection-bypass'] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    const shell = await fetch(`${origin}/`, { headers });
    if (!shell.ok) throw new Error(`HTML: ${shell.status}`);
    let html = await shell.text();
    if (!html.includes('id="root"')) throw new Error('HTML React absent');
    let film = null;
    try {
      const base = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
      const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
      if (!base || !key) throw new Error('Variables Supabase absentes');
      const url = new URL('/rest/v1/films', base);
      url.search = new URLSearchParams({select:'titre,slug,synopsis,miniature_url,vimeo_id,realisateur_1,realisateur_2',slug:`eq.${slug}`,is_published:'eq.true',limit:'1'}).toString();
      const response = await fetch(url, {headers:{apikey:key}});
      if (!response.ok) throw new Error(`Supabase: ${response.status}`);
      [film] = await response.json();
    } catch (error) { console.error('Open Graph:', error.message); }
    if (film) {
      const title = `${film.titre} — La Baie Vitrée`;
      const directors = [film.realisateur_1,film.realisateur_2].filter(Boolean).join(' & ');
      const description = [directors && `Un film de ${directors}.`,film.synopsis || 'Découvrez ce film gratuitement sur La Baie Vitrée.'].filter(Boolean).join(' ').replace(/\s+/g,' ').slice(0,300);
      const raw = String(film.vimeo_id || '');
      const vimeo = raw.match(/^\d+$/)?.[0] || raw.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1];
      const image = (film.miniature_url && imageUrl(film.miniature_url)) || (vimeo && `https://vumbnail.com/${vimeo}.jpg`) || `${SITE}/og-image.jpg`;
      const canonical = `${SITE}/projet/${encodeURIComponent(film.slug)}`;
      html = html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'').replace(/<meta\b[^>]*(?:property\s*=\s*["']og:[^"']+|name\s*=\s*["'](?:twitter:[^"']+|description)["'])[^>]*>/gi,'');
      const tags = [`<title>${escapeHtml(title)}</title>`, `<meta name="description" content="${escapeHtml(description)}">`, ...Object.entries({'og:title':title,'og:description':description,'og:image':image,'og:url':canonical,'og:type':'website','og:site_name':'La Baie Vitrée','twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,'twitter:image':image}).map(([k,v])=>`<meta ${k.startsWith('og:')?'property':'name'}="${k}" content="${escapeHtml(v)}">`)].join('\n');
      html = html.replace('</head>', () => `${tags}\n</head>`);
    }
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Cache-Control',film?'public, max-age=0, s-maxage=300':'no-store');
    return res.status(200).send(html);
  } catch(error) {
    console.error('Projet HTML:',error.message);
    return res.status(503).send('Page temporairement indisponible.');
  }
}
