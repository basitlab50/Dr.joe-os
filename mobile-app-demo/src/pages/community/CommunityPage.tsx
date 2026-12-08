import React, { useState } from "react";
import { Heart, MessageCircle, Flag, Plus, Send } from "lucide-react";
import { useAppState } from "../../hooks/useAppState";
import { CommunityPost } from "../../types";

export function CommunityPage() {
  const { posts, togglePostLike, addPostComment, createCommunityPost, reportPost } = useAppState();
  const [cat, setCat] = useState("All");
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [postCat, setPostCat] = useState<CommunityPost["category"]>("Real Estate");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const categories = ["All", "Announcements", "Real Estate", "Section 8", "Wealth Building"];
  const filtered = cat === "All" ? posts : posts.filter((p) => p.category === cat);

  return (
    <div style={{ padding: "14px 16px 24px", display: "flex", flexDirection: "column", gap: 13 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800 }}>Community</h1>
          <p style={{ fontSize: 12, color: "var(--ink-secondary)" }}>US & international Dr. Joe members</p>
        </div>
        <button type="button" className="lux-btn-blue" style={{ padding: "8px 12px", fontSize: 12 }} onClick={() => setShowNew((v) => !v)}>
          <Plus size={14} /> Post
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || !body.trim()) return;
            createCommunityPost(postCat, title.trim(), body.trim());
            setTitle("");
            setBody("");
            setShowNew(false);
          }}
          className="lux-card"
          style={{ padding: 14, display: "flex", flexDirection: "column", gap: 9 }}
        >
          <select
            className="lux-select"
            value={postCat}
            onChange={(e) => setPostCat(e.target.value as CommunityPost["category"])}
          >
            <option value="Real Estate">Real Estate</option>
            <option value="Section 8">Section 8</option>
            <option value="Wealth Building">Wealth Building</option>
          </select>
          <input className="lux-input" placeholder="Discussion headline..." value={title} onChange={(e) => setTitle(e.target.value)} required />
          <textarea className="lux-textarea" rows={3} placeholder="Share a win, deal question, or tip..." value={body} onChange={(e) => setBody(e.target.value)} required />
          <button type="submit" className="lux-btn-primary">Publish Discussion</button>
        </form>
      )}

      <div style={{ display: "flex", gap: 6, overflowX: "auto" }}>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            style={{
              padding: "6px 12px",
              borderRadius: 99,
              border: "1px solid var(--border-hairline)",
              background: cat === c ? "var(--bg-obsidian)" : "#fff",
              color: cat === c ? "#fff" : "var(--ink-secondary)",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.map((p) => (
        <div key={p.id} className="lux-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 9 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 11,
                  background: "var(--bg-obsidian)",
                  color: "#7dd3fc",
                  fontWeight: 800,
                  fontSize: 11.5,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {p.avatarInitials}
              </div>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 800 }}>{p.author}</div>
                <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                  {p.authorRole} · {p.createdAt}
                </div>
              </div>
            </div>
            <span className="lux-pill lux-pill-blue" style={{ fontSize: 9.5 }}>{p.category}</span>
          </div>

          <div style={{ fontSize: 14, fontWeight: 800 }}>{p.title}</div>
          <p style={{ fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.5 }}>{p.body}</p>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 4, borderTop: "1px solid var(--border-hairline)" }}>
            <div style={{ display: "flex", gap: 14 }}>
              <button
                type="button"
                onClick={() => togglePostLike(p.id)}
                style={{
                  background: "none",
                  border: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 12,
                  fontWeight: 700,
                  color: p.likedByMe ? "#0284c7" : "var(--ink-muted)",
                  cursor: "pointer",
                }}
              >
                <Heart size={15} fill={p.likedByMe ? "#29b6f6" : "none"} /> {p.likes}
              </button>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--ink-muted)" }}>
                <MessageCircle size={15} /> {p.comments.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => reportPost(p.id)}
              style={{ background: "none", border: "none", fontSize: 10.5, color: p.reported ? "#d97706" : "var(--ink-muted)", display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer" }}
            >
              <Flag size={12} /> {p.reported ? "Flagged for Review" : "Report"}
            </button>
          </div>

          {p.comments.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, background: "var(--bg-canvas)", padding: 10, borderRadius: 12 }}>
              {p.comments.map((cm) => (
                <div key={cm.id} style={{ fontSize: 11.5, lineHeight: 1.4 }}>
                  <strong>{cm.author}</strong>{" "}
                  <span style={{ color: "var(--ink-secondary)" }}>{cm.text}</span>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const txt = (commentDrafts[p.id] || "").trim();
              if (!txt) return;
              addPostComment(p.id, txt);
              setCommentDrafts({ ...commentDrafts, [p.id]: "" });
            }}
            style={{ display: "flex", gap: 6 }}
          >
            <input
              className="lux-input"
              style={{ padding: "8px 11px", fontSize: 12 }}
              placeholder="Write a comment..."
              value={commentDrafts[p.id] || ""}
              onChange={(e) => setCommentDrafts({ ...commentDrafts, [p.id]: e.target.value })}
            />
            <button type="submit" className="lux-btn-primary" style={{ padding: "0 11px" }}>
              <Send size={13} />
            </button>
          </form>
        </div>
      ))}
    </div>
  );
}
