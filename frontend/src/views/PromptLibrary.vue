<template>
  <div class="page-wrapper prompt-lib-page">
    <div class="prompt-shell">
      <aside class="prompt-sidebar">
        <div class="sidebar-title">
          <span class="sidebar-icon">✦</span>
          提示词分类
        </div>
        <div class="category-grid">
          <button
            v-for="c in APP_CATEGORIES"
            :key="c.key"
            type="button"
            class="category-pill"
            :class="{ active: activeKey === c.key }"
            @click="selectCategory(c.key)"
          >
            <span class="cat-label">{{ c.label }}</span>
          </button>
        </div>
      </aside>

      <main class="prompt-main">
        <div class="main-head">
          <h2 class="main-title">{{ categoryLabel(activeKey) }} · 社区提示词库</h2>
          <span class="main-total">共 {{ total }} 条</span>
        </div>
        <p class="page-subtitle">
          用户可在个人中心提交提示词到社区。你可以点赞、复制或直接带入 AI 应用。
        </p>

        <div v-if="prompts.length" class="prompt-grid">
          <article v-for="item in prompts" :key="item.id" class="prompt-tile">
            <div class="tile-visual">
              <img
                v-if="coverSrc(item.cover_url)"
                :src="coverSrc(item.cover_url)"
                alt=""
                class="tile-img"
              />
              <div v-else class="tile-placeholder" :style="{ background: coverGradient(item.id) }" />
              <span class="badge-heat">热度 {{ item.heat ?? calcHeat(item) }}</span>
            </div>
            <div class="tile-body">
              <h3 class="tile-title">{{ item.title }}</h3>
              <p class="tile-sub">@{{ item.publisher_name }} · {{ categoryLabel(item.category) }}</p>
              <p class="tile-text">{{ item.prompt_text }}</p>
              <div class="tile-stats">
                <span>使用 {{ item.usage_count ?? 0 }}</span>
                <span>点赞 {{ item.like_count ?? 0 }}</span>
              </div>
              <div class="tile-actions">
                <el-button size="small" @click="copyText(item.prompt_text)">复制</el-button>
                <el-button size="small" @click="goAiWith(item)">去 AI 应用</el-button>
                <el-button
                  type="primary"
                  size="small"
                  plain
                  :class="{ liked: item.liked_by_me }"
                  @click="toggleLike(item)"
                >
                  👍 {{ item.like_count ?? 0 }}
                </el-button>
                <el-button size="small" type="success" plain @click="markUse(item)">使用</el-button>
              </div>
            </div>
          </article>
        </div>
        <p v-else class="community-empty">暂无提示词，去个人中心提交第一条吧。</p>
      </main>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { APP_CATEGORIES, categoryLabel } from "../constants/appCategories";
import { apiBrowseCommunityPrompts, apiLikeCommunityPrompt, apiUseCommunityPrompt } from "../api";

const router = useRouter();
const activeKey = ref("copy");
const prompts = ref([]);
const total = ref(0);

const hasToken = () => !!localStorage.getItem("token");

const calcHeat = (item) => Number(item.usage_count || 0) + Number(item.like_count || 0) * 2;

const coverGradient = (id) => {
  const n = Number(id) || 0;
  const h = (n * 57) % 360;
  const h2 = (h + 64) % 360;
  return `linear-gradient(135deg, hsl(${h}, 58%, 28%), hsl(${h2}, 52%, 16%))`;
};

const coverSrc = (url) => {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${import.meta.env.VITE_UPLOAD_BASE || ""}${url}`;
};

async function fetchPrompts() {
  try {
    const res = await apiBrowseCommunityPrompts({
      category: activeKey.value
    });
    prompts.value = (res.data.prompts || []).map((p) => ({
      ...p,
      heat: p.heat ?? calcHeat(p)
    }));
    total.value = Number(res.data.total || 0);
  } catch {
    prompts.value = [];
    total.value = 0;
  }
}

function selectCategory(key) {
  activeKey.value = key;
  fetchPrompts();
}

function copyText(text) {
  navigator.clipboard.writeText(text).then(
    () => ElMessage.success("已复制"),
    () => ElMessage.error("复制失败")
  );
}

async function markUse(item) {
  try {
    const res = await apiUseCommunityPrompt(item.id);
    item.usage_count = Number(res.data.usage_count || (item.usage_count || 0) + 1);
    item.heat = calcHeat(item);
  } catch {
    //
  }
}

async function toggleLike(item) {
  if (!hasToken()) {
    ElMessage.warning("未登录，请先登录");
    return;
  }
  try {
    const res = await apiLikeCommunityPrompt(item.id);
    item.liked_by_me = !!res.data.liked;
    item.like_count = Number(res.data.like_count || 0);
    item.heat = calcHeat(item);
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "点赞失败");
  }
}

function goAiWith(item) {
  try {
    sessionStorage.setItem("noise_ai_prefill", item.prompt_text || "");
  } catch {
    //
  }
  router.push({ path: "/ai", query: { cat: item.category || activeKey.value, prefill: "1" } });
}

onMounted(fetchPrompts);
</script>

<style scoped>
.prompt-lib-page {
  max-width: 1280px;
  margin: 0 auto;
  padding-left: 5%;
  padding-right: 5%;
}

.prompt-shell {
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: 24px;
  align-items: start;
}

@media (max-width: 900px) {
  .prompt-shell {
    grid-template-columns: 1fr;
  }
}

.prompt-sidebar {
  background: rgba(12, 16, 32, 0.85);
  border: 1px solid rgba(110, 119, 255, 0.22);
  border-radius: 14px;
  padding: 14px 12px;
}

.sidebar-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #e8edff;
  margin-bottom: 12px;
}

.sidebar-icon {
  opacity: 0.85;
  font-size: 14px;
}

.category-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.category-pill {
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(30, 38, 64, 0.9);
  border-radius: 10px;
  padding: 10px 8px;
  cursor: pointer;
  color: #c6d3f3;
  text-align: center;
}

.category-pill.active {
  background: linear-gradient(135deg, #7c3aed, #5b21b6);
  border-color: transparent;
  color: #fff;
}

.cat-label {
  font-size: 13px;
  font-weight: 600;
}

.main-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
}

.main-title {
  margin: 0;
}

.main-total {
  color: #38bdf8;
  font-size: 13px;
}

.prompt-grid {
  margin-top: 16px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

@media (max-width: 1100px) {
  .prompt-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .prompt-grid {
    grid-template-columns: 1fr;
  }
  .category-grid {
    grid-template-columns: 1fr;
  }
}

.prompt-tile {
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgba(100, 116, 139, 0.35);
  background: rgba(22, 28, 48, 0.95);
}

.tile-visual {
  position: relative;
  aspect-ratio: 1 / 1;
  background: #0f172a;
}

.tile-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tile-placeholder {
  width: 100%;
  height: 100%;
}

.badge-heat {
  position: absolute;
  top: 10px;
  right: 10px;
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.82);
  color: #fde68a;
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.tile-body {
  padding: 12px 14px;
}

.tile-title {
  margin: 0 0 4px;
  color: #f8fafc;
}

.tile-sub {
  margin: 0;
  color: #94a3b8;
  font-size: 12px;
}

.tile-text {
  margin: 10px 0 8px;
  color: #dbeafe;
  font-size: 13px;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tile-stats {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #93c5fd;
  margin-bottom: 10px;
}

.tile-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.liked {
  border-color: #f59e0b;
  color: #f59e0b;
}
</style>
