/* Nomad Studio shared account settings. The publishable key is safe to share: row-level security protects the data. */
window.NOMAD_CLOUD = {
  url: 'https://wqvsjakvakarxblbjnsd.supabase.co',
  key: 'sb_publishable_6_gzzIajKF_7FtUmYiOTEQ_FbXJMVjJ',
  admin: 'brandonfrinzi@gmail.com',
  bucket: 'site-images'
};
window.nomadClient = function () {
  if (!window.supabase) return null;
  if (!window.__nomadSb) {
    var c = window.NOMAD_CLOUD;
    window.__nomadSb = window.supabase.createClient(c.url, c.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
  }
  return window.__nomadSb;
};
/* Public list of shared images (anyone can read). placement: hero | gallery | landing */
window.nomadImages = async function (placement) {
  var c = window.NOMAD_CLOUD, q = 'select=id,url,caption,placement,created_at&order=created_at.desc';
  if (placement) q += '&placement=eq.' + encodeURIComponent(placement);
  try {
    var r = await fetch(c.url + '/rest/v1/site_images?' + q, { headers: { apikey: c.key } });
    return r.ok ? await r.json() : [];
  } catch (e) { return []; }
};
