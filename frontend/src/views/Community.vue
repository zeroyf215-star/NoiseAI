<template>
  <div class="page-wrapper community-page">
    <div class="community-shell">
      <div class="community-search-bar">
        <el-input
          v-model="searchQ"
          class="community-search-input"
          placeholder="搜索工作流名称或描述…"
          clearable
          @keyup.enter="fetchBrowse"
        >
          <template #prefix>
            <span class="search-icon" aria-hidden="true">⌕</span>
          </template>
        </el-input>
        <el-button class="community-clear-btn" @click="clearSearch">清空</el-button>
      </div>

      <div class="community-body">
        <aside class="community-sidebar">
          <div class="sidebar-title">
            <span class="sidebar-icon">▦</span>
            应用分类
          </div>
          <div class="category-grid">
            <button
              v-for="c in COMMUNITY_CATEGORY_LIST"
              :key="c.key"
              type="button"
              class="category-pill"
              :class="{ active: activeCategory === c.key }"
              @click="selectCategory(c.key)"
            >
              <span class="cat-label">{{ c.label }}</span>
              <span class="cat-count">{{ categoryCount(c.key) }}</span>
            </button>
          </div>
        </aside>

        <main class="community-main">
          <div class="main-head">
            <h2 class="main-title">{{ currentCategoryTitle }}</h2>
            <span class="main-total">共 {{ total }} 个工作流</span>
          </div>
          <div class="main-divider" />

          <p v-if="!loggedIn" class="community-guest-tip">浏览无需登录；点赞或使用时会提示登录。</p>

          <el-alert
            v-if="loggedIn && quota !== null"
            :title="`当前分贝余额：${quota}（社区应用按单次设定消耗）`"
            type="info"
            :closable="false"
            show-icon
            class="main-quota-alert"
          />

          <div v-if="apps.length" class="community-masonry">
            <article
              v-for="app in apps"
              :key="app.id"
              class="workflow-tile"
              @click="openUse(app)"
            >
              <div class="tile-visual">
                <img
                  v-if="coverSrc(app.cover_url)"
                  :src="coverSrc(app.cover_url)"
                  alt=""
                  class="tile-img"
                />
                <div v-else class="tile-placeholder" :style="{ background: coverGradient(app.id) }" />
                <span v-if="app.is_vip" class="badge-vip">VIP</span>
                <span class="badge-uses">
                  <span class="uses-ico" aria-hidden="true">⬇</span>
                  {{ calcHeat(app) }}
                </span>
              </div>
              <div class="tile-body">
                <h3 class="tile-title">{{ app.title }}</h3>
                <p class="tile-sub">
                  @{{ app.publisher_name }} · 单次 {{ app.credits_per_use }} 分贝
                </p>
                <div class="tile-meta">
                  <span>使用 {{ app.usage_count ?? 0 }}</span>
                  <span>点赞 {{ app.like_count ?? 0 }}</span>
                </div>
                <div class="tile-actions" @click.stop>
                  <el-button
                    size="small"
                    plain
                    :class="{ liked: app.liked_by_me }"
                    @click.stop="toggleLike(app)"
                  >
                    👍 {{ app.like_count ?? 0 }}
                  </el-button>
                </div>
              </div>
            </article>
          </div>
          <p v-else class="community-empty">暂无应用，试试其它分类或去「创作者计划」发布。</p>
        </main>
      </div>
    </div>

    <el-dialog v-model="useVisible" :title="current?.title || '使用应用'" width="520px" destroy-on-close @closed="resetUse">
      <p v-if="current" class="use-hint">
        {{
          isOwnApp
            ? "这是你发布的应用，使用不消耗分贝。"
            : `将消耗 ${current.credits_per_use} 分贝。`
        }}
      </p>
      <el-input v-model="useContent" type="textarea" :rows="5" placeholder="输入你的请求内容" />
      <el-alert v-if="useError" :title="useError" type="error" :closable="false" style="margin-top: 12px" />
      <div v-if="useResult" class="use-result">{{ useResult }}</div>
      <template #footer>
        <el-button @click="useVisible = false">关闭</el-button>
        <el-button type="primary" :loading="useLoading" @click="submitUse">提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from "vue";
import {
  apiBrowseCommunityApps,
  apiUseCommunityApp,
  apiGetQuota,
  apiGetCurrentUser,
  apiLikeCommunityApp
} from "../api";
import { ElMessage } from "element-plus";
import { COMMUNITY_CATEGORY_LIST } from "../constants/appCategories";

