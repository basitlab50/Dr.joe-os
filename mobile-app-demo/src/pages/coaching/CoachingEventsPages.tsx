import React from "react";
import { CheckCircle2, Calendar, MapPin, Radio, Compass } from "lucide-react";
import { COACHING_PROGRAMS, EVENTS } from "../../data/mockData";
import { useAppState } from "../../hooks/useAppState";

export function CoachingPage() {
  const { enrolledCoachingIds, enrollCoaching } = useAppState();

  return (
    <div style={{ padding: "14px 16px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Coaching & Mentorship</h1>
        <p style={{ fontSize: 12.5, color: "var(--ink-secondary)", marginTop: 2 }}>
          Private 1-on-1 mentorship and executive small-group real estate cohorts.
        </p>
      </div>

      {COACHING_PROGRAMS.map((p, idx) => {
        const enrolled = enrolledCoachingIds.includes(p.id);
        return (
          <div key={p.id} className="lux-card" style={{ overflow: "hidden" }}>
            <img
              src={idx === 0 ? "/drjoe/jv-program.jpg" : "/drjoe/drjoe-teaching.jpg"}
              alt={p.title}
              style={{ width: "100%", height: 138, objectFit: "cover" }}
            />
            <div style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="lux-pill lux-pill-blue">
                <Compass size={11} /> {p.format}
              </span>
              <span style={{ fontSize: 16, fontWeight: 800 }}>{p.price}</span>
            </div>
            <div style={{ fontSize: 15.5, fontWeight: 800, marginTop: 9 }}>{p.title}</div>
            <div style={{ fontSize: 11.5, color: "var(--blue-ink)", fontWeight: 700, marginTop: 3 }}>
              {p.duration} · {p.nextCohort}
            </div>
            <p style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 6, lineHeight: 1.5 }}>
              {p.description}
            </p>
            <ul style={{ marginTop: 8, paddingLeft: 16, fontSize: 12, lineHeight: 1.6 }}>
              {p.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            {enrolled ? (
              <div className="lux-pill lux-pill-success" style={{ marginTop: 12, padding: "9px 12px", borderRadius: 12, width: "100%", justifyContent: "center" }}>
                <CheckCircle2 size={14} /> Enrolled · Next Session Dec 9, 2026
              </div>
            ) : (
              <button
                type="button"
                className="lux-btn-blue"
                style={{ width: "100%", marginTop: 12 }}
                onClick={() => enrollCoaching(p.id)}
              >
                Enroll in Program (Demo)
              </button>
            )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function EventsPage() {
  const { registeredEventIds, registerEvent } = useAppState();

  return (
    <div style={{ padding: "14px 16px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Events & Masterclasses</h1>
        <p style={{ fontSize: 12.5, color: "var(--ink-secondary)", marginTop: 2 }}>
          Wealth Wednesday Live streams, intensive workshops, and executive summits.
        </p>
      </div>

      {EVENTS.map((ev) => {
        const isReg = registeredEventIds.includes(ev.id);
        return (
          <div key={ev.id} className="lux-card" style={{ overflow: "hidden" }}>
            <div style={{ position: "relative", height: 122 }}>
              <img src={ev.imageUrl} alt={ev.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              <span className="lux-pill lux-pill-dark" style={{ position: "absolute", top: 10, left: 10 }}>
                <Radio size={10} color="#29b6f6" /> {ev.mode}
              </span>
              <span className="lux-pill lux-pill-blue" style={{ position: "absolute", top: 10, right: 10, fontWeight: 800 }}>
                {ev.price === 0 ? "Free" : `$${ev.price}`}
              </span>
            </div>
            <div style={{ padding: 14 }}>
              <div style={{ fontSize: 14.5, fontWeight: 800, lineHeight: 1.3 }}>{ev.title}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 11.5, color: "var(--ink-muted)", marginTop: 6 }}>
                <span>
                  <Calendar size={11} style={{ verticalAlign: "-1px" }} /> {ev.date} · {ev.time}
                </span>
                <span>
                  <MapPin size={11} style={{ verticalAlign: "-1px" }} /> {ev.location}
                </span>
              </div>
              <p style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 6, lineHeight: 1.45 }}>
                {ev.description}
              </p>
              {isReg ? (
                <div className="lux-pill lux-pill-success" style={{ marginTop: 12, padding: "9px 12px", borderRadius: 12, width: "100%", justifyContent: "center" }}>
                  <CheckCircle2 size={14} /> Registered · Reminder Set
                </div>
              ) : (
                <button
                  type="button"
                  className="lux-btn-primary"
                  style={{ width: "100%", marginTop: 12 }}
                  onClick={() => registerEvent(ev.id)}
                >
                  Reserve Seat {ev.price > 0 ? `· $${ev.price}` : "(Free)"}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
