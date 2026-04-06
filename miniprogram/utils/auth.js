const app = getApp();

function isLoggedIn() {
  return !!app.globalData.token;
}

function saveAuth(token, user) {
  app.globalData.token = token;
  app.globalData.user = user;
  wx.setStorageSync("token", token);
  wx.setStorageSync("user", user);
}

function clearAuth() {
  app.globalData.token = "";
  app.globalData.user = null;
  wx.removeStorageSync("token");
  wx.removeStorageSync("user");
}

function getUser() {
  return app.globalData.user;
}

function requireAuth(redirectBack) {
  if (isLoggedIn()) return true;
  const url = redirectBack
    ? `/pages/login/index?redirect=${encodeURIComponent(redirectBack)}`
    : "/pages/login/index";
  wx.navigateTo({ url });
  return false;
}

module.exports = { isLoggedIn, saveAuth, clearAuth, getUser, requireAuth };
