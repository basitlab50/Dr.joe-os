import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Mic, MicOff, Video, VideoOff, Volume2, VolumeX, PhoneOff, ShieldCheck } from "lucide-react";
import { useAppState } from "../../hooks/useAppState";

export function VideoMeetingPage() {
  const { bookingId } = useParams();
  const { bookings, currentUser } = useAppState();
  const navigate = useNavigate();

  const booking = bookings.find((b) => b.id === bookingId) || bookings[0];
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div
      style={{
        minHeight: "100%",
        background: "linear-gradient(170deg, #050a12 0%, #0d1a2e 55%, #060b14 100%)",
        color: "#ffffff",
        padding: "52px 18px 28px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 16,
      }}
    >
      {/* Top Status */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 800 }}>{booking?.title || "Private Consultation"}</div>
          <div style={{ fontSize: 11, color: "#7dd3fc", display: "flex", alignItems: "center", gap: 5, marginTop: 2 }}>
            <ShieldCheck size={12} /> Simulated Private Room · {mm}:{ss}
          </div>
        </div>
        <span
          style={{
            background: "rgba(13,148,136,0.22)",
            color: "#5eead4",
            fontSize: 10.5,
            fontWeight: 700,
            padding: "4px 10px",
            borderRadius: 99,
          }}
        >
          CONNECTED
        </span>
      </div>

      {/* Main Host Video Display */}
      <div
        style={{
          position: "relative",
          flex: 1,
          minHeight: 360,
          borderRadius: 24,
          overflow: "hidden",
          border: "1px solid rgba(41,182,246,0.28)",
          background: "radial-gradient(circle at 50% 35%, #172b47 0%, #091322 80%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
          textAlign: "center",
        }}
      >
          <div
          style={{
            width: 108,
            height: 108,
            borderRadius: "50%",
            overflow: "hidden",
            border: "3px solid #29b6f6",
            boxShadow: "0 0 36px rgba(41,182,246,0.5)",
          }}
        >
          <img src="/drjoe/drjoe-portrait.jpg" alt="Dr. Joe Asamoah" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 18%" }} />
        </div>
        <div style={{ fontSize: 18, fontWeight: 800, marginTop: 14 }}>Dr. Joe Asamoah</div>
        <div style={{ fontSize: 12, color: "#7dd3fc", marginTop: 3 }}>Executive Advisor · Host</div>
        <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 10, maxWidth: 240 }}>
          Demo video interface — production release connects to encrypted real-time video.
        </div>

        {/* Self Preview PIP */}
        <div
          style={{
            position: "absolute",
            right: 14,
            bottom: 14,
            width: 84,
            height: 110,
            borderRadius: 16,
            background: camOn ? "#16243a" : "#0b111c",
            border: "1.5px solid rgba(255,255,255,0.24)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 11,
            fontWeight: 700,
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: "var(--blue-primary)",
              color: "#061321",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
            }}
          >
            {currentUser.avatarInitials}
          </div>
          <span style={{ marginTop: 6, fontSize: 10, color: "#cbd5e1" }}>{camOn ? "You" : "Cam Off"}</span>
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-around", padding: "6px 8px" }}>
        <button
          type="button"
          onClick={() => setMicOn((v) => !v)}
          style={{
            width: 50,
            height: 50,
            borderRadius: "50%",
            border: "none",
            background: micOn ? "rgba(255,255,255,0.12)" : "#dc2626",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          {micOn ? <Mic size={20} /> : <MicOff size={20} />}
        </button>

        <button
          type="button"
          onClick={() => setCamOn((v) => !v)}
          style={{
            width: 50,
            height: 50,
            borderRadius: "50%",
            border: "none",
            background: camOn ? "rgba(255,255,255,0.12)" : "#dc2626",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          {camOn ? <Video size={20} /> : <VideoOff size={20} />}
        </button>

        <button
          type="button"
          onClick={() => setSpeakerOn((v) => !v)}
          style={{
            width: 50,
            height: 50,
            borderRadius: "50%",
            border: "none",
            background: speakerOn ? "rgba(255,255,255,0.12)" : "#475569",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          {speakerOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>

        <button
          type="button"
          onClick={() => navigate("/bookings")}
          style={{
            width: 56,
            height: 50,
            borderRadius: 20,
            border: "none",
            background: "#dc2626",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
          aria-label="End meeting"
        >
          <PhoneOff size={20} />
        </button>
      </div>
    </div>
  );
}
