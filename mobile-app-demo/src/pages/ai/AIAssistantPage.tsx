import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sparkles,
  Send,
  Mic,
  AudioLines,
  Plus,
  Bookmark,
  Trash2,
  History,
  Square,
  ArrowUpRight,
  Volume2,
} from "lucide-react";
import { useAppState } from "../../hooks/useAppState";
import {
  askLiveDrJoeAI,
  SUGGESTED_AI_PROMPTS,
  transcribeMobileVoice,
} from "../../services/aiService";

export function AIAssistantPage() {
  const {
    currentUser,
    conversations,
    addAIMessage,
    createAIConversation,
    toggleSaveConversation,
    clearConversation,
  } = useAppState();
  const navigate = useNavigate();

  const [activeId, setActiveId] = useState(conversations[0]?.id || "");
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Live Interactive Voice Conversation state (pinned right above text box)
  const [voiceMode, setVoiceMode] = useState(false);
  const [voiceState, setVoiceState] = useState<"idle" | "listening" | "transcribing" | "speaking">("idle");
  const [bars, setBars] = useState<number[]>([0.2, 0.35, 0.5, 0.65, 0.5, 0.35, 0.2]);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const voiceModeRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const activeConv = conversations.find((c) => c.id === activeId) || conversations[0];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv?.messages.length, thinking]);

  const stopAudioCapture = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {}
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      voiceModeRef.current = false;
      stopAudioCapture();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopAudioCapture]);

  const speakText = useCallback((text: string, onDone?: () => void) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onDone?.();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.02;
    utter.onend = () => onDone?.();
    utter.onerror = () => onDone?.();
    window.speechSynthesis.speak(utter);
  }, []);

  const sendMessage = useCallback(
    async (text: string, speakReplyAloud = false, onFinishedSpeaking?: () => void) => {
      const clean = text.trim();
      if (!clean || !activeConv) return;
      setInput("");
      setThinking(true);
      try {
        const res = await askLiveDrJoeAI(clean, currentUser.fullName, activeConv.messages);
        addAIMessage(activeConv.id, clean, res.reply, res.cards);
        setThinking(false);
        if (speakReplyAloud) {
          setVoiceState("speaking");
          speakText(res.spokenReply || res.reply, () => {
            setTimeout(() => onFinishedSpeaking?.(), 650);
          });
        }
      } catch {
        setThinking(false);
        onFinishedSpeaking?.();
      }
    },
    [activeConv, addAIMessage, currentUser.fullName, speakText]
  );

  const startVoiceListenTurn = useCallback(async () => {
    if (!voiceModeRef.current) return;
    setVoiceError(null);
    setVoiceState("listening");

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
      audioCtxRef.current = audioCtx;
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

      let heardSpeechFrames = 0;
      let hasSpoken = false;
      let lastSpeechAt = Date.now();
      const startedAt = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        stream.getTracks().forEach((t) => t.stop());
        audioCtx.close().catch(() => {});

        if (!voiceModeRef.current) {
          setVoiceState("idle");
          return;
        }
        const blob = new Blob(chunks, { type: mime });
        if (!hasSpoken || blob.size < 2500) {
          if (voiceModeRef.current) startVoiceListenTurn();
          return;
        }
        setVoiceState("transcribing");
        try {
          const transcript = await transcribeMobileVoice(blob);
          if (transcript && voiceModeRef.current) {
            await sendMessage(transcript, true, () => {
              if (voiceModeRef.current) startVoiceListenTurn();
              else setVoiceState("idle");
            });
          } else if (voiceModeRef.current) {
            startVoiceListenTurn();
          } else {
            setVoiceState("idle");
          }
        } catch {
          if (voiceModeRef.current) startVoiceListenTurn();
          else setVoiceState("idle");
        }
      };

      recorder.start(250);

      // Voice Activity Detection: wait for real voice (rms > 0.04 for 3 frames), then auto-stop after 2.3s silence
      const dataArr = new Uint8Array(analyser.fftSize);

      const monitor = () => {
        if (!voiceModeRef.current || recorder.state !== "recording") return;
        analyser.getByteTimeDomainData(dataArr);
        let sumSq = 0;
        for (let i = 0; i < dataArr.length; i++) {
          const v = (dataArr[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / dataArr.length);

        const level = Math.min(1, rms * 10);
        setBars([
          0.22 + level * 0.55,
          0.32 + level * 0.75,
          0.45 + level * 0.85,
          0.55 + level * 0.95,
          0.45 + level * 0.85,
          0.32 + level * 0.75,
          0.22 + level * 0.55,
        ]);

        if (rms > 0.045) {
          heardSpeechFrames += 1;
          if (heardSpeechFrames >= 3) {
            hasSpoken = true;
            lastSpeechAt = Date.now();
          }
        }

        const silenceMs = Date.now() - lastSpeechAt;
        const totalMs = Date.now() - startedAt;
        if ((hasSpoken && silenceMs > 2400) || totalMs > 18000) {
          if (recorder.state === "recording") recorder.stop();
          return;
        }
        rafRef.current = requestAnimationFrame(monitor);
      };
      rafRef.current = requestAnimationFrame(monitor);
    } catch {
      setVoiceError("Microphone permission needed for live voice conversation.");
      voiceModeRef.current = false;
      setVoiceMode(false);
      setVoiceState("idle");
    }
  }, [sendMessage]);

  const toggleVoiceConversation = () => {
    if (voiceMode) {
      voiceModeRef.current = false;
      setVoiceMode(false);
      setVoiceState("idle");
      stopAudioCapture();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } else {
      voiceModeRef.current = true;
      setVoiceMode(true);
      startVoiceListenTurn();
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        paddingBottom: 76, // Exact clearance above the fixed 5-tab bottom navigation bar
        background: "var(--bg-canvas)",
      }}
    >
      {/* Clean Top Bar */}
      <div
        style={{
          padding: "10px 16px 8px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--border-hairline)",
          background: "#ffffff",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 11,
              overflow: "hidden",
              border: "1.5px solid var(--blue-primary)",
            }}
          >
            <img
              src="/drjoe/drjoe-portrait.jpg"
              alt="Dr. Joe AI"
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 18%" }}
            />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 15, fontWeight: 800 }}>Dr. Joe AI</span>
              <span className="lux-pill lux-pill-blue" style={{ fontSize: 9.5, padding: "2px 7px" }}>
                <Sparkles size={9} /> Live AI
              </span>
            </div>
            <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
              Wealth Wednesday · Section 8 · Portfolio Advisor
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 6 }}>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="lux-btn-outline"
            style={{ padding: "7px 8px" }}
            title="Chat history"
          >
            <History size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              const id = createAIConversation();
              setActiveId(id);
              setShowHistory(false);
            }}
            className="lux-btn-outline"
            style={{ padding: "7px 8px" }}
            title="New conversation"
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            onClick={() => navigate("/ai/voice")}
            className="lux-btn-primary"
            style={{ padding: "7px 10px", fontSize: 11 }}
            title="Full-Screen Voice Advisor"
          >
            <Mic size={13} color="#29b6f6" /> Full Voice
          </button>
        </div>
      </div>

      {/* Optional History Drawer */}
      {showHistory && (
        <div
          style={{
            margin: "8px 14px 0",
            padding: 12,
            borderRadius: 16,
            background: "#fff",
            border: "1px solid var(--border-hairline)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
            flexShrink: 0,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 800, color: "var(--ink-muted)" }}>Conversations</div>
          {conversations.map((c) => (
            <div
              key={c.id}
              onClick={() => {
                setActiveId(c.id);
                setShowHistory(false);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "7px 9px",
                borderRadius: 10,
                background: c.id === activeConv?.id ? "var(--blue-soft)" : "var(--bg-canvas)",
                cursor: "pointer",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {c.title}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSaveConversation(c.id);
                  }}
                  style={{ background: "none", border: "none", cursor: "pointer", color: c.saved ? "#0284c7" : "#94a3b8" }}
                >
                  <Bookmark size={13} fill={c.saved ? "#0284c7" : "none"} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearConversation(c.id);
                  }}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8" }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Scrollable Messages Area (flex: 1 pushes composer cleanly to the bottom!) */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "12px 14px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {activeConv?.messages.map((m) => (
          <div
            key={m.id}
            style={{
              alignSelf: m.role === "user" ? "flex-end" : "flex-start",
              maxWidth: "90%",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div
              style={{
                padding: "11px 14px",
                borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                background: m.role === "user" ? "var(--bg-obsidian)" : "#ffffff",
                color: m.role === "user" ? "#ffffff" : "var(--ink-primary)",
                border: m.role === "user" ? "none" : "1px solid var(--border-hairline)",
                fontSize: 12.8,
                lineHeight: 1.55,
                whiteSpace: "pre-line",
                boxShadow: "var(--shadow-card)",
              }}
            >
              {m.content}
            </div>

            {/* Interactive Visual Action Cards (Programs, Wealth Wednesday, Courses, Booking) */}
            {m.cards && m.cards.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {m.cards.map((card) => (
                  <motion.div
                    whileTap={{ scale: 0.98 }}
                    key={card.id}
                    onClick={() => navigate(card.route)}
                    className="lux-card"
                    style={{
                      overflow: "hidden",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: 9,
                    }}
                  >
                    <img
                      src={card.imageUrl}
                      alt={card.title}
                      style={{
                        width: 68,
                        height: 68,
                        borderRadius: 12,
                        objectFit: "cover",
                        objectPosition: "center 20%",
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 9.5, fontWeight: 800, color: "var(--blue-deep)", letterSpacing: "0.04em" }}>
                        {card.badge}
                      </div>
                      <div style={{ fontSize: 12.5, fontWeight: 800, color: "var(--ink-primary)", marginTop: 2, lineHeight: 1.25 }}>
                        {card.title}
                      </div>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, color: "var(--blue-ink)", marginTop: 5 }}>
                        {card.ctaLabel} <ArrowUpRight size={13} />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}

            <div
              style={{
                fontSize: 9.5,
                color: "var(--ink-muted)",
                textAlign: m.role === "user" ? "right" : "left",
              }}
            >
              {m.timestamp}
            </div>
          </div>
        ))}

        {thinking && (
          <div
            className="lux-card"
            style={{ alignSelf: "flex-start", padding: "10px 14px", fontSize: 12, color: "var(--blue-ink)", fontWeight: 600 }}
          >
            Dr. Joe AI is thinking...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Pinned Bottom Area — Directly Above the 5-Tab Bottom Bar */}
      <div
        style={{
          flexShrink: 0,
          background: "#ffffff",
          borderTop: "1px solid var(--border-hairline)",
          padding: "8px 12px 10px",
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        {/* Siri-Style Live Interactive Voice Dock (when active) */}
        {voiceMode && (
          <div
            className="lux-obsidian-card"
            style={{
              padding: "10px 14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 3, height: 24 }}>
                {bars.map((b, i) => (
                  <div
                    key={i}
                    style={{
                      width: 3.5,
                      height: `${Math.round(Math.max(0.22, b) * 24)}px`,
                      borderRadius: 99,
                      background: voiceState === "speaking" ? "#38bdf8" : "#29b6f6",
                      transition: "height 0.08s ease",
                    }}
                  />
                ))}
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>
                  {voiceState === "listening"
                    ? "Listening... speak naturally"
                    : voiceState === "transcribing"
                    ? "Understanding..."
                    : voiceState === "speaking"
                    ? "Dr. Joe AI speaking..."
                    : "Voice Ready"}
                </div>
                <div style={{ fontSize: 10, color: "#94a3b8" }}>Auto-sends after you pause</div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleVoiceConversation}
              style={{
                background: "#dc2626",
                color: "#fff",
                border: "none",
                borderRadius: 99,
                padding: "6px 11px",
                fontSize: 11,
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                cursor: "pointer",
              }}
            >
              <Square size={10} fill="#fff" /> Stop
            </button>
          </div>
        )}

        {voiceError && (
          <div style={{ fontSize: 11, color: "#dc2626", padding: "0 4px" }}>{voiceError}</div>
        )}

        {/* Quick Suggested Prompt Pills */}
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
          {SUGGESTED_AI_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendMessage(p, false)}
              style={{
                whiteSpace: "nowrap",
                border: "1px solid var(--blue-border)",
                background: "var(--blue-soft)",
                color: "var(--blue-ink)",
                borderRadius: 99,
                padding: "5px 10px",
                fontSize: 10.8,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {p}
            </button>
          ))}
        </div>

        {/* Text Box + Live Voice Conversation Button + Send Button */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input, false);
          }}
          style={{ display: "flex", alignItems: "center", gap: 7 }}
        >
          <button
            type="button"
            onClick={toggleVoiceConversation}
            title="Start Live Hands-Free Audio Conversation"
            style={{
              width: 40,
              height: 40,
              borderRadius: 13,
              border: "none",
              background: voiceMode ? "#29b6f6" : "var(--bg-obsidian)",
              color: voiceMode ? "#061321" : "#7dd3fc",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            {voiceState === "speaking" ? <Volume2 size={17} /> : <AudioLines size={18} />}
          </button>

          <input
            className="lux-input"
            style={{ flex: 1, padding: "10px 13px" }}
            placeholder="Ask about Wealth Wednesday, Section 8..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />

          <button
            type="submit"
            disabled={thinking || !input.trim()}
            className="lux-btn-blue"
            style={{ width: 40, height: 40, padding: 0, borderRadius: 13, flexShrink: 0, opacity: !input.trim() ? 0.55 : 1 }}
            aria-label="Send"
          >
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
