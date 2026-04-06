App({
  globalData: {
    apiBase: "https://www.imnoise.com/api",
    uploadBase: "https://www.imnoise.com",
    token: "",
    user: null
  },
  onLaunch() {
    const token = wx.getStorageSync("token");
    const user = wx.getStorageSync("user");
    if (token) {
      this.globalData.token = token;
      this.globalData.user = user || null;
    }
  }
});
