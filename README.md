# 2026 全国金牌祖辈育儿摸底大联考

一个面向 50/60 后长辈设计的适老化复古试卷风互动测试 H5 网页。按宝贝年龄分设 **4 大专属题库（共 32 题）**，每套采用「5 道暖心肯定 + 3 道科学育儿温和纠偏」的黄金比例，让爷爷奶奶、外公外婆在轻松愉快的氛围里收获分龄定制的红本《荣誉聘书》，并一键向老伴/亲家发战书 PK 排名。

- **在线体验**：https://exam.summerbath.cc
- **个性化邀请示例**：https://exam.summerbath.cc/?from=乖孙女朵朵&age=1-3  
  （支持 `from=` 自定义出题人称呼、`age=` 预设宝贝年龄段：`0-1`、`1-3`、`3-6`、`6+`）

## 核心特性

- **4 大分龄专属题库（32 题）**：覆盖 `0~1岁`（新生儿护理）、`1~3岁`（安全成长）、`3~6岁`（科学启蒙）、`6岁+`（小学陪伴）四大阶段，选好年龄即匹配对应题库、专属荣誉称号与勋章。
- **适老化复古统考视觉**：牛皮纸答题卡质感、高对比度大字号、超大触控按钮、一键换姓氏与点选年龄免打字。
- **零外部音频依赖**：点击/答题/阅卷鼓点音效由浏览器原生 `Web Audio API` 实时合成，题干支持中文语音自动朗读（可随时开关）。
- **防挫败高情商反馈**：答对即时加分自动跳题；答错不扣分，给出温和的儿科专家科普提示并高亮正确做法，确保全员高分成就感。
- **红本荣誉聘书 + 战书 PK 裂变**：使用 `html2canvas` 生成高清证书图片（长按保存发家族群），并支持一键复制带本人名字与同龄组参数的「向老伴/亲家发战书」专属链接，形成家族群接力 PK 闭环。
- **全网与分龄实时光荣榜**：基于 Cloudflare Pages Functions + D1 数据库，交卷自动记录成绩、年龄组与用时，支持切换【总榜】与【同龄组榜】。

## 项目结构

```text
.
├── index.html                  # 单文件前端（4 屏交互、32 道分龄题库、音效、TTS、证书生成与光荣榜）
├── functions/
│   └── api/
│       ├── submit.js           # POST /api/submit：提交成绩写入 D1 并返回总榜与同龄组排名
│       └── leaderboard.js      # GET /api/leaderboard：支持 ?ageGroup=all|0-1|1-3|3-6|6+ 榜单查询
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
  age_group TEXT DEFAULT '0-1',
  score INTEGER NOT NULL,
  first_try_correct INTEGER NOT NULL,
  inviter TEXT DEFAULT '',
  duration_sec INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_exam_rank
  ON exam_records (score DESC, first_try_correct DESC, duration_sec ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_exam_age_rank
  ON exam_records (age_group, score DESC, first_try_correct DESC, duration_sec ASC, id ASC);
```

执行一键部署：

```bash
npm run deploy
```
