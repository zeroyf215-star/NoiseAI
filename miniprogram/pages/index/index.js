const api = require("../../utils/api");

Page({
  data: {
    banners: [],
    workflows: [],
    communityLatest: [],
    platformStats: [
      { label: "累计注册用户", value: "126,580+" },
      { label: "累计生成内容", value: "2,031,900+" },
      { label: "开发者与创作者", value: "18,600+" }
    ]
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
  },

  async loadData() {
    try {
      const [bannerRes, workflowRes, communityRes] = await Promise.all([
        api.getBanners().catch(() => ({ banners: [] })),
        api.getWorkflows().catch(() => ({ workflows: [] })),
        api.getCommunityLatest(4).catch(() => ({ apps: [] }))
      ]);

      this.setData({
        banners: (bannerRes.banners || []).map((b) => ({
          ...b,
          image_url: api.absUrl(b.image_url)
        })),
        workflows: (workflowRes.workflows || []).map((w) => ({
          ...w,
          image_url: api.absUrl(w.image_url)
        })),
        communityLatest: (communityRes.apps || []).map((a) => ({
          ...a,
          cover_url: api.absUrl(a.cover_url),
          gradient: this.coverGradient(a.id)
        }))
      });
    } catch (e) {
      console.warn("首页数据加载失败:", e);
    }
  },

  onPullDownRefresh() {
    this.loadData().then(() => wx.stopPullDownRefresh());
  },

  coverGradient(id) {
    const n = Number(id) || 0;
    const h = (n * 47) % 360;
    const h2 = (h + 48) % 360;
    return `linear-gradient(135deg, hsl(${h}, 58%, 28%), hsl(${h2}, 52%, 16%))`;
  },

  goAi() {
    wx.switchTab({ url: "/pages/ai/index" });
  },

  goCommunity() {
    wx.switchTab({ url: "/pages/community/index" });
  },

  goRegister() {
    wx.navigateTo({ url: "/pages/login/index" });
  }
});
