const api = require("../../utils/api");
const auth = require("../../utils/auth");

Page({
  data: {
    loggedIn: false,
    quota: null,
    freeBalance: null,
    vipLevel: 0,
    content: "",
    aiType: "text",
    types: [
      { key: "text", label: "文本生成" },
      { key: "image", label: "图片生成" }
    ],
    result: "",
    resultImage: "",
    loading: false,
    error: "",
    logs: [],
    showLogs: false
  },

  onLoad() {
    this.setData({ loggedIn: auth.isLoggedIn() });
    if (auth.isLoggedIn()) this.loadQuota();
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
    const loggedIn = auth.isLoggedIn();
    this.setData({ loggedIn });
    if (loggedIn) this.loadQuota();
  },

  async loadQuota() {
    try {
      const res = await api.getQuota();
      this.setData({
        quota: res.decibel_balance ?? 0,
        freeBalance: res.free_decibel_balance ?? 0,
        vipLevel: res.vip_level ?? 0
      });
    } catch {}
  },

  onContentInput(e) {
    this.setData({ content: e.detail.value });
  },

  selectType(e) {
    this.setData({ aiType: e.currentTarget.dataset.type });
  },

  async submit() {
    if (!auth.isLoggedIn()) {
      auth.requireAuth("/pages/ai/index");
      return;
    }
    const content = this.data.content.trim();
    if (!content) {
      this.setData({ error: "请输入内容" });
      return;
    }

    this.setData({ loading: true, error: "", result: "", resultImage: "" });
    try {
      const res = await api.useAi({ content, type: this.data.aiType });
      if (this.data.aiType === "image" && res.image_url) {
        this.setData({ resultImage: api.absUrl(res.image_url) });
      }
      this.setData({ result: res.result || res.message || "完成" });
      wx.showToast({ title: "生成完成", icon: "success" });
      this.loadQuota();
    } catch (e) {
      this.setData({ error: e.message || "生成失败" });
    } finally {
      this.setData({ loading: false });
    }
  },

  async toggleLogs() {
    const show = !this.data.showLogs;
    this.setData({ showLogs: show });
    if (show && this.data.logs.length === 0) {
      try {
        const res = await api.getAiLogs();
        this.setData({ logs: res.logs || [] });
      } catch {}
    }
  },

  clearResult() {
    this.setData({ result: "", resultImage: "", error: "" });
  }
});
