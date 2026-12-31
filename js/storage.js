// =====================================================
// Ciri認字王國 — 本地儲存模組 (分數、設定、自訂字表)
// =====================================================

window.CiriStorage = (() => {
  const STORAGE_KEY = "princess_word_kingdom_v1";

  const DEFAULTS = {
    totalScore: 0,
    bestStreak: 0,
    mode: "read",
    lang: "cantonese",
    diff: "normal",
    category: "all",
    voiceCantonese: "",
    voiceMandarin: "",
    teachOnWrong: true,
    bgmEnabled: true,
    customZhChars: [] // 家長自訂嘅中文字清單（例如 ["公", "花", "大"]）
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Object.assign({}, DEFAULTS, parsed, {
          teachOnWrong: typeof parsed.teachOnWrong === "boolean" ? parsed.teachOnWrong : true,
          bgmEnabled: typeof parsed.bgmEnabled === "boolean" ? parsed.bgmEnabled : true,
          customZhChars: Array.isArray(parsed.customZhChars) ? parsed.customZhChars : []
        });
      }
    } catch {}
    return Object.assign({}, DEFAULTS, { customZhChars: [] });
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }

  return { load, save };
})();
