"use client";

import { useState, useEffect } from "react";

interface KnowledgeCard {
  id?: number;
  title: string;
  scenario: string;
  problem: string;
  cause: string;
  solution: string;
  lesson: string;
  status?: string;
  created_at?: string;
}

interface QARecord {
  id: number;
  question: string;
  answer: string;
  source_cards: string;
  created_at: string;
}

type TabType = "upload" | "library" | "qa";

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabType>("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extractedCards, setExtractedCards] = useState<KnowledgeCard[]>([]);
  const [currentDocumentId, setCurrentDocumentId] = useState<number | null>(
    null,
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [cards, setCards] = useState<KnowledgeCard[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "published"
  >("all");
  const [question, setQuestion] = useState("");
  const [isQuerying, setIsQuerying] = useState(false);
  const [answer, setAnswer] = useState("");
  const [sourceCards, setSourceCards] = useState<number[]>([]);
  const [records, setRecords] = useState<QARecord[]>([]);
  const [highlightedCardId, setHighlightedCardId] = useState<number | null>(
    null,
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext !== "txt" && ext !== "docx") {
        setErrorMessage("只支持 .txt 和 .docx 格式");
        setSelectedFile(null);
      } else {
        setSelectedFile(file);
        setErrorMessage("");
      }
    }
  };

  const handleUploadAndAnalyze = async () => {
    if (!selectedFile) {
      setErrorMessage("请选择文件");
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const uploadResponse = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      if (!uploadResponse.ok) {
        const error = await uploadResponse.json();
        setErrorMessage(error.error);
        return;
      }

      const uploadData = await uploadResponse.json();
      setCurrentDocumentId(uploadData.id);

      const extractResponse = await fetch("/api/extract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ document_id: uploadData.id }),
      });

      if (!extractResponse.ok) {
        const error = await extractResponse.json();
        setErrorMessage(error.error);
        return;
      }

      const extractData = await extractResponse.json();
      setExtractedCards(extractData.cards);
    } catch (error) {
      setErrorMessage("操作失败: " + (error as Error).message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCardUpdate = (
    index: number,
    field: "title" | "scenario" | "problem" | "cause" | "solution" | "lesson",
    value: string,
  ) => {
    const newCards = [...extractedCards];
    newCards[index][field] = value;
    setExtractedCards(newCards);
  };

  const handleCardDelete = (index: number) => {
    const newCards = extractedCards.filter((_, i) => i !== index);
    setExtractedCards(newCards);
  };

  const handlePublish = async () => {
    if (extractedCards.length === 0) {
      setErrorMessage("没有可发布的知识卡片");
      return;
    }

    setIsPublishing(true);
    setErrorMessage("");

    try {
      const cleanCards = extractedCards.map((card) => ({
        title: Array.isArray(card.title)
          ? card.title.join(", ")
          : String(card.title ?? ""),
        scenario: Array.isArray(card.scenario)
          ? card.scenario.join(", ")
          : String(card.scenario ?? ""),
        problem: Array.isArray(card.problem)
          ? card.problem.join(", ")
          : String(card.problem ?? ""),
        cause: Array.isArray(card.cause)
          ? card.cause.join(", ")
          : String(card.cause ?? ""),
        solution: Array.isArray(card.solution)
          ? card.solution.join(", ")
          : String(card.solution ?? ""),
        lesson: Array.isArray(card.lesson)
          ? card.lesson.join(", ")
          : String(card.lesson ?? ""),
      }));

      const response = await fetch("/api/cards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cards: cleanCards,
          document_id: currentDocumentId,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        setErrorMessage(error.error);
        return;
      }

      setExtractedCards([]);
      setCurrentDocumentId(null);
      setSelectedFile(null);
      alert("发布成功！");
    } catch (error) {
      setErrorMessage("发布失败: " + (error as Error).message);
    } finally {
      setIsPublishing(false);
    }
  };

  useEffect(() => {
    if (activeTab === "library") {
      fetchCards();
    }
  }, [activeTab, statusFilter, searchQuery]);

  const fetchCards = async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") {
        params.set("status", statusFilter);
      }

      const response = await fetch(`/api/cards?${params}`);
      if (!response.ok) {
        const error = await response.json();
        setErrorMessage(error.error);
        return;
      }

      const data = await response.json();
      let filteredCards = data.cards;

      if (searchQuery) {
        filteredCards = filteredCards.filter((card: KnowledgeCard) =>
          card.title.toLowerCase().includes(searchQuery.toLowerCase()),
        );
      }

      setCards(filteredCards);
    } catch (error) {
      setErrorMessage("获取知识卡片失败: " + (error as Error).message);
    }
  };

  const handleSearch = () => {
    fetchCards();
  };

  const handleQuery = async () => {
    if (!question.trim()) {
      setErrorMessage("请输入问题");
      return;
    }

    setIsQuerying(true);
    setErrorMessage("");
    setAnswer("");
    setSourceCards([]);

    try {
      const response = await fetch("/api/query", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: question.trim() }),
      });

      if (!response.ok) {
        const error = await response.json();
        setErrorMessage(error.error);
        return;
      }

      const data = await response.json();
      setAnswer(data.answer);
      setSourceCards(data.source_cards || []);
    } catch (error) {
      setErrorMessage("查询失败: " + (error as Error).message);
    } finally {
      setIsQuerying(false);
    }
  };

  useEffect(() => {
    if (activeTab === "qa") {
      fetchRecords();
    }
  }, [activeTab]);

  const fetchRecords = async () => {
    try {
      const response = await fetch("/api/records");
      if (!response.ok) {
        const error = await response.json();
        setErrorMessage(error.error);
        return;
      }

      const data = await response.json();
      setRecords(data.records);
    } catch (error) {
      setErrorMessage("获取问答历史失败: " + (error as Error).message);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("zh-CN");
  };

  return (
    <div className="min-h-screen bg-white">
      <header className="bg-teal-600 text-white py-4 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
              <span className="text-xl font-bold">知</span>
            </div>
            <div>
              <h1 className="text-xl font-bold">知流 KnowledgeFlow</h1>
              <p className="text-teal-100 text-sm">智能知识管理与问答系统</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6">
        <div className="flex gap-2 mb-6 border-b border-gray-200">
          <button
            onClick={() => setActiveTab("upload")}
            className={`px-6 py-3 font-medium rounded-t-lg transition-all ${
              activeTab === "upload"
                ? "bg-teal-600 text-white"
                : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            上传与提炼
          </button>
          <button
            onClick={() => setActiveTab("library")}
            className={`px-6 py-3 font-medium rounded-t-lg transition-all ${
              activeTab === "library"
                ? "bg-teal-600 text-white"
                : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            知识库
          </button>
          <button
            onClick={() => setActiveTab("qa")}
            className={`px-6 py-3 font-medium rounded-t-lg transition-all ${
              activeTab === "qa"
                ? "bg-teal-600 text-white"
                : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            智能问答
          </button>
        </div>

        {errorMessage && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-600 rounded-lg">
            {errorMessage}
          </div>
        )}

        {activeTab === "upload" && (
          <div className="space-y-6">
            <div className="border border-gray-200 rounded-lg p-6">
              <h2 className="text-lg font-semibold mb-4">上传文档</h2>
              <input
                type="file"
                accept=".txt,.docx"
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-teal-600 file:text-white hover:file:bg-teal-700 cursor-pointer"
              />
              {selectedFile && (
                <p className="mt-2 text-sm text-gray-600">
                  已选择: {selectedFile.name}
                </p>
              )}
              <button
                onClick={handleUploadAndAnalyze}
                disabled={!selectedFile || isAnalyzing}
                className="mt-4 px-6 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                {isAnalyzing ? "AI分析中..." : "AI分析文档"}
              </button>
            </div>

            {extractedCards.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">提取的知识卡片</h2>
                {extractedCards.map((card, index) => (
                  <div
                    key={index}
                    className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <span className="text-sm text-gray-500">
                        卡片 {index + 1}
                      </span>
                      <button
                        onClick={() => handleCardDelete(index)}
                        className="text-red-500 hover:text-red-700 text-sm"
                      >
                        删除
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          知识标题
                        </label>
                        <input
                          type="text"
                          value={card.title}
                          onChange={(e) =>
                            handleCardUpdate(index, "title", e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          适用场景
                        </label>
                        <input
                          type="text"
                          value={card.scenario}
                          onChange={(e) =>
                            handleCardUpdate(index, "scenario", e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          问题描述
                        </label>
                        <textarea
                          value={card.problem}
                          onChange={(e) =>
                            handleCardUpdate(index, "problem", e.target.value)
                          }
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          原因分析
                        </label>
                        <textarea
                          value={card.cause}
                          onChange={(e) =>
                            handleCardUpdate(index, "cause", e.target.value)
                          }
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          解决方案
                        </label>
                        <textarea
                          value={card.solution}
                          onChange={(e) =>
                            handleCardUpdate(index, "solution", e.target.value)
                          }
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          经验教训
                        </label>
                        <textarea
                          value={card.lesson}
                          onChange={(e) =>
                            handleCardUpdate(index, "lesson", e.target.value)
                          }
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 resize-none"
                        />
                      </div>
                    </div>
                  </div>
                ))}
                <button
                  onClick={handlePublish}
                  disabled={isPublishing}
                  className="w-full py-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
                >
                  {isPublishing ? "发布中..." : "确认发布"}
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === "library" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder="按标题搜索..."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                />
              </div>
              <button
                onClick={handleSearch}
                className="px-6 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors"
              >
                搜索
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setStatusFilter("all")}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    statusFilter === "all"
                      ? "bg-teal-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  全部
                </button>
                <button
                  onClick={() => setStatusFilter("pending")}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    statusFilter === "pending"
                      ? "bg-teal-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  待确认
                </button>
                <button
                  onClick={() => setStatusFilter("published")}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    statusFilter === "published"
                      ? "bg-teal-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  已发布
                </button>
              </div>
            </div>

            {cards.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <p>暂无知识卡片</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {cards.map((card) => (
                  <div
                    key={card.id}
                    className={`border rounded-lg p-4 bg-white transition-shadow ${
                      highlightedCardId === card.id
                        ? "border-teal-500 shadow-lg ring-2 ring-teal-200"
                        : "border-gray-200 hover:shadow-md"
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-gray-800">
                        {card.title}
                      </h3>
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          card.status === "published"
                            ? "bg-green-100 text-green-700"
                            : "bg-yellow-100 text-yellow-700"
                        }`}
                      >
                        {card.status === "published" ? "已发布" : "待确认"}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mb-2">
                      <span className="font-medium">场景:</span> {card.scenario}
                    </p>
                    <p className="text-sm text-gray-600 mb-2">
                      <span className="font-medium">问题:</span>{" "}
                      {card.problem.substring(0, 50)}...
                    </p>
                    <p className="text-sm text-gray-600 mb-2">
                      <span className="font-medium">解决方案:</span>{" "}
                      {card.solution.substring(0, 50)}...
                    </p>
                    <p className="text-xs text-gray-400 mt-3">
                      创建时间: {formatDate(card.created_at as string)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "qa" && (
          <div className="space-y-6">
            <div className="border border-gray-200 rounded-lg p-6">
              <h2 className="text-lg font-semibold mb-4">智能问答</h2>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  (e.preventDefault(), handleQuery())
                }
                placeholder="请输入您的问题..."
                rows={4}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 resize-none mb-4"
              />
              <button
                onClick={handleQuery}
                disabled={isQuerying}
                className="px-8 py-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
              >
                {isQuerying ? "AI思考中..." : "查询"}
              </button>
            </div>

            {answer && (
              <div className="border border-gray-200 rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-3">AI回答</h3>
                <div className="whitespace-pre-wrap text-gray-700">
                  {answer}
                </div>
                {sourceCards.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <h4 className="font-medium text-gray-700 mb-2">来源引用</h4>
                    <div className="flex flex-wrap gap-2">
                      {sourceCards.map((id) => (
                        <button
                          key={id}
                          onClick={() => {
                            setHighlightedCardId(id);
                            setActiveTab("library");
                          }}
                          className="px-3 py-1 bg-teal-100 text-teal-700 rounded-full text-sm hover:bg-teal-200 cursor-pointer transition-colors"
                        >
                          知识卡片 {id}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <h3 className="text-lg font-semibold mb-4">问答历史</h3>
              {records.length === 0 ? (
                <div className="text-center py-8 text-gray-500 border border-gray-200 rounded-lg">
                  <p>暂无问答记录</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {records.map((record) => (
                    <div
                      key={record.id}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-sm text-gray-500">
                          {formatDate(record.created_at)}
                        </span>
                      </div>
                      <h4 className="font-medium text-gray-800 mb-2">
                        {record.question}
                      </h4>
                      <p className="text-sm text-gray-600">{record.answer}</p>
                      {record.source_cards && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {JSON.parse(record.source_cards).map((id: number) => (
                            <button
                              key={id}
                              onClick={() => {
                                setHighlightedCardId(id);
                                setActiveTab("library");
                              }}
                              className="px-2 py-0.5 bg-teal-100 text-teal-700 rounded-full text-xs hover:bg-teal-200 cursor-pointer transition-colors"
                            >
                              卡片 {id}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
