const Session = require("../models/Session");

// roomStates stores richer participant info and flags per room
const roomStates = {}; // roomId -> { sockets: { socketId: { userId, userName, isMuted } }, locked: bool }

module.exports = (io) => {
  io.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);

    // Join room
    socket.on("join-room", async ({ roomId, userId, userName }) => {
      // ensure room state
      if (!roomStates[roomId]) roomStates[roomId] = { sockets: {}, locked: false };

      // Check if room is locked in memory
      const roomState = roomStates[roomId];

      // Also check DB session hostId for permission
      const session = await Session.findOne({ roomId });
      const isHost = session && (session.hostId.toString() === (userId || ""));

      if (roomState.locked && !isHost) {
        socket.emit("join-denied", { message: "Room is locked by the host" });
        return;
      }

      socket.join(roomId);
      socket.data = { roomId, userId, userName };

      roomState.sockets[socket.id] = { userId, userName, isMuted: false };

      const count = Object.keys(roomState.sockets).length;

      // Update participant count in DB
      await Session.findOneAndUpdate({ roomId }, { participantCount: count });

      // Emit updated participants list
      const participants = Object.entries(roomState.sockets).map(([sId, info]) => ({ socketId: sId, ...info, isHost: session && session.hostId.toString() === (info.userId || "") }));
      io.to(roomId).emit("participants-list", { participants, count });

      // Notify room of new participant
      io.to(roomId).emit("participant-update", {
        count,
        userName,
        type: "joined",
      });

      console.log(`${userName} joined room ${roomId}`);
    });

    // Whiteboard update from host
    socket.on("whiteboard-update", ({ roomId, elements, appState }) => {
      // Broadcast to everyone EXCEPT the sender
      socket.to(roomId).emit("whiteboard-sync", { elements, appState });
    });

    // Chat messaging in session
    socket.on("chat-message", ({ roomId, userId, userName, message }) => {
      if (!message || !roomId) return;
      const data = { userId, userName, message, createdAt: new Date().toISOString() };
      io.to(roomId).emit("chat-message", data);
    });

    // Clear whiteboard (host)
    socket.on("whiteboard-clear", ({ roomId }) => {
      socket.to(roomId).emit("whiteboard-clear");
    });

    // Mute participant (host)
    socket.on("mute-participant", ({ roomId, targetSocketId }) => {
      const roomState = roomStates[roomId];
      if (!roomState || !roomState.sockets[targetSocketId]) return;
      roomState.sockets[targetSocketId].isMuted = true;
      io.to(targetSocketId).emit("muted");
      const participants = Object.entries(roomState.sockets).map(([sId, info]) => ({ socketId: sId, ...info }));
      io.to(roomId).emit("participants-list", { participants, count: participants.length });
    });

    // Kick participant (host)
    socket.on("kick-participant", ({ roomId, targetSocketId }) => {
      const target = io.sockets.sockets.get(targetSocketId);
      if (target) {
        target.emit("kicked");
        target.disconnect(true);
      }
    });

    // Promote host to another user
    socket.on("promote-host", async ({ roomId, targetUserId }) => {
      try {
        const session = await Session.findOne({ roomId });
        if (!session) return;
        session.hostId = targetUserId;
        await session.save();

        // Update participants list with new host flag
        const roomState = roomStates[roomId];
        const participants = roomState ? Object.entries(roomState.sockets).map(([sId, info]) => ({ socketId: sId, ...info, isHost: session.hostId.toString() === (info.userId || "") })) : [];
        io.to(roomId).emit("host-changed", { hostId: targetUserId });
        io.to(roomId).emit("participants-list", { participants, count: participants.length });
      } catch (err) {
        console.error("promote-host error:", err);
      }
    });

    // Lock/unlock room
    socket.on("lock-room", ({ roomId, locked }) => {
      if (!roomStates[roomId]) roomStates[roomId] = { sockets: {}, locked: false };
      roomStates[roomId].locked = !!locked;
      io.to(roomId).emit("room-locked", { locked: !!locked });
    });

    // Raise hand
    socket.on("raise-hand", ({ roomId, userId, userName }) => {
      // notify host(s)
      io.to(roomId).emit("hand-raised", { userId, userName });
    });

    // Spotlight participant (host)
    socket.on("spotlight", ({ roomId, targetSocketId }) => {
      io.to(roomId).emit("spotlight", { targetSocketId });
    });

    // Recording toggle (host) - no backend recording, just notify
    socket.on("recording-toggle", ({ roomId, recording }) => {
      io.to(roomId).emit("recording-status", { recording });
    });

    // Host ends session
    socket.on("end-session", ({ roomId }) => {
      io.to(roomId).emit("session-ended");
    });

    // Leave-room (explicit)
    socket.on("leave-room", async ({ roomId, userId, userName }) => {
      const roomState = roomStates[roomId];
      if (roomState) {
        delete roomState.sockets[socket.id];
        const participants = Object.entries(roomState.sockets).map(([sId, info]) => ({ socketId: sId, ...info }));
        await Session.findOneAndUpdate({ roomId }, { participantCount: participants.length });
        io.to(roomId).emit("participants-list", { participants, count: participants.length });
        io.to(roomId).emit("participant-update", { count: participants.length, userName, type: "left" });
        if (participants.length === 0) delete roomStates[roomId];
      }
      socket.leave(roomId);
      console.log(`${userName} left room ${roomId}`);
    });

    // Disconnect
    socket.on("disconnect", async () => {
      const { roomId, userName } = socket.data || {};
      if (!roomId) return;

      const roomState = roomStates[roomId];
      if (roomState && roomState.sockets[socket.id]) {
        delete roomState.sockets[socket.id];
        const participants = Object.entries(roomState.sockets).map(([sId, info]) => ({ socketId: sId, ...info }));
        await Session.findOneAndUpdate({ roomId }, { participantCount: participants.length });
        io.to(roomId).emit("participants-list", { participants, count: participants.length });
        io.to(roomId).emit("participant-update", { count: participants.length, userName, type: "left" });
        if (participants.length === 0) delete roomStates[roomId];
      }

      console.log(`${userName} left room ${roomId}`);
    });
  });
};
