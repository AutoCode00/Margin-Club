import Anthropic from '@anthropic-ai/sdk';
import { askQuestions, NoQuestions } from './ask';
import { readNotes } from './chain';

export interface Env { ANTHROPIC_API_KEY: string; CONTRACT: string; RPC_URL: string; ALLOWED_ORIGINS: string; LIMIT: { limit(o: { key: string }): Promise<{ success: boolean }> } }

const MAX_CHAPTERS_PER_ASK = 10;

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const origin = req.headers.get('origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin);
    const cors: Record<string, string> = allowed ? { 'access-control-allow-origin': origin, vary: 'origin' } : {};
    const reply = (status: number, body: unknown) => Response.json(body, { status, headers: { ...cors, 'cache-control': 'no-store' } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    if (new URL(req.url).pathname !== '/margin/questions') return reply(404, { error: 'not_found' });
    if (req.method !== 'POST') return reply(405, { error: 'post_only' });
    if (!allowed) return reply(403, { error: 'origin' });
    if (!env.CONTRACT) return reply(503, { error: 'no_contract' });

    let body: { club?: unknown; chapters?: unknown };
    try { body = await req.json(); } catch { return reply(400, { error: 'bad_json' }); }
    const chapters = Array.isArray(body?.chapters) ? [...new Set(body.chapters as number[])].sort((a, b) => a - b) : [];
    if (!Number.isInteger(body?.club) || (body.club as number) < 0 || !chapters.length || chapters.length > MAX_CHAPTERS_PER_ASK || !chapters.every((c) => Number.isInteger(c) && c >= 1 && c <= 40)) return reply(400, { error: 'bad_request' });

    const ip = req.headers.get('cf-connecting-ip') ?? 'local';
    if (!(await env.LIMIT.limit({ key: ip })).success) return reply(429, { error: 'slow_down' });

    try {
      const { notes } = await readNotes(env.RPC_URL, env.CONTRACT, body.club as number, chapters);
      if (notes.length < 3) return reply(200, { status: 'few', count: notes.length });

      // Same notes, same questions: everyone at the table sees one list, and it is paid for once.
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([env.CONTRACT, body.club, notes])));
      const key = `https://cache.margin-club/${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
      const cache = (caches as unknown as { default: Cache }).default;
      const hit = await cache.match(key);
      if (hit) return reply(200, await hit.json());

      const questions = await askQuestions(env.ANTHROPIC_API_KEY, notes);
      const out = { status: 'ok', questions: questions.map((q) => ({ question: q.question, why: q.why, notes: q.notes.map((n) => ({ chapter: notes[n - 1].chapter, index: notes[n - 1].index })) })) };
      ctx.waitUntil(cache.put(key, Response.json(out, { headers: { 'cache-control': 'max-age=604800' } })));
      return reply(200, out);
    } catch (e) {
      // Any failure here means the site falls back to the notes people reacted to most.
      if (e instanceof Anthropic.RateLimitError) return reply(429, { error: 'ai_busy' });
      console.error(e instanceof NoQuestions || e instanceof Anthropic.APIError ? e.message : e);
      return reply(502, { error: 'ai_unavailable' });
    }
  },
};
