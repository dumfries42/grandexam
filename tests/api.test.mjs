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
            const [nickname, role, ageGroup, score, firstTryCorrect, inviter, durationSec] = params;
            const row = {
              id: nextId++,
              nickname,
              role,
              age_group: ageGroup,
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
            const list = sql.includes('WHERE age_group = ?')
              ? rows.filter((r) => r.age_group === params[0])
              : rows;
            const total = list.length;
            const avgScore = total
              ? Math.round((list.reduce((s, r) => s + r.score, 0) / total) * 10) / 10
              : null;
            return { total, avgScore };
          }
          if (sql.includes('AS ahead')) {
            const hasAge = sql.includes('WHERE age_group = ?');
            const ageGroup = hasAge ? params[0] : null;
            const offset = hasAge ? 1 : 0;
            const score = params[offset];
            const firstTryCorrect = params[offset + 2];
            const durationSec = params[offset + 5];
            const id = params[offset + 9];
            const pool = hasAge ? rows.filter((r) => r.age_group === ageGroup) : rows;
            const ahead = pool.filter(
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
          const pool = sql.includes('WHERE age_group = ?')
            ? rows.filter((r) => r.age_group === params[0])
            : rows;
          const results = sortRows(pool)
            .slice(0, limit)
            .map((r) => ({
              id: r.id,
              nickname: r.nickname,
              role: r.role,
              ageGroup: r.age_group,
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

test('POST /api/submit saves ageGroup and calculates global & age-group ranks', async () => {
  const DB = createMockDB();

  const res1 = await submitPost({
    env: { DB },
    request: new Request('https://exam.summerbath.cc/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: '王奶奶',
        role: 'grandma',
        ageGroup: '1-3',
        firstTryCorrect: 8,
        durationSec: 26,
        inviter: '乖孙女朵朵'
      })
    })
  });
  assert.equal(res1.status, 200);
  const data1 = await res1.json();
  assert.equal(data1.ok, true);
  assert.equal(data1.ageGroup, '1-3');
  assert.equal(data1.rank, 1);
  assert.equal(data1.ageRank, 1);
  assert.equal(data1.ageTotal, 1);

  const res2 = await submitPost({
    env: { DB },
    request: new Request('https://exam.summerbath.cc/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: '李爷爷',
        role: 'grandpa',
        ageGroup: '3-6',
        firstTryCorrect: 7,
        durationSec: 20
      })
    })
  });
  const data2 = await res2.json();
  assert.equal(data2.rank, 2);
  assert.equal(data2.ageRank, 1);
  assert.equal(data2.ageTotal, 1);
  assert.equal(data2.totalParticipants, 2);

  const lbAllRes = await leaderboardGet({
    env: { DB },
    request: new Request('https://exam.summerbath.cc/api/leaderboard')
  });
  const lbAll = await lbAllRes.json();
  assert.equal(lbAll.totalParticipants, 2);

  const lbAgeRes = await leaderboardGet({
    env: { DB },
    request: new Request('https://exam.summerbath.cc/api/leaderboard?ageGroup=3-6')
  });
  const lbAge = await lbAgeRes.json();
  assert.equal(lbAge.ageGroup, '3-6');
  assert.equal(lbAge.totalParticipants, 1);
  assert.equal(lbAge.leaderboard[0].nickname, '李爷爷');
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
