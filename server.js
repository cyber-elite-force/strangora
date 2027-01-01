
const express = require("express");
const http = require("http");
const path = require("path");
const { randomUUID } = require("crypto");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const PORT = process.env.PORT || 3000;

app.get("/", (req, res) =>
  res.sendFile(path.join(__dirname, "index.html"))
);
app.get("/style.css", (req, res) =>
  res.sendFile(path.join(__dirname, "style.css"))
);
app.get("/app.js", (req, res) =>
  res.sendFile(path.join(__dirname, "app.js"))
);
app.get("/health", (req, res) => res.json({ ok: true }));

const waiting = new Map();
const peers = new Map();
const blocked = new Map();
const messageOwners = new Map();
const reports = [];

// Basic word filter. Add more words here when needed.
const badWords = [
  "fuck", "shit", "bitch", "asshole", "bastard",
  "idiot", "motherfucker"
];

function filterText(text) {
  let result = String(text || "").slice(0, 1000);

  for (const word of badWords) {
    const pattern = new RegExp(
      `\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      "gi"
    );
    result = result.replace(pattern, "***");
  }

  return result;
}

function onlineCount() {
  io.emit("online-count", io.engine.clientsCount);
}

function removeFromQueue(socket) {
  for (const [country, ids] of waiting) {
    const next = ids.filter(id => id !== socket.id);
    if (next.length) waiting.set(country, next);
    else waiting.delete(country);
  }
}

function clearMessagesFor(id) {
  for (const [messageId, ownerId] of messageOwners) {
    if (ownerId === id) messageOwners.delete(messageId);
  }
}

function unpair(id, reason = "Stranger left the chat.") {
  const otherId = peers.get(id);
  if (!otherId) return;

  peers.delete(id);
  peers.delete(otherId);

  clearMessagesFor(id);
  clearMessagesFor(otherId);

  const other = io.sockets.sockets.get(otherId);
  if (other) other.emit("partner-left", reason);
}

function pair(socket, country) {
  removeFromQueue(socket);

  const denied = blocked.get(socket.id) || new Set();
  let candidate = null;

  for (const [wantedCountry, ids] of waiting) {
    if (
      wantedCountry !== country &&
      wantedCountry !== "WORLD" &&
      country !== "WORLD"
    ) continue;

    for (const id of [...ids]) {
      const other = io.sockets.sockets.get(id);

      if (
        !other ||
        denied.has(id) ||
        (blocked.get(id) || new Set()).has(socket.id)
      ) {
        const clean = (waiting.get(wantedCountry) || [])
          .filter(x => x !== id);
        if (clean.length) waiting.set(wantedCountry, clean);
        else waiting.delete(wantedCountry);
        continue;
      }

      candidate = other;
      break;
    }

    if (candidate) {
      const clean = (waiting.get(wantedCountry) || [])
        .filter(x => x !== candidate.id);
      if (clean.length) waiting.set(wantedCountry, clean);
      else waiting.delete(wantedCountry);
      break;
    }
  }

  if (candidate) {
    peers.set(socket.id, candidate.id);
    peers.set(candidate.id, socket.id);
    socket.emit("matched");
    candidate.emit("matched");
  } else {
    if (!waiting.has(country)) waiting.set(country, []);
    waiting.get(country).push(socket.id);
    socket.emit("searching");
  }
}

io.on("connection", socket => {
  onlineCount();

  socket.on("find-stranger", country => {
    unpair(socket.id);
    pair(socket, country === "BD" ? "BD" : "WORLD");
  });

  socket.on("message", raw => {
    const otherId = peers.get(socket.id);
    const other = otherId && io.sockets.sockets.get(otherId);
    const text = filterText(String(raw || "").trim());

    if (!other || !text) return;

    const id = randomUUID();
    messageOwners.set(id, socket.id);

    socket.emit("message-sent", { id, text });
    other.emit("message", { id, text });
  });

  socket.on("edit-message", data => {
    if (!data || typeof data.id !== "string") return;
    if (messageOwners.get(data.id) !== socket.id) return;

    const otherId = peers.get(socket.id);
    const other = otherId && io.sockets.sockets.get(otherId);
    const text = filterText(String(data.text || "").trim());

    if (!other || !text) return;

    socket.emit("message-edited", { id: data.id, text });
    other.emit("message-edited", { id: data.id, text });
  });

  socket.on("delete-message", id => {
    if (typeof id !== "string") return;
    if (messageOwners.get(id) !== socket.id) return;

    const otherId = peers.get(socket.id);
    const other = otherId && io.sockets.sockets.get(otherId);
    if (!other) return;

    messageOwners.delete(id);
    socket.emit("message-deleted", id);
    other.emit("message-deleted", id);
  });

  socket.on("next", country => {
    removeFromQueue(socket);
    unpair(socket.id, "Your stranger moved to the next chat.");
    pair(socket, country === "BD" ? "BD" : "WORLD");
  });

  socket.on("report", reason => {
    reports.push({
      reporter: socket.id,
      reported: peers.get(socket.id) || null,
      reason: String(reason || "Other").slice(0, 120),
      at: new Date().toISOString()
    });
    socket.emit("report-received");
  });

  socket.on("block", () => {
    const otherId = peers.get(socket.id);

    if (otherId) {
      if (!blocked.has(socket.id)) {
        blocked.set(socket.id, new Set());
      }
      blocked.get(socket.id).add(otherId);
      unpair(socket.id, "This chat was ended because the user was blocked.");
    }

    socket.emit("blocked");
  });

  socket.on("disconnect", () => {
    removeFromQueue(socket);
    unpair(socket.id);
    blocked.delete(socket.id);
    clearMessagesFor(socket.id);
    onlineCount();
  });
});

server.listen(PORT, () => {
  console.log(`Strangerly running on port ${PORT}`);
});
