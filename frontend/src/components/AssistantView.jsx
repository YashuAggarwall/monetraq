import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../api.js";

const STARTER_PROMPTS = [
  "Where did I spend the most this month?",
  "Am I on track with my monthly budget?",
  "How is my mutual fund portfolio performing?",
  "Are any of my funds showing an outdated NAV?",
  "Summarize my balances across all groups",
];

function renderBold(line) {
  const parts = line.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

function MessageText({ text }) {
  const lines = text.split("\n");
  return (
    <div className="chat-text">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} style={{ height: 6 }} />;
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={idx} className="chat-bullet">
              <span className="chat-bullet-dot">&bull;</span>
              <span>{renderBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderBold(trimmed)}</p>;
      })}
    </div>
  );
}

export default function AssistantView() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setError("");
    const previousMessages = messages;
    const nextMessages = [...previousMessages, { role: "user", text: trimmed }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const data = await apiRequest("/api/assistant/chat", {
        method: "POST",
        body: {
          message: trimmed,
          history: previousMessages.slice(-6),
        },
      });
      setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
    } catch (err) {
      setError(err.message);
      setMessages(previousMessages);
      setInput(trimmed);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendMessage(input);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>AI Insights</h1>
          <p className="page-subtitle">
            Ask questions about your spending, budget, group balances, and mutual funds.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setMessages([]);
              setError("");
            }}
          >
            Clear Chat
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card chat-shell">
        <div className="chat-banner">
          <span>
            Grounded in your live Monetraq data &middot;{" "}
            <strong>Not financial advice</strong>
          </span>
        </div>

        <div className="chat-messages">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <div className="chat-empty-title">Ask anything about your money</div>
              <p className="list-meta" style={{ maxWidth: 420, margin: "6px auto 18px" }}>
                Monetraq AI reads only your summarized monthly spend, budget, group
                balances, and live mutual fund holdings.
              </p>
              <div className="prompt-chips">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="prompt-chip"
                    onClick={() => sendMessage(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`chat-bubble-row ${
                  msg.role === "user" ? "chat-row-user" : "chat-row-assistant"
                }`}
              >
                <div
                  className={`chat-bubble ${
                    msg.role === "user" ? "chat-bubble-user" : "chat-bubble-assistant"
                  }`}
                >
                  {msg.role === "user" ? msg.text : <MessageText text={msg.text} />}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="chat-bubble-row chat-row-assistant">
              <div className="chat-bubble chat-bubble-assistant chat-thinking">
                Analyzing your Monetraq snapshot...
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <form className="chat-input-bar" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Ask about your spending, budget, balances, or mutual funds..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={1000}
            disabled={loading}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !input.trim()}
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
