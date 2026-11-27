const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store'
};

const VALID_AGE_GROUPS = new Set(['0-1', '1-3', '3-6', '6+']);

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!env || !env.DB) {
    return new Response(JSON.stringify({ ok: false, error: 'Database binding DB is missing' }), {
      status: 500,
      headers: JSON_HEADERS
    });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }), {
      status: 400,
      headers: JSON_HEADERS
    });
  }

  const nickname = String(body.nickname || '').trim().slice(0, 12) || '金牌长辈';
  const role = body.role === 'grandpa' ? 'grandpa' : 'grandma';
  const ageGroup = VALID_AGE_GROUPS.has(body.ageGroup) ? body.ageGroup : '0-1';
  const firstTryCorrect = Math.min(8, Math.max(0, Math.floor(Number(body.firstTryCorrect) || 0)));
  const score = firstTryCorrect === 8 ? 100 : 96;
  const durationSec = Math.min(3600, Math.max(1, Math.floor(Number(body.durationSec) || 30)));
  const inviter = String(body.inviter || '').trim().slice(0, 16);

  try {
    const inserted = await env.DB.prepare(
      `INSERT INTO exam_records (nickname, role, age_group, score, first_try_correct, inviter, duration_sec)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       RETURNING id, created_at`
    )
      .bind(nickname, role, ageGroup, score, firstTryCorrect, inviter, durationSec)
      .first();

    const recordId = inserted?.id || 0;

    const stats = await env.DB.prepare(
      `SELECT COUNT(*) AS total, ROUND(AVG(score), 1) AS avgScore FROM exam_records`
    ).first();

    const ageStats = await env.DB.prepare(
      `SELECT COUNT(*) AS total, ROUND(AVG(score), 1) AS avgScore FROM exam_records WHERE age_group = ?`
    )
      .bind(ageGroup)
      .first();

    const betterAll = await env.DB.prepare(
      `SELECT COUNT(*) AS ahead
       FROM exam_records
       WHERE score > ?
          OR (score = ? AND first_try_correct > ?)
          OR (score = ? AND first_try_correct = ? AND duration_sec < ?)
          OR (score = ? AND first_try_correct = ? AND duration_sec = ? AND id < ?)`
    )
      .bind(
        score,
        score, firstTryCorrect,
        score, firstTryCorrect, durationSec,
        score, firstTryCorrect, durationSec, recordId
      )
      .first();

    const betterAge = await env.DB.prepare(
      `SELECT COUNT(*) AS ahead
       FROM exam_records
       WHERE age_group = ?
         AND (
           score > ?
           OR (score = ? AND first_try_correct > ?)
           OR (score = ? AND first_try_correct = ? AND duration_sec < ?)
           OR (score = ? AND first_try_correct = ? AND duration_sec = ? AND id < ?)
         )`
    )
      .bind(
        ageGroup,
        score,
        score, firstTryCorrect,
        score, firstTryCorrect, durationSec,
        score, firstTryCorrect, durationSec, recordId
      )
      .first();

    const totalParticipants = Number(stats?.total || 1);
    const avgScore = Number(stats?.avgScore || score);
    const rank = Number(betterAll?.ahead || 0) + 1;
    const ageTotal = Number(ageStats?.total || 1);
    const ageRank = Number(betterAge?.ahead || 0) + 1;

    let beatPercent = 98.6;
    if (totalParticipants > 1) {
      if (rank === 1) {
        beatPercent = 99.9;
      } else {
        const raw = ((totalParticipants - rank) / totalParticipants) * 100;
        beatPercent = Math.max(88.6, Math.round(raw * 10) / 10);
      }
    }

    const topRows = await env.DB.prepare(
      `SELECT id, nickname, role, COALESCE(age_group, '0-1') AS ageGroup, score, first_try_correct AS firstTryCorrect, duration_sec AS durationSec, inviter, created_at AS createdAt
       FROM exam_records
       ORDER BY score DESC, first_try_correct DESC, duration_sec ASC, id ASC
       LIMIT 15`
    ).all();

    return new Response(
      JSON.stringify({
        ok: true,
        id: recordId,
        ageGroup,
        rank,
        totalParticipants,
        ageRank,
        ageTotal,
        avgScore,
        beatPercent,
        leaderboard: topRows.results || []
      }),
      { status: 200, headers: JSON_HEADERS }
    );
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err?.message || err) }), {
      status: 500,
      headers: JSON_HEADERS
    });
  }
}
