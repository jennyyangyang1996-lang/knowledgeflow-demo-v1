import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const { question } = await request.json();

    if (!question || question.trim() === "") {
      return NextResponse.json({ error: "请输入问题" }, { status: 400 });
    }

    const selectStmt = db.prepare(
      "SELECT id, title, scenario, problem, cause, solution, lesson FROM knowledge_cards WHERE status = 'published'",
    );
    const cards = selectStmt.all() as Array<{
      id: number;
      title: string;
      scenario: string;
      problem: string;
      cause: string;
      solution: string;
      lesson: string;
    }>;

    if (cards.length === 0) {
      return NextResponse.json(
        { error: "暂无已发布的知识卡片" },
        { status: 404 },
      );
    }

    const apiKey = process.env.SILICONFLOW_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "未配置 API Key" }, { status: 500 });
    }

    const cardsText = cards
      .map((card) => {
        return `知识卡片 ${card.id}: ${card.title}\n适用场景: ${card.scenario}\n问题描述: ${card.problem}\n原因分析: ${card.cause}\n解决方案: ${card.solution}\n经验教训: ${card.lesson}`;
      })
      .join("\n\n");

    const prompt = `基于以下知识卡片内容，回答用户问题。回答要准确、简洁，并明确说明引用了哪张知识卡片。

知识卡片：
${cardsText}

用户问题：${question}`;

    const response = await fetch(
      "https://api.siliconflow.cn/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "Qwen/Qwen2.5-72B-Instruct",
          messages: [
            {
              role: "system",
              content: "你是一个智能问答助手，基于提供的知识卡片回答问题。",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
          max_tokens: 2048,
          temperature: 0.3,
        }),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json(
        { error: "AI调用失败: " + errorText },
        { status: 500 },
      );
    }

    const data = await response.json();
    const answer = data.choices[0].message.content;

    const sourceCardIds = cards.map((card) => card.id);

    const insertStmt = db.prepare(
      "INSERT INTO qa_records (question, answer, source_cards) VALUES (?, ?, ?)",
    );
    insertStmt.run(question, answer, JSON.stringify(sourceCardIds));

    return NextResponse.json({ answer, source_cards: sourceCardIds });
  } catch (error) {
    console.error("查询失败:", error);
    return NextResponse.json(
      { error: "查询失败: " + (error as Error).message },
      { status: 500 },
    );
  }
}
