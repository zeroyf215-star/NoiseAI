const api = require("../../utils/api");
const auth = require("../../utils/auth");

Page({
  data: {
    mode: "wechat",
    identifier: "",
    password: "",
    regUsername: "",
    regPhone: "",
    regPassword: "",
    regConfirm: "",
    loading: false,
    error: ""
  },

  onLoad(options) {
    this.redirectUrl = options.redirect || "";
  },

  switchMode(e) {
    this.setData({ mode: e.currentTarget.dataset.mode, error: "" });
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [field]: e.detail.value, error: "" });
  },

  async wechatLogin() {
    this.setData({ loading: true, error: "" });
    try {
      const loginRes = await new Promise((resolve, reject) => {
        wx.login({
          success: resolve,
          fail: reject
        });
      });

      const res = await api.wechatMiniprogramLogin(loginRes.code);
      auth.saveAuth(res.token, res.user);

      wx.showToast({ title: res.is_new ? "注册成功" : "登录成功", icon: "success" });

      setTimeout(() => {
        if (this.redirectUrl) {
          wx.switchTab({ url: this.redirectUrl, fail: () => wx.navigateBack() });
        } else {
          wx.switchTab({ url: "/pages/profile/index" });
        }
      }, 500);
    } catch (e) {
      this.setData({ error: e.message || "微信登录失败" });
    } finally {
      this.setData({ loading: false });
    }
  },

  async accountLogin() {
    const { identifier, password } = this.data;
    if (!identifier || !password) {
      this.setData({ error: "请输入账号和密码" });
      return;
    }
    this.setData({ loading: true, error: "" });
    try {
      // 同时绑定微信
      let wxCode = "";
      try {
        const lr = await new Promise((resolve, reject) => wx.login({ success: resolve, fail: reject }));
        wxCode = lr.code;
      } catch {}

      let res;
      if (wxCode) {
        res = await api.wechatBindLogin(wxCode, identifier, password);
      } else {
        res = await api.login({ identifier, password });
      }

      auth.saveAuth(res.token, res.user);
      wx.showToast({ title: "登录成功", icon: "success" });
      setTimeout(() => {
        if (this.redirectUrl) {
          wx.switchTab({ url: this.redirectUrl, fail: () => wx.navigateBack() });
        } else {
          wx.switchTab({ url: "/pages/profile/index" });
        }
      }, 500);
    } catch (e) {
      this.setData({ error: e.message || "登录失败" });
    } finally {
      this.setData({ loading: false });
    }
  },

  async register() {
    const { regUsername, regPhone, regPassword, regConfirm } = this.data;
    if (!regUsername || !regPhone || !regPassword || !regConfirm) {
      this.setData({ error: "请填写完整注册信息" });
      return;
    }
    if (regPassword !== regConfirm) {
      this.setData({ error: "两次密码不一致" });
      return;
    }
    this.setData({ loading: true, error: "" });
    try {
      await api.register({
        username: regUsername,
        phone: regPhone,
        password: regPassword,
        confirmPassword: regConfirm
      });
      const loginRes = await api.login({ identifier: regUsername, password: regPassword });
      auth.saveAuth(loginRes.token, loginRes.user);

      wx.showToast({ title: "注册成功", icon: "success" });
      setTimeout(() => {
        wx.switchTab({ url: "/pages/profile/index" });
      }, 500);
    } catch (e) {
      this.setData({ error: e.message || "注册失败" });
    } finally {
      this.setData({ loading: false });
    }
  }
});
