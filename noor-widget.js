// Noor widget for zerosalaryai.com — embed before </body>:
// <link rel="stylesheet" href="https://YOUR-WORKER-OR-SITE/widget.css">
// <script src="https://YOUR-WORKER-OR-SITE/widget.js" data-endpoint="https://noor-agent.YOUR-SUBDOMAIN.workers.dev/chat" defer></script>
(function () {
  var script = document.currentScript;
  var ENDPOINT = (script && script.dataset.endpoint) || "/chat";
  var stage = "faq", history = [], busy = false;

  var root = document.createElement("div"); root.className = "noor-root";
  root.innerHTML =
    '<button type="button" class="noor-bubble" aria-label="Chat with Noor">💬<span>Ask Noor</span></button>' +
    '<section class="noor-panel" hidden aria-label="Noor chat">' +
    '  <header class="noor-head"><div class="noor-avatar">N</div><div><strong id="noor-name">Noor</strong><small id="noor-role">FAQ Agent · Zero Salary AI</small></div>' +
    '  <button type="button" class="noor-close" aria-label="Close chat">✕</button></header>' +
    '  <div class="noor-msgs" id="noor-msgs"></div>' +
    '  <div class="noor-chips" id="noor-chips"></div>' +
    '  <div class="noor-row"><button type="button" class="noor-mic" id="noor-mic" aria-label="Speak">🎤</button>' +
    '  <input id="noor-input" type="text" placeholder="Type your question..." autocomplete="off" maxlength="500">' +
    '  <button type="button" class="noor-send" id="noor-send">Send</button></div>' +
    '  <p class="noor-note">AI assistant · <a href="https://wa.me/971526285023?text=AUDIT" target="_blank" rel="noopener">WhatsApp AUDIT</a></p>' +
    "</section>";
  document.body.appendChild(root);

  var panel = root.querySelector(".noor-panel"), msgs = root.querySelector("#noor-msgs"),
      chips = root.querySelector("#noor-chips"), input = root.querySelector("#noor-input");

  function setAgent(agent) {
    root.querySelector("#noor-name").textContent = agent === "booking" ? "Booking Agent" : "Noor";
    root.querySelector("#noor-role").textContent = agent === "booking" ? "Booking your free audit" : "FAQ Agent · Zero Salary AI";
  }
  var TTS_ENDPOINT = ENDPOINT.replace(/\/chat$/, "/tts");
  var currentAudio = null;
  function browserSpeak(text) {
    try {
      if (!("speechSynthesis" in window)) return;
      var u = new SpeechSynthesisUtterance(text);
      var voices = speechSynthesis.getVoices();
      var v = voices.find(function (x) { return /en[-_]IN/i.test(x.lang); }) ||
              voices.find(function (x) { return /female|zira|aria|jenny/i.test(x.name); }) ||
              voices.find(function (x) { return /^en/i.test(x.lang); });
      if (v) u.voice = v;
      u.rate = 1; speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { /* voice is optional, text always shows */ }
  }
  function speak(text) {
    var clean = String(text).replace(/https?:\/\/\S+/g, "the WhatsApp link below").replace(/\s+/g, " ").trim().slice(0, 300);
    if (!clean) return;
    try { if (currentAudio) { currentAudio.pause(); currentAudio = null; } speechSynthesis.cancel(); } catch (e) {}
    if (/[\u0600-\u06FF]/.test(clean)) { browserSpeak(clean); return; }
    // Natural Aura voice first (free, no card); any failure falls back to browser en-IN voice.
    fetch(TTS_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: clean }) })
      .then(function (r) { if (!r.ok) throw new Error("tts " + r.status); return r.blob(); })
      .then(function (blob) {
        if (!blob || blob.size < 100) throw new Error("empty audio");
        currentAudio = new Audio(URL.createObjectURL(blob));
        return currentAudio.play();
      })
      .catch(function () { browserSpeak(clean); });
  }
  function addMsg(text, who, agent) {
    var d = document.createElement("div"); d.className = "noor-msg " + who;
    if (who === "bot") {
      var label = document.createElement("div"); label.className = "noor-who";
      label.textContent = agent === "booking" ? "Booking Agent" : "Noor · FAQ Agent"; d.appendChild(label);
    }
    var p = document.createElement("div");
    // Safe linkify: only our WhatsApp AUDIT link becomes clickable; all other text stays text (no XSS).
    String(text).split(/(https:\/\/wa\.me\/971526285023\?text=AUDIT)/g).forEach(function (part) {
      if (part === "https://wa.me/971526285023?text=AUDIT") {
        var a = document.createElement("a"); a.href = part; a.target = "_blank"; a.rel = "noopener";
        a.textContent = "WhatsApp AUDIT"; p.appendChild(a);
      } else if (part) p.appendChild(document.createTextNode(part));
    });
    d.appendChild(p);
    if (who === "bot") {
      var b = document.createElement("button"); b.type = "button"; b.className = "noor-speak"; b.textContent = "🔊 Listen";
      b.addEventListener("click", function () { speak(text); }); d.appendChild(b);
    }
    msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight;
  }
  function showChips() {
    chips.innerHTML = "";
    ["What is a WhatsApp AI agent?", "Can it work 24/7?", "For my business?", "Book free audit", "Talk to a human"].forEach(function (c) {
      var b = document.createElement("button"); b.type = "button"; b.className = "noor-chip"; b.textContent = c;
      b.addEventListener("click", function () { send(c); }); chips.appendChild(b);
    });
  }
  function send(text) {
    text = (text || input.value || "").trim(); if (!text || busy) return;
    input.value = ""; addMsg(text, "user"); history.push({ role: "user", content: text });
    busy = true; chips.innerHTML = "";
    var typing = document.createElement("div"); typing.className = "noor-msg bot noor-typing"; typing.textContent = "Noor is typing…";
    msgs.appendChild(typing); msgs.scrollTop = msgs.scrollHeight;
    fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history: history.slice(-6), stage: stage }) })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        typing.remove();
        if (!data || typeof data.reply !== "string" || !data.reply) throw new Error("bad reply");
        stage = data.stage || "faq"; setAgent(data.agent);
        addMsg(data.reply, "bot", data.agent); history.push({ role: "assistant", content: data.reply });
      })
      .catch(function () {
        typing.remove();
        addMsg("Sorry, I could not connect just now. Please message us on WhatsApp and a human will reply: https://wa.me/971526285023?text=AUDIT", "bot", "faq");
      })
      .finally(function () { busy = false; showChips(); input.focus(); });
  }

  root.querySelector(".noor-bubble").addEventListener("click", function () {
    panel.hidden = !panel.hidden;
    if (!panel.hidden && !msgs.children.length) {
      addMsg("Assalamu alaikum. I am Noor from Zero Salary AI. Ask me anything, or tap Book free audit.", "bot", "faq");
      showChips();
    }
    if (!panel.hidden) input.focus();
  });
  root.querySelector(".noor-close").addEventListener("click", function () { panel.hidden = true; });
  root.querySelector("#noor-send").addEventListener("click", function () { send(); });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); send(); } });

  // Mic: free browser speech recognition where supported, clear fallback otherwise.
  root.querySelector("#noor-mic").addEventListener("click", function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { addMsg("Voice typing is not supported in this browser. Please type your question instead.", "bot", "faq"); return; }
    var rec = new SR(); rec.lang = "en-IN"; rec.interimResults = false;
    addMsg("Listening… speak now.", "bot", "faq");
    rec.onresult = function (e) { send(e.results[0][0].transcript); };
    rec.onerror = function () { addMsg("I could not hear that — the mic may be blocked here. Please type instead, or allow microphone access.", "bot", "faq"); };
    try { rec.start(); } catch (e) { addMsg("Mic could not start here. Please type your question.", "bot", "faq"); }
  });
})();
