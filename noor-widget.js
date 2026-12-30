// Noor widget for zerosalaryai.com — embed before </body>:
// <link rel="stylesheet" href="https://YOUR-WORKER-OR-SITE/widget.css">
// <script src="https://YOUR-WORKER-OR-SITE/widget.js" data-endpoint="https://noor-agent.YOUR-SUBDOMAIN.workers.dev/chat" defer></script>
(function () {
  var script = document.currentScript;
  var ENDPOINT = (script && script.dataset.endpoint) || "/chat";
  var stage = "faq", history = [], busy = false, bookingName = "", micLang = "en-IN";

  var root = document.createElement("div"); root.className = "noor-root";
  root.innerHTML =
    '<button type="button" class="noor-bubble" aria-label="Chat with Noor">💬<span>Ask Noor</span></button>' +
    '<section class="noor-panel" hidden aria-label="Noor chat">' +
    '  <header class="noor-head"><div class="noor-avatar">N</div><div><strong id="noor-name">Noor</strong><small id="noor-role">FAQ Agent · Zero Salary AI</small></div>' +
    '  <button type="button" class="noor-close" aria-label="Close chat">✕</button></header>' +
    '  <div class="noor-msgs" id="noor-msgs"></div>' +
    '  <div class="noor-chips" id="noor-chips"></div>' +
    '  <div class="noor-talkrow"><button type="button" class="noor-talk" id="noor-talk">🎙 Talk to Noor</button>' +
    '  <span class="noor-vstate" id="noor-vstate"></span></div>' +
    '  <div class="noor-row"><button type="button" class="noor-lang" id="noor-lang">EN</button>' +
    '  <button type="button" class="noor-mic" id="noor-mic" aria-label="Speak">🎤</button>' +
    '  <input id="noor-input" type="text" placeholder="Ask in simple words..." autocomplete="off" maxlength="500">' +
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
  function speak(text, audioKey) {
    var clean = String(text).replace(/https?:\/\/\S+/g, "the WhatsApp link below").replace(/\s+/g, " ").trim().slice(0, 300);
    if (!clean) return;
    try { if (currentAudio) { currentAudio.pause(); currentAudio = null; } speechSynthesis.cancel(); } catch (e) {}
    if (/[\u0600-\u06FF]/.test(clean)) { browserSpeak(clean); return; }
    if (audioKey && /^[a-z0-9-]+$/.test(audioKey)) {
      // Recorded fixed-reply voice first; missing file falls through to Aura TTS, then browser voice.
      currentAudio = new Audio("/noor-audio/" + audioKey + ".mp3");
      currentAudio.play().catch(function () { speakTts(clean); });
      return;
    }
    speakTts(clean);
  }
  function speakTts(clean) {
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
  function addMsg(text, who, agent, audioKey) {
    var d = document.createElement("div"); d.className = "noor-msg " + who;
    if (who === "bot") {
      var label = document.createElement("div"); label.className = "noor-who";
      label.textContent = agent === "booking" ? "Booking Agent" : "Noor · FAQ Agent"; d.appendChild(label);
    }
    var p = document.createElement("div");
    // Safe linkify: only our WhatsApp AUDIT link becomes clickable; all other text stays text (no XSS).
    String(text).split(/(https:\/\/wa\.me\/971526285023\?text=AUDIT[^\s]*)/g).forEach(function (part) {
      if (/^https:\/\/wa\.me\/971526285023\?text=AUDIT/.test(part)) {
        var a = document.createElement("a"); a.href = part; a.target = "_blank"; a.rel = "noopener";
        a.textContent = part.length > 45 ? "👉 Tap here — WhatsApp AUDIT (details filled in)" : "WhatsApp AUDIT"; p.appendChild(a);
      } else if (part) p.appendChild(document.createTextNode(part));
    });
    d.appendChild(p);
    if (who === "bot") {
      var b = document.createElement("button"); b.type = "button"; b.className = "noor-speak"; b.textContent = "🔊 Listen";
      b.addEventListener("click", function () { speak(text, audioKey); }); d.appendChild(b);
    }
    msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight;
  }
  function showChips() {
    chips.innerHTML = "";
    ["Enquiries wait at night?", "Will AI say wrong things?", "I already have staff", "I am not technical", "Book free audit", "Talk to a human"].forEach(function (c) {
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
      body: JSON.stringify({ message: text, history: history.slice(-6), stage: stage, booking_name: bookingName }) })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        typing.remove();
        if (!data || typeof data.reply !== "string" || !data.reply) throw new Error("bad reply");
        if (stage === "booking-name") bookingName = text.slice(0, 40);
        if (data.booking_name) bookingName = data.booking_name;
        stage = data.stage || "faq"; setAgent(data.agent);
        addMsg(data.reply, "bot", data.agent, data.audio_key || null); history.push({ role: "assistant", content: data.reply });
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
      var path = (location.pathname || "/").toLowerCase();
      var greet = "Assalamu alaikum. I am Noor from Zero Salary AI. Customer messages at night and reply waits till morning? Tell me your business, I will show simple help.", gkey = "greeting";
      if (/pricing|price|cost/.test(path)) { greet = "Assalamu alaikum, I am Noor. Pricing depends on your workflow, so we start with a free audit and then explain the cost clearly. Shall I book yours?"; gkey = "greet-pricing"; }
      else if (/whatsapp/.test(path)) { greet = "Assalamu alaikum, I am Noor. This is exactly what a WhatsApp AI agent feels like — fast replies, day and night. Want one for your business?"; gkey = "greet-whatsapp"; }
      else if (/real-estate|property/.test(path)) { greet = "Assalamu alaikum, I am Noor. For real estate, I help agents reply to buyers and tenants in seconds, even at night. Ask me how, or tap Book free audit."; gkey = "ind-real-estate"; }
      else if (/holiday/.test(path)) { greet = "Assalamu alaikum, I am Noor. For holiday homes, I help answer guests fast so bookings do not go elsewhere. Ask me how, or tap Book free audit."; gkey = "ind-holiday-home"; }
      else if (/clinic|dental/.test(path)) { greet = "Assalamu alaikum, I am Noor. For clinics, I help patients book faster, even after hours. Ask me how, or tap Book free audit."; gkey = "ind-clinic"; }
      else if (/travel/.test(path)) { greet = "Assalamu alaikum, I am Noor. For travel agencies, I help collect trip enquiries fast, day and night. Ask me how, or tap Book free audit."; gkey = "ind-travel"; }
      else if (/study|education/.test(path)) { greet = "Assalamu alaikum, I am Noor. For study abroad, I help students get answers fast while counsellors follow up. Ask me how, or tap Book free audit."; gkey = "ind-study-abroad"; }
      else if (/ecommerce|e-commerce|store|shop/.test(path)) { greet = "Assalamu alaikum, I am Noor. For online stores, I help answer customers fast so sales do not wait. Ask me how, or tap Book free audit."; gkey = "ind-ecommerce"; }
      else if (/calling|voice/.test(path)) { greet = "Assalamu alaikum, I am Noor. We also build calling AI agents that follow up leads for you. Ask me how, or tap Book free audit."; gkey = "faq-voice-calling"; }
      addMsg(greet, "bot", "faq", gkey);
      showChips();
    }
    if (!panel.hidden) input.focus();
  });
  root.querySelector(".noor-close").addEventListener("click", function () { panel.hidden = true; });
  root.querySelector("#noor-send").addEventListener("click", function () { send(); });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); send(); } });

  // ---- Talk to Noor: live voice turn (mic -> Whisper -> Noor -> spoken reply).
  // Half-duplex with barge-in: speaking while Noor talks stops her. Fallback = chat.
  var VOICE_ENDPOINT = ENDPOINT.replace(/\/chat$/, "/voice-turn");
  var vStream = null, vRecorder = null, vChunks = [], vCtx = null, vAnalyser = null, vRaf = 0;
  var vSpeaking = false, vListening = false, vStopped = true, vSpeechStart = 0, vLastLoud = 0, vHeard = false, vBusy = false;
  var talkBtn = root.querySelector("#noor-talk"), vState = root.querySelector("#noor-vstate");
  function setVState(t) { if (vState) vState.textContent = t || ""; }
  function pickVoice(lang) {
    var vs = ("speechSynthesis" in window) ? speechSynthesis.getVoices() : [];
    if (lang === "ar") return vs.find(function (v) { return /^ar/i.test(v.lang); }) || null;
    return vs.find(function (v) { return /en[-_]IN/i.test(v.lang) && /female|heera|priya|neerja/i.test(v.name); }) ||
           vs.find(function (v) { return /en[-_]IN/i.test(v.lang); }) ||
           vs.find(function (v) { return /^en/i.test(v.lang); }) || null;
  }
  function speakReply(text, lang, audioKey) {
    return new Promise(function (resolve) {
      var clean = String(text).replace(/https?:\/\/\S+/g, "the WhatsApp button below").replace(/\s+/g, " ").trim().slice(0, 500);
      if (!clean) { resolve(); return; }
      try { if (currentAudio) { currentAudio.pause(); currentAudio = null; } speechSynthesis.cancel(); } catch (e) {}
      vSpeaking = true; setVState("Noor is speaking… talk to interrupt");
      var done = function () { vSpeaking = false; resolve(); };
      var browser = function () {
        if (!("speechSynthesis" in window)) { done(); return; }
        var u = new SpeechSynthesisUtterance(clean);
        var v = pickVoice(lang); if (v) u.voice = v;
        u.lang = lang === "ar" ? "ar-SA" : "en-IN"; u.rate = 1;
        u.onend = u.onerror = done;
        speechSynthesis.speak(u);
      };
      if (lang === "ar") { browser(); return; }
      if (audioKey && /^[a-z0-9-]+$/.test(audioKey)) {
        currentAudio = new Audio("/noor-audio/" + audioKey + ".mp3");
        currentAudio.onended = done; currentAudio.onerror = function () { speakTtsVoice(clean, done, browser); };
        currentAudio.play().catch(function () { speakTtsVoice(clean, done, browser); });
        return;
      }
      speakTtsVoice(clean, done, browser);
    });
  }
  function speakTtsVoice(clean, done, browser) {
    // Aura natural voice; failure -> browser Indian voice. Never silence.
    fetch(TTS_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: clean.slice(0, 300) }) })
      .then(function (r) { if (!r.ok) throw new Error("tts"); return r.blob(); })
      .then(function (blob) {
        if (!blob || blob.size < 100) throw new Error("empty");
        currentAudio = new Audio(URL.createObjectURL(blob));
        currentAudio.onended = done; currentAudio.onerror = browser;
        return currentAudio.play();
      })
      .catch(browser);
  }
  function bargeIn() {
    if (!vSpeaking) return;
    try { speechSynthesis.cancel(); if (currentAudio) { currentAudio.pause(); currentAudio = null; } } catch (e) {}
    vSpeaking = false; setVState("Listening…");
  }
  function sendVoiceTurn(blob) {
    if (vBusy) return; vBusy = true; setVState("Noor is thinking…");
    blob.arrayBuffer().then(function (ab) {
      var buf = new Uint8Array(ab), b64 = "";
      for (var i = 0; i < buf.length; i += 32768) b64 += btoa(String.fromCharCode.apply(null, buf.subarray(i, i + 32768)));
      return fetch(VOICE_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audio_b64: b64, mime: blob.type, stage: stage, booking_name: bookingName }) });
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
    .then(function (res) {
      var d = res.d || {};
      if (!res.ok || d.fallback_chat || !d.reply) throw new Error(d.error || "voice busy");
      if (d.transcript) { addMsg(d.transcript, "user"); history.push({ role: "user", content: d.transcript }); }
      if (d.booking_name) bookingName = d.booking_name;
      stage = d.stage || stage; setAgent(d.agent);
      addMsg(d.reply, "bot", d.agent, d.audio_key || null); history.push({ role: "assistant", content: d.reply });
      vBusy = false;
      if (!vStopped) return speakReply(d.speak_text || d.reply, d.lang || "en", d.audio_key || null)
        .then(function () { if (!vStopped) { setVState("Listening…"); startVoiceListening(); } });
    }).catch(function () {
      vBusy = false; setVState("");
      addMsg("Voice is busy just now — please type here, or message us on WhatsApp: https://wa.me/971526285023?text=AUDIT", "bot", "faq");
      stopVoice();
    });
  }
  function startVoiceListening() {
    if (vStopped || vListening || !vStream) return;
    vChunks = []; vHeard = false; vSpeechStart = 0; vLastLoud = performance.now();
    var opts = (window.MediaRecorder && MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) ? { mimeType: "audio/webm;codecs=opus" } : undefined;
    vRecorder = new MediaRecorder(vStream, opts);
    vRecorder.ondataavailable = function (e) { if (e.data.size) vChunks.push(e.data); };
    vRecorder.onstop = function () {
      vListening = false;
      if (vStopped) return;
      if (vHeard && vChunks.length) sendVoiceTurn(new Blob(vChunks, { type: vRecorder.mimeType }));
      else startVoiceListening();
    };
    vRecorder.start(250); vListening = true; setVState("Listening… speak now");
  }
  function vadLoop() {
    if (vStopped || !vAnalyser) return;
    var data = new Uint8Array(vAnalyser.fftSize); vAnalyser.getByteTimeDomainData(data);
    var sum = 0; for (var i = 0; i < data.length; i++) sum += (data[i] - 128) * (data[i] - 128);
    var rms = Math.sqrt(sum / data.length), now = performance.now();
    if (rms > 12) {
      if (vSpeaking) { bargeIn(); if (!vListening) startVoiceListening(); }
      if (!vHeard) { vHeard = true; vSpeechStart = now; }
      vLastLoud = now;
    }
    if (vListening && vHeard && now - vLastLoud > 900 && now - vSpeechStart > 400) { try { vRecorder.stop(); } catch (e) {} }
    if (vListening && vHeard && now - vSpeechStart > 30000) { try { vRecorder.stop(); } catch (e) {} }
    vRaf = requestAnimationFrame(vadLoop);
  }
  function stopVoice() {
    vStopped = true; cancelAnimationFrame(vRaf); bargeIn(); vSpeaking = false;
    try { if (vRecorder && vRecorder.state !== "inactive") vRecorder.stop(); } catch (e) {}
    if (vStream) vStream.getTracks().forEach(function (t) { t.stop(); });
    if (vCtx) { try { vCtx.close(); } catch (e) {} }
    vStream = null; vCtx = null; vAnalyser = null; vListening = false;
    talkBtn.textContent = "🎙 Talk to Noor"; setVState("");
  }
  talkBtn.addEventListener("click", function () {
    if (!vStopped) { stopVoice(); addMsg("Voice stopped. You can type here anytime.", "bot", "faq"); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      addMsg("Voice talk is not supported in this browser. Please type here, or message us on WhatsApp: https://wa.me/971526285023?text=AUDIT", "bot", "faq"); return;
    }
    vStopped = false; talkBtn.textContent = "⏹ Stop voice"; setVState("Starting mic…");
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then(function (stream) {
        vStream = stream;
        vCtx = new (window.AudioContext || window.webkitAudioContext)();
        vAnalyser = vCtx.createAnalyser(); vAnalyser.fftSize = 2048;
        vCtx.createMediaStreamSource(stream).connect(vAnalyser);
        if ("speechSynthesis" in window) speechSynthesis.getVoices();
        addMsg("Assalamu alaikum, I am Noor. Speak now — ask me about your business, in English or Arabic.", "bot", "faq", "greeting");
        speakReply("Assalamu alaikum, I am Noor. Speak now. Ask me about your business, in English or Arabic.", "en", "greeting")
          .then(function () { if (!vStopped) startVoiceListening(); });
        vadLoop();
      })
      .catch(function () {
        vStopped = true; talkBtn.textContent = "🎙 Talk to Noor"; setVState("");
        addMsg("Mic is blocked here. Please allow microphone access, or type your question instead.", "bot", "faq");
      });
  });
  root.querySelector(".noor-close").addEventListener("click", stopVoice);

  // Mic: free browser speech recognition where supported, clear fallback otherwise.
  root.querySelector("#noor-lang").addEventListener("click", function () {
    micLang = micLang === "en-IN" ? "ar-SA" : "en-IN";
    this.textContent = micLang === "ar-SA" ? "عربي" : "EN";
    addMsg(micLang === "ar-SA" ? "Voice language: Arabic. Tap the mic and speak." : "Voice language: English. Tap the mic and speak.", "bot", "faq");
  });
  root.querySelector("#noor-mic").addEventListener("click", function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { addMsg("Voice typing is not supported in this browser. Please type your question instead.", "bot", "faq"); return; }
    var rec = new SR(); rec.lang = micLang; rec.interimResults = true; rec.maxAlternatives = 1;
    addMsg("Listening… speak now.", "bot", "faq");
    rec.onresult = function (e) {
      var last = e.results[e.results.length - 1];
      if (last.isFinal) { input.value = ""; send(last[0].transcript); }
      else input.value = last[0].transcript;
    };
    rec.onerror = function () { addMsg("I could not hear that — the mic may be blocked here. Please type instead, or allow microphone access.", "bot", "faq"); };
    try { rec.start(); } catch (e) { addMsg("Mic could not start here. Please type your question.", "bot", "faq"); }
  });
})();
