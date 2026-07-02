import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const parsedId = parseInt(id);
    if (isNaN(parsedId)) {
      return NextResponse.json({ error: "无效的卡片ID" }, { status: 400 });
    }

    const body = await request.json();
    const { title, scenario, problem, cause, solution, lesson, status } = body;

    const updateStmt = db.prepare(`
      UPDATE knowledge_cards 
      SET title = ?, scenario = ?, problem = ?, cause = ?, solution = ?, lesson = ?, status = ?
      WHERE id = ?
    `);

    const info = updateStmt.run(
      title,
      scenario,
      problem,
      cause,
      solution,
      lesson,
      status,
      parsedId,
    );

    if (info.changes === 0) {
      return NextResponse.json({ error: "卡片不存在" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("更新知识卡片失败:", error);
    return NextResponse.json(
      { error: "更新知识卡片失败: " + (error as Error).message },
      { status: 500 },
    );
  }
}
