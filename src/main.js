// PostLook web app: rendering and events. Data comes from ./api.js; copy from ../data/*.json.
import './styles.css';
import * as api from './api.js';
import AUDIENCES from '../data/audiences.json';
import CHALLENGE from '../data/challenge.json';

let posts = [], gaps = [], me = null;
let view = 'foryou', aud = 'all', profile = null, seen = 0;
const openC = new Set();
try { seen = +localStorage.getItem('pl_seen') || 0; } catch (e) { /* ignore */ }
const AUDKEY = { all: 'all', parents: 'Parents', teachers: 'Teachers', field: 'Field' };
const AUDS = AUDIENCES.map((a) => [AUDKEY[a.key], a.label]);
const meHandle = () => me?.profile?.handle || '';

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ini=n=>String(n).split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();
const ago=t=>{const m=Math.max(1,Math.round((Date.now()-t)/6e4));return m<60?m+'m':m<1440?Math.round(m/60)+'h':Math.round(m/1440)+'d'};
const safe=u=>/^https:\/\//i.test(u||'')?u:'';
const hueOf=p=>Number.isFinite(+p.hue)?+p.hue:232;
const quick=p=>(+p.prompts)*(+p.mins);
const fmtT=m=>m<60?m+' min':Math.floor(m/60)+'h '+(m%60?m%60+'m':'');
const icons={heart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/></svg>',chat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v11H9l-5 4z"/></svg>',open:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>'};

/* generated app artwork: a phone screen in the post's hue */
function art(p,mini){
  let s=0;for(const ch of String(p.id))s=(s*31+ch.charCodeAt(0))%2147483647;s=s||7;
  const r=()=>(s=s*16807%2147483647)/2147483647;
  const h=hueOf(p),a=`hsl(${h} 85% 58%)`,b=`hsl(${(h+40)%360} 90% 66%)`,d=`hsl(${h} 70% 22%)`,g='g'+esc(p.id);
  if(mini)return `<svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" fill="${a}"/><circle cx="${10+r()*16}" cy="${10+r()*16}" r="9" fill="${b}"/><rect x="11" y="7" width="14" height="22" rx="3" fill="#fff" opacity=".9"/></svg>`;
  let blobs='';for(let i=0;i<7;i++)blobs+=`<circle cx="${(r()*320).toFixed(0)}" cy="${(r()*200).toFixed(0)}" r="${(14+r()*46).toFixed(0)}" fill="#fff" opacity="${(.06+r()*.12).toFixed(2)}"/>`;
  let rows='';const kind=Math.floor(r()*3);
  if(kind===0){for(let i=0;i<4;i++)rows+=`<rect x="126" y="${70+i*22}" width="68" height="16" rx="5" fill="${i===1?a:'#eef0fb'}"/><circle cx="185" cy="${78+i*22}" r="4" fill="${i===1?'#fff':b}"/>`}
  else if(kind===1){for(let i=0;i<9;i++)rows+=`<rect x="${128+(i%3)*22}" y="${72+Math.floor(i/3)*24}" width="18" height="20" rx="5" fill="${r()>.5?a:'#eef0fb'}"/>`}
  else{rows=`<circle cx="160" cy="104" r="28" fill="none" stroke="#eef0fb" stroke-width="9"/><circle cx="160" cy="104" r="28" fill="none" stroke="${a}" stroke-width="9" stroke-dasharray="${(60+r()*100).toFixed(0)} 200" transform="rotate(-90 160 104)" stroke-linecap="round"/><rect x="134" y="146" width="52" height="10" rx="5" fill="${b}"/>`}
  return `<svg class="art" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Preview of ${esc(p.title)}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="320" height="200" fill="url(#${g})"/>${blobs}<ellipse cx="166" cy="196" rx="60" ry="8" fill="${d}" opacity=".35"/><rect x="114" y="22" width="92" height="172" rx="16" fill="${d}"/><rect x="118" y="26" width="84" height="164" rx="13" fill="#fff"/><rect x="146" y="31" width="28" height="5" rx="2.5" fill="${d}" opacity=".5"/><rect x="128" y="46" width="44" height="9" rx="4" fill="${d}"/><rect x="128" y="58" width="30" height="5" rx="2.5" fill="#c9cce0"/>${rows}<rect x="118" y="26" width="6" height="164" fill="#fff" opacity=".25"/></svg>`;
}


function sorted() {
  let l = [...posts];
  if (profile) return l.filter((p) => p.handle === profile).sort((a, b) => b.at - a.at);
  if (aud !== 'all') l = l.filter((p) => p.aud === aud);
  if (view === 'new') return l.sort((a, b) => b.at - a.at);
  if (view === 'top') return l.sort((a, b) => b.likes - a.likes);
  if (view === 'quick') return l.sort((a, b) => quick(a) - quick(b));
  return l.sort((a, b) => score(b) - score(a));
}
function score(p) { const hrs = (Date.now() - p.at) / 36e5; return (p.likes + p.comments.length * 4) / Math.pow(hrs + 2, 1.2) + 40 / Math.sqrt(quick(p) + 1); }
function similar(p) {
  return posts.filter((q) => q.id !== p.id).map((q) => ({ q, s: q.tags.filter((t) => p.tags.includes(t)).length * 3 + (q.aud === p.aud ? 2 : 0) + (q.model && q.model === p.model ? 1 : 0) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 4).map((x) => x.q);
}
function audLabel(p) { return p.aud === 'Parents' ? 'parents' : p.aud === 'Teachers' ? 'teachers' : (p.field || 'any field'); }

function card(p){
  const u=safe(p.url),sim=similar(p),open=openC.has(p.id);
  return `<article class="card" data-id="${esc(p.id)}">
  <div class="ch"><button class="av" data-prof="${esc(p.handle)}" style="background:hsl(${hueOf(p)} 70% 45%)" aria-label="${esc(p.name)} profile">${esc(ini(p.name))}</button>
  <button class="who" data-prof="${esc(p.handle)}"><b>${esc(p.name)}</b><span>@${esc(p.handle)} · ${ago(p.at)}${p.chal?' · Weekly challenge':''}</span></button></div>
  ${art(p)}
  <div class="cb"><span class="for">For ${esc(audLabel(p))}</span><h2>${esc(p.title)}</h2>${p.gap?`<div class="gap"><b>Bottleneck it crushes</b>${esc(p.gap)}</div>`:''}<p>${esc(p.desc)}</p>
  <div class="lap"><span class="chip t">${+p.prompts} prompt${+p.prompts===1?'':'s'}</span><span class="chip t">${esc(fmtT(+p.mins))}</span>${quick(p)<=20?'<span class="chip q">Quick build</span>':''}${p.model?`<span class="chip">${esc(p.model)}</span>`:''}${p.tags.map(t=>`<span class="chip">#${esc(t)}</span>`).join('')}</div></div>
  <div class="acts"><button class="act ${p.liked?'liked':''}" data-like aria-pressed="${p.liked}">${icons.heart}<span>${p.likes}</span></button>
  <button class="act" data-cm aria-expanded="${open}">${icons.chat}<span>${p.comments.length}</span></button>
  <button class="act report" data-report>Report</button>${u?`<a class="act open" href="${esc(u)}" target="_blank" rel="noopener">${icons.open}Open app</a>`:''}</div>
  ${open?`<div class="cm">${p.comments.map(c=>`<div class="c"><span class="av" style="background:hsl(${+c.hue||232} 70% 45%)">${esc(ini(c.who))}</span><div><b>${esc(c.who)}</b><span>${ago(c.at)}</span><p>${esc(c.text)}</p></div></div>`).join('')||'<p class="note">No comments yet. Say something nice or useful.</p>'}
  <form class="cf" data-cf><input aria-label="Write a comment" placeholder="Add a comment" maxlength="280"><button>Send</button></form></div>`:''}
  ${sim.length?`<div class="more"><span class="ml">More like this</span>${sim.map(q=>`<button class="mini" data-jump="${esc(q.id)}">${art(q,1)}${esc(q.title)}</button>`).join('')}</div>`:''}
  </article>`;
}


function gapBoard() {
  const l = [...gaps].sort((a, b) => b.votes - a.votes).slice(0, 6);
  return `<div class="gl">${l.map((g) => `<div class="gi" data-gid="${esc(g.id)}"><p>${esc(g.text)}</p><div><button class="vote ${g.voted ? 'on' : ''}" data-vote aria-pressed="${g.voted}">Me too · ${+g.votes}</button><button class="build" data-build>Build this</button></div></div>`).join('')}</div>
  <form class="cf" data-gf style="margin-top:10px"><input aria-label="Post a bottleneck" placeholder="Post a bottleneck you have" maxlength="120"><button>Add</button></form>`;
}

const TABS = [['foryou', 'For you'], ['new', 'Newest'], ['top', 'Most liked'], ['quick', 'Quickest']];
function render() {
  const tabs = TABS.map(([k, l]) => `<button data-tab="${k}" class="${!profile && view === k ? 'on' : ''}">${l}</button>`).join('');
  $('#tabs').innerHTML = tabs; $('#btabs').innerHTML = tabs;
  $('#me').setAttribute('aria-label', me?.profile ? 'My profile' : 'Sign in');
  const list = sorted(); let top = '';
  const pills = `<div class="pills" role="group" aria-label="Who it's for">${AUDS.map(([k, l]) => `<button data-aud="${k}" class="${aud === k ? 'on' : ''}" aria-pressed="${aud === k}">${esc(l)}</button>`).join('')}</div>`;
  const chal = `<small>Weekly challenge · ends ${esc(CHALLENGE.ends)}</small><h3>${esc(CHALLENGE.title)}</h3>`;
  if (profile) {
    const mine = posts.filter((p) => p.handle === profile), f = mine[0] || { name: profile === meHandle() ? me.profile.name : profile, hue: me?.profile?.hue ?? 230 };
    const likes = mine.reduce((s, p) => s + p.likes, 0);
    top = `<button class="back" data-tab="${view}">← Back to feed</button><section class="prof"><span class="av" style="background:hsl(${hueOf(f)} 70% 45%)">${esc(ini(f.name))}</span><div><h2>${esc(f.name)}</h2><div class="note">@${esc(profile)}</div><div class="stats"><span><b>${mine.length}</b> apps</span><span><b>${likes}</b> likes</span>${mine.length ? `<span><b>${mine.reduce((a, p) => a + +p.prompts, 0)}</b> prompts total</span>` : ''}</div></div>${profile === meHandle() ? '<button class="back" id="signout" style="margin-inline-start:auto">Sign out</button>' : ''}</section>`;
    if (!mine.length) top += `<div class="empty">${profile === meHandle() ? 'Your profile is just your apps. Post your first one and it shows up here.' : 'No apps yet.'}</div>`;
  } else {
    top = `<div class="mission"><h1>Find the gap. Find the bottleneck. Crush it.</h1><p>Small apps that solve real problems for parents, teachers and anyone with a job to do.</p></div>${pills}<div class="chal mchal">${chal}<button data-chal>Enter now</button></div><div class="box mchal"><h3>Bottlenecks wanted</h3>${gapBoard()}</div>`;
    if (!list.length) top += '<div class="empty">No apps for this group yet. Be the first to post one.</div>';
  }
  const hasSample = list.some((p) => p.sample);
  $('#feed').innerHTML = top + list.map(card).join('') + (hasSample ? '<p class="note">These are sample posts so the feed isn\'t empty. Their links are placeholders.</p>' : '');
  const lb = [...posts].sort((a, b) => quick(a) - quick(b)).slice(0, 5);
  $('#rail').innerHTML = `<div class="chal">${chal}<p>${esc(CHALLENGE.blurb)}</p><button data-chal>Enter now</button></div>
  <div class="box"><h3>Bottlenecks wanted</h3><p class="note" style="margin-bottom:10px">Real problems people want solved. Vote with "me too" or build one.</p>${gapBoard()}</div>
  <div class="box"><h3>Quickest builds</h3><div class="lb">${lb.map((p, i) => `<i>${i + 1}</i><button data-jump="${esc(p.id)}">${esc(p.title)}</button><em>${+p.prompts}p · ${+p.mins}m</em>`).join('')}</div></div>
  <div class="box"><h3>House rule</h3><div class="rule"><p>Identify the gaps, find the bottlenecks, crush them with sharp reasoning.</p><p><b>Minimize</b> the technology.</p><p><b>Optimize</b> the opportunity.</p><p><b>Strategize</b> within both.</p><p><a href="#guidelines" data-guide>Community guidelines</a></p></div></div>`;
  const n = notifs().filter((x) => x.at > seen).length; $('#nbadge').textContent = n; $('#nbadge').classList.toggle('hide', !n);
}
function notifs() {
  const h = meHandle(); if (!h) return [];
  const out = [];
  for (const p of posts) if (p.handle === h) for (const c of p.comments) if (c.h !== h) out.push({ ...c, title: p.title });
  for (const p of posts) if (p.handle === h && p.likes > 0) out.push({ who: p.likes + (p.likes === 1 ? ' person' : ' people'), text: 'liked your app', title: p.title, at: p.at, like: 1 });
  return out.sort((a, b) => b.at - a.at);
}

let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('hide'); clearTimeout(tt); tt = setTimeout(() => t.classList.add('hide'), 3500); }
async function refresh() {
  try { [posts, gaps] = await Promise.all([api.listApps(me), api.listGaps(me)]); } catch (e) { toast('Could not load the feed. Check your connection.'); }
  render();
}

// ---------- sign-in ----------
let afterAuth = null;
function needMe(then) {
  if (me?.profile) return true;
  afterAuth = then || null; openAuth(); return false;
}
function openAuth() {
  const step2 = Boolean(me && !me.profile);
  $('#astep1').classList.toggle('hide', step2); $('#astep2').classList.toggle('hide', !step2);
  $('#atitle').textContent = step2 ? 'Set up your profile' : 'Join PostLook';
  $('#anote').textContent = step2 ? 'Your profile is just your apps.' : (api.live ? "We'll email you a sign-in link. No password." : 'Demo mode: no email is sent. Data stays in this browser.');
  $('#ago').textContent = step2 ? 'Save' : (api.live ? 'Send link' : 'Continue');
  $('#aerr').textContent = ''; $('#auth').classList.remove('hide');
  (step2 ? $('#aname') : $('#aemail')).focus();
}
$('#aform').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#aerr').textContent = '';
  try {
    if (!me) {
      const email = $('#aemail').value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) { $('#aerr').textContent = 'Enter a valid email.'; return; }
      const r = await api.signIn(email);
      if (r.sent) { $('#anote').textContent = 'Check your email for the sign-in link, then come back here.'; $('#ago').disabled = true; return; }
      me = await api.getMe(); openAuth(); return;
    }
    const name = $('#aname').value.trim(), handle = $('#ahandle').value.trim().toLowerCase().replace(/^@/, '');
    if (!name) { $('#aerr').textContent = 'Add your name.'; return; }
    if (!/^[a-z0-9_]{3,20}$/.test(handle)) { $('#aerr').textContent = 'Handle: 3 to 20 lowercase letters, numbers or _.'; return; }
    if (!$('#aadult').checked) { $('#aerr').textContent = 'You must be 18 or older to join.'; return; }
    await api.saveProfile(me, { name, handle, hue: Math.floor(Math.random() * 360) });
    me = await api.getMe(); $('#auth').classList.add('hide'); await refresh();
    if (afterAuth) { const f = afterAuth; afterAuth = null; f(); }
  } catch (err) { $('#aerr').textContent = err.message || 'Something went wrong. Try again.'; }
});
$('#acancel').onclick = () => { $('#auth').classList.add('hide'); afterAuth = null; };
api.onAuth(async () => { me = await api.getMe(); if (me && !me.profile) openAuth(); refresh(); });

// ---------- events ----------
document.addEventListener('click', async (e) => {
  const t = e.target.closest('button,a'); if (!t) return;
  const el = t.closest('.card'), p = el && posts.find((x) => x.id === el.dataset.id);
  if (t.hasAttribute('data-guide') || t.id === 'aguide') { e.preventDefault(); $('#guide').classList.remove('hide'); return; }
  if (t.id === 'signout') { await api.signOut(); me = null; profile = null; refresh(); return; }
  if (t.dataset.tab) { view = t.dataset.tab; profile = null; render(); scrollTo({ top: 0 }); return; }
  if (t.dataset.aud) { aud = t.dataset.aud; render(); return; }
  const gi = t.closest('[data-gid]'), g = gi && gaps.find((x) => x.id === gi.dataset.gid);
  if (g && t.hasAttribute('data-vote')) {
    if (!needMe()) return;
    g.voted = !g.voted; g.votes += g.voted ? 1 : -1; render();
    try { await api.setVote(me, g, g.voted); } catch (err) { toast('Vote not saved.'); }
    return;
  }
  if (g && t.hasAttribute('data-build')) { if (needMe(() => openCompose(false, g))) openCompose(false, g); return; }
  if (t.dataset.prof) { profile = t.dataset.prof; render(); scrollTo({ top: 0 }); return; }
  if (t.dataset.jump) { profile = null; render(); document.querySelector(`.card[data-id="${CSS.escape(t.dataset.jump)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (t.hasAttribute('data-chal')) { if (needMe(() => openCompose(true))) openCompose(true); return; }
  if (p && t.hasAttribute('data-like')) {
    if (!needMe()) return;
    p.liked = !p.liked; p.likes += p.liked ? 1 : -1; render();
    document.querySelector(`.card[data-id="${CSS.escape(p.id)}"] [data-like] svg`)?.classList.add('pop');
    try { await api.setLike(me, p, p.liked); } catch (err) { toast('Like not saved.'); }
    return;
  }
  if (p && t.hasAttribute('data-cm')) { openC.has(p.id) ? openC.delete(p.id) : openC.add(p.id); render(); document.querySelector(`.card[data-id="${CSS.escape(p.id)}"] .cf input`)?.focus(); return; }
  if (p && t.hasAttribute('data-report')) {
    if (!needMe()) return;
    try { await api.report(me, p, 'Reported from feed'); toast('Thanks. We will review this post.'); } catch (err) { toast('Report not sent.'); }
  }
});
document.addEventListener('submit', async (e) => {
  if (e.target.hasAttribute('data-gf')) {
    e.preventDefault(); const v = e.target.querySelector('input').value.trim(); if (!v) return;
    if (!needMe()) return;
    try { await api.addGap(me, v); await refresh(); } catch (err) { toast('Bottleneck not saved.'); }
    return;
  }
  const f = e.target.closest('[data-cf]'); if (!f) return; e.preventDefault();
  const id = f.closest('.card').dataset.id, p = posts.find((x) => x.id === id), v = f.querySelector('input').value.trim();
  if (!p || !v || !needMe()) return;
  p.comments.push({ who: me.profile.name, h: me.profile.handle, hue: me.profile.hue, text: v, at: Date.now() }); render();
  document.querySelector(`.card[data-id="${CSS.escape(id)}"] .cf input`)?.focus();
  try { await api.addComment(me, p, v); } catch (err) { toast('Comment not saved.'); }
});
$('#home').onclick = () => { profile = null; view = 'foryou'; render(); scrollTo({ top: 0 }); };
$('#me').onclick = () => { if (needMe()) { profile = meHandle(); render(); scrollTo({ top: 0 }); } };
$('#newpost').onclick = () => { if (needMe(() => openCompose(false))) openCompose(false); };
$('#cancel').onclick = () => $('#compose').classList.add('hide');
$('#gclose').onclick = () => $('#guide').classList.add('hide');
function openCompose(ch, g) {
  $('#perr').textContent = ''; $('#pchal').checked = ch;
  if (g) {
    $('#pgap').value = g.text.replace(/^[^:]+:\s*/, '');
    const a = g.aud || 'Field'; $('#paud').value = ['Parents', 'Teachers'].includes(a) ? a : 'Field';
    if (a === 'Field' && /^[^:]+:/.test(g.text)) $('#pfield').value = g.text.split(':')[0];
  }
  $('#compose').classList.remove('hide'); $('#ptitle').focus();
}
$('#cform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('#ptitle').value.trim(), url = $('#purl').value.trim(), desc = $('#pdesc').value.trim(), pr = +$('#pprompts').value, mi = +$('#pmins').value;
  const gap = $('#pgap').value.trim(), au = $('#paud').value, fld = $('#pfield').value.trim();
  const err = !title ? 'Give your app a name.' : !gap ? 'Say what bottleneck it crushes.' : !safe(url) ? 'Add a link that starts with https://' : !(pr >= 1) || !(mi >= 1) ? 'Prompts and minutes need to be at least 1.' : '';
  if (err) { $('#perr').textContent = err; return; }
  const p = { title, url, desc, prompts: pr, mins: mi, model: $('#pmodel').value, aud: au, field: au === 'Field' ? fld : '', gap, tags: $('#ptags').value.split(',').map((s) => s.trim().replace(/^#/, '').toLowerCase()).filter(Boolean).slice(0, 5), hue: Math.floor(Math.random() * 360), chal: $('#pchal').checked };
  try { await api.postApp(me, p); } catch (er) { $('#perr').textContent = er.message; return; }
  $('#cform').reset(); $('#compose').classList.add('hide'); view = 'new'; profile = null; await refresh(); scrollTo({ top: 0 });
});
$('#bell').onclick = () => {
  if (!needMe()) return;
  const l = notifs();
  $('#nlist').innerHTML = l.length ? l.map((n) => `<div class="nt"><span class="av" style="width:34px;height:34px;font-size:12px;background:hsl(${+n.hue || 340} 70% 50%)">${n.like ? '♥' : esc(ini(n.who))}</span><div><b>${esc(n.who)}</b> ${n.like ? esc(n.text) + ' <b>' + esc(n.title) + '</b>' : 'commented on <b>' + esc(n.title) + '</b>: ' + esc(n.text)}<span>${ago(n.at)} ago</span></div></div>`).join('') : '<p class="note">When people like or comment on your apps, it shows up here.</p>';
  $('#notes').classList.remove('hide'); seen = Date.now(); try { localStorage.setItem('pl_seen', seen); } catch (er) { /* ignore */ } render();
};
$('#nclose').onclick = () => $('#notes').classList.add('hide');
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const id of ['#compose', '#notes', '#auth', '#guide']) $(id).classList.add('hide'); });

if (!api.live) document.body.insertAdjacentHTML('afterbegin', '<div class="demo">Demo mode: Supabase isn\'t connected yet, so posts stay in this browser.</div>');
render();
(async () => { me = await api.getMe(); if (me && !me.profile) openAuth(); refresh(); })();
