// Bloppitmania confirmation emails, sent through Amazon SES (AWS account of Bloppit LLC, us-east-1, bloppit.com
// verified with DKIM and the MAIL FROM domain mail.bloppit.com). No SDK: one signed HTTPS call to the SES v2 API.
// Environment (Netlify, functions scope): SES_ACCESS_KEY_ID, SES_SECRET_ACCESS_KEY, optional SES_REGION (us-east-1)
// and MAIL_FROM. Without the keys nothing is sent and the sign-up still works.
import { createHash, createHmac } from 'node:crypto';
const charter = (r) => r.type === 'charter';

export const FROM = 'Bloppitmania <hello@bloppit.com>';
export const ADDRESS = 'Bloppit LLC, 30 N Gould St # 71088, Sheridan, WY 82801, USA';
const SITE = 'https://bloppit.com';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const first = (name) => { const n = String(name || '').trim(); return n ? n : 'there'; };

// The words of each email: paragraphs of plain text, with {link|url} for a link. Both versions are made from them.
export function confirmEmail(kind, rec, updated = false, extra = {}) {
  const to = extra.to || rec.email;
  const hi = kind === 'district' ? 'Hi Steff,' : `Hi ${first(kind === 'official' ? rec.official.name : rec.lead || rec.name)},`;
  let subject, paras;
  if (kind === 'interest') {
    subject = 'You’re on the list for Bloppitmania 2027';
    paras = [
      hi,
      `Thank you for your interest in Bloppitmania 2027, the free online brick-building competition for US school teams in grades 3 to 8. We will email you at this address when team sign-up opens on 5 January 2027.`,
      `Registering your interest does not enter ${rec.school} or count towards the 400 teams. Sign-up runs from 5 January to 15 February, and Bloppitmania goes ahead only if at least 400 teams sign up.`,
      `Everything about it, including the dates, the prizes and the parent permission slip, is at {bloppit.com/mania|${SITE}/mania/}.`,
      `Questions? Just reply to this email.`,
    ];
  } else if (kind === 'official') {
    const t = rec.teams === 1 ? 'a team' : `${rec.teams} teams`;
    subject = `Please approve ${rec.school}’s entry in Bloppitmania 2027`;
    paras = [
      hi,
      `${rec.lead} (${rec.email}) has signed up ${t} of 10 students from ${rec.school}, ${rec.city}, ${rec.state}, for Bloppitmania 2027, the free online brick-building competition for US school teams in grades 3 to 8. They named you as the school official who approves the entry.`,
      `Students play without names, emails or accounts, using single-use codes from their teacher. Bloppit LLC keeps only their scores and build records under random IDs, for the competition alone, and deletes them after the results are checked. Players’ codes can only be switched on once you approve and parents have signed the permission form.`,
      `Please read the details and approve here (it takes a minute):
{${extra.link}|${extra.link}}`,
      `If you did not expect this, or do not want ${rec.school} to take part, you can simply ignore this email, or reply and tell us.`,
    ];
  } else if (kind === 'district') {
    // To Steff: a public school in IL, NY or CA has been approved and now waits for its district's own agreement.
    const t = rec.teams === 1 ? '1 team' : `${rec.teams} teams`;
    subject = `District agreement needed: ${rec.school}, ${rec.state}`;
    paras = [
      hi,
      `${rec.school} (${rec.city}, ${rec.state}, ${charter(rec) ? 'charter' : 'public'} school) has been approved by ${rec.approval.name} (${rec.approval.role}, ${rec.approval.email}). Because it is a ${charter(rec) ? 'charter' : 'public'} school in ${rec.state}, ${charter(rec) ? 'the charter school’s board' : 'its district'} has to sign its own student data agreement before the team lead can confirm the permission slips and the player codes can switch on.`,
      `Entry: ${t}. Team lead: ${rec.lead} (${rec.email}).`,
      `What to do:\n- ${charter(rec) ? `Ask ${rec.approval.name} who signs data agreements for the charter school (often its director, for its board).` : `Find the school's district and its technology or student data privacy office (the district website, or ask ${rec.approval.name}).`}\n- Ask whether they use the state's standard student data privacy agreement. If they do, sign theirs. If not, send our school agreement with the ${rec.state} addendum.\n- When it is signed, mark it done on the admin page. The team lead gets an email at once.`,
      `Admin page: {bloppit.com/mania/admin|${extra.link}}\nOur agreement: {bloppit.com/mania/agreement|${SITE}/mania/agreement/}`,
      `Aim to have it signed well before 17 February.`,
    ];
  } else if (kind === 'district-done') {
    subject = `${rec.school}: the student data agreement is done`;
    paras = [
      hi,
      `Good news: the student data agreement with ${charter(rec) ? 'your charter school’s board' : 'your district'} for Bloppitmania 2027 is signed, so ${rec.school}’s entry is fully approved.`,
      `Next: send the parent permission slip home with each of your players. When you have a signed slip for every player (keep them at school), confirm it here, and your player codes can be switched on:\n{${extra.link}|${extra.link}}`,
      `The permission slip: {bloppit.com/mania/bloppitmania-permission-slip.pdf|${SITE}/mania/bloppitmania-permission-slip.pdf}. Please don’t send us any student information.`,
    ];
  } else if (kind === 'approved') {
    subject = `${rec.school}’s entry in Bloppitmania 2027 is approved`;
    paras = [
      hi,
      `${rec.approval.name} (${rec.approval.role}) has approved ${rec.school}’s entry in Bloppitmania 2027.` + (rec.status === 'state' ? (charter(rec) ? ` Because ${rec.school} is a charter school in ${rec.state}, a student data agreement signed by your charter school’s board is also needed. We will contact the school about it and email you when it is done.` : ` Because ${rec.school} is a public school in ${rec.state}, your district’s own student data agreement is also needed. We will contact the district and email you when it is done.`) : ''),
      `Next: send the parent permission slip home with each of your players. When you have a signed slip for every player (keep them at school), confirm it here, and your player codes can be switched on:
{${extra.link}|${extra.link}}`,
      `The permission slip: {bloppit.com/mania/bloppitmania-permission-slip.pdf|${SITE}/mania/bloppitmania-permission-slip.pdf}. Please don’t send us any student information.`,
    ];
  } else {
    const t = rec.teams === 1 ? '1 team' : `${rec.teams} teams`;
    subject = updated ? `Your Bloppitmania 2027 sign-up is updated: ${rec.school}` : `You’re signed up for Bloppitmania 2027: ${rec.school}`;
    paras = [
      hi,
      updated ? `We’ve updated your sign-up for Bloppitmania 2027. Here’s what we now have:` : `Thank you for signing up for Bloppitmania 2027. Here’s what we have:`,
      `School: ${rec.school}, ${rec.city}, ${rec.state}\nTeams: ${t} of 10 students\nTeam lead: ${rec.lead} (${rec.email})` + (rec.official ? `\nSchool official: ${rec.official.name}, ${rec.official.role} (${rec.official.email})` : ''),
      ...(rec.official && rec.status === 'official' ? [`We have emailed ${rec.official.name} a link to approve your school’s entry. Your player codes can only be switched on once they do.`] : []),
      `What happens next:\n- 15 February: sign-up closes.\n- 17 February: if 400 teams have signed up, we confirm Bloppitmania by email. If not, we cancel it and tell you. Either way, you’ll have spent nothing.\n- 17 to 26 February: send the parent permission slip home with each player. Once the slips are back (they stay at school), you get 10 free player codes per team.\n- 1 March to 15 April: the regional round.`,
      `You can print the permission slip now: {bloppit.com/mania/bloppitmania-permission-slip.pdf|${SITE}/mania/bloppitmania-permission-slip.pdf}.`,
      `To change anything, send the form at {bloppit.com/mania|${SITE}/mania/} again with the same email and school name, or reply to this email. Please don’t send us any student information.`,
    ];
  }
  const sign = `Steffin du Preez\nBloppit: World of Bricks`;
  const foot = kind === 'district' ? `A note from bloppit.com/mania to Bloppit, not sent to anyone else.\n${ADDRESS}` : `You’re getting this because ${to} was entered at bloppit.com/mania. If that wasn’t you, or you’d rather not hear from us, reply “stop” and we will remove you.\n${ADDRESS}`;
  const linkText = (p) => p.replace(/\{([^|}]+)\|([^}]+)\}/g, (_, t, u) => (t.startsWith('bloppit.com') ? u : `${t} (${u})`));
  const linkHtml = (p) => esc(p).replace(/\{([^|}]+)\|([^}]+)\}/g, (_, t, u) => `<a href="${u}" style="color:#0369BD">${t}</a>`).replace(/\n/g, '<br>');
  const text = [...paras, sign, '--', foot].map(linkText).join('\n\n') + '\n';
  const html = `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#f4f6f8">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden">
<a href="${SITE}/mania/"><img src="${SITE}/mania/email-header.png" width="600" alt="Bloppitmania 2027: the free online brick-building competition for US school teams" style="display:block;width:100%;max-width:600px;height:auto;border:0"></a>
<div style="padding:26px 24px 24px;font:16px/1.5 Arial,Helvetica,sans-serif;color:#142022">
${paras.map((p) => `<p style="margin:0 0 14px">${linkHtml(p)}</p>`).join('\n')}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 0;border-top:1px solid #e3e8ec;padding-top:16px"><tr>
<td style="padding:16px 14px 0 0;vertical-align:top"><img src="${SITE}/art/bloppit-avatar.png" width="56" height="56" alt="Bloppit the otter" style="display:block;border:0;border-radius:50%"></td>
<td style="padding:16px 0 0;font:14px/1.45 Arial,Helvetica,sans-serif;color:#142022"><b style="font-size:16px">Steffin du Preez</b><br>Bloppit: World of Bricks<br><a href="${SITE}/" style="color:#0369BD">bloppit.com</a> &middot; <a href="mailto:hello@bloppit.com" style="color:#0369BD">hello@bloppit.com</a></td>
</tr></table>
</div>
</div>
<p style="max-width:600px;margin:14px auto 0;font:12px/1.5 Arial,Helvetica,sans-serif;color:#5b6770">${linkHtml(foot)}</p>
</body></html>`;
  return { subject, text, html };
}

// AWS Signature Version 4 for one POST with a JSON body.
export function signRequest({ region, accessKeyId, secretAccessKey, host, path, body, now = new Date() }) {
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const service = 'ses';
  const hash = (s) => createHash('sha256').update(s, 'utf8').digest('hex');
  const hmac = (k, s) => createHmac('sha256', k).update(s, 'utf8').digest();
  const headers = { 'content-type': 'application/json', host, 'x-amz-date': amzDate };
  const signed = Object.keys(headers).sort();
  const canonical = ['POST', path, '', ...signed.map((h) => `${h}:${headers[h]}`), '', signed.join(';'), hash(body)].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, hash(canonical)].join('\n');
  let k = hmac('AWS4' + secretAccessKey, day);
  k = hmac(k, region); k = hmac(k, service); k = hmac(k, 'aws4_request');
  const sig = createHmac('sha256', k).update(toSign, 'utf8').digest('hex');
  return {
    'content-type': headers['content-type'], 'x-amz-date': amzDate,
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signed.join(';')}, Signature=${sig}`,
  };
}

// Sends one email. Returns { sent: true, id } or { sent: false, why }. Never throws.
export async function sendEmail({ to, subject, text, html }, env = process.env, fetchImpl = fetch) {
  const accessKeyId = env.SES_ACCESS_KEY_ID, secretAccessKey = env.SES_SECRET_ACCESS_KEY;
  if (!accessKeyId || !secretAccessKey) return { sent: false, why: 'no keys' };
  const region = env.SES_REGION || 'us-east-1';
  const host = `email.${region}.amazonaws.com`, path = '/v2/email/outbound-emails';
  const body = JSON.stringify({
    FromEmailAddress: env.MAIL_FROM || FROM,
    Destination: { ToAddresses: [to] },
    ReplyToAddresses: ['hello@bloppit.com'],
    Content: { Simple: {
      Subject: { Data: subject, Charset: 'UTF-8' },
      Body: { Text: { Data: text, Charset: 'UTF-8' }, Html: { Data: html, Charset: 'UTF-8' } },
    } },
  });
  try {
    const r = await fetchImpl(`https://${host}${path}`, { method: 'POST', headers: signRequest({ region, accessKeyId, secretAccessKey, host, path, body }), body });
    const out = await r.text();
    if (!r.ok) return { sent: false, why: `SES ${r.status}: ${out.slice(0, 300)}` };
    let id = ''; try { id = JSON.parse(out).MessageId || ''; } catch {}
    return { sent: true, id };
  } catch (e) {
    return { sent: false, why: String(e && e.message || e) };
  }
}
