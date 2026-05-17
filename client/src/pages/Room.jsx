import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import { io } from "socket.io-client";
import AgoraRTC from "agora-rtc-sdk-ng";
import { Excalidraw } from "@excalidraw/excalidraw";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

export default function Room() {
  const { roomId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [participants, setParticipants] = useState(0);
  const [participantsList, setParticipantsList] = useState([]);
  const [showParticipants, setShowParticipants] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("connecting");
  const [notification, setNotification] = useState("");
  const [excalidrawAPI, setExcalidrawAPI] = useState(null);
  const [roomLocked, setRoomLocked] = useState(false);
  const [recording, setRecording] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [ratingValue, setRatingValue] = useState(5);
  const [hasRated, setHasRated] = useState(false);
  const [ratingSubmitting, setRatingSubmitting] = useState(false);

  const socketRef = useRef(null);
  const agoraClient = useRef(null);
  const localTrack = useRef(null);
  const isHostRef = useRef(false);

  // Notification helper
  const showNotif = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(""), 3000);
  };

  // Fetch session info
  useEffect(() => {
    const fetchSession = async () => {
      try {
        const { data } = await api.get(`/api/sessions/${roomId}`);
        if (data.status === "ended") {
          alert("This session has ended.");
          navigate("/dashboard");
          return;
        }
        setSession(data);
        const host = data.hostId === user?.id || data.hostName === user?.name;
        setIsHost(host);
        isHostRef.current = host;
        setParticipants(data.participantCount || 0);
        setHasRated(!host && !!data.ratings?.some((rating) => rating.userId?.toString() === user?.id?.toString()));
      } catch {
        alert("Session not found.");
        navigate("/dashboard");
      } finally {
        setLoading(false);
      }
    };
    fetchSession();
  }, [roomId]);

  // Socket.io setup
  useEffect(() => {
    socketRef.current = io(SOCKET_URL);
    const socket = socketRef.current;

    socket.emit("join-room", { roomId, userId: user?.id, userName: user?.name });

    socket.on("participants-list", ({ participants: list, count }) => {
      setParticipants(count);
      setParticipantsList(list || []);
    });

    socket.on("participant-update", ({ count, userName, type }) => {
      setParticipants(count);
      if (userName !== user?.name) {
        showNotif(`${userName} ${type === "joined" ? "joined" : "left"}`);
      }
    });

    socket.on("whiteboard-sync", ({ elements, appState }) => {
      if (excalidrawAPI && !isHostRef.current) {
        excalidrawAPI.updateScene({ elements, appState });
      }
    });

    socket.on("whiteboard-clear", () => {
      if (excalidrawAPI) {
        try { excalidrawAPI.updateScene({ elements: [], appState: {} }); } catch (e) { console.warn(e); }
      }
    });

    socket.on("muted", () => {
      setIsMuted(true);
      if (localTrack.current) localTrack.current.setEnabled(false);
      showNotif("You were muted by the host");
    });

    socket.on("kicked", () => {
      alert("You were removed from the session by the host.");
      navigate("/dashboard");
    });

    socket.on("host-changed", ({ hostId }) => {
      const amHost = hostId === user?.id;
      setIsHost(amHost);
      isHostRef.current = amHost;
      showNotif(amHost ? "You are now the host" : "Host changed");
    });

    socket.on("room-locked", ({ locked }) => setRoomLocked(locked));

    socket.on("hand-raised", ({ userName }) => showNotif(`${userName} raised their hand`));

    socket.on("spotlight", ({ targetSocketId }) => {
      showNotif("Participant spotlighted");
    });

    socket.on("chat-message", ({ userId, userName, message, createdAt }) => {
      setChatMessages((prev) => [...prev, { userId, userName, message, createdAt }]);
    });

    socket.on("recording-status", ({ recording }) => setRecording(recording));

    socket.on("participants-list", ({ participants: list }) => setParticipantsList(list || []));

    return () => {
      socket.emit("leave-room", { roomId, userId: user?.id, userName: user?.name });
      socket.disconnect();
    };
  }, [roomId, excalidrawAPI]);

  // Agora voice setup
  useEffect(() => {
    const initAgora = async () => {
      try {
        const { data } = await api.get(`/api/agora/token/${roomId}`);
        const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
        agoraClient.current = client;

        await client.join(data.appId, roomId, data.token, null);

        const audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
        localTrack.current = audioTrack;

        // Only host publishes by default; listeners can still be heard if they unmute
        if (isHostRef.current) {
          await client.publish([audioTrack]);
        }

        client.on("user-published", async (remoteUser, mediaType) => {
          if (mediaType === "audio") {
            await client.subscribe(remoteUser, mediaType);
            remoteUser.audioTrack?.play();
          }
        });

        setVoiceStatus("connected");
      } catch (err) {
        console.error("Agora error:", err);
        setVoiceStatus("error");
      }
    };

    if (!loading && session) initAgora();

    return () => {
      localTrack.current?.close();
      agoraClient.current?.leave();
    };
  }, [loading, session]);

  // Whiteboard change handler (host only)
  const handleWhiteboardChange = useCallback(
    (elements, appState) => {
      if (!isHostRef.current || !socketRef.current) return;
      socketRef.current.emit("whiteboard-update", { roomId, elements, appState });
    },
    [roomId]
  );

  // Clear whiteboard (host)
  const clearWhiteboard = () => {
    if (!isHostRef.current || !socketRef.current) return;
    if (excalidrawAPI) {
      try { excalidrawAPI.updateScene({ elements: [], appState: {} }); } catch (e) { console.warn(e); }
    }
    socketRef.current.emit("whiteboard-clear", { roomId });
  };

  // Toggle mute
  const toggleMute = async () => {
    if (!localTrack.current) return;
    if (isMuted) {
      await localTrack.current.setEnabled(true);
      if (!isHostRef.current) await agoraClient.current?.publish([localTrack.current]);
    } else {
      await localTrack.current.setEnabled(false);
    }
    setIsMuted(!isMuted);
  };

  // Host actions: mute/kick/promote
  const muteParticipant = (socketId) => {
    socketRef.current?.emit("mute-participant", { roomId, targetSocketId: socketId });
  };
  const kickParticipant = (socketId) => {
    if (!window.confirm("Remove this participant?")) return;
    socketRef.current?.emit("kick-participant", { roomId, targetSocketId: socketId });
  };
  const promoteParticipant = (userId) => {
    socketRef.current?.emit("promote-host", { roomId, targetUserId: userId });
  };

  // Lock/unlock room
  const toggleLock = () => {
    const next = !roomLocked;
    socketRef.current?.emit("lock-room", { roomId, locked: next });
    setRoomLocked(next);
  };

  // Recording toggle (notify only)
  const toggleRecording = () => {
    const next = !recording;
    socketRef.current?.emit("recording-toggle", { roomId, recording: next });
    setRecording(next);
  };

  const sendChatMessage = () => {
    const trimmed = chatInput.trim();
    if (!trimmed || !socketRef.current) return;
    socketRef.current.emit("chat-message", { roomId, userId: user?.id, userName: user?.name, message: trimmed });
    setChatInput("");
  };

  // Raise hand
  const raiseHand = () => {
    socketRef.current?.emit("raise-hand", { roomId, userId: user?.id, userName: user?.name });
    showNotif("You raised your hand");
  };

  // Spotlight
  const spotlight = (socketId) => {
    socketRef.current?.emit("spotlight", { roomId, targetSocketId: socketId });
  };

  // End session (host)
  const endSession = async () => {
    if (!window.confirm("End session for everyone?")) return;
    try {
      await api.patch(`/api/sessions/${roomId}/end`);
      socketRef.current?.emit("end-session", { roomId });
      navigate("/dashboard");
    } catch (err) {
      console.error(err);
    }
  };

  // Leave session (participant)
  const leaveSession = () => navigate("/dashboard");

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", color: "var(--text-muted)" }}>
        Joining session...
      </div>
    );
  }

  return (
    <div style={styles.page}>
      {/* Top Bar */}
      <div style={styles.topBar}>
        <div style={styles.topLeft}>
          <span style={{ fontSize: 18, color: "var(--accent)" }}>⬡</span>
          <div style={styles.sessionInfo}>
            <h2 style={styles.sessionTitle}>{session?.title}</h2>
            <div style={styles.sessionMeta}>
              <span className="live-dot" />
              <span style={{ fontSize: 12, color: "var(--live)", marginLeft: 6 }}>LIVE</span>
              <span style={{ color: "var(--border)", margin: "0 8px" }}>·</span>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{session?.branch} · {session?.degree}</span>
              <span style={{ color: "var(--border)", margin: "0 8px" }}>·</span>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Host: {session?.hostName}</span>
            </div>
          </div>
        </div>

        <div style={styles.topRight}>
          <div style={styles.participantBadge}>
            👤 {participants} {participants === 1 ? "person" : "people"}
          </div>

          <div style={{ ...styles.voiceBadge, background: voiceStatus === "connected" ? "rgba(74,222,128,0.1)" : "rgba(248,113,113,0.1)" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: voiceStatus === "connected" ? "var(--live)" : "var(--danger)", display: "inline-block" }} />
            <span style={{ fontSize: 12, color: voiceStatus === "connected" ? "var(--live)" : "var(--danger)", marginLeft: 6 }}>
              {voiceStatus === "connected" ? "Voice On" : voiceStatus === "connecting" ? "Connecting..." : "Voice Error"}
            </span>
          </div>

          {isHost && (
            <span style={styles.hostBadge}>🎙 Host</span>
          )}

          <button onClick={() => setShowParticipants(true)} className="btn-ghost" style={{ padding: "8px 12px", fontSize: 13 }}>
            👥 {participants}
          </button>

          <button onClick={toggleMute} style={{ ...styles.iconBtn, background: isMuted ? "rgba(248,113,113,0.15)" : "var(--surface2)" }}>
            {isMuted ? "🔇" : "🎤"}
          </button>

          {isHost && (
            <>
              <button onClick={clearWhiteboard} className="btn-ghost" style={{ padding: "8px 12px", fontSize: 13 }}>Clear board</button>
              <button onClick={toggleRecording} className="btn-ghost" style={{ padding: "8px 12px", fontSize: 13 }}>{recording ? '● Recording' : 'Start Rec'}</button>
              <button onClick={toggleLock} className="btn-ghost" style={{ padding: "8px 12px", fontSize: 13 }}>{roomLocked ? 'Unlock' : 'Lock'}</button>
            </>
          )}

          {isHost ? (
            <button onClick={endSession} style={{ ...styles.endBtn }}>End Session</button>
          ) : (
            <button onClick={leaveSession} className="btn-ghost" style={{ padding: "8px 16px", fontSize: 13 }}>Leave</button>
          )}

          
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div style={styles.notif}>{notification}</div>
      )}

      {/* Role banner */}
      {!isHost && (
        <div style={styles.roleBanner}>
          👂 You're listening — only the host can draw on the whiteboard
        </div>
      )}
      {isHost && (
        <div style={{ ...styles.roleBanner, background: "rgba(124,106,247,0.1)", borderColor: "rgba(124,106,247,0.3)", color: "var(--accent)" }}>
          🎙 You're hosting — speak and draw for your audience
        </div>
      )}

      {/* Whiteboard */}
      <div style={styles.whiteboard}>
        <Excalidraw
          excalidrawAPI={(api) => setExcalidrawAPI(api)}
          onChange={isHost ? handleWhiteboardChange : undefined}
          viewModeEnabled={!isHost}
          theme="dark"
          UIOptions={{
            canvasActions: {
              export: false,
              loadScene: isHost,
              saveToActiveFile: false,
            },
          }}
        />
      </div>

      {/* Chat panel */}
      <div style={styles.chatPanel}>
        <div style={styles.chatHeader}>
          <div>Session Chat</div>
          <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{participants} in session</div>
        </div>
        <div style={styles.chatMessages}>
          {chatMessages.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: 24 }}>No messages yet. Say hello!</div>
          ) : (
            chatMessages.map((msg, idx) => (
              <div key={`${msg.createdAt}-${idx}`} style={{
                  ...styles.chatMessage,
                  borderColor: msg.userId === session?.hostId ? 'var(--accent)' : 'var(--border)',
                  background: msg.userId === session?.hostId ? 'rgba(124,106,247,0.12)' : 'var(--surface2)',
                }}>
                <div style={styles.chatMessageHeader}>
                  <strong>{msg.userName}{msg.userId === session?.hostId ? ' (Host)' : ''}</strong>
                  <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div>{msg.message}</div>
              </div>
            ))
          )}
        </div>
        <div style={styles.chatInputRow}>
          <input
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Type a message to everyone"
            style={styles.chatInput}
            onKeyDown={(e) => e.key === 'Enter' && sendChatMessage()}
          />
          <button className="btn-primary" onClick={sendChatMessage} style={{ marginLeft: 8, padding: '12px 16px' }}>Send</button>
        </div>
      </div>

      {/* Participants modal */}
      {showParticipants && (
        <div style={styles.modalBackdrop} onClick={() => setShowParticipants(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3>Participants ({participants})</h3>
            <div style={{ maxHeight: 300, overflow: 'auto', marginTop: 8 }}>
              {participantsList.map(p => (
                <div key={p.socketId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{p.userName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.isHost ? 'Host' : p.userId}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {!p.isHost && isHost && <button className="btn-ghost" onClick={() => muteParticipant(p.socketId)}>Mute</button>}
                    {!p.isHost && isHost && <button className="btn-ghost" onClick={() => kickParticipant(p.socketId)}>Kick</button>}
                    {!p.isHost && isHost && <button className="btn-ghost" onClick={() => promoteParticipant(p.userId)}>Promote</button>}
                    {p.isMuted && <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>🔇</span>}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <button className="btn-ghost" onClick={() => setShowParticipants(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

const styles = {
  page: { display: "flex", flexDirection: "column", height: "100vh", background: "var(--bg)", overflow: "hidden" },
  topBar: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "12px 20px", background: "var(--surface)", borderBottom: "1px solid var(--border)",
    flexShrink: 0, gap: 16, flexWrap: "wrap",
  },
  topLeft: { display: "flex", alignItems: "center", gap: 12 },
  sessionInfo: { display: "flex", flexDirection: "column", gap: 2 },
  sessionTitle: { fontFamily: "var(--font-display)", fontSize: 16, fontWeight: 700 },
  sessionMeta: { display: "flex", alignItems: "center" },
  topRight: { display: "flex", alignItems: "center", gap: 10 },
  participantBadge: { background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 20, padding: "4px 12px", fontSize: 13, color: "var(--text-muted)" },
  voiceBadge: { border: "1px solid rgba(74,222,128,0.2)", borderRadius: 20, padding: "4px 12px", display: "flex", alignItems: "center" },
  hostBadge: { background: "rgba(124,106,247,0.15)", border: "1px solid rgba(124,106,247,0.3)", borderRadius: 20, padding: "4px 12px", fontSize: 12, color: "var(--accent)" },
  iconBtn: { width: 36, height: 36, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, border: "1px solid var(--border)", cursor: "pointer" },
  endBtn: { background: "rgba(248,113,113,0.15)", border: "1px solid rgba(248,113,113,0.3)", color: "var(--danger)", padding: "8px 16px", borderRadius: 8, fontSize: 13, cursor: "pointer" },
  notif: {
    position: "fixed", top: 70, right: 20, background: "var(--surface)", border: "1px solid var(--border)",
    borderRadius: 8, padding: "10px 16px", fontSize: 13, zIndex: 200, animation: "fadeIn 0.2s",
  },
  roleBanner: {
    background: "rgba(74,222,128,0.08)", borderBottom: "1px solid rgba(74,222,128,0.2)",
    color: "var(--live)", fontSize: 13, padding: "8px 20px", textAlign: "center", flexShrink: 0,
  },
  whiteboard: { flex: 1, overflow: "hidden" },
  chatPanel: {
    background: "var(--surface)", borderTop: "1px solid var(--border)", padding: 20, display: "flex", flexDirection: "column", gap: 12,
  },
  chatHeader: { display: "flex", justifyContent: "space-between", fontSize: 14, color: "var(--text-muted)" },
  chatMessages: { maxHeight: 220, overflowY: "auto", paddingRight: 8, display: "flex", flexDirection: "column", gap: 10 },
  chatMessage: { background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 12, padding: 12 },
  chatMessageHeader: { display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 6, fontSize: 12, color: "var(--text-muted)" },
  chatInputRow: { display: "flex", gap: 8, alignItems: "center" },
  chatInput: { flex: 1, background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text)", padding: "12px 14px" },
  modalBackdrop: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 300 },
  modal: { background: 'var(--surface)', border: '1px solid var(--border)', padding: 20, borderRadius: 10, width: 420, color: 'var(--text)' },
};
