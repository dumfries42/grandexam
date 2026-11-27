import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as submitPost } from '../functions/api/submit.js';
import { onRequestGet as leaderboardGet } from '../functions/api/leaderboard.js';

function createMockDB() {
  const rows = [];
  let nextId = 1;

  function sortRows(list) {
    return [...list].sort((a, b) =>
      b.score - a.score ||
      b.first_try_correct - a.first_try_correct ||
      a.duration_sec - b.duration_sec ||
      a.id - b.id
    );
  }

  return {
    prepare(sql) {
      let params = [];
      return {
        bind(...args) {
          params = args;
          return this;
        },
        async first() {
          if (sql.includes('INSERT INTO exam_records')) {
            const [nickname, role, score, firstTryCorrect, inviter, durationSec] = params;
            const row = {
              id: nextId++,
              nickname,
              role,
              score,
              first_try_correct: firstTryCorrect,
              inviter,
              duration_sec: durationSec,
              created_at: '2026-11-27 04:00:00'
            };
            rows.push(row);
            return { id: row.id, created_at: row.created_at };
          }
          if (sql.includes('AVG(score)')) {
            const total = rows.length;
            const avgScore = total
              ? Math.round((rows.reduce((s, r) => s + r.score, 0) / total) * 10) / 10
              : null;
            return { total, avgScore };
          }
          if (sql.includes('AS ahead')) {
            const [score, , firstTryCorrect, , , durationSec, , , , id] = params;
            const ahead = rows.filter(
              (r) =>
                r.score > score ||
                (r.score === score && r.first_try_correct > firstTryCorrect) ||
                (r.score === score && r.first_try_correct === firstTryCorrect && r.duration_sec < durationSec) ||
                (r.score === score && r.first_try_correct === firstTryCorrect && r.duration_sec === durationSec && r.id < id)
            ).length;
            return { ahead };
          }
          return null;
        },
        async all() {
          const limitMatch = sql.match(/LIMIT\s+(\d+)/i);
          const limit = limitMatch ? Number(limitMatch[1]) : 20;
          const results = sortRows(rows)
            .slice(0, limit)
            .map((r) => ({
              id: r.id,
              nickname: r.nickname,
              role: r.role,
              score: r.score,
              firstTryCorrect: r.first_try_correct,
              durationSec: r.duration_sec,
              inviter: r.inviter,
              createdAt: r.created_at
            }));
          return { results };
        }
      };
    }
  };
}

test('POST /api/submit saves records and calculates ranks accurately', async () => {
  const DB = createMockDB();

  const res1 = await submitPost({
    env: { DB },
    request: new Request('https://exam.summerbath.cc/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: '王奶奶',
        role: 'grandma',
        firstTryCorrect: 8,
        durationSec: 26,
        inviter: '乖孙女朵朵'
      })
    })
  });
  assert.equal(res1.status, 200);
  const data1 = await res1.json();
  assert.equal(data1.ok, true);
  assert.equal(data1.rank, 1);
  assert.equal(data1.totalParticipants, 1);
  assert.equal(data1.leaderboard[0].score, 100);

  const res2 = await submitPost({
    env: { DB },
    request: new Request('https://exam.summerbath.cc/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: '李爷爷',
        role: 'grandpa',
        firstTryCorrect: 7,
        durationSec: 20
      })
    })
  });
  const data2 = await res2.json();
  assert.equal(data2.rank, 2);
  assert.equal(data2.totalParticipants, 2);
  assert.equal(data2.avgScore, 98);

  const lbRes = await leaderboardGet({ env: { DB } });
  const lb = await lbRes.json();
  assert.equal(lb.ok, true);
  assert.equal(lb.totalParticipants, 2);
  assert.equal(lb.leaderboard[0].nickname, '王奶奶');
  assert.equal(lb.leaderboard[1].nickname, '李爷爷');
});

test('POST /api/submit returns 400 on invalid JSON', async () => {
  const DB = createMockDB();
  const res = await submitPost({
    env: { DB },
    request: new Request('https://exam.summerbath.cc/api/submit', {
      method: 'POST',
      body: 'not-json'
    })
  });
  assert.equal(res.status, 400);
});
