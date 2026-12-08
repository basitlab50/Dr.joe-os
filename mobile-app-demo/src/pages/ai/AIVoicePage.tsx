import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Mic, PhoneOff, Volume2, ArrowUpRight } from "lucide-react";
import { useAppState } from "../../hooks/useAppState";
import { askLiveDrJoeAI, transcribeMobileVoice } from "../../services/aiService";
import { AICard } from "../../types";

const VOICE_PROMPTS = [
  "What is Dr. Joe's next plan and upcoming programs?",
  "Explain how Section 8 works for landlords",
  "What is Dr. Joe teaching on Wealth Wednesday?",
];

export function AIVoicePage() {
  const { currentUser } = useAppState();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"idle" | "listening" | "thinking" | "speaking">("idle");
  const [cards, setCards] = useState<AICard[]>([]);
  const [transcript, setTranscript] = useState<Array<{ who: string; text: string }>>([
    {
      who: "Dr. Joe AI",
      text: `Hello ${currentUser.fullName.split(" ")[0]}! Tap the glowing orb to speak live with Dr. Joe AI, or tap a quick question below.`,
    },
  ]);

  const activeRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCapture = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {}
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      activeRef.current = false;
      stopCapture();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [stopCapture]);

  const askAndSpeak = useCallback(
    async (spokenText: string) => {
      setTranscript((prev) => [...prev, { who: "You", text: spokenText }]);
      setStatus("thinking");
      const res = await askLiveDrJoeAI(spokenText, currentUser.fullName, []);
      setTranscript((prev) => [...prev, { who: "Dr. Joe AI", text: res.reply }]);
      setCards(res.cards || []);
      setStatus("speaking");

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(res.spokenReply || res.reply);
        u.rate = 1.02;
        u.onend = () => setStatus("idle");
        u.onerror = () => setStatus("idle");
        window.speechSynthesis.speak(u);
      } else {
        setTimeout(() => setStatus("idle"), 2600);
      }
    },
    [currentUser.fullName]
  );

  const startLiveMic = async () => {
    if (status === "listening") {
      stopCapture();
      return;
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    activeRef.current = true;
    setStatus("listening");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const chunks: BlobPart[] = [];
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      recorderRef.current = recorder;

      let heard = 0;
      let hasSpoken = false;
      let lastSpeechAt = Date.now();
      const startedAt = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        audioCtx.close().catch(() => {});
        const blob = new Blob(chunks, { type: mime });
        if (!hasSpoken || blob.size < 2500) {
          setStatus("idle");
          return;
        }
        setStatus("thinking");
        const txt = await transcribeMobileVoice(blob);
        if (txt) {
          await askAndSpeak(txt);
        } else {
          setStatus("idle");
        }
      };
      recorder.start(250);

      const dataArr = new Uint8Array(analyser.fftSize);

      const check = () => {
        if (recorder.state !== "recording") return;
        analyser.getByteTimeDomainData(dataArr);
        let sum = 0;
        for (let i = 0; i < dataArr.length; i++) {
          const v = (dataArr[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / dataArr.length);
        if (rms > 0.045) {
          heard += 1;
          if (heard >= 3) {
            hasSpoken = true;
            lastSpeechAt = Date.now();
          }
        }
        if ((hasSpoken && Date.now() - lastSpeechAt > 2400) || Date.now() - startedAt > 15000) {
          recorder.stop();
          return;
        }
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    } catch {
      setStatus("idle");
    }
  };

  return (
    <div
      style={{
        minHeight: "956px",
        background: "linear-gradient(165deg, #060b14 0%, #0d1b2f 55%, #060c17 100%)",
        color: "#ffffff",
        padding: "54px 18px 30px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 16,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <button
          type="button"
          onClick={() => {
            stopCapture();
            if ("speechSynthesis" in window) window.speechSynthesis.cancel();
            navigate("/ai");
          }}
          style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.14)",
            color: "#fff",
            borderRadius: 12,
            padding: "7px 11px",
            fontSize: 12,
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            cursor: "pointer",
          }}
        >
          <ArrowLeft size={14} /> Text Chat
        </button>
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#7dd3fc",
            background: "rgba(41,182,246,0.15)",
            padding: "4px 10px",
            borderRadius: 99,
          }}
        >
          LIVE GROQ VOICE AI
        </span>
      </div>

      {/* Central Glowing Orb */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
        <motion.button
          type="button"
          onClick={startLiveMic}
          animate={status === "idle" ? { scale: [1, 1.03, 1] } : { scale: [1, 1.12, 0.98, 1.08, 1] }}
          transition={{ repeat: Infinity, duration: status === "idle" ? 3 : 1 }}
          style={{
            width: 136,
            height: 136,
            borderRadius: "50%",
            border: "2px solid rgba(41,182,246,0.7)",
            background: "radial-gradient(circle at 35% 30%, #38bdf8 0%, #0284c7 45%, #0b172a 90%)",
            boxShadow: status === "idle" ? "0 0 36px rgba(41,182,246,0.35)" : "0 0 68px rgba(41,182,246,0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          {status === "speaking" ? <Volume2 size={44} /> : <Mic size={44} />}
        </motion.button>

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 17, fontWeight: 700 }}>
            {status === "idle"
              ? "Tap to Speak with Dr. Joe AI"
              : status === "listening"
              ? "Listening... pause when finished"
              : status === "thinking"
              ? "Dr. Joe AI is thinking..."
              : "Dr. Joe AI is speaking..."}
          </div>
          <div style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 3 }}>
            Real-time Groq Whisper + Dr. Joe Knowledge
          </div>
        </div>
      </div>

      {/* Transcript + Interactive Card */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div
          style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(148,163,184,0.18)",
            borderRadius: 18,
            padding: 13,
            maxHeight: 195,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 9,
          }}
        >
          {transcript.map((t, i) => (
            <div key={i} style={{ fontSize: 12, lineHeight: 1.5 }}>
              <strong style={{ color: t.who === "You" ? "#7dd3fc" : "#ffffff" }}>{t.who}: </strong>
              <span style={{ color: "#cbd5e1" }}>{t.text}</span>
            </div>
          ))}
        </div>

        {cards[0] && (
          <button
            type="button"
            onClick={() => navigate(cards[0].route)}
            style={{
              background: "rgba(41,182,246,0.14)",
              border: "1px solid rgba(41,182,246,0.4)",
              borderRadius: 14,
              padding: "10px 12px",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            <div>
              <div style={{ fontSize: 10, color: "#7dd3fc", fontWeight: 700 }}>{cards[0].badge}</div>
              <div style={{ fontSize: 12.5, fontWeight: 800 }}>{cards[0].title}</div>
            </div>
            <ArrowUpRight size={17} color="#29b6f6" />
          </button>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {VOICE_PROMPTS.map((vp) => (
          <button
            key={vp}
            type="button"
            onClick={() => askAndSpeak(vp)}
            style={{
              textAlign: "left",
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(125,211,252,0.22)",
              color: "#e0f2fe",
              borderRadius: 12,
              padding: "9px 12px",
              fontSize: 11.5,
              cursor: "pointer",
            }}
          >
            “{vp}”
          </button>
        ))}

        <button
          type="button"
          onClick={() => {
            stopCapture();
            if ("speechSynthesis" in window) window.speechSynthesis.cancel();
            navigate("/ai");
          }}
          style={{
            marginTop: 4,
            width: "100%",
            background: "#dc2626",
            color: "#fff",
            border: "none",
            borderRadius: 14,
            padding: "12px",
            fontSize: 13,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            cursor: "pointer",
          }}
        >
          <PhoneOff size={15} /> End Voice Session
        </button>
      </div>
    </div>
  );
}
