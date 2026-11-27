const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store'
};

export async function onRequestGet(context) {
  const { env } = context;

  if (!env || !env.DB) {
    return new Response(JSON.stringify({ ok: false, error: 'Database binding DB is missing' }), {
      status: 500,
      headers: JSON_HEADERS
    });
  }

  try {
    const stats = await env.DB.prepare(
      `SELECT COUNT(*) AS total, ROUND(AVG(score), 1) AS avgScore FROM exam_records`
    ).first();

    const topRows = await env.DB.prepare(
      `SELECT id, nickname, role, score, first_try_correct AS firstTryCorrect, duration_sec AS durationSec, inviter, created_at AS createdAt
       FROM exam_records
       ORDER BY score DESC, first_try_correct DESC, duration_sec ASC, id ASC
       LIMIT 20`
    ).all();

    return new Response(
      JSON.stringify({
        ok: true,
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
