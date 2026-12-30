// =====================================================
// Ciri認字王國 — 合成音效 (Web Audio) 與 語音朗讀 (TTS)
// =====================================================

window.CiriSound = (() => {
  const FX = {
    ctx: null,
    ensure() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    tone(freq, dur, type = "sine", vol = 0.14, delay = 0, slideTo = null) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },
    start() {
      this.tone(523, 0.14, "triangle", 0.15, 0);
      this.tone(659, 0.14, "triangle", 0.15, 0.1);
      this.tone(784, 0.24, "triangle", 0.16, 0.2);
    },
    hint() {
      this.tone(880, 0.12, "sine", 0.09, 0);
      this.tone(1174, 0.16, "sine", 0.07, 0.08);
    },
    attackHit(streak = 1) {
      const pitchBoost = Math.min(streak - 1, 6) * 45;
      this.tone(420, 0.2, "sine", 0.12, 0, 980 + pitchBoost);
      this.tone(587 + pitchBoost, 0.15, "triangle", 0.16, 0.14);
      this.tone(880 + pitchBoost, 0.26, "triangle", 0.16, 0.24);
      if (streak >= 2) {
        this.tone(1174 + pitchBoost, 0.3, "sine", 0.14, 0.34);
      }
    },
    enemyHit() {
      this.tone(240, 0.25, "sawtooth", 0.11, 0, 110);
      this.tone(180, 0.28, "triangle", 0.14, 0.14, 85);
    },
    tick() {
      this.tone(760, 0.05, "square", 0.04, 0);
    },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => {
        this.tone(f, 0.26, "triangle", 0.16, i * 0.11);
      });
    },
    gameOver() {
      [392, 349, 311, 261].forEach((f, i) => {
        this.tone(f, 0.28, "triangle", 0.12, i * 0.14);
      });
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
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const v = pickDefaultVoice(langMode, saved);
    if (v) {
      utter.voice = v;
      utter.lang = v.lang;
    } else {
      utter.lang = langMode === "cantonese" ? "zh-HK" : "zh-CN";
    }
    utter.rate = 0.85;
    window.speechSynthesis.speak(utter);
  }

  function stopSpeak() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  return { FX, getVoices, pickDefaultVoice, speak, stopSpeak };
})();
