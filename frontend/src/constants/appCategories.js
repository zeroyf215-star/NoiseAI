/**
 * 全站统一应用分类（与 backend/lib/appCategories.js 保持一致）
 */
export const APP_CATEGORIES = [
  { key: "copy", label: "文案" },
  { key: "image", label: "图片" },
  { key: "video", label: "视频" },
  { key: "ecommerce", label: "电商" },
  { key: "self_media", label: "自媒体" },
  { key: "prompt", label: "提示词" }
];

export const CATEGORY_LABELS = Object.fromEntries(
  APP_CATEGORIES.map((c) => [c.key, c.label])
);

/** 侧边栏：含「全部」用于社区浏览 */
export const COMMUNITY_CATEGORY_LIST = [
  { key: "all", label: "全部" },
  ...APP_CATEGORIES
];

const LEGACY_LABELS = {
  industry: "电商",
  tool: "文案"
};

export function categoryLabel(key) {
  if (key === "all") return "全部";
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
  if (LEGACY_LABELS[key]) return LEGACY_LABELS[key];
  return key;
}

/** 根据场景得到请求类型 text | image | video | link */
export function sceneToRequestType(scene) {
  if (scene === "image") return "image";
  if (scene === "video") return "video";
  return "text";
}
