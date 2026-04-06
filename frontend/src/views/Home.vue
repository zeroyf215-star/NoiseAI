<template>
  <main class="new-home">
    <section class="hero-slider">
      <el-carousel :interval="5000" arrow="always" height="520px" v-if="banners.length">
        <el-carousel-item v-for="item in banners" :key="item.id">
          <div class="slide" :style="{ backgroundImage: `url(${absUrl(item.image_url)})` }">
            <div class="slide-mask">
              <p class="slide-sub">{{ item.subtitle }}</p>
              <h1>{{ item.title }}</h1>
              <RouterLink :to="item.button_link || '/ai'" class="btn main">
                {{ item.button_text || "了解更多" }}
              </RouterLink>
            </div>
          </div>
        </el-carousel-item>
      </el-carousel>
      <div class="slide fallback" v-else>
        <div class="slide-mask">
          <p class="slide-sub">全民 AI 能力提升</p>
          <h1>诺伊斯 AI 平台生态</h1>
          <RouterLink to="/ai" class="btn main">立即体验</RouterLink>
        </div>
      </div>
    </section>

    <section class="workflow-section">
      <div class="title">
        <h2>每日推荐</h2>
        <p>高质量，高效的完成您的工作</p>
      </div>
      <div class="workflow-grid">
        <template v-for="w in workflows" :key="w.id || w.title">
          <a
            v-if="isExternalLink(w.button_link)"
            :href="w.button_link"
            class="workflow-card workflow-card-link"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img :src="absUrl(w.image_url)" :alt="w.title" />
            <div class="wf-body">
              <h3>{{ w.title }}</h3>
              <p>{{ w.description }}</p>
            </div>
          </a>
          <RouterLink
            v-else
            :to="w.button_link || '/ai'"
            class="workflow-card workflow-card-link"
          >
            <img :src="absUrl(w.image_url)" :alt="w.title" />
            <div class="wf-body">
              <h3>{{ w.title }}</h3>
              <p>{{ w.description }}</p>
            </div>
          </RouterLink>
        </template>
        <RouterLink to="/ai" class="workflow-card workflow-cta workflow-card-link">
          <h3>获取更多优质工作流</h3>
          <p>覆盖电商、设计、视频、营销等场景</p>
        </RouterLink>
      </div>
    </section>

    <section class="workflow-section community-latest-section">
      <div class="title">
        <h2>社区最新AI工作流</h2>
        <p>发现创作者分享的 AI 应用，与每日推荐同样便捷，点击进入社区使用</p>
      </div>
      <div class="workflow-grid">
        <RouterLink
          v-for="app in communityLatest"
          :key="app.id"
          to="/community"
          class="workflow-card workflow-card-link community-app-card"
        >
          <div v-if="app.cover_url" class="community-wf-img-wrap">
            <img class="community-wf-img" :src="absUrl(app.cover_url)" :alt="app.title" />
            <span class="community-wf-badge">社区</span>
          </div>
          <div v-else class="community-wf-cover" :style="{ background: coverGradient(app.id) }">
            <span class="community-wf-badge">社区</span>
            <span class="community-wf-pub">@{{ app.publisher_name }}</span>
          </div>
          <div class="wf-body">
            <h3>{{ app.title }}</h3>
            <p>{{ shortDesc(app.description) }}</p>
            <p class="community-wf-meta">单次 {{ app.credits_per_use }} 次 · {{ typeLabel(app.ai_type) }}</p>
          </div>
        </RouterLink>
        <RouterLink to="/community" class="workflow-card workflow-cta workflow-card-link">
          <h3>查看更多社区应用</h3>
          <p>发现更多创作者作品，互动与使用</p>
        </RouterLink>
      </div>
    </section>

    <section class="platform-data-cta">
      <div class="title">
        <h2>平台数据一览</h2>
        <p>累计用户、AI 生成次数、开发者数量持续增长</p>
      </div>
      <div class="data-grid">
        <div class="data-item" v-for="item in platformStats" :key="item.label">
          <h3>{{ item.value }}</h3>
          <p>{{ item.label }}</p>
        </div>
      </div>
      <div class="cta-banner">
        <h3>准备好开启 AI 创作之旅了吗？</h3>
        <p>免费注册，立即领取新用户体验额度。</p>
        <RouterLink to="/register" class="btn main">免费注册</RouterLink>
      </div>
    </section>
  </main>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { apiGetHomeBanners, apiGetHomeWorkflows, apiGetCommunityAppsLatest } from "../api";

const banners = ref([]);
const fallbackWorkflows = [
  {
    id: "fallback-1",
    title: "电商爆款图工作流",
    description: "高质量，高效的完成您的工作",
    image_url:
      "https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=600&q=80",
    button_text: "立即前往",
    button_link: "/ai"
  },
  {
    id: "fallback-2",
    title: "人像写真工作流",
    description: "高质量，高效的完成您的工作",
    image_url:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80",
    button_text: "立即前往",
    button_link: "/ai"
  },
  {
    id: "fallback-3",
    title: "短视频脚本工作流",
    description: "高质量，高效的完成您的工作",
    image_url:
      "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=600&q=80",
    button_text: "立即前往",
    button_link: "/ai"
  }
];
const workflows = ref([...fallbackWorkflows]);
const communityLatest = ref([]);
const platformStats = ref([
  { label: "累计注册用户", value: "126,580+" },
  { label: "累计生成内容", value: "2,031,900+" },
  { label: "开发者与创作者", value: "18,600+" }
]);

const loadBanners = async () => {
  try {
    const res = await apiGetHomeBanners();
    banners.value = res.data.banners || [];
  } catch {
    banners.value = [];
  }
};

const loadWorkflows = async () => {
  try {
    const res = await apiGetHomeWorkflows();
    workflows.value = res.data.workflows || [];
  } catch {
    workflows.value = [...fallbackWorkflows];
  }
};

const absUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${import.meta.env.VITE_UPLOAD_BASE || ""}${url}`;
};

const isExternalLink = (url) => {
  if (!url || typeof url !== "string") return false;
  return /^https?:\/\//i.test(url.trim());
};

const coverGradient = (id) => {
  const n = Number(id) || 0;
  const h = (n * 47) % 360;
  const h2 = (h + 48) % 360;
  return `linear-gradient(135deg, hsl(${h}, 58%, 30%), hsl(${h2}, 52%, 18%))`;
};

const shortDesc = (text) => {
  const s = String(text || "").trim();
  if (!s) return "暂无说明";
  return s.length > 72 ? `${s.slice(0, 72)}…` : s;
};

const typeLabel = (t) => {
  const m = { text: "文本", image: "图片", link: "链接" };
  return m[t] || t || "文本";
};

const loadCommunityLatest = async () => {
  try {
    const res = await apiGetCommunityAppsLatest(3);
    communityLatest.value = res.data.apps || [];
  } catch {
    communityLatest.value = [];
  }
};

onMounted(async () => {
  await loadBanners();
  await loadWorkflows();
  await loadCommunityLatest();
});
</script>

