// Data layer. Live mode talks to Supabase; demo mode (no keys) keeps data in this browser.
// Every function returns the same normalized shapes, so main.js never knows which mode it is in.
import { createClient } from '@supabase/supabase-js';
import samples from '../data/samples.json';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const live = Boolean(URL_ && KEY);
const sb = live ? createClient(URL_, KEY) : null;

const H = 36e5;
const AUD = { parents: 'Parents', teachers: 'Teachers', field: 'Field' };
const AUD_DB = { Parents: 'parents', Teachers: 'teachers', Field: 'field' };

// Normalized shapes
function sampleApps() {
  const now = Date.now();
  return samples.apps.map((p) => ({
    id: p.id, title: p.title, name: p.author.name, handle: p.author.handle, hue: p.author.hue,
    aud: AUD[p.audience], field: p.field || '', gap: p.bottleneck, desc: p.description, url: p.url,
    prompts: p.prompts, mins: p.minutes, model: p.model || '', tags: p.tags, likes: p.likes, liked: false,
    chal: p.is_challenge, at: now - p.hours_ago * H, sample: true,
    comments: p.comments.map((c) => ({ who: c.name, h: c.handle, hue: c.hue, text: c.body, at: now - c.hours_ago * H })),
  }));
}
function sampleGaps() {
  const now = Date.now();
  return samples.bottlenecks.map((g) => ({ id: g.id, text: g.body, aud: AUD[g.audience] || '', votes: g.votes, voted: false, at: now - g.hours_ago * H, sample: true }));
}

// ---------- demo store ----------
const LS = 'postlook_demo_v1';
function demoLoad() {
  try { const d = JSON.parse(localStorage.getItem(LS)); if (d && d.apps) return d; } catch (e) { /* ignore */ }
  return { apps: sampleApps(), gaps: sampleGaps(), me: null };
}
let demo = live ? null : demoLoad();
function demoSave() { try { localStorage.setItem(LS, JSON.stringify(demo)); } catch (e) { /* ignore */ } }

// ---------- auth ----------
export async function getMe() {
  if (!live) return demo.me;
  const { data } = await sb.auth.getSession();
  const u = data.session?.user;
  if (!u) return null;
  const { data: p } = await sb.from('profiles').select('*').eq('id', u.id).maybeSingle();
  return { id: u.id, email: u.email, profile: p ? { name: p.display_name, handle: p.handle, hue: p.hue } : null };
}
export function onAuth(cb) { if (live) sb.auth.onAuthStateChange(() => cb()); }
export async function signIn(email) {
  if (!live) { demo.me = { id: 'demo', email, profile: null }; demoSave(); return { demo: true }; }
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
  if (error) throw error;
  return { sent: true };
}
export async function signOut() { if (!live) { demo.me = null; demoSave(); return; } await sb.auth.signOut(); }
export async function saveProfile(me, { name, handle, hue }) {
  if (!live) { demo.me.profile = { name, handle, hue }; demoSave(); return; }
  const { error } = await sb.from('profiles').upsert({ id: me.id, display_name: name, handle, hue, is_adult: true });
  if (error) throw new Error(error.code === '23505' ? 'That handle is taken.' : error.message);
}

