const api = require("../../utils/api");
const auth = require("../../utils/auth");

Page({
  data: {
    categories: [
      { key: "all", label: "全部" },
      { key: "video", label: "视频类" },
      { key: "industry", label: "行业" },
      { key: "self_media", label: "自媒体" },
      { key: "tool", label: "工具类" }
    ],
    activeCategory: "all",
    searchQ: "",
    apps: [],
    total: 0,
    loading: false,
    useVisible: false,
    current: null,
    useContent: "",
    useResult: "",
    useError: "",
    useLoading: false,
    quota: null
  },

  onLoad() {
    this.fetchApps();
    this.loadQuota();
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
  },

  onPullDownRefresh() {
    this.fetchApps().then(() => wx.stopPullDownRefresh());
  },

  async fetchApps() {
    this.setData({ loading: true });
    try {
      const res = await api.browseCommunity({
        q: this.data.searchQ.trim(),
        category: this.data.activeCategory
      });
      const apps = (res.apps || []).map((a) => ({
        ...a,
        cover_url: api.absUrl(a.cover_url),
        gradient: this.coverGradient(a.id)
      }));
      this.setData({ apps, total: res.total || 0 });
    } catch (e) {
      this.setData({ apps: [], total: 0 });
    } finally {
      this.setData({ loading: false });
    }
  },

  async loadQuota() {
    if (!auth.isLoggedIn()) return;
    try {
      const res = await api.getQuota();
      this.setData({ quota: res.decibel_balance ?? 0 });
    } catch {}
  },

  coverGradient(id) {
    const n = Number(id) || 0;
    const h = (n * 47) % 360;
    const h2 = (h + 48) % 360;
    return `linear-gradient(135deg, hsl(${h}, 58%, 28%), hsl(${h2}, 52%, 16%))`;
  },

  onSearchInput(e) {
    this.setData({ searchQ: e.detail.value });
  },

  onSearch() {
    this.fetchApps();
  },

  clearSearch() {
    this.setData({ searchQ: "" });
    this.fetchApps();
  },

  selectCategory(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ activeCategory: key });
    this.fetchApps();
  },

  openUse(e) {
    if (!auth.requireAuth("/pages/community/index")) return;
    const app = e.currentTarget.dataset.app;
    this.setData({
      current: app,
      useVisible: true,
      useContent: "",
      useResult: "",
      useError: ""
    });
  },

  closeUse() {
    this.setData({ useVisible: false, current: null, useContent: "", useResult: "", useError: "" });
  },

  onUseInput(e) {
    this.setData({ useContent: e.detail.value });
  },

  async submitUse() {
    if (!this.data.useContent.trim()) {
      this.setData({ useError: "请输入请求内容" });
      return;
    }
    this.setData({ useLoading: true, useError: "" });
    try {
      const res = await api.useCommunityApp(this.data.current.id, {
        content: this.data.useContent.trim()
      });
      this.setData({ useResult: res.result || "完成" });
      wx.showToast({ title: "完成", icon: "success" });
      this.loadQuota();
      this.fetchApps();
    } catch (e) {
      this.setData({ useError: e.message || "请求失败" });
    } finally {
      this.setData({ useLoading: false });
    }
  }
});
