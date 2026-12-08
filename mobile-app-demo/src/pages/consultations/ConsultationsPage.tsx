import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, Clock, Video, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import { CONSULTATION_TYPES } from "../../data/mockData";
import { useAppState } from "../../hooks/useAppState";
import { ConsultationType } from "../../types";

const DATES = ["Dec 2, 2026", "Dec 3, 2026", "Dec 4, 2026", "Dec 8, 2026", "Dec 10, 2026"];
const SLOTS = ["10:00 AM EST", "11:30 AM EST", "2:00 PM EST", "4:00 PM EST", "6:00 PM EST"];

export function ConsultationsPage() {
  const { bookings, addBooking, rescheduleBooking, cancelBooking } = useAppState();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"book" | "mine">("book");
  const [selected, setSelected] = useState<ConsultationType | null>(null);
  const [date, setDate] = useState(DATES[1]);
  const [slot, setSlot] = useState(SLOTS[2]);
  const [notes, setNotes] = useState("");
  const [confirmedId, setConfirmedId] = useState<string | null>(null);

  const handleConfirm = () => {
    if (!selected) return;
    const created = addBooking({
      consultationId: selected.id,
      title: selected.title,
      advisor: "Dr. Joe Asamoah",
      date,
      timeSlot: slot,
      duration: selected.duration,
      price: selected.price,
      notes: notes.trim() || undefined,
    });
    setConfirmedId(created.id);
    setSelected(null);
    setNotes("");
    setTab("mine");
  };

  return (
    <div style={{ padding: "14px 16px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>1-on-1 Consultations</h1>
        <p style={{ fontSize: 12.5, color: "var(--ink-secondary)", marginTop: 2 }}>
          Book private strategy calls and join your executive video room directly in-app.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <button
          type="button"
          onClick={() => setTab("book")}
          style={{
            padding: "9px",
            borderRadius: 12,
            border: "1px solid var(--border-hairline)",
            background: tab === "book" ? "var(--bg-obsidian)" : "#fff",
            color: tab === "book" ? "#fff" : "var(--ink-secondary)",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Book a Session
        </button>
        <button
          type="button"
          onClick={() => setTab("mine")}
          style={{
            padding: "9px",
            borderRadius: 12,
            border: "1px solid var(--border-hairline)",
            background: tab === "mine" ? "var(--bg-obsidian)" : "#fff",
            color: tab === "mine" ? "#fff" : "var(--ink-secondary)",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          My Appointments ({bookings.length})
        </button>
      </div>

      {tab === "book" && !selected && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {CONSULTATION_TYPES.map((c) => (
            <div key={c.id} className="lux-card" style={{ padding: 15 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="lux-pill lux-pill-blue">{c.category}</span>
                <span style={{ fontSize: 16, fontWeight: 800 }}>${c.price}</span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, marginTop: 8 }}>{c.title}</div>
              <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 2 }}>
                <Clock size={11} style={{ verticalAlign: "-1px" }} /> {c.duration} · Private Video Room
              </div>
              <p style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 6, lineHeight: 1.45 }}>
                {c.description}
              </p>
              <button
                type="button"
                className="lux-btn-primary"
                style={{ width: "100%", marginTop: 12 }}
                onClick={() => setSelected(c)}
              >
                Select Date & Time
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "book" && selected && (
        <div className="lux-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 15.5, fontWeight: 800 }}>{selected.title}</div>
          <div style={{ fontSize: 12, color: "var(--blue-ink)", fontWeight: 700 }}>
            {selected.duration} · ${selected.price} (Demo Checkout)
          </div>

          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 6 }}>Choose Date</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {DATES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDate(d)}
                  style={{
                    padding: "7px 10px",
                    borderRadius: 10,
                    border: date === d ? "1.5px solid var(--blue-primary)" : "1px solid var(--border-hairline)",
                    background: date === d ? "var(--blue-soft)" : "#fff",
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 6 }}>Available Time Slots</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {SLOTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSlot(s)}
                  style={{
                    padding: "7px 10px",
                    borderRadius: 10,
                    border: slot === s ? "1.5px solid var(--blue-primary)" : "1px solid var(--border-hairline)",
                    background: slot === s ? "var(--blue-soft)" : "#fff",
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <textarea
            className="lux-textarea"
            rows={2}
            placeholder="Optional topic or property address to review..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="lux-btn-outline" style={{ flex: 1 }} onClick={() => setSelected(null)}>
              Back
            </button>
            <button type="button" className="lux-btn-blue" style={{ flex: 2 }} onClick={handleConfirm}>
              Confirm Booking · ${selected.price}
            </button>
          </div>
        </div>
      )}

      {tab === "mine" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {confirmedId && (
            <div className="lux-obsidian-card" style={{ padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, color: "#7dd3fc", fontSize: 13, fontWeight: 800 }}>
                <CheckCircle2 size={16} /> Consultation Confirmed (Demo)
              </div>
              <p style={{ fontSize: 11.5, color: "#cbd5e1", marginTop: 4 }}>
                Your private video room is ready below whenever you want to preview the call interface.
              </p>
            </div>
          )}

          {bookings.map((b) => (
            <div key={b.id} className="lux-card" style={{ padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="lux-pill lux-pill-blue">
                  <Calendar size={11} /> {b.date}
                </span>
                <span
                  className={`lux-pill ${
                    b.status === "Cancelled" ? "lux-pill-warn" : "lux-pill-success"
                  }`}
                >
                  {b.status}
                </span>
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 800, marginTop: 8 }}>{b.title}</div>
              <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 2 }}>
                {b.timeSlot} · {b.duration} · {b.advisor}
              </div>
              {b.notes && (
                <p style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 5 }}>Note: {b.notes}</p>
              )}
              {b.status !== "Cancelled" && (
                <div style={{ display: "flex", gap: 7, marginTop: 12 }}>
                  <button
                    type="button"
                    className="lux-btn-primary"
                    style={{ flex: 2, padding: "9px 10px", fontSize: 11.5 }}
                    onClick={() => navigate(`/video-room/${b.id}`)}
                  >
                    <Video size={14} color="#29b6f6" /> Enter Video Room
                  </button>
                  <button
                    type="button"
                    className="lux-btn-outline"
                    style={{ padding: "9px 10px", fontSize: 11 }}
                    onClick={() => rescheduleBooking(b.id, "Dec 10, 2026", "4:00 PM EST")}
                    title="Reschedule"
                  >
                    <RefreshCw size={13} />
                  </button>
                  <button
                    type="button"
                    className="lux-btn-outline"
                    style={{ padding: "9px 10px", fontSize: 11, color: "#dc2626" }}
                    onClick={() => cancelBooking(b.id)}
                    title="Cancel"
                  >
                    <XCircle size={13} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
