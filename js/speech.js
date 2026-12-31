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

  async function startVolumeMeter(onVolume) {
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
        const norm = Math.min(1, avg / 55);
        if (onVolume) onVolume(norm);
        volumeRaf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // 權限提示交由 SpeechRecognition onerror 處理
    }
  }

  function stopVolumeMeter(onVolume) {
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
    if (onVolume) onVolume(0);
  }

  // 數字繁體 ↔ 阿拉伯數字對應（語音辨識成日會將「十」轉做「10」）
  const DIGIT_MAP = {
    "一": "1", "二": "2", "三": "3", "四": "4", "五": "5",
    "六": "6", "七": "7", "八": "8", "九": "9", "十": "10", "零": "0"
  };

  // 繁體 ↔ 簡體等價表（國語語音辨識 cmn-Hans-CN 永遠輸出簡體）
  const TRAD_TO_SIMP = {
    "雲": "云", "風": "风", "貓": "猫", "魚": "鱼", "鳥": "鸟", "樹": "树",
    "紅": "红", "藍": "蓝", "飛": "飞", "書": "书", "愛": "爱", "車": "车",
    "燈": "灯", "馬": "马", "媽": "妈", "聽": "听", "讀": "读", "寫": "写",
    "開": "开", "電": "电", "葉": "叶", "豬": "猪", "雞": "鸡", "鴨": "鸭",
    "黃": "黄", "綠": "绿", "長": "长", "熱": "热", "筆": "笔", "紙": "纸",
    "門": "门", "這": "这", "個": "个", "學": "学", "國": "国", "時": "时",
    "頭": "头", "來": "来", "見": "见", "說": "说", "話": "话", "請": "请",
    "謝": "谢", "對": "对", "會": "会", "過": "过", "還": "还", "動": "动",
    "氣": "气", "發": "发", "經": "经", "進": "进", "遠": "远", "邊": "边",
    "裡": "里", "後": "后", "東": "东", "萬": "万", "樂": "乐", "歡": "欢",
    "親": "亲", "畫": "画", "買": "买", "賣": "卖", "給": "给", "關": "关",
    "體": "体", "點": "点", "錢": "钱", "鐘": "钟", "問": "问", "間": "间",
    "陰": "阴", "陽": "阳", "飯": "饭", "飲": "饮", "麵": "面", "餅": "饼",
    "夢": "梦", "寶": "宝", "貝": "贝", "雙": "双", "隻": "只", "條": "条"
  };

  function matchesTargetExact(clean, target) {
    if (clean.includes(target)) return true;
    const simp = TRAD_TO_SIMP[target];
    if (simp && clean.includes(simp)) return true;
    const digit = DIGIT_MAP[target];
    if (digit) {
      // 避免「10」誤當「1」，要求前後唔係其他數字
      const re = new RegExp(`(^|[^0-9])${digit}([^0-9]|$)`);
      if (re.test(clean)) return true;
    }
    return false;
  }

  // 核心判斷邏輯：支援繁簡對應、阿拉伯數字與詞語組句；廣東話容錯較寬鬆、國語較嚴謹
  function checkSpokenMatch(rawText, wordObj, lang, diff) {
    const clean = rawText.replace(/[\s，。！？、,.!?；;：「」『』"'（）()]/g, "");
    if (!clean) return false;

    const target = wordObj.char;
    const langData = wordObj[lang] || {};
    const homophones = langData.homophones || [];

    // 任何語言、任何難度：只要講出嘅句子包含目標字（繁／簡／對應數字）即算啱！
    if (matchesTargetExact(clean, target)) return true;

    if (lang === "cantonese") {
      if (diff === "hard") {
        // 廣東話困難：容許單字同音字
        return homophones.includes(clean);
      }
      // 廣東話簡單／普通：包含任何同音／近音字，或講出提示詞入面嘅詞語都算啱
      for (const h of homophones) {
        if (clean.includes(h)) return true;
      }
      if (langData.hint) {
        const keyword = langData.hint.split(/[嘅的]/)[0];
        if (keyword && keyword.length >= 2 && clean.includes(keyword)) return true;
      }
      return false;
    }

    // 國語模式
    if (diff === "hard") {
      // 國語困難：已喺上面檢查繁／簡／數字包含，唔再放寬到近音錯字
      return false;
    }
    if (diff === "normal") {
      // 國語普通：容許同音字（單字或短詞）
      if (homophones.includes(clean)) return true;
      for (const h of homophones) {
        if (clean.includes(h)) return true;
      }
      return false;
    }
    // 國語簡單：同音字或提示詞都算啱
    for (const h of homophones) {
      if (clean.includes(h)) return true;
    }
    if (langData.hint) {
      const keyword = langData.hint.split(/[嘅的]/)[0];
      if (keyword && keyword.length >= 2 && clean.includes(keyword)) return true;
    }
    return false;
  }

  function start({ lang, onVolume, shouldContinue, onStatus, onError, onListeningChange, onCandidates }) {
    stop();
    const Ctor = getCtor();
    if (!Ctor) {
      if (onListeningChange) onListeningChange(false);
      if (onError) onError("瀏覽器不支援語音辨識，請使用 Chrome 或 Safari");
      return;
    }

    if (!isMobileDevice()) {
      startVolumeMeter(onVolume);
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
        if (onStatus) onStatus("");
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
          if (onError) onError("未允許麥克風權限（請點擊右上角 ⚙️ 允許麥克風）");
        } else if (err === "audio-capture") {
          if (onListeningChange) onListeningChange(false);
          if (onError) onError("找不到麥克風，請檢查收音裝置");
        } else if (err === "network") {
          if (onListeningChange) onListeningChange(false);
          if (onError) onError("語音辨識需要連線（請檢查網路）");
        } else if (err === "no-speech") {
          if (onStatus) onStatus("請說大聲一點喔！");
        } else if (err === "language-not-supported") {
          if (langAttemptIdx < langCandidates.length - 1) {
            langAttemptIdx++;
            clearTimeout(restartTimer);
            restartTimer = setTimeout(launch, 160);
          } else if (onError) {
            onError("瀏覽器不支援此語言辨識，建議改用 Chrome 或 Safari");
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
      // 用 abort() 立即釋放手機咪高峰通道，避免卡住喺聽筒通話模式
      try { r.abort(); } catch {
        try { r.stop(); } catch {}
      }
    }
    active = false;
    if (onListeningChange) onListeningChange(false);
  }

  function isActive() {
    return active;
  }

  return { start, stop, startVolumeMeter, stopVolumeMeter, checkSpokenMatch, isActive };
})();
