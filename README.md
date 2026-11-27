# 2026 全国金牌祖辈育儿摸底大联考

一个面向 50/60 后长辈设计的适老化复古试卷风互动测试 H5 网页。通过「5 道暖心肯定 + 3 道科学育儿温和纠偏」的 8 题联考，让爷爷奶奶、外公外婆在轻松愉快的氛围里收获红本《荣誉聘书》，并查看全网实时排名与光荣榜。

- **在线体验**：https://exam.summerbath.cc
- **个性化邀请示例**：https://exam.summerbath.cc/?from=乖孙女朵朵  
  （修改 `from=` 后的称呼，封面邀请条幅与证书敬赠落款会自动同步更新）

## 核心特性

- **适老化复古统考视觉**：牛皮纸答题卡质感、高对比度大字号、超大触控按钮、一键换姓氏免打字。
- **零外部音频依赖**：点击/答题/阅卷鼓点音效由浏览器原生 `Web Audio API` 实时合成，题干支持中文语音自动朗读（可随时开关）。
- **防挫败高情商反馈**：答对即时加分自动跳题；答错不扣分，给出温和的儿科专家科普提示并高亮正确做法，确保全员高分成就感。
- **一键生成红本荣誉聘书**：使用 `html2canvas` 生成高清证书图片，微信和手机浏览器长按即可保存或转发家族群，支持一键复制发圈文案。
- **实时统计与光荣榜**：基于 Cloudflare Pages Functions + D1 数据库，交卷自动记录成绩与用时，实时计算排名、全网平均分及前 10 名榜单。

## 项目结构

```text
.
├── index.html                  # 单文件前端（4 屏交互、音效、TTS、证书生成与光荣榜）
├── functions/
│   └── api/
│       ├── submit.js           # POST /api/submit：提交成绩写入 D1 并返回实时排名
│       └── leaderboard.js      # GET /api/leaderboard：获取累计人数、平均分与榜单
├── tests/
│   └── api.test.mjs            # 后端接口单元测试
└── package.json
```

## 本地验证与部署

### 1. 运行语法检查与单元测试

```bash
npm test
```

### 2. 部署到 Cloudflare Pages

需提前在 Cloudflare Pages 项目 `grandparent-exam` 中绑定 D1 数据库（变量名 `DB`）并创建 `exam_records` 表：

```sql
CREATE TABLE IF NOT EXISTS exam_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL,
  role TEXT NOT NULL,
  score INTEGER NOT NULL,
  first_try_correct INTEGER NOT NULL,
  inviter TEXT DEFAULT '',
  duration_sec INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_exam_rank
  ON exam_records (score DESC, first_try_correct DESC, duration_sec ASC, id ASC);
```

执行一键部署：

```bash
npm run deploy
```
