// =====================================================
// Ciri認字王國 — 三大新模式字庫（偏旁大搜查・魔法藥水拼字・詞語配對）
// 全部採用標準繁體書面語，適合幼稚園高班至小一小朋友
// =====================================================

window.RADICAL_SEARCH_DATA = [
  {
    radical: "氵", name: "三點水", meaning: "與水有關", emoji: "💧",
    targets: ["河", "海", "洗"],
    distractors: ["樹", "花", "天", "紅", "貓", "早"]
  },
  {
    radical: "木", name: "木字旁", meaning: "與樹木有關", emoji: "🌳",
    targets: ["樹", "林", "橋"],
    distractors: ["海", "吃", "草", "星", "狗", "打"]
  },
  {
    radical: "扌", name: "提手旁", meaning: "與手部動作有關", emoji: "✋",
    targets: ["打", "拍", "拉"],
    distractors: ["跑", "唱", "河", "媽", "花", "山"]
  },
  {
    radical: "口", name: "口字旁", meaning: "與嘴巴動作有關", emoji: "👄",
    targets: ["吃", "喝", "唱"],
    distractors: ["拍", "林", "雪", "白", "魚", "書"]
  },
  {
    radical: "艹", name: "草字頭", meaning: "與植物有關", emoji: "🌿",
    targets: ["花", "草", "葉"],
    distractors: ["樹", "水", "火", "晴", "姐", "跳"]
  },
  {
    radical: "女", name: "女字旁", meaning: "與女性或家人有關", emoji: "👩",
    targets: ["媽", "姐", "妹"],
    distractors: ["爸", "哥", "弟", "河", "草", "打"]
  },
  {
    radical: "日", name: "日字旁", meaning: "與太陽或時間有關", emoji: "☀️",
    targets: ["早", "晚", "晴"],
    distractors: ["月", "星", "雨", "海", "唱", "拍"]
  },
  {
    radical: "足", name: "足字旁", meaning: "與腳部動作有關", emoji: "🦶",
    targets: ["跑", "跳", "踢"],
    distractors: ["打", "吃", "樹", "雲", "花", "媽"]
  },
  {
    radical: "雨", name: "雨字頭", meaning: "與天氣有關", emoji: "🌧️",
    targets: ["雪", "雲", "電"],
    distractors: ["風", "火", "山", "林", "喝", "姐"]
  },
  {
    radical: "言", name: "言字旁", meaning: "與說話或閱讀有關", emoji: "📖",
    targets: ["讀", "說", "話"],
    distractors: ["看", "聽", "寫", "拍", "河", "草"]
  }
];

window.POTION_CRAFT_DATA = [
  { char: "明", parts: ["日", "月"], distractors: ["目", "用", "木", "白"], emoji: "✨", phrase: "明亮", hint: "明亮的明" },
  { char: "好", parts: ["女", "子"], distractors: ["母", "了", "寸", "人"], emoji: "👍", phrase: "很好", hint: "很好的好" },
  { char: "媽", parts: ["女", "馬"], distractors: ["母", "鳥", "口", "木"], emoji: "👩", phrase: "媽媽", hint: "媽媽的媽" },
  { char: "林", parts: ["木", "木"], distractors: ["禾", "本", "火", "水"], emoji: "🌲", phrase: "樹林", hint: "樹林的林" },
  { char: "河", parts: ["氵", "可"], distractors: ["冫", "司", "丁", "木"], emoji: "🏞️", phrase: "小河", hint: "小河的河" },
  { char: "海", parts: ["氵", "每"], distractors: ["冫", "母", "人", "木"], emoji: "🌊", phrase: "大海", hint: "大海的海" },
  { char: "洗", parts: ["氵", "先"], distractors: ["冫", "失", "牛", "扌"], emoji: "🫧", phrase: "洗手", hint: "洗手的洗" },
  { char: "草", parts: ["艹", "早"], distractors: ["竹", "日", "古", "木"], emoji: "🌿", phrase: "青草", hint: "青草的草" },
  { char: "花", parts: ["艹", "化"], distractors: ["竹", "亻", "七", "木"], emoji: "🌸", phrase: "花朵", hint: "花朵的花" },
  { char: "打", parts: ["扌", "丁"], distractors: ["木", "下", "可", "氵"], emoji: "🏀", phrase: "打球", hint: "打球的打" },
  { char: "拍", parts: ["扌", "白"], distractors: ["木", "百", "自", "日"], emoji: "👏", phrase: "拍手", hint: "拍手的拍" },
  { char: "拉", parts: ["扌", "立"], distractors: ["木", "音", "文", "氵"], emoji: "🤝", phrase: "拉手", hint: "拉手的拉" },
  { char: "吃", parts: ["口", "乞"], distractors: ["日", "气", "乙", "扌"], emoji: "🍽️", phrase: "吃飯", hint: "吃飯的吃" },
  { char: "唱", parts: ["口", "昌"], distractors: ["日", "冒", "目", "言"], emoji: "🎤", phrase: "唱歌", hint: "唱歌的唱" },
  { char: "跑", parts: ["足", "包"], distractors: ["走", "句", "巴", "扌"], emoji: "🏃", phrase: "跑步", hint: "跑步的跑" },
  { char: "晴", parts: ["日", "青"], distractors: ["目", "月", "清", "氵"], emoji: "☀️", phrase: "晴天", hint: "晴天的晴" },
  { char: "爸", parts: ["父", "巴"], distractors: ["文", "色", "包", "女"], emoji: "👨", phrase: "爸爸", hint: "爸爸的爸" },
  { char: "問", parts: ["門", "口"], distractors: ["日", "目", "木", "月"], emoji: "❓", phrase: "問題", hint: "問題的問" }
];