const hasToken = () => !!localStorage.getItem("token");

const searchQ = ref("");
const activeCategory = ref("all");
const apps = ref([]);
const total = ref(0);
const counts = ref({});

const quota = ref(null);
const me = ref(null);
const loggedIn = ref(!!localStorage.getItem("token"));

const useVisible = ref(false);
const current = ref(null);
const useContent = ref("");
const useResult = ref("");
const useError = ref("");
const useLoading = ref(false);

const isOwnApp = computed(() => {
  if (!current.value || !me.value) return false;
  return Number(current.value.publisher_id) === Number(me.value.id);
});

const currentCategoryTitle = computed(() => {
  const f = COMMUNITY_CATEGORY_LIST.find((c) => c.key === activeCategory.value);
  return f ? `${f.label} · 社区应用` : "全部社区应用";
});

const categoryCount = (key) => {
  if (key === "all") return counts.value.all ?? 0;
  return counts.value[key] ?? 0;
};

const calcHeat = (app) => Number(app.usage_count || 0) + Number(app.like_count || 0) * 2;

const coverGradient = (id) => {
  const n = Number(id) || 0;
  const h = (n * 47) % 360;
  const h2 = (h + 48) % 360;
  return `linear-gradient(135deg, hsl(${h}, 58%, 28%), hsl(${h2}, 52%, 16%))`;
};

