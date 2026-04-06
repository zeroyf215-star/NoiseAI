const app = getApp();

function getBaseUrl() {
  return app.globalData.apiBase;
}

function getUploadBase() {
  return app.globalData.uploadBase;
}

function absUrl(url) {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return getUploadBase() + url;
}

function request(method, path, data) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: getBaseUrl() + path,
      method,
      data,
      header: {
        "Content-Type": "application/json",
        Authorization: app.globalData.token ? "Bearer " + app.globalData.token : ""
      },
      success(res) {
        if (res.statusCode === 401) {
          app.globalData.token = "";
          app.globalData.user = null;
          wx.removeStorageSync("token");
          wx.removeStorageSync("user");
          reject({ statusCode: 401, message: "登录已过期" });
          return;
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else {
          reject({ statusCode: res.statusCode, message: res.data?.message || "请求失败" });
        }
      },
      fail(err) {
        reject({ statusCode: 0, message: err.errMsg || "网络错误" });
      }
    });
  });
}

const get = (path, params) => {
  let url = path;
  if (params) {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");
    if (qs) url += "?" + qs;
  }
  return request("GET", url);
};

const post = (path, data) => request("POST", path, data);
const put = (path, data) => request("PUT", path, data);

module.exports = {
  absUrl,
  get,
  post,
  put,
  // ─── Auth ───
  wechatMiniprogramLogin: (code) => post("/wechat/miniprogram-login", { code }),
  wechatBindLogin: (wxCode, identifier, password) =>
    post("/wechat/miniprogram-bindlogin", { wxCode, identifier, password }),
  login: (data) => post("/auth/login", data),
  register: (data) => post("/auth/register", data),
  getMe: () => get("/auth/me"),
  updateProfile: (data) => put("/auth/profile", data),
  changePassword: (data) => put("/auth/password", data),
  // ─── AI ───
  getQuota: () => get("/ai/quota"),
  useAi: (data) => post("/ai/use", data),
  getAiLogs: () => get("/ai/logs"),
  // ─── Banners & Workflows ───
  getBanners: () => get("/banners"),
  getWorkflows: () => get("/workflows"),
  // ─── Community ───
  getCommunityLatest: (limit) => get("/community/apps/public/latest", { limit }),
  browseCommunity: (params) => get("/community/apps/browse", params),
  useCommunityApp: (id, data) => post(`/community/apps/${id}/use`, data),
  // ─── Creator ───
  getCreatorEarnings: () => get("/community/creator/earnings"),
  creatorWithdraw: (amount) => post("/creator/withdrawals", { amount }),
  getCreatorWithdrawals: () => get("/creator/withdrawals")
};
