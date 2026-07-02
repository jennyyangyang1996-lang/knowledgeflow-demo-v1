import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import db from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "请选择文件" }, { status: 400 });
    }

    const fileName = file.name;
    const fileType = fileName.split(".").pop()?.toLowerCase();

    if (!fileType || !["txt", "docx"].includes(fileType)) {
      return NextResponse.json(
        { error: "只支持 .txt 和 .docx 格式" },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    let content = "";

    if (fileType === "txt") {
      content = buffer.toString("utf-8");
    } else if (fileType === "docx") {
      const result = await mammoth.extractRawText({ buffer });
      content = result.value;
    }

    const insertStmt = db.prepare(
      "INSERT INTO documents (title, content, type) VALUES (?, ?, ?)",
    );
    const info = insertStmt.run(fileName, content, fileType);

    return NextResponse.json({
      id: info.lastInsertRowid,
      title: fileName,
      content: content.substring(0, 100) + "...",
    });
  } catch (error) {
    console.error("上传文档失败:", error);
    return NextResponse.json(
      { error: "上传文档失败: " + (error as Error).message },
      { status: 500 },
    );
  }
}