const coverSrc = (url) => {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${import.meta.env.VITE_UPLOAD_BASE || ""}${url}`;
};

const fetchBrowse = async () => {
  try {
    const res = await apiBrowseCommunityApps({
      q: searchQ.value.trim(),
      category: activeCategory.value
    });
    apps.value = res.data.apps || [];
    total.value = res.data.total ?? 0;
    if (res.data.counts) {
      counts.value = res.data.counts;
    }
  } catch {
    apps.value = [];
    total.value = 0;
  }
};

const selectCategory = (key) => {
  activeCategory.value = key;
  fetchBrowse();
};

const clearSearch = () => {
  searchQ.value = "";
  fetchBrowse();
};

const loadQuota = async () => {
  if (!hasToken()) {
    quota.value = null;
    return;
  }
  try {
    const res = await apiGetQuota();
    quota.value = res.data.decibel_balance ?? res.data.remaining_credits ?? 0;
  } catch {
    quota.value = null;
  }
};

const loadMe = async () => {
  if (!hasToken()) {
    me.value = null;
    loggedIn.value = false;
    return;
  }
  try {
    const res = await apiGetCurrentUser();
    me.value = res.data.user;
    loggedIn.value = true;
  } catch {
    me.value = null;
    loggedIn.value = false;
  }
};

const openUse = (app) => {
  if (!hasToken()) {
    ElMessage.warning("未登录，请先登录");
    return;
  }
  current.value = app;
  useContent.value = "";
  useResult.value = "";
  useError.value = "";
  useVisible.value = true;
};

const resetUse = () => {
  current.value = null;
  useContent.value = "";
  useResult.value = "";
  useError.value = "";
};

const submitUse = async () => {
  useError.value = "";
  if (!hasToken()) {
    useVisible.value = false;
    ElMessage.warning("未登录，请先登录");
    return;
  }
  if (!useContent.value.trim()) {
    useError.value = "请输入请求内容";
    return;
  }
  if (!current.value) return;
  useLoading.value = true;
  useResult.value = "";
  try {
    const res = await apiUseCommunityApp(current.value.id, { content: useContent.value.trim() });
    useResult.value = res.data.result || "";
    ElMessage.success(res.data.message || "完成");
    await loadQuota();
    await loadMe();
    await fetchBrowse();
  } catch (e) {
    useError.value = e.response?.data?.message || "请求失败";
  } finally {
    useLoading.value = false;
  }
};

const toggleLike = async (app) => {
  if (!hasToken()) {
    ElMessage.warning("未登录，请先登录");
    return;
  }
  try {
    const res = await apiLikeCommunityApp(app.id);
    app.like_count = Number(res.data.like_count || 0);
    app.liked_by_me = !!res.data.liked;
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "点赞失败");
  }
};

onMounted(async () => {
  await fetchBrowse();
  if (hasToken()) {
    await loadMe();
    await loadQuota();
  } else {
    loggedIn.value = false;
    me.value = null;
    quota.value = null;
  }
});
</script>

<style scoped>
.community-page {
  max-width: 1280px;
  margin: 0 auto;
  padding-left: 5%;
  padding-right: 5%;
}

.community-shell {
  width: 100%;
}

.community-guest-tip {
  margin: 0 0 14px;
  font-size: 13px;
  color: #8b9dc6;
  text-align: center;
}

.community-search-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 22px;
  flex-wrap: wrap;
  justify-content: center;
}

.community-search-input {
  flex: 1;
  min-width: 240px;
  max-width: 640px;
}

.community-search-input :deep(.el-input__wrapper) {
  border-radius: 999px;
  background: rgba(15, 18, 35, 0.95);
  box-shadow: 0 0 0 1px rgba(0, 234, 255, 0.2);
}

.search-icon {
  opacity: 0.6;
  font-size: 16px;
}

.community-clear-btn {
  border-radius: 999px;
  border: 1px solid rgba(59, 130, 246, 0.85);
  background: transparent;
  color: #60a5fa;
}

.community-clear-btn:hover {
  background: rgba(59, 130, 246, 0.15);
  color: #93c5fd;
}

.community-body {
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: 24px;
  align-items: start;
}

@media (max-width: 900px) {
  .community-body {
    grid-template-columns: 1fr;
  }
}

.community-sidebar {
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
  transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}

.category-pill:hover {
  border-color: rgba(96, 165, 250, 0.45);
}

.category-pill.active {
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
  border-color: transparent;
  color: #fff;
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
}

.cat-label {
  display: block;
  font-size: 13px;
  font-weight: 600;
}

.cat-count {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  opacity: 0.85;
}

.community-main {
  min-width: 0;
}

.main-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.main-title {
  margin: 0;
  font-size: 20px;
  color: #f1f5ff;
  font-weight: 700;
}

.main-total {
  font-size: 14px;
  color: #38bdf8;
}

.main-divider {
  height: 2px;
  margin: 12px 0 16px;
  border-radius: 2px;
  background: linear-gradient(90deg, rgba(59, 130, 246, 0.2), rgba(168, 85, 247, 0.65), rgba(59, 130, 246, 0.2));
  box-shadow: 0 0 12px rgba(59, 130, 246, 0.25);
}

.main-quota-alert {
  margin-bottom: 14px;
}

.community-masonry {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

@media (max-width: 1100px) {
  .community-masonry {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .community-masonry {
    grid-template-columns: 1fr;
  }
  .category-grid {
    grid-template-columns: 1fr;
  }
}

.workflow-tile {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(100, 116, 139, 0.35);
  background: rgba(22, 28, 48, 0.95);
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.workflow-tile:hover {
  transform: translateY(-3px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
  border-color: rgba(56, 189, 248, 0.4);
}

.tile-visual {
  position: relative;
  aspect-ratio: 16 / 10;
  background: #0f172a;
}

.tile-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.tile-placeholder {
  width: 100%;
  height: 100%;
}

.badge-vip {
  position: absolute;
  top: 10px;
  left: 10px;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}

.badge-uses {
  position: absolute;
  top: 10px;
  right: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(88, 28, 135, 0.92);
  color: #f5e9ff;
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid rgba(216, 180, 254, 0.35);
}

.uses-ico {
  font-size: 11px;
  opacity: 0.9;
}

.tile-body {
  padding: 12px 14px 14px;
}

.tile-title {
  margin: 0 0 6px;
  font-size: 15px;
  line-height: 1.4;
  color: #f8fafc;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tile-sub {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
}

.tile-meta {
  margin-top: 8px;
  display: flex;
  gap: 10px;
  font-size: 12px;
  color: #93c5fd;
}

.tile-actions {
  margin-top: 8px;
}

.liked {
  border-color: #f59e0b;
  color: #f59e0b;
}

.community-empty {
  color: #888;
  padding: 24px 0;
}

.use-hint {
  color: #9dadde;
  font-size: 13px;
  margin-bottom: 12px;
}

.use-result {
  margin-top: 12px;
  padding: 12px;
  background: rgba(0, 0, 0, 0.45);
  border-radius: 10px;
  border: 1px solid rgba(0, 234, 255, 0.25);
  white-space: pre-wrap;
  color: #e6ecff;
  font-size: 13px;
  max-height: 240px;
  overflow-y: auto;
}
</style>
