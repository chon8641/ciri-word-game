// =====================================================
// Ciri認字王國 — 合成音效、童話背景音樂 (BGM) 與 語音朗讀 (TTS)
// 專為手機／iPad 瀏覽器優化：自動解鎖 AudioContext 與 SpeechSynthesis
// =====================================================

window.CiriSound = (() => {
  let ttsPrimed = false;
  let speakDelayTimer = null;
  let silentAudioEl = null;

  // 極短 44-byte 靜音 WAV，用嚟喺 iOS Safari 強制喚醒媒體大喇叭通道
  const SILENT_WAV = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

  function setPlaybackRoute() {
    try {
      if (navigator.audioSession && "type" in navigator.audioSession) {
        navigator.audioSession.type = "playback";
      }
    } catch {}
    try {
      if (!silentAudioEl) {
        silentAudioEl = new Audio(SILENT_WAV);
        silentAudioEl.setAttribute("playsinline", "");
        silentAudioEl.volume = 0.01;
      }
      const p = silentAudioEl.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch {}
  }

  function setAutoRoute() {
    try {
      if (navigator.audioSession && "type" in navigator.audioSession) {
        navigator.audioSession.type = "auto";
      }
    } catch {}
  }

  const FX = {
    ctx: null,
    ensure() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state !== "running") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    resetSession() {
      // 離開語音辨識後重設 AudioContext，幫助手機從聽筒通話模式切返大喇叭
      if (this.ctx) {
        const old = this.ctx;
        this.ctx = null;
        try { old.close().catch(() => {}); } catch {}
      }
    },
    unlock() {
      const ctx = this.ensure();
      if (ctx) {
        try {
          if (ctx.state !== "running") ctx.resume().catch(() => {});
          // 播放 1-sample 靜音緩衝區，解鎖 iOS Safari Web Audio
          const buf = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
          src.start(0);
        } catch {}
      }
      // 喺用戶點擊時預熱 speechSynthesis，防止手機攔截 setTimeout 內嘅自動朗讀
      if (!ttsPrimed && "speechSynthesis" in window) {
        ttsPrimed = true;
        try {
          const silent = new SpeechSynthesisUtterance("");
          silent.volume = 0;
          window.speechSynthesis.speak(silent);
        } catch {}
      }
    },
    tone(freq, dur, type = "sine", vol = 0.28, delay = 0, slideTo = null) {
      const ctx = this.ensure();
      if (!ctx) return;
      const play = () => {
        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      };
      if (ctx.state !== "running") {
        ctx.resume().then(play).catch(() => {});
      } else {
        play();
      }
    },
    start() {
      this.tone(523.25, 0.14, "triangle", 0.30, 0);
      this.tone(659.25, 0.14, "triangle", 0.30, 0.09);
      this.tone(783.99, 0.16, "triangle", 0.32, 0.18);
      this.tone(1046.5, 0.28, "triangle", 0.34, 0.27);
    },
    hint() {
      this.tone(880, 0.12, "sine", 0.24, 0);
      this.tone(1174.66, 0.18, "sine", 0.22, 0.08);
    },
    attackHit(streak = 1) {
      const boost = Math.min(streak - 1, 6) * 40;
      // 魔法棒射出「咻～」上揚光束
      this.tone(440, 0.22, "sine", 0.30, 0, 1120 + boost);
      this.tone(660, 0.16, "triangle", 0.22, 0.04, 1320 + boost);
      // 擊中小怪獸「叮咚砰！」閃星聲
      this.tone(587.33 + boost, 0.16, "triangle", 0.34, 0.16);
      this.tone(880 + boost, 0.22, "triangle", 0.36, 0.24);
      this.tone(1174.66 + boost, 0.30, "sine", 0.30, 0.32);
    },
    enemyHit() {
      // 怪獸撲埋嚟嘅閃電／撞擊聲 + 公主「哎呀」下降音效
      this.tone(360, 0.16, "sawtooth", 0.26, 0, 150);
      this.tone(260, 0.22, "square", 0.22, 0.12, 110);
      this.tone(210, 0.30, "triangle", 0.32, 0.22, 95);
    },
    tick() {
      this.tone(820, 0.06, "triangle", 0.18, 0);
    },
    victory() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this.tone(f, 0.26, "triangle", 0.32, i * 0.1);
      });
    },
    gameOver() {
      [440, 392, 349.23, 293.66].forEach((f, i) => {
        this.tone(f, 0.28, "triangle", 0.28, i * 0.14);
      });
    },
    strokeOk() {
      // 寫啱一筆嘅輕快木琴「啵」聲
      this.tone(740, 0.08, "sine", 0.20, 0, 920);
    },
    magicPoof() {
      // 寫錯一筆時公主魔杖冒搞笑小煙仔嘅「噗啵～」聲（溫柔唔嚇人）
      this.tone(320, 0.12, "triangle", 0.20, 0, 210);
      this.tone(240, 0.14, "sine", 0.18, 0.07, 175);
    },
    bloom() {
      // 寫完一個字魔法花綻放嘅豎琴閃亮音效
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this.tone(f, 0.22, "sine", 0.26, i * 0.065);
      });
    }
  };

  // -------------------- 輕快童話背景音樂 (Web Audio 音樂盒循環) --------------------
  const BGM = {
    timer: null,
    step: 0,
    running: false,
    ducked: false,
    // 柔和明亮嘅 C 大調童話旋律（音頻 Hz，0 代表休止）
    melody: [
      523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 0,
      587.33, 659.25, 783.99, 587.33, 659.25, 523.25, 523.25, 0,
      659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 0,
      587.33, 659.25, 587.33, 493.88, 523.25, 0, 523.25, 0
    ],
    bass: [
      261.63, 0, 0, 0, 349.23, 0, 0, 0,
      293.66, 0, 0, 0, 261.63, 0, 0, 0,
      329.63, 0, 0, 0, 349.23, 0, 0, 0,
      293.66, 0, 246.94, 0, 261.63, 0, 0, 0
    ],
    start() {
      if (this.running) return;
      this.running = true;
      this.step = 0;
      const playStep = () => {
        if (!this.running) return;
        const ctx = FX.ensure();
        if (ctx && ctx.state === "running") {
          const volScale = this.ducked ? 0.22 : 1;
          const m = this.melody[this.step % this.melody.length];
          const b = this.bass[this.step % this.bass.length];
          if (m > 0) FX.tone(m, 0.28, "sine", 0.065 * volScale, 0);
          if (b > 0) FX.tone(b, 0.42, "triangle", 0.045 * volScale, 0);
        }
        this.step = (this.step + 1) % this.melody.length;
      };
      playStep();
      this.timer = setInterval(playStep, 340);
    },
    stop() {
      this.running = false;
      clearInterval(this.timer);
      this.timer = null;
    },
    setDucked(isDucked) {
      this.ducked = !!isDucked;
    }
  };

  function getVoices() {
    return "speechSynthesis" in window ? window.speechSynthesis.getVoices() : [];
  }

  function pickDefaultVoice(langMode, saved) {
    const voices = getVoices();
    if (!voices.length) return null;

    if (langMode === "cantonese") {
      if (saved && saved.voiceCantonese) {
        const hit = voices.find((v) => v.voiceURI === saved.voiceCantonese);
        if (hit) return hit;
      }
      return (
        voices.find((v) => /zh[-_]hk|yue/i.test(v.lang)) ||
        voices.find((v) => /cantonese|hong\s*kong|tracy|sinji|hiu/i.test(v.name)) ||
        voices.find((v) => /^zh/i.test(v.lang)) ||
        null
      );
    }

    if (saved && saved.voiceMandarin) {
      const hit = voices.find((v) => v.voiceURI === saved.voiceMandarin);
      if (hit) return hit;
    }
    return (
      voices.find((v) => /zh[-_]cn/i.test(v.lang)) ||
      voices.find((v) => /mandarin|xiaoxiao|yunxi|kangkang|huihui|ting-ting/i.test(v.name)) ||
      voices.find((v) => /zh[-_]tw/i.test(v.lang)) ||
      voices.find((v) => /^zh/i.test(v.lang)) ||
      null
    );
  }

  function speak(text, langMode, saved) {
    if (!("speechSynthesis" in window)) return;
    clearTimeout(speakDelayTimer);
    try {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    } catch {}

    // 延遲 70ms 再讀，避開 Chrome / Safari cancel() 後即時 speak() 靜音嘅 bug
    speakDelayTimer = setTimeout(() => {
      try {
        const utter = new SpeechSynthesisUtterance(text);
        const v = pickDefaultVoice(langMode, saved);
        if (v) {
          utter.voice = v;
          utter.lang = v.lang;
        } else {
          utter.lang = langMode === "cantonese" ? "zh-HK" : "zh-CN";
        }
        utter.rate = 0.85;
        utter.volume = 1;
        window.speechSynthesis.speak(utter);
      } catch {}
    }, 70);
  }

  function stopSpeak() {
    clearTimeout(speakDelayTimer);
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  return {
    FX,
    BGM,
    unlock: () => FX.unlock(),
    resetAudioSession: () => {
      FX.resetSession();
      setPlaybackRoute();
    },
    setPlaybackRoute,
    setAutoRoute,
    getVoices,
    pickDefaultVoice,
    speak,
    stopSpeak
  };
})();
