const socket = io();
const $ = id => document.getElementById(id);
const landing = $("landing"), chat = $("chat"), messages = $("messages");
let matched = false;
let pendingSkip = false;
let toastTimer;

function showToast(text) {
  const el = $("toast"); el.textContent = text; el.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
}
function timeLabel(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}
function showChat() {
  landing.classList.add("hidden"); $("footer").classList.add("hidden");
  chat.classList.remove("hidden");
  messages.innerHTML = "";
  $("messageInput").value = "";
  setComposer(false);
}
function setComposer(enabled) {
  $("messageInput").disabled = !enabled;
  $("sendBtn").disabled = !enabled;
  $("messageInput").placeholder = enabled ? "Type a message..." : "Waiting for a connection...";
}
function addMessage(message, outgoing) {
  const wrap = document.createElement("div");
  wrap.className = `message ${outgoing ? "outgoing" : "incoming"}`;
  const bubble = document.createElement("div"); bubble.className = "bubble"; bubble.textContent = message.text;
  const meta = document.createElement("div"); meta.className = "meta";
  if (outgoing) {
    meta.innerHTML = `<span class="seen-label">Sent</span> · <span class="sent-time">${timeLabel(message.time)}</span> <span class="seen">✓</span>`;
    wrap.dataset.messageId = message.id;
  } else {
    meta.textContent = `${timeLabel(message.time)} · Stranger`;
  }
  wrap.append(bubble, meta); messages.appendChild(wrap);
  $("chatContent").scrollTop = $("chatContent").scrollHeight;
}
function resetToHome() {
  socket.emit("leave-chat");
  matched = false; chat.classList.add("hidden"); landing.classList.remove("hidden"); $("footer").classList.remove("hidden");
}
$("findBtn").addEventListener("click", () => {
  showChat(); $("statusLine").textContent = "Looking for someone to vibe with…";
  $("connectionTitle").textContent = "Finding an IUBATian…";
  socket.emit("find-partner");
});
socket.on("online-count", count => {
  $("onlineCount").textContent = count; $("chatOnline").textContent = count;
});
socket.on("searching", () => {
  matched = false; $("connectionTitle").textContent = "Finding an IUBATian…";
  $("statusLine").textContent = "Looking for someone to vibe with…";
  setComposer(false);
});
socket.on("matched", () => {
  matched = true; $("connectionTitle").textContent = "Connected with an IUBATian";
  $("statusLine").textContent = "You are now connected with an IUBATian. Say hi!";
  setComposer(true); $("messageInput").focus();
});
socket.on("new-message", message => {
  addMessage(message, false);
  socket.emit("read-message", message.id);
});
socket.on("message-seen", messageId => {
  const row = [...messages.children].find(el => el.dataset.messageId === messageId);
  if (row) {
    const label = row.querySelector(".seen-label");
    const ticks = row.querySelector(".seen");
    if (label) label.textContent = "Seen";
    if (ticks) ticks.textContent = "✓✓";
  }
});
socket.on("message-sent", message => addMessage(message, true));
socket.on("partner-left", () => {
  matched = false; setComposer(false);
  $("connectionTitle").textContent = "Stranger disconnected";
  $("statusLine").textContent = "Your stranger left. Finding someone new…";
  messages.innerHTML = "";
  socket.emit("find-partner");
});
$("messageForm").addEventListener("submit", e => {
  e.preventDefault(); if (!matched) return;
  const input = $("messageInput"), text = input.value.trim();
  if (!text) return;
  socket.emit("send-message", text); input.value = ""; input.focus();
});
$("skipBtn").addEventListener("click", () => {
  if (!matched) { showToast("You're not connected to anyone yet."); return; }
  $("confirmModal").classList.remove("hidden");
});
$("cancelSkip").addEventListener("click", () => $("confirmModal").classList.add("hidden"));
$("confirmSkip").addEventListener("click", () => {
  $("confirmModal").classList.add("hidden");
  $("statusLine").textContent = "Skipping… finding another IUBATian.";
  matched = false; setComposer(false); messages.innerHTML = "";
  socket.emit("skip-partner");
});
$("menuBtn").addEventListener("click", () => $("menu").classList.toggle("hidden"));
document.addEventListener("click", e => {
  if (!e.target.closest("#menu") && !e.target.closest("#menuBtn")) $("menu").classList.add("hidden");
});
$("reportBtn").addEventListener("click", () => {
  if (!matched) { showToast("No active stranger to report."); return; }
  if (confirm("Report this stranger and disconnect?")) socket.emit("report-partner");
  $("menu").classList.add("hidden");
});
socket.on("report-received", () => { showToast("Report submitted. Thanks for helping keep the community safe."); });
$("homeBtn").addEventListener("click", () => {
  if (matched && !confirm("Leave this conversation and return home?")) return;
  resetToHome(); $("menu").classList.add("hidden");
});
socket.on("connect_error", () => showToast("Connection issue. Please refresh and try again."));
window.addEventListener("beforeunload", () => socket.disconnect());
