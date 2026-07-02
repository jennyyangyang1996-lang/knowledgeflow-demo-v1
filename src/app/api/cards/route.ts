import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { cards, document_id } = body;

    console.log("=== 卡片保存请求 ===");
    console.log("原始body:", JSON.stringify(body, null, 2));
    console.log("cards类型:", Array.isArray(cards) ? "数组" : typeof cards);
    console.log("cards数量:", Array.isArray(cards) ? cards.length : 0);
    if (Array.isArray(cards) && cards.length > 0) {
      console.log("第一个card键:", Object.keys(cards[0]));
      console.log(
        "第一个card值类型:",
        Object.values(cards[0]).map((v) => typeof v),
      );
    }

    if (!cards || !Array.isArray(cards)) {
      return NextResponse.json(
        { error: "请提供知识卡片数组" },
        { status: 400 },
      );
    }

    const insertStmt = db.prepare(`
      INSERT INTO knowledge_cards (title, scenario, problem, cause, solution, lesson, source_document_id, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const ids: number[] = [];
    for (const card of cards) {
      const title = typeof card.title === "string" ? card.title.trim() : "";
      const scenario =
        typeof card.scenario === "string" ? card.scenario.trim() : "";
      const problem =
        typeof card.problem === "string" ? card.problem.trim() : "";
      const cause = typeof card.cause === "string" ? card.cause.trim() : "";
      const solution =
        typeof card.solution === "string" ? card.solution.trim() : "";
      const lesson = typeof card.lesson === "string" ? card.lesson.trim() : "";
      const sourceId = document_id ? Number(document_id) : null;
      const status = "published";

      const info = insertStmt.run(
        title,
        scenario,
        problem,
        cause,
        solution,
        lesson,
        sourceId,
        status,
      );
      ids.push(Number(info.lastInsertRowid));
    }

    return NextResponse.json({ success: true, ids });
  } catch (error) {
    console.error("保存知识卡片失败:", error);
    return NextResponse.json(
      { error: "保存知识卡片失败: " + (error as Error).message },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");

    let query = "SELECT * FROM knowledge_cards ORDER BY created_at DESC";
    const queryParams: unknown[] = [];

    if (status) {
      query =
        "SELECT * FROM knowledge_cards WHERE status = ? ORDER BY created_at DESC";
      queryParams.push(status);
    }

    const selectStmt = db.prepare(query);
    const cards = selectStmt.all(...queryParams) as Array<{
      id: number;
      title: string;
      scenario: string;
      problem: string;
      cause: string;
      solution: string;
      lesson: string;
      source_document_id: number | null;
      status: string;
      created_at: string;
    }>;

    return NextResponse.json({ cards });
  } catch (error) {
    console.error("获取知识卡片失败:", error);
    return NextResponse.json(
      { error: "获取知识卡片失败: " + (error as Error).message },
      { status: 500 },
    );
  }
}
