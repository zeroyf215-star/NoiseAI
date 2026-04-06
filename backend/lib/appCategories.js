/**
 * 全站统一应用分类（AI应用 / 社区 / 提示词库 / 后台校验一致）
 * 修改时请同步 frontend/src/constants/appCategories.js
 */
const CATEGORIES = [
  { key: "copy", label: "文案" },
  { key: "image", label: "图片" },
  { key: "video", label: "视频" },
  { key: "ecommerce", label: "电商" },
  { key: "self_media", label: "自媒体" },
  { key: "prompt", label: "提示词" }
];

const ALLOWED = new Set(CATEGORIES.map((c) => c.key));

/** 旧版分类迁移到新 key */
const LEGACY_MAP = {
  video: "video",
  industry: "ecommerce",
  self_media: "self_media",
  tool: "copy"
};

function normalizeCategory(input) {
  const s = String(input || "")
    .trim()
    .toLowerCase();
  if (ALLOWED.has(s)) return s;
  if (LEGACY_MAP[s]) return LEGACY_MAP[s];
  return "copy";
}

function getCategories() {
  return CATEGORIES.map((c) => ({ ...c }));
}

function getCountTemplate() {
  const o = { all: 0 };
  CATEGORIES.forEach((c) => {
    o[c.key] = 0;
  });
  return o;
}

module.exports = {
  CATEGORIES,
  ALLOWED,
  normalizeCategory,
  getCategories,
  getCountTemplate
};
