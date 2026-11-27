const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store'
};

const VALID_AGE_GROUPS = new Set(['0-1', '1-3', '3-6', '6+']);

export async function onRequestGet(context) {
  const { request, env } = context;

  if (!env || !env.DB) {
    return new Response(JSON.stringify({ ok: false, error: 'Database binding DB is missing' }), {
      status: 500,
      headers: JSON_HEADERS
    });
  }

  const url = new URL(request.url);
  const rawAge = url.searchParams.get('ageGroup') || 'all';
  const filterAge = VALID_AGE_GROUPS.has(rawAge) ? rawAge : null;

  try {
    let stats;
    let topRows;

    if (filterAge) {
      stats = await env.DB.prepare(
        `SELECT COUNT(*) AS total, ROUND(AVG(score), 1) AS avgScore FROM exam_records WHERE age_group = ?`
      )
        .bind(filterAge)
        .first();

      topRows = await env.DB.prepare(
        `SELECT id, nickname, role, COALESCE(age_group, '0-1') AS ageGroup, score, first_try_correct AS firstTryCorrect, duration_sec AS durationSec, inviter, created_at AS createdAt
         FROM exam_records
         WHERE age_group = ?
         ORDER BY score DESC, first_try_correct DESC, duration_sec ASC, id ASC
         LIMIT 20`
      )
        .bind(filterAge)
        .all();
    } else {
      stats = await env.DB.prepare(
        `SELECT COUNT(*) AS total, ROUND(AVG(score), 1) AS avgScore FROM exam_records`
      ).first();

      topRows = await env.DB.prepare(
        `SELECT id, nickname, role, COALESCE(age_group, '0-1') AS ageGroup, score, first_try_correct AS firstTryCorrect, duration_sec AS durationSec, inviter, created_at AS createdAt
         FROM exam_records
         ORDER BY score DESC, first_try_correct DESC, duration_sec ASC, id ASC
         LIMIT 20`
      ).all();
    }

    return new Response(
      JSON.stringify({
        ok: true,
        ageGroup: filterAge || 'all',
        totalParticipants: Number(stats?.total || 0),
        avgScore: stats?.avgScore != null ? Number(stats.avgScore) : 0,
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
