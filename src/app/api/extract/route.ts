import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const { document_id } = await request.json();

    if (!document_id) {
      return NextResponse.json(
        { error: "请提供 document_id" },
        { status: 400 },
      );
    }

    const selectStmt = db.prepare("SELECT content FROM documents WHERE id = ?");
    const document = selectStmt.get(document_id) as
      | { content: string }
      | undefined;

    if (!document) {
      return NextResponse.json({ error: "文档不存在" }, { status: 404 });
    }

    const apiKey = process.env.SILICONFLOW_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "未配置 API Key" }, { status: 500 });
    }

    const prompt = `请从以下文档内容中提取结构化知识，返回JSON数组格式，每个对象包含：title(知识标题), scenario(适用场景), problem(问题描述), cause(原因分析), solution(解决方案), lesson(经验教训)。只返回JSON，不要包含其他文字。

文档内容：
${document.content}`;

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
              content: "你是一个知识提取专家，擅长从文档中提取结构化知识。",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
          max_tokens: 4096,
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
    const resultText = data.choices[0].message.content;

    let cards: unknown[] = [];
    try {
      const jsonMatch = resultText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        cards = JSON.parse(jsonMatch[0]);
      } else {
        cards = JSON.parse(resultText);
      }
    } catch (parseError) {
      return NextResponse.json(
        { error: "AI返回格式解析失败: " + (parseError as Error).message },
        { status: 500 },
      );
    }

    const cleanedCards = cards.map((card: unknown) => {
      const c = card as Record<string, unknown>;
      return {
        title: typeof c.title === "string" ? c.title.trim() : "",
        scenario: typeof c.scenario === "string" ? c.scenario.trim() : "",
        problem: typeof c.problem === "string" ? c.problem.trim() : "",
        cause: typeof c.cause === "string" ? c.cause.trim() : "",
        solution: typeof c.solution === "string" ? c.solution.trim() : "",
        lesson: typeof c.lesson === "string" ? c.lesson.trim() : "",
      };
    });

    return NextResponse.json({ cards: cleanedCards });
  } catch (error) {
    console.error("提取知识卡片失败:", error);
    return NextResponse.json(
      { error: "提取知识卡片失败: " + (error as Error).message },
      { status: 500 },
    );
  }
}
