import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { recentActivityRange } from "@/lib/recent-las-activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in to view your LAS activity." }, { status: 401, headers });
  const period = new URL(request.url).searchParams.get("period") || "day";
  const offset = Number(new URL(request.url).searchParams.get("offset") || 0);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000) return NextResponse.json({ error: "Invalid activity page." }, { status: 400, headers });
  let range;
  try { range = recentActivityRange(period); }
  catch { return NextResponse.json({ error: "Choose a valid activity period." }, { status: 400, headers }); }
  try {
    const [rows] = await db.query<any[]>(`SELECT r.id,r.title,r.learning_area AS learningArea,r.grade_level AS gradeLevel,r.term,
      UNIX_TIMESTAMP(MAX(a.created_at)) AS lastAccessEpoch,
      SUM(a.action='preview') AS previews,SUM(a.action='download') AS downloads,SUM(a.action='print') AS prints
      FROM resource_activity a INNER JOIN resources r ON r.id=a.resource_id
      WHERE a.user_id=? AND a.created_at>=FROM_UNIXTIME(?) AND a.created_at<FROM_UNIXTIME(?)
      GROUP BY r.id,r.title,r.learning_area,r.grade_level,r.term
      ORDER BY MAX(a.created_at) DESC,r.id ASC LIMIT 51 OFFSET ?`, [user.id, range.start, range.end, offset]);
    return NextResponse.json({ period, start: new Date(range.start * 1000).toISOString(), end: new Date(range.end * 1000).toISOString(), hasMore: rows.length > 50,
      resources: rows.slice(0, 50).map((row) => ({ id: row.id, title: row.title, learningArea: row.learningArea, gradeLevel: row.gradeLevel, term: row.term,
        lastAccess: new Date(Number(row.lastAccessEpoch) * 1000).toISOString(), previews: Number(row.previews || 0), downloads: Number(row.downloads || 0), prints: Number(row.prints || 0) })) }, { headers });
  } catch { return NextResponse.json({ error: "Your LAS activity is temporarily unavailable. Please retry." }, { status: 503, headers }); }
}
