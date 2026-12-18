const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true } });
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.json({ ok: true, app: "IUBATStrangers" }));

// In-memory queue and rooms are intentionally simple for a single Render instance.
const waiting = [];
const peers = new Map(); // socketId -> partner socketId
const connected = new Set();
const lastMessageAt = new Map();

function onlineCount() { return connected.size; }
function emitOnline() { io.emit("online-count", onlineCount()); }
function removeFromQueue(id) {
  const i = waiting.indexOf(id);
  if (i !== -1) waiting.splice(i, 1);
}
function clearPair(id, notify = true) {
  removeFromQueue(id);
  const partner = peers.get(id);
  peers.delete(id);
  if (partner) {
    io.to(partner).emit("partner-typing", false);
    peers.delete(partner);
    if (notify && io.sockets.sockets.has(partner)) {
      io.to(partner).emit("partner-left");
    }
  }
  return partner;
}
function findPartner(socket) {
  if (peers.has(socket.id)) return;
  removeFromQueue(socket.id);
  while (waiting.length) {
    const candidate = waiting.shift();
    if (candidate !== socket.id && connected.has(candidate) && !peers.has(candidate)) {
      peers.set(socket.id, candidate);
      peers.set(candidate, socket.id);
      socket.emit("matched");
      io.to(candidate).emit("matched");
      return;
    }
  }
  waiting.push(socket.id);
  socket.emit("searching");
}

io.on("connection", socket => {
  connected.add(socket.id);
  emitOnline();

  socket.on("find-partner", () => {
    if (peers.has(socket.id)) return;
    findPartner(socket);
  });

  socket.on("leave-chat", () => {
    const partner = peers.get(socket.id);
    if (partner && connected.has(partner)) io.to(partner).emit("partner-typing", false);
    const clearedPartner = clearPair(socket.id, true);
    if (partner && connected.has(partner)) findPartner(io.sockets.sockets.get(partner));
  });

  socket.on("typing-status", isTyping => {
    const partner = peers.get(socket.id);
    if (partner && connected.has(partner)) {
      io.to(partner).emit("partner-typing", Boolean(isTyping));
    }
  });

  socket.on("read-message", messageId => {
    const partner = peers.get(socket.id);
    if (partner && typeof messageId === "string") {
      io.to(partner).emit("message-seen", messageId);
    }
  });

  socket.on("send-message", raw => {
    const partner = peers.get(socket.id);
    if (!partner || !connected.has(partner)) return;
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text || text.length > 1000) return;
    const now = Date.now();
    if (now - (lastMessageAt.get(socket.id) || 0) < 450) return;
    lastMessageAt.set(socket.id, now);
    io.to(partner).emit("partner-typing", false);
    const message = { id: `${now}-${Math.random().toString(36).slice(2,8)}`, text, time: now };
    socket.emit("message-sent", message);
    io.to(partner).emit("new-message", message);
  });

  socket.on("skip-partner", () => {
    const partner = clearPair(socket.id, true);
    socket.emit("partner-left");
    // Both sides are put back into matching. This avoids leaving the other person stranded.
    if (partner && connected.has(partner)) findPartner(io.sockets.sockets.get(partner));
    findPartner(socket);
  });

  socket.on("report-partner", () => {
    const partner = peers.get(socket.id);
    socket.emit("report-received");
    if (partner) {
      clearPair(socket.id, true);
      if (connected.has(partner)) findPartner(io.sockets.sockets.get(partner));
      findPartner(socket);
    }
  });

  socket.on("disconnect", () => {
    connected.delete(socket.id);
    const partner = clearPair(socket.id, true);
    if (partner && connected.has(partner)) findPartner(io.sockets.sockets.get(partner));
    lastMessageAt.delete(socket.id);
    emitOnline();
  });
});

server.listen(PORT, () => console.log(`IUBATStrangers listening on ${PORT}`));