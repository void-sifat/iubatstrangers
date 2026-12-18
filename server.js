const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));

let waiting = null;            // ekjon wait korche
const partner = new Map();     // socketId -> partner socket
const reports = new Map();     // socketId -> report count
const lastMsg = new Map();     // simple rate limit

function leave(s) {
  const p = partner.get(s.id);
  if (p) {
    partner.delete(s.id);
    partner.delete(p.id);
    p.emit('partner_left');
  }
  if (waiting && waiting.id === s.id) waiting = null;
}

function join(s) {
  leave(s);
  if (waiting && waiting.id !== s.id) {
    const w = waiting;
    waiting = null;
    partner.set(w.id, s);
    partner.set(s.id, w);
    w.emit('matched');
    s.emit('matched');
  } else {
    waiting = s;
    s.emit('waiting');
  }
}

io.on('connection', (s) => {
  io.emit('online', io.engine.clientsCount);

  s.on('start', () => join(s));
  s.on('skip', () => join(s));
  s.on('stop', () => leave(s));

  s.on('message', (t) => {
    const p = partner.get(s.id);
    if (!p) return;
    const now = Date.now();
    if (now - (lastMsg.get(s.id) || 0) < 300) return; // spam block
    lastMsg.set(s.id, now);
    t = String(t || '').trim().slice(0, 500);
    if (t) p.emit('message', t);
  });

  s.on('typing', () => {
    const p = partner.get(s.id);
    if (p) p.emit('typing');
  });

  s.on('report', () => {
    const p = partner.get(s.id);
    if (!p) return;
    const n = (reports.get(p.id) || 0) + 1;
    reports.set(p.id, n);
    console.log('REPORT', p.id, 'count:', n);
    if (n >= 3) { p.emit('banned'); p.disconnect(true); }
  });

  s.on('disconnect', () => {
    leave(s);
    lastMsg.delete(s.id);
    io.emit('online', io.engine.clientsCount);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Running on http://localhost:' + PORT));
