// Nomad Studio welcome email. Sends the email the admin writes in Settings, through Gmail.
// Secrets it needs (Supabase > Edge Functions > Secrets): GMAIL_USER and GMAIL_APP_PASSWORD.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import nodemailer from 'npm:nodemailer@6.9.16';

const SITE = 'https://nomadstudio-app.github.io/';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const DEFAULTS = {
  enabled: true,
  subject: 'Welcome to Nomad Studio, {name}',
  heading: 'Welcome aboard, {name}.',
  body: 'Your account is ready.',
  show_button: true,
  button_text: 'Open Nomad Studio',
  show_tips: false,
  tips: '',
  signoff: 'Peace, love and good roads,\nBrandon',
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const fill = (s: string, name: string) => String(s ?? '').replaceAll('{name}', name);

function render(t: typeof DEFAULTS, name: string) {
  const paras = fill(t.body, name).split(/\n\s*\n/).filter(Boolean)
    .map((p) => `<p style="margin:0 0 16px">${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  const tips = t.show_tips ? fill(t.tips, name).split('\n').map((l) => l.trim()).filter(Boolean) : [];
  const tipsHtml = tips.length
    ? `<ul style="margin:0 0 20px;padding-left:20px;color:#4a3d33">${tips.map((l) => `<li style="margin:0 0 6px">${esc(l)}</li>`).join('')}</ul>`
    : '';
  const button = t.show_button
    ? `<p style="margin:8px 0 24px"><a href="${SITE}" style="display:inline-block;background:#6b4429;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">${esc(fill(t.button_text, name))}</a></p>`
    : '';
  const signoff = `<p style="margin:24px 0 0;color:#4a3d33">${esc(fill(t.signoff, name)).replace(/\n/g, '<br>')}</p>`;
  const html = `<!doctype html><html><body style="margin:0;background:#fbf8f3;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#2a211b">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e8ded2;border-radius:18px;padding:32px">
<div style="font-family:Georgia,serif;font-size:22px;font-weight:600;color:#6b4429;margin-bottom:24px">nomad</div>
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;line-height:1.15;margin:0 0 18px">${esc(fill(t.heading, name))}</h1>
<div style="font-size:16px;line-height:1.55">${paras}${tipsHtml}${button}${signoff}</div>
</div>
<p style="text-align:center;font-size:12px;color:#8a7a6c;margin-top:16px">You're getting this because you created a Nomad Studio account.</p>
</body></html>`;
  const text = [fill(t.heading, name), '', fill(t.body, name), '', ...tips.map((l) => '- ' + l), t.show_button ? `\n${fill(t.button_text, name)}: ${SITE}` : '', '', fill(t.signoff, name)].join('\n');
  return { subject: fill(t.subject, name), html, text };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const gmailUser = Deno.env.get('GMAIL_USER'), gmailPass = Deno.env.get('GMAIL_APP_PASSWORD');
    if (!secret) return json({ error: 'Server key missing' }, 500);
    if (!gmailUser || !gmailPass) return json({ error: 'Email is not set up yet: add GMAIL_USER and GMAIL_APP_PASSWORD secrets' }, 500);

    const admin = createClient(url, secret, { auth: { persistSession: false } });
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    const user = auth?.user;
    if (authError || !user) return json({ error: 'Not signed in' }, 401);

    const input = await req.json().catch(() => ({}));
    const { data: profile } = await admin.from('profiles').select('display_name,is_admin,welcome_sent_at').eq('id', user.id).maybeSingle();
    const isTest = input?.test === true;
    if (isTest && !profile?.is_admin) return json({ error: 'Only the admin can send a test' }, 403);

    const { data: row } = await admin.from('site_settings').select('value').eq('key', 'welcome_email').maybeSingle();
    const template = { ...DEFAULTS, ...(row?.value || {}), ...(isTest && input.template ? input.template : {}) };
    const name = (profile?.display_name || user.email?.split('@')[0] || 'there').toString();

    if (!isTest) {
      if (!template.enabled) return json({ skipped: 'Welcome email is turned off' });
      if (!user.email_confirmed_at) return json({ skipped: 'Email not confirmed yet' });
      // Claim the send first, so two tabs can never send it twice.
      const { data: claimed } = await admin.from('profiles').update({ welcome_sent_at: new Date().toISOString() })
        .eq('id', user.id).is('welcome_sent_at', null).select('id');
      if (!claimed?.length) return json({ skipped: 'Already sent' });
    }

    const mail = render(template, name);
    const transport = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: gmailUser, pass: gmailPass } });
    try {
      await transport.sendMail({ from: `"Nomad Studio" <${gmailUser}>`, to: user.email!, subject: mail.subject, html: mail.html, text: mail.text });
    } catch (e) {
      if (!isTest) await admin.from('profiles').update({ welcome_sent_at: null }).eq('id', user.id);
      throw e;
    }
    return json({ sent: true, to: user.email });
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