window.WORD_PAIR_DATA = [
  { lead: "天", match: "氣", word: "天氣", emoji: "🌤️", distractors: ["樹", "貓", "筆"] },
  { lead: "公", match: "主", word: "公主", emoji: "👑", distractors: ["水", "草", "狗"] },
  { lead: "太", match: "陽", word: "太陽", emoji: "☀️", distractors: ["魚", "書", "門"] },
  { lead: "月", match: "亮", word: "月亮", emoji: "🌙", distractors: ["火", "手", "菜"] },
  { lead: "白", match: "雲", word: "白雲", emoji: "☁️", distractors: ["馬", "飯", "球"] },
  { lead: "花", match: "朵", word: "花朵", emoji: "🌸", distractors: ["車", "水", "筆"] },
  { lead: "大", match: "樹", word: "大樹", emoji: "🌳", distractors: ["星", "糖", "衣"] },
  { lead: "水", match: "果", word: "水果", emoji: "🍎", distractors: ["山", "貓", "門"] },
  { lead: "小", match: "貓", word: "小貓", emoji: "🐱", distractors: ["天", "雲", "紙"] },
  { lead: "小", match: "狗", word: "小狗", emoji: "🐶", distractors: ["雨", "草", "書"] },
  { lead: "熊", match: "貓", word: "熊貓", emoji: "🐼", distractors: ["風", "木", "火"] },
  { lead: "朋", match: "友", word: "朋友", emoji: "🤝", distractors: ["海", "花", "燈"] },
  { lead: "學", match: "校", word: "學校", emoji: "🏫", distractors: ["魚", "雪", "羊"] },
  { lead: "鉛", match: "筆", word: "鉛筆", emoji: "✏️", distractors: ["鳥", "河", "草"] },
  { lead: "書", match: "包", word: "書包", emoji: "🎒", distractors: ["天", "火", "牛"] },
  { lead: "開", match: "心", word: "開心", emoji: "😊", distractors: ["樹", "水", "石"] },
  { lead: "微", match: "笑", word: "微笑", emoji: "😄", distractors: ["門", "車", "魚"] },
  { lead: "唱", match: "歌", word: "唱歌", emoji: "🎤", distractors: ["山", "雨", "兔"] },
  { lead: "跑", match: "步", word: "跑步", emoji: "🏃", distractors: ["花", "米", "燈"] },
  { lead: "汽", match: "車", word: "汽車", emoji: "🚗", distractors: ["草", "月", "雞"] },
  { lead: "牛", match: "奶", word: "牛奶", emoji: "🥛", distractors: ["星", "樹", "筆"] },
  { lead: "雞", match: "蛋", word: "雞蛋", emoji: "🥚", distractors: ["雲", "書", "船"] },
  { lead: "下", match: "雨", word: "下雨", emoji: "🌧️", distractors: ["貓", "筆", "門"] },
  { lead: "早", match: "上", word: "早上", emoji: "🌅", distractors: ["魚", "糖", "球"] }
];
