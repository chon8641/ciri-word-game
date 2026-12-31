// =====================================================
// Ciri認字王國 — 遊戲設定、分類定義與敵人造型
// =====================================================

window.GAME_CONFIG = {
  version: "alpha 0.10",          // 每次更新自動 +0.01（如 alpha 0.10 -> alpha 0.11）
  questionsPerRound: 10,          // 認字模式每局題數
  dictationQuestionsPerRound: 5,  // 默書模式每局題數（寫字較慢，5 題啱啱好）
  maxHearts: 3,                   // 生命值（心心數量）
  baseScore: 100,          // 冇用提示答啱嘅基本分
  hintScore: 50,           // 用咗提示先答啱嘅分數
  comboBonusPerStreak: 20, // 每多一題連啱嘅額外加分

  difficulties: {
    easy: {
      id: "easy",
      label: "簡單",
      seconds: 15,
      strict: false,
      desc: "15秒・寬鬆容錯"
    },
    normal: {
      id: "normal",
      label: "普通",
      seconds: 10,
      strict: false,
      desc: "10秒・正常節奏"
    },
    hard: {
      id: "hard",
      label: "困難",
      seconds: 6,
      strict: true,
      desc: "6秒・較嚴格"
    }
  }
};

window.ZH_CATEGORIES = [
  { id: "all", label: "全部字庫", emoji: "📚" },
  { id: "core", label: "核心常用", emoji: "⭐" },
  { id: "people", label: "人物家人", emoji: "👨‍👩‍👧" },
  { id: "number", label: "數字多少", emoji: "🔢" },
  { id: "action", label: "身體動作", emoji: "🏃" },
  { id: "nature", label: "自然天氣", emoji: "🌤️" },
  { id: "animal_food", label: "動物食物", emoji: "🐱" },
  { id: "color_adj", label: "顏色形容", emoji: "🎨" },
  { id: "time_dir", label: "時間方位", emoji: "🧭" },
  { id: "school_life", label: "學校生活", emoji: "🏫" },
  { id: "custom", label: "自訂字表", emoji: "📝" }
];

window.GAME_ENEMIES = [
  { name: "烏雲怪", img: "assets/enemy-cloud.png" },
  { name: "小火龍仔", img: "assets/enemy-dragon.png" },
  { name: "調皮巫師帽", img: "assets/enemy-hat.png" }
];
