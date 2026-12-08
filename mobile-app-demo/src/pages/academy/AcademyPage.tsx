import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Play,
  CheckCircle2,
  Award,
  BookOpen,
  Star,
  Clock,
  FileText,
} from "lucide-react";
import { COURSES } from "../../data/mockData";
import { useAppState } from "../../hooks/useAppState";

export function AcademyPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { currentUser, completedLessons, toggleLessonComplete, quizScores, saveQuizScore } = useAppState();
  const [category, setCategory] = useState("All");
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [showQuiz, setShowQuiz] = useState(false);
  const [showCert, setShowCert] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  if (courseId) {
    const course = COURSES.find((c) => c.id === courseId) || COURSES[0];
    const doneIds = completedLessons[course.id] || [];
    const pct = Math.round((doneIds.length / course.lessons.length) * 100);
    const activeLesson = course.lessons[activeLessonIdx] || course.lessons[0];

    const submitQuiz = () => {
      let correct = 0;
      course.quiz.forEach((q) => {
        if (answers[q.id] === q.correctIndex) correct += 1;
      });
      const score = Math.round((correct / course.quiz.length) * 100);
      saveQuizScore(course.id, score);
    };

    return (
      <div style={{ padding: "14px 16px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
        <button
          type="button"
          onClick={() => navigate("/academy")}
          style={{
            background: "none",
            border: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12.5,
            fontWeight: 700,
            color: "var(--blue-ink)",
            cursor: "pointer",
            alignSelf: "flex-start",
          }}
        >
          <ArrowLeft size={15} /> Back to Academy
        </button>

        {/* Simulated Video Lesson Player */}
        <div className="lux-obsidian-card" style={{ overflow: "hidden" }}>
          <div style={{ position: "relative", height: 175 }}>
            <img
              src={course.imageUrl}
              alt={course.title}
              style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.42 }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: "50%",
                  background: "var(--blue-primary)",
                  color: "#061321",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 0 28px rgba(41,182,246,0.6)",
                }}
              >
                <Play size={22} fill="#061321" />
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 10 }}>{activeLesson.title}</div>
              <div style={{ fontSize: 11, color: "#7dd3fc", marginTop: 2 }}>
                Lesson {activeLessonIdx + 1} of {course.lessons.length} · {activeLesson.duration}
              </div>
            </div>
          </div>

          <div style={{ padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 6 }}>
              <span style={{ color: "#cbd5e1" }}>Your Course Progress</span>
              <span style={{ color: "#7dd3fc", fontWeight: 800 }}>{pct}%</span>
            </div>
            <div style={{ height: 6, background: "rgba(255,255,255,0.12)", borderRadius: 99, overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, height: "100%", background: "var(--blue-primary)" }} />
            </div>
          </div>
        </div>

        {/* Active Lesson Summary */}
        <div className="lux-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 800 }}>{activeLesson.title}</div>
          <p style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 4, lineHeight: 1.5 }}>
            {activeLesson.summary}
          </p>
          <ul style={{ marginTop: 8, paddingLeft: 16, fontSize: 12, color: "var(--ink-primary)", lineHeight: 1.6 }}>
            {activeLesson.keyPoints.map((kp) => (
              <li key={kp}>{kp}</li>
            ))}
          </ul>
          <button
            type="button"
            className="lux-btn-blue"
            style={{ width: "100%", marginTop: 12 }}
            onClick={() => toggleLessonComplete(course.id, activeLesson.id)}
          >
            <CheckCircle2 size={15} />
            {doneIds.includes(activeLesson.id) ? "Completed (Tap to Undo)" : "Mark Lesson Complete"}
          </button>
        </div>

        {/* Lesson List */}
        <div className="lux-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 13.5, fontWeight: 800 }}>Course Curriculum</div>
          {course.lessons.map((l, idx) => {
            const isDone = doneIds.includes(l.id);
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setActiveLessonIdx(idx)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 11px",
                  borderRadius: 12,
                  border: idx === activeLessonIdx ? "1.5px solid var(--blue-primary)" : "1px solid var(--border-hairline)",
                  background: idx === activeLessonIdx ? "var(--blue-soft)" : "#fff",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--ink-primary)" }}>
                    {idx + 1}. {l.title}
                  </div>
                  <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>{l.duration}</div>
                </div>
                <CheckCircle2 size={17} color={isDone ? "#0d9488" : "#cbd5e1"} />
              </button>
            );
          })}
        </div>

        {/* Materials + Quiz + Certificate Buttons */}
        <div className="lux-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 800 }}>Downloadable Materials</div>
          {course.materials.map((m) => (
            <div key={m} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--ink-secondary)" }}>
              <FileText size={14} color="#0284c7" /> {m}
            </div>
          ))}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 6 }}>
            <button type="button" className="lux-btn-outline" onClick={() => setShowQuiz((v) => !v)}>
              <BookOpen size={14} /> Take Quiz
            </button>
            <button type="button" className="lux-btn-primary" onClick={() => setShowCert((v) => !v)}>
              <Award size={14} color="#29b6f6" /> Certificate
            </button>
          </div>
        </div>

        {showQuiz && (
          <div className="lux-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 800 }}>Module Knowledge Check</div>
            {course.quiz.map((q) => (
              <div key={q.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>{q.question}</div>
                {q.options.map((opt, oi) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers({ ...answers, [q.id]: oi })}
                    style={{
                      textAlign: "left",
                      padding: "9px 11px",
                      borderRadius: 10,
                      border: answers[q.id] === oi ? "1.5px solid var(--blue-primary)" : "1px solid var(--border-hairline)",
                      background: answers[q.id] === oi ? "var(--blue-soft)" : "#fff",
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ))}
            <button type="button" className="lux-btn-blue" onClick={submitQuiz}>
              Submit Quiz
            </button>
            {quizScores[course.id] !== undefined && (
              <div className="lux-pill lux-pill-success" style={{ padding: "8px 12px", borderRadius: 10 }}>
                Quiz Score: {quizScores[course.id]}% — Great work!
              </div>
            )}
          </div>
        )}

        {showCert && (
          <div
            className="lux-obsidian-card"
            style={{ padding: 20, textAlign: "center", border: "2px solid #29b6f6" }}
          >
            <Award size={32} color="#29b6f6" style={{ margin: "0 auto" }} />
            <div style={{ fontSize: 10, letterSpacing: "0.14em", color: "#7dd3fc", marginTop: 8 }}>
              CERTIFICATE OF COMPLETION
            </div>
            <div className="font-editorial" style={{ fontSize: 20, marginTop: 6 }}>
              {currentUser.fullName}
            </div>
            <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 6 }}>
              has completed <strong>{course.title}</strong>
            </div>
            <div style={{ fontSize: 10.5, color: "#94a3b8", marginTop: 10 }}>
              Dr. Joe Asamoah Academy · Build Wealth + Do Good
            </div>
          </div>
        )}
      </div>
    );
  }

  const categories = ["All", "Investing", "Portfolio", "Management", "Finance"];
  const filtered = category === "All" ? COURSES : COURSES.filter((c) => c.category === category);

  return (
    <div style={{ padding: "14px 16px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Dr. Joe Academy</h1>
        <p style={{ fontSize: 12.5, color: "var(--ink-secondary)", marginTop: 3 }}>
          Structured courses in real estate investing, portfolio scaling, and property finance.
        </p>
      </div>

      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            style={{
              padding: "7px 13px",
              borderRadius: 99,
              border: "1px solid var(--border-hairline)",
              background: category === cat ? "var(--bg-obsidian)" : "#fff",
              color: category === cat ? "#fff" : "var(--ink-secondary)",
              fontSize: 11.5,
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {filtered.map((c) => {
          const done = (completedLessons[c.id] || []).length;
          const pct = Math.round((done / c.lessons.length) * 100);
          return (
            <div
              key={c.id}
              className="lux-card"
              onClick={() => navigate(`/academy/${c.id}`)}
              style={{ overflow: "hidden", cursor: "pointer" }}
            >
              <div style={{ position: "relative", height: 124 }}>
                <img src={c.imageUrl} alt={c.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                <span
                  className="lux-pill lux-pill-dark"
                  style={{ position: "absolute", top: 10, left: 10, fontSize: 10 }}
                >
                  {c.level}
                </span>
                <span
                  className="lux-pill lux-pill-blue"
                  style={{ position: "absolute", top: 10, right: 10, fontSize: 11, fontWeight: 800 }}
                >
                  ${c.price}
                </span>
              </div>
              <div style={{ padding: 14 }}>
                <div style={{ fontSize: 14.5, fontWeight: 800, lineHeight: 1.3 }}>{c.title}</div>
                <p style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 4, lineHeight: 1.45 }}>
                  {c.description}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 9, fontSize: 11, color: "var(--ink-muted)" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                    <Star size={12} color="#0284c7" fill="#0284c7" /> {c.rating}
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                    <Clock size={12} /> {c.duration}
                  </span>
                  <span>{c.studentsCount.toLocaleString()} students</span>
                </div>
                {pct > 0 && (
                  <div style={{ marginTop: 9 }}>
                    <div style={{ height: 5, background: "var(--bg-subtle)", borderRadius: 99, overflow: "hidden" }}>
                      <div style={{ width: `${pct}%`, height: "100%", background: "var(--blue-primary)" }} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
