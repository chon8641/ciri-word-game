// =====================================================
// Ciri認字王國 — 咪高峰收音、音量監測與語音辨識模組
// =====================================================

window.CiriSpeech = (() => {
  let recognition = null;
  let restartTimer = null;
  let volumeStream = null;
  let volumeCtx = null;
  let volumeRaf = null;
  let active = false;

  function getCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function isIOSDevice() {
    const ua = navigator.userAgent || "";
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isMobileDevice() {
    const ua = navigator.userAgent || "";
    return isIOSDevice() || /Android|Mobile/i.test(ua);
  }

  function getSpeechLangCandidates(langKey) {
    if (langKey === "cantonese") {
      return isIOSDevice()
        ? ["zh-HK", "yue-HK", "yue-Hant-HK"]
        : ["yue-Hant-HK", "zh-HK", "yue-HK"];
    }
    return ["cmn-Hans-CN", "zh-CN"];
  }

  async function startVolumeMeter(volumeFillEl) {
    if (volumeStream || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    try {
      volumeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      volumeCtx = new AudioCtx();
      const src = volumeCtx.createMediaStreamSource(volumeStream);
      const analyser = volumeCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!volumeStream) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const pct = Math.min(100, Math.max(4, Math.round((avg / 65) * 100)));
        if (volumeFillEl) volumeFillEl.style.width = pct + "%";
        volumeRaf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // 權限提示交由 SpeechRecognition onerror 處理
    }
  }

  function stopVolumeMeter(volumeFillEl) {
    if (volumeRaf) {
      cancelAnimationFrame(volumeRaf);
      volumeRaf = null;
    }
    if (volumeStream) {
      volumeStream.getTracks().forEach((t) => t.stop());
      volumeStream = null;
    }
    if (volumeCtx) {
      volumeCtx.close().catch(() => {});
      volumeCtx = null;
    }
    if (volumeFillEl) volumeFillEl.style.width = "4%";
  }

  // 核心判斷邏輯：廣東話因九聲較難收音所以整體放鬆啲；普通話相對嚴格少少
  function checkSpokenMatch(rawText, wordObj, lang, diff) {
    const clean = rawText.replace(/[\s，。！？、,.!?；;：「」『』"'（）()]/g, "");
    if (!clean) return false;

    const target = wordObj.char;
    const langData = wordObj[lang] || {};
    const homophones = langData.homophones || [];

    if (lang === "cantonese") {
      if (diff === "hard") {
        return clean === target || homophones.includes(clean);
      }
      if (clean.includes(target)) return true;
      for (const h of homophones) {
        if (clean.includes(h)) return true;
      }
      if (langData.hint) {
        const keyword = langData.hint.split(/[嘅的]/)[0];
        if (keyword && keyword.length >= 2 && clean.includes(keyword)) return true;
      }
      return false;
    }

    if (diff === "hard") {
      return clean === target;
    }
    if (diff === "normal") {
      return clean.includes(target) || homophones.includes(clean);
    }
    if (clean.includes(target)) return true;
    for (const h of homophones) {
      if (clean.includes(h)) return true;
    }
    return false;
  }

  function start({ lang, volumeFillEl, shouldContinue, onStatus, onListeningChange, onCandidates }) {
    stop();
    const Ctor = getCtor();
    if (!Ctor) {
      if (onListeningChange) onListeningChange(false);
      if (onStatus) onStatus("瀏覽器唔支援語音辨識，請用 Chrome 或 Safari");
      return;
    }

    if (!isMobileDevice()) {
      startVolumeMeter(volumeFillEl);
    }

    const langCandidates = getSpeechLangCandidates(lang);
    let langAttemptIdx = 0;

    const launch = () => {
      if (shouldContinue && !shouldContinue()) return;
      const rec = new Ctor();
      const activeLang = langCandidates[Math.min(langAttemptIdx, langCandidates.length - 1)];
      rec.lang = activeLang;
      rec.continuous = !isMobileDevice();
      rec.interimResults = true;
      rec.maxAlternatives = 5;

      rec.onstart = () => {
        active = true;
        if (onListeningChange) onListeningChange(true);
        if (onStatus) {
          onStatus(
            lang === "cantonese"
              ? `廣東話聆聽中… 請大聲讀！（${activeLang}）`
              : "普通話聆聽中… 請大聲讀！"
          );
        }
      };

      rec.onresult = (event) => {
        if (shouldContinue && !shouldContinue()) return;
        let latestHeard = "";
        const allCandidates = [];

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          for (let a = 0; a < res.length; a++) {
            const txt = (res[a].transcript || "").trim();
            if (txt) {
              if (a === 0) latestHeard = txt;
              allCandidates.push(txt);
            }
          }
        }

        if (onCandidates) onCandidates(allCandidates, latestHeard);
      };

      rec.onerror = (event) => {
        const err = event.error;
        if (err === "not-allowed" || err === "service-not-allowed") {
          if (onListeningChange) onListeningChange(false);
          if (onStatus) onStatus("未允許咪高峰權限（請撳右上⚙️允許咪高峰）");
        } else if (err === "audio-capture") {
          if (onListeningChange) onListeningChange(false);
          if (onStatus) onStatus("搵唔到咪高峰，請檢查收音裝置");
        } else if (err === "network") {
          if (onListeningChange) onListeningChange(false);
          if (onStatus) onStatus("語音辨識需要連網（請檢查網絡）");
        } else if (err === "no-speech") {
          if (onStatus) onStatus("未收到聲音，請講大聲啲或者靠近啲咪高峰");
        } else if (err === "language-not-supported") {
          if (langAttemptIdx < langCandidates.length - 1) {
            langAttemptIdx++;
            clearTimeout(restartTimer);
            restartTimer = setTimeout(launch, 160);
          } else if (onStatus) {
            onStatus("瀏覽器唔支援此語言辨識，建議改用 Chrome 或 Safari");
          }
        }
      };

      rec.onend = () => {
        active = false;
        if (shouldContinue && shouldContinue()) {
          clearTimeout(restartTimer);
          restartTimer = setTimeout(launch, 200);
        }
      };

      recognition = rec;
      try {
        rec.start();
      } catch {
        if (onStatus) onStatus("咪高峰重啟緊…");
        clearTimeout(restartTimer);
        restartTimer = setTimeout(launch, 300);
      }
    };

    restartTimer = setTimeout(launch, 140);
  }

  function stop(onListeningChange) {
    clearTimeout(restartTimer);
    if (recognition) {
      const r = recognition;
      recognition = null;
      r.onend = null;
      r.onresult = null;
      r.onerror = null;
      try { r.stop(); } catch {}
    }
    active = false;
    if (onListeningChange) onListeningChange(false);
  }

  function isActive() {
    return active;
  }

  return { start, stop, startVolumeMeter, stopVolumeMeter, checkSpokenMatch, isActive };
})();