// ---------- reads ----------
export async function listApps(me) {
  if (!live) return demo.apps;
  const { data: rows, error } = await sb.from('app_feed').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  if (!rows.length) return sampleApps();
  const ids = rows.map((r) => r.id);
  const [{ data: cm }, { data: mine }] = await Promise.all([
    sb.from('comments').select('app_id,body,created_at,profiles(handle,display_name,hue)').in('app_id', ids).order('created_at'),
    me ? sb.from('likes').select('app_id').eq('user_id', me.id) : Promise.resolve({ data: [] }),
  ]);
  const liked = new Set((mine || []).map((l) => l.app_id));
  const byApp = {};
  for (const c of cm || []) (byApp[c.app_id] ||= []).push({ who: c.profiles?.display_name || 'Someone', h: c.profiles?.handle || '', hue: c.profiles?.hue ?? 230, text: c.body, at: Date.parse(c.created_at) });
  return rows.map((r) => ({
    id: r.id, title: r.title, name: r.display_name, handle: r.handle, hue: r.hue ?? r.author_hue,
    aud: AUD[r.audience], field: r.field || '', gap: r.bottleneck, desc: r.description, url: r.url,
    prompts: r.prompts, mins: r.minutes, model: r.model || '', tags: r.tags || [], likes: r.like_count,
    liked: liked.has(r.id), chal: r.is_challenge, at: Date.parse(r.created_at), comments: byApp[r.id] || [],
  }));
}
export async function listGaps(me) {
  if (!live) return demo.gaps;
  const { data: rows, error } = await sb.from('bottleneck_board').select('*').order('votes', { ascending: false }).limit(50);
  if (error) throw error;
  if (!rows.length) return sampleGaps();
  const { data: mine } = me ? await sb.from('bottleneck_votes').select('bottleneck_id').eq('user_id', me.id) : { data: [] };
  const voted = new Set((mine || []).map((v) => v.bottleneck_id));
  return rows.map((g) => ({ id: g.id, text: g.body, aud: AUD[g.audience] || '', votes: g.votes, voted: voted.has(g.id), at: Date.parse(g.created_at) }));
}

// ---------- writes ----------
export async function postApp(me, p) {
  if (!live) {
    const prof = me.profile;
    const row = { ...p, id: 'd' + Date.now().toString(36), name: prof.name, handle: prof.handle, hue: p.hue, likes: 0, liked: false, at: Date.now(), comments: [] };
    demo.apps.unshift(row); demoSave(); return row;
  }
  const { error } = await sb.from('apps').insert({
    user_id: me.id, title: p.title, url: p.url, description: p.desc, audience: AUD_DB[p.aud], field: p.field || null,
    bottleneck: p.gap, prompts: p.prompts, minutes: p.mins, model: p.model || null, tags: p.tags, is_challenge: p.chal, hue: p.hue,
  });
  if (error) throw new Error(error.code === '23505' ? 'That link is already posted on PostLook.' : error.message);
}
export async function setLike(me, app, on) {
  if (!live || app.sample) { demoSave(); return; }
  const q = on ? sb.from('likes').insert({ app_id: app.id, user_id: me.id }) : sb.from('likes').delete().match({ app_id: app.id, user_id: me.id });
  const { error } = await q; if (error) throw error;
}
export async function addComment(me, app, text) {
  if (!live || app.sample) { demoSave(); return; }
  const { error } = await sb.from('comments').insert({ app_id: app.id, user_id: me.id, body: text }); if (error) throw error;
}
export async function addGap(me, text) {
  if (!live) { const g = { id: 'g' + Date.now().toString(36), text, aud: '', votes: 1, voted: true, at: Date.now() }; demo.gaps.push(g); demoSave(); return g; }
  const { data, error } = await sb.from('bottlenecks').insert({ user_id: me.id, body: text }).select().single(); if (error) throw error;
  await sb.from('bottleneck_votes').insert({ bottleneck_id: data.id, user_id: me.id });
}
export async function setVote(me, gap, on) {
  if (!live || gap.sample) { demoSave(); return; }
  const q = on ? sb.from('bottleneck_votes').insert({ bottleneck_id: gap.id, user_id: me.id }) : sb.from('bottleneck_votes').delete().match({ bottleneck_id: gap.id, user_id: me.id });
  const { error } = await q; if (error) throw error;
}
export async function report(me, app, reason) {
  if (!live || app.sample) return;
  const { error } = await sb.from('reports').insert({ app_id: app.id, user_id: me.id, reason });
  if (error && error.code !== '23505') throw error;
}
