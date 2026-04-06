/**
 * Coze 工作流：仅用于 AI 应用「生图 / 生视频」。
 * 文案、客服不走此处。
 */
const pool = require("../db");
const config = require("../config");

const CFG_KEYS = {
  image: "coze_workflow_image",
  video: "coze_workflow_video"
};

/** app_config 键：接口地址与路径（后台可配） */
const CFG_API_BASE = "coze_api_base";
const CFG_WORKFLOW_PATH = "coze_workflow_path";
const CFG_PARAM_KEY = "coze_param_key";
const CFG_PARAM_KEY_IMAGE = "coze_param_key_image";
const CFG_PARAM_KEY_VIDEO = "coze_param_key_video";

async function getConfigValue(key) {
  try {
    const [rows] = await pool.execute(
      "SELECT cfg_value FROM app_config WHERE cfg_key = ? LIMIT 1",
      [key]
    );
    return rows[0]?.cfg_value ? String(rows[0].cfg_value).trim() : "";
  } catch {
    return "";
  }
}

async function resolveWorkflowId(kind) {
  if (kind !== "image" && kind !== "video") return "";
  const dbVal = await getConfigValue(CFG_KEYS[kind]);
  if (dbVal) return dbVal;
  const c = config.coze || {};
  if (kind === "image") return c.workflowImage || "";
  if (kind === "video") return c.workflowVideo || "";
  return "";
}

async function resolveParamKey(kind) {
  const c = config.coze || {};
  if (kind === "image") {
    const db = await getConfigValue(CFG_PARAM_KEY_IMAGE);
    if (db) return db;
    if (c.paramKeyImage) return c.paramKeyImage;
  }
  if (kind === "video") {
    const db = await getConfigValue(CFG_PARAM_KEY_VIDEO);
    if (db) return db;
    if (c.paramKeyVideo) return c.paramKeyVideo;
  }
  const dbDef = await getConfigValue(CFG_PARAM_KEY);
  if (dbDef) return dbDef;
  return c.paramKey || "input";
}

async function getApiBase() {
  const db = await getConfigValue(CFG_API_BASE);
  if (db) return db.replace(/\/$/, "");
  return ((config.coze && config.coze.apiBase) || "https://api.coze.cn").replace(/\/$/, "");
}

async function getWorkflowPath() {
  const db = await getConfigValue(CFG_WORKFLOW_PATH);
  const p = (db || "/v1/workflow/run").trim() || "/v1/workflow/run";
  return p.startsWith("/") ? p : `/${p}`;
}

function parseWorkflowData(data) {
  if (data == null) return { text: "", imageUrl: null, videoUrl: null };
  let obj = data;
  if (typeof data === "string") {
    try {
      obj = JSON.parse(data);
    } catch {
      return { text: data.trim(), imageUrl: null, videoUrl: null };
    }
  }
  const text =
    obj.output ??
    obj.text ??
    obj.result ??
    obj.answer ??
    obj.content ??
    (typeof obj === "object" ? JSON.stringify(obj) : String(obj));
  const imageUrl = obj.image_url || obj.imageUrl || obj.url || obj.image || null;
  const videoUrl = obj.video_url || obj.videoUrl || obj.video || null;
  return {
    text: String(text ?? ""),
    imageUrl: imageUrl ? String(imageUrl) : null,
    videoUrl: videoUrl ? String(videoUrl) : null
  };
}

async function runCozeWorkflow(workflowId, parameters) {
  const token = (config.coze && config.coze.apiToken) || "";
  if (!token) {
    throw new Error("未配置 COZE_API_TOKEN（请在服务器 .env 中填写）");
  }
  const base = await getApiBase();
  const path = await getWorkflowPath();
  const url = `${base}${path}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      workflow_id: workflowId,
      parameters: parameters || {}
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.msg || data.message || `Coze HTTP ${res.status}`);
  }
  if (data.code !== undefined && data.code !== 0) {
    throw new Error(data.msg || data.message || "Coze 返回错误");
  }
  return parseWorkflowData(data.data);
}

async function generateMedia(kind, content) {
  const workflowId = await resolveWorkflowId(kind);
  const c = config.coze || {};
  if (!workflowId || !c.apiToken) {
    const label = kind === "image" ? "图片" : "视频";
    return {
      text:
        `【演示】未配置 Coze ${label}工作流。请在管理后台「AI 应用接口」填写工作流 ID，并配置 COZE_API_TOKEN。\n\n原始指令：\n` +
        content,
      imageUrl: null,
      videoUrl: null
    };
  }
  const key = await resolveParamKey(kind);
  const out = await runCozeWorkflow(workflowId, { [key]: content });
  return {
    text: out.text || (kind === "image" ? "已生成图片，见下方链接。" : "已生成视频，见下方链接。"),
    imageUrl: out.imageUrl,
    videoUrl: out.videoUrl
  };
}

module.exports = {
  resolveWorkflowId,
  runCozeWorkflow,
  generateMedia,
  CFG_KEYS,
  getApiBase,
  getWorkflowPath
};
