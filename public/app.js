const socket = io();
const $ = id => document.getElementById(id);
const landing = $("landing"), chat = $("chat"), messages = $("messages");
let matched = false;
let pendingSkip = false;
let toastTimer;
let typingTimer;
let typingActive = false;

function setLocalTyping(active) {
  if (!matched) active = false;
  if (typingActive === active) return;
  typingActive = active;
  socket.emit("typing-status", active);
}
function stopLocalTyping() {
  clearTimeout(typingTimer);
  setLocalTyping(false);
}

function showToast(text) {
  const el = $("toast"); el.textContent = text; el.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
}
function timeLabel(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}
function updateVisibleViewport() {
  const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  document.documentElement.style.setProperty("--app-height", `${Math.round(height)}px`);
}
updateVisibleViewport();
window.addEventListener("resize", updateVisibleViewport);
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", updateVisibleViewport);
  window.visualViewport.addEventListener("scroll", updateVisibleViewport);
}

function showChat() {
  document.body.classList.add("chat-mode");
  updateVisibleViewport();
  landing.classList.add("hidden"); $("footer").classList.add("hidden");
  chat.classList.remove("hidden");
  messages.innerHTML = "";
  $("typingIndicator").classList.add("hidden");
  stopLocalTyping();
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
  document.body.classList.remove("chat-mode");
  document.documentElement.style.removeProperty("--app-height");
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
  setComposer(true);
  // Keep the composer visible above the Android/iOS keyboard.
  updateVisibleViewport();
  setTimeout(() => {
    updateVisibleViewport();
    if (window.matchMedia("(max-width: 650px)").matches) $("messageInput").focus();
  }, 80);
});
socket.on("partner-typing", isTyping => {
  $("typingIndicator").classList.toggle("hidden", !isTyping);
  if (isTyping) $("chatContent").scrollTop = $("chatContent").scrollHeight;
});
socket.on("new-message", message => {
  $("typingIndicator").classList.add("hidden");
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
  matched = false; stopLocalTyping();
  $("typingIndicator").classList.add("hidden"); setComposer(false);
  $("connectionTitle").textContent = "Stranger disconnected";
  $("statusLine").textContent = "Your stranger left. Finding someone new…";
  messages.innerHTML = "";
  socket.emit("find-partner");
});
$("messageInput").addEventListener("focus", () => {
  updateVisibleViewport();
  setTimeout(updateVisibleViewport, 120);
});
$("messageInput").addEventListener("input", () => {
  const hasText = $("messageInput").value.trim().length > 0;
  if (!hasText) {
    stopLocalTyping();
    return;
  }
  setLocalTyping(true);
  clearTimeout(typingTimer);
  typingTimer = setTimeout(stopLocalTyping, 1400);
});
$("messageInput").addEventListener("blur", stopLocalTyping);

$("messageForm").addEventListener("submit", e => {
  e.preventDefault(); if (!matched) return;
  const input = $("messageInput"), text = input.value.trim();
  if (!text) return;
  stopLocalTyping();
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
  matched = false; stopLocalTyping(); $("typingIndicator").classList.add("hidden"); setComposer(false); messages.innerHTML = "";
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
