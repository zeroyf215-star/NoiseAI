import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE || "/api";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = "Bearer " + token;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      const p = window.location.pathname;
      if (p.startsWith("/admin") || p === "/noise-admin") {
        if (p !== "/noise-admin") {
          window.location.href = "/noise-admin";
        }
      } else if (p !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export function apiRegister(data) {
  return apiClient.post("/auth/register", data);
}

export function apiRecoveryQuestions(identifier) {
  return apiClient.post("/auth/recovery/questions", { identifier });
}

export function apiRecoveryReset(data) {
  return apiClient.post("/auth/recovery/reset", data);
}

export function apiLogin(data) {
  return apiClient.post("/auth/login", data);
}

export function apiGetCurrentUser() {
  return apiClient.get("/auth/me");
}

export function apiUpdateProfile(data) {
  return apiClient.put("/auth/profile", data);
}

export function apiGetSecurityQuestions() {
  return apiClient.get("/auth/security-questions");
}

export function apiUpdateSecurityQuestions(data) {
  return apiClient.put("/auth/security-questions", data);
}

export function apiChangePassword(data) {
  return apiClient.put("/auth/password", data);
}

export function apiUseAi(payload) {
  return apiClient.post("/ai/use", payload);
}

export function apiGetAiLogs() {
  return apiClient.get("/ai/logs");
}

export function apiGetQuota() {
  return apiClient.get("/ai/quota");
}

export function apiGetHomeBanners() {
  return apiClient.get("/banners");
}

export function apiGetAdminBanners() {
  return apiClient.get("/banners/admin");
}

export function apiCreateBanner(data) {
  return apiClient.post("/banners", data);
}

export function apiUpdateBanner(id, data) {
  return apiClient.put(`/banners/${id}`, data);
}

export function apiDeleteBanner(id) {
  return apiClient.delete(`/banners/${id}`);
}

export function apiGetHomeWorkflows() {
  return apiClient.get("/workflows");
}

export function apiGetAdminWorkflows() {
  return apiClient.get("/workflows/admin");
}

export function apiCreateWorkflow(data) {
  return apiClient.post("/workflows", data);
}

export function apiUpdateWorkflow(id, data) {
  return apiClient.put(`/workflows/${id}`, data);
}

export function apiDeleteWorkflow(id) {
  return apiClient.delete(`/workflows/${id}`);
}

export function apiAdminLogin(data) {
  return apiClient.post("/admin/login", data);
}

export function apiGetAdminUsers() {
  return apiClient.get("/admin/users");
}

export function apiAdminUpdateUserRole(id, role) {
  return apiClient.patch(`/admin/users/${id}/role`, { role });
}

export function apiAdminUpdateUserCredits(id, decibel_balance) {
  return apiClient.patch(`/admin/users/${id}/credits`, { decibel_balance });
}

export function apiAdminUpdateUserStatus(id, is_disabled) {
  return apiClient.patch(`/admin/users/${id}/status`, { is_disabled });
}

export function apiUploadAvatar(file) {
  const formData = new FormData();
  formData.append("file", file);
  return apiClient.post("/upload/avatar", formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
}

export function apiUploadBanner(file) {
  const formData = new FormData();
  formData.append("file", file);
  return apiClient.post("/upload/banner", formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
}

export function apiUploadCommunityCover(file) {
  const formData = new FormData();
  formData.append("file", file);
  return apiClient.post("/upload/community", formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
}

export function apiGetCommunityAppsLatest(limit = 4) {
  return apiClient.get("/community/apps/public/latest", { params: { limit } });
}

export function apiBrowseCommunityApps(params) {
  return apiClient.get("/community/apps/browse", { params });
}

export function apiGetCommunityApps() {
  return apiClient.get("/community/apps");
}

export function apiGetMyCommunityApps() {
  return apiClient.get("/community/apps/mine");
}

export function apiCreateCommunityApp(data) {
  return apiClient.post("/community/apps", data);
}

export function apiUpdateCommunityApp(id, data) {
  return apiClient.put(`/community/apps/${id}`, data);
}

export function apiDeleteCommunityApp(id) {
  return apiClient.delete(`/community/apps/${id}`);
}

export function apiUseCommunityApp(id, data) {
  return apiClient.post(`/community/apps/${id}/use`, data);
}

export function apiGetCreatorEarnings() {
  return apiClient.get("/community/creator/earnings");
}

export function apiCreatorWithdraw(amount) {
  return apiClient.post("/creator/withdrawals", { amount });
}

export function apiGetCreatorWithdrawals() {
  return apiClient.get("/creator/withdrawals");
}

export function apiAdminGetWithdrawals(params) {
  return apiClient.get("/admin/withdrawals", { params });
}

export function apiAdminApproveWithdrawal(id, admin_note) {
  return apiClient.patch(`/admin/withdrawals/${id}/approve`, { admin_note: admin_note || "" });
}

export function apiAdminRejectWithdrawal(id, admin_note) {
  return apiClient.patch(`/admin/withdrawals/${id}/reject`, { admin_note: admin_note || "" });
}

export function apiAdminGetCozeWorkflows() {
  return apiClient.get("/admin/settings/coze-workflows");
}

export function apiAdminPutCozeWorkflows(data) {
  return apiClient.put("/admin/settings/coze-workflows", data);
}

export function apiWechatWebLogin(code) {
  return apiClient.post("/wechat/web-login", { code });
}

export function apiGetWechatLoginUrl() {
  return apiClient.get("/wechat/web-login-url");
}

export default apiClient;

