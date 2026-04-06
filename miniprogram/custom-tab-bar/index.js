Component({
  data: {
    selected: 0,
    tabs: [
      { pagePath: "/pages/index/index", text: "首页", icon: "⌂" },
      { pagePath: "/pages/community/index", text: "社区", icon: "◈" },
      { pagePath: "/pages/ai/index", text: "AI", icon: "◆" },
      { pagePath: "/pages/profile/index", text: "我的", icon: "◎" }
    ]
  },
  methods: {
    switchTab(e) {
      const idx = e.currentTarget.dataset.index;
      const url = this.data.tabs[idx].pagePath;
      wx.switchTab({ url });
    }
  }
});
