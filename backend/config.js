require("dotenv").config();

module.exports = {
  port: process.env.PORT || 4000,
  jwtSecret: process.env.JWT_SECRET || "CHANGE_ME_NOISE_AI_SECRET",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  /** 新用户分贝余额，默认 0 */
  initialCredits: Number(process.env.INITIAL_CREDITS || 0),
  /** 兼容旧配置名：等价于每月基础免费分贝 */
  monthlyFreeImageCredits: Number(process.env.MONTHLY_FREE_IMAGE_CREDITS || 5),
  monthlyBaseFreeDecibels: Number(process.env.MONTHLY_BASE_FREE_DECIBELS || 5),
  /** VIP1～3 在基础之上额外赠送的每月免费分贝 */
  vipBonusFreeDb1: Number(process.env.VIP_BONUS_FREE_DB1 || 5),
  vipBonusFreeDb2: Number(process.env.VIP_BONUS_FREE_DB2 || 15),
  vipBonusFreeDb3: Number(process.env.VIP_BONUS_FREE_DB3 || 35),
  /** 达到 VIP1…6 所需的累计消费分贝（数组长度即最高等级） */
  vipSpendThresholds: process.env.VIP_SPEND_THRESHOLDS
    ? process.env.VIP_SPEND_THRESHOLDS.split(",").map((s) => Number(String(s).trim()))
    : [200, 1000, 5000, 25000, 125000, 500000],
  vipMaxLevel: Number(process.env.VIP_MAX_LEVEL || 6),
  wechat: {
    miniAppId: process.env.WECHAT_MINI_APPID || "",
    miniSecret: process.env.WECHAT_MINI_SECRET || "",
    webAppId: process.env.WECHAT_WEB_APPID || "",
    webSecret: process.env.WECHAT_WEB_SECRET || ""
  },
  /** Coze：仅生图 / 生视频；Token 在环境变量，工作流 ID 可后台覆盖 */
  coze: {
    apiBase: process.env.COZE_API_BASE || "https://api.coze.cn",
    apiToken: process.env.COZE_API_TOKEN || "",
    workflowImage: process.env.COZE_WORKFLOW_IMAGE_ID || "",
    workflowVideo: process.env.COZE_WORKFLOW_VIDEO_ID || "",
    paramKey: process.env.COZE_PARAM_KEY || "input",
    paramKeyImage: process.env.COZE_PARAM_KEY_IMAGE || "",
    paramKeyVideo: process.env.COZE_PARAM_KEY_VIDEO || ""
  },
  db: {
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "web",
    password: process.env.DB_PASSWORD || "6542860abc",
    database: process.env.DB_NAME || "noise_ai_platform"
  }
};

