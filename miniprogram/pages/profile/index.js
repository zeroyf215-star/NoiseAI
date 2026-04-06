const api = require("../../utils/api");
const auth = require("../../utils/auth");

Page({
  data: {
    user: null,
    quota: null,
    freeBalance: null,
    vipLevel: 0,
    lifetimeSpent: 0,
    monthlyFreeCap: 5,
    nextVipAt: null,
    loggedIn: false,
    editing: false,
    form: { username: "", phone: "", email: "" },
    saving: false,
    defaultAvatar: "https://api.dicebear.com/9.x/shapes/svg?seed=noise"
  },

  onLoad() {
    if (auth.isLoggedIn()) {
      this.setData({ loggedIn: true });
      this.loadProfile();
    }
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
    }
    if (auth.isLoggedIn() && !this.data.user) {
      this.setData({ loggedIn: true });
      this.loadProfile();
    }
    if (!auth.isLoggedIn()) {
      this.setData({ loggedIn: false, user: null });
    }
  },

  async loadProfile() {
    try {
      const [userRes, quotaRes] = await Promise.all([
        api.getMe(),
        api.getQuota().catch(() => ({}))
      ]);
      const user = userRes.user;
      this.setData({
        user,
        loggedIn: true,
        form: {
          username: user.username || "",
          phone: user.phone || "",
          email: user.email || ""
        },
        quota: quotaRes.decibel_balance ?? user.decibel_balance ?? 0,
        freeBalance: quotaRes.free_decibel_balance ?? 0,
        vipLevel: quotaRes.vip_level ?? user.vip_level ?? 0,
        lifetimeSpent: quotaRes.lifetime_spent_decibels ?? 0,
        monthlyFreeCap: quotaRes.monthly_free_decibel_cap ?? 5,
        nextVipAt: quotaRes.next_vip_threshold ?? null
      });
      auth.saveAuth(getApp().globalData.token, user);
    } catch (e) {
      if (e.statusCode === 401) {
        auth.clearAuth();
        this.setData({ loggedIn: false, user: null });
      }
    }
  },

  goLogin() {
    wx.navigateTo({ url: "/pages/login/index" });
  },

  startEdit() {
    this.setData({ editing: true });
  },

  cancelEdit() {
    const u = this.data.user;
    this.setData({
      editing: false,
      form: { username: u.username || "", phone: u.phone || "", email: u.email || "" }
    });
  },

  onFormInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: e.detail.value });
  },

  async saveProfile() {
    const { username, phone } = this.data.form;
    if (!username || !phone) {
      wx.showToast({ title: "用户名和手机号必填", icon: "none" });
      return;
    }
    this.setData({ saving: true });
    try {
      await api.updateProfile(this.data.form);
      wx.showToast({ title: "保存成功", icon: "success" });
      this.setData({ editing: false });
      this.loadProfile();
    } catch (e) {
      wx.showToast({ title: e.message || "保存失败", icon: "none" });
    } finally {
      this.setData({ saving: false });
    }
  },

  logout() {
    wx.showModal({
      title: "确认退出",
      content: "确定要退出登录吗？",
      success: (res) => {
        if (res.confirm) {
          auth.clearAuth();
          this.setData({ loggedIn: false, user: null });
          wx.showToast({ title: "已退出", icon: "success" });
        }
      }
    });
  },

  avatarUrl(url) {
    if (!url) return this.data.defaultAvatar;
    return api.absUrl(url);
  },

  maskedPhone(phone) {
    const s = String(phone || "");
    if (s.length < 7) return s || "-";
    return s.slice(0, 3) + "****" + s.slice(-4);
  },

  formatDecibel(n) {
    const v = Number(n);
    if (isNaN(v)) return "0.00";
    return v.toFixed(2);
  }
});
