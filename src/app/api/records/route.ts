import { NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET() {
  try {
    const selectStmt = db.prepare(
      "SELECT * FROM qa_records ORDER BY created_at DESC"
    );
    const records = selectStmt.all() as Array<{
      id: number;
      question: string;
      answer: string;
      source_cards: string;
      created_at: string;
    }>;

    return NextResponse.json({ records });
  } catch (error) {
    console.error("获取问答历史失败:", error);
    return NextResponse.json(
      { error: "获取问答历史失败: " + (error as Error).message },
      { status: 500 }
    );
  }
}