<template>
  <div class="page-wrapper ai-app-page">
    <div class="ai-app-shell">
      <aside class="ai-app-sidebar">
        <div class="sidebar-title">
          <span class="sidebar-icon">◇</span>
          应用分类
        </div>
        <div class="category-grid">
          <button
            v-for="c in APP_CATEGORIES"
            :key="c.key"
            type="button"
            class="category-pill"
            :class="{ active: activeScene === c.key }"
            @click="selectScene(c.key)"
          >
            <span class="cat-label">{{ c.label }}</span>
          </button>
        </div>
      </aside>

      <div class="ai-app-main page-card">
        <h2>AI 应用使用中心</h2>
        <p class="page-subtitle">
          {{
            isLoggedIn
              ? "在此提交 AI 请求，我们会记录每一次使用并为你展示结果与使用情况。"
              : "浏览无需登录；填写内容并点击提交时将提示登录，登录后即可使用并扣减分贝。"
          }}
        </p>
        <p class="scene-hint">
          当前场景：<strong>{{ currentSceneLabel }}</strong>
        </p>
        <el-alert
          v-if="isLoggedIn && decibelBalance !== null"
          :title="quotaHint"
          type="info"
          :closable="false"
          show-icon
          style="margin-bottom: 16px"
        />
        <el-alert
          v-else-if="!isLoggedIn"
          title="未登录：可查看本页并填写内容，提交时将提示登录。"
          type="warning"
          :closable="false"
          show-icon
          style="margin-bottom: 16px"
        />

        <el-form :model="form" label-width="90px" style="margin-bottom: 16px">
          <el-form-item label="请求类型">
            <el-select v-model="form.type" placeholder="请选择类型" @change="onTypeManualChange">
              <el-option label="文本生成" value="text" />
              <el-option label="图片生成" value="image" />
              <el-option label="视频生成" value="video" />
              <el-option label="链接推荐" value="link" />
            </el-select>
          </el-form-item>
          <el-form-item label="请求内容">
            <el-input
              v-model="form.content"
              type="textarea"
              :rows="4"
              :placeholder="contentPlaceholder"
            />
          </el-form-item>
          <el-form-item>
            <el-button
              type="primary"
              :loading="loading"
              @click="onSubmit"
              :disabled="!canSubmitAi"
            >
              提交 AI 请求
            </el-button>
          </el-form-item>
        </el-form>

        <el-alert
          v-if="error"
          :description="error"
          type="error"
          :closable="false"
          show-icon
          style="margin-bottom: 16px"
        />

        <div v-if="result || resultImage || resultVideo" style="margin-bottom: 16px">
          <h3 style="margin-bottom: 8px; color: #00eaff">本次 AI 返回结果</h3>
          <img
            v-if="resultImage"
            :src="resultImage"
            alt="生成图片"
            style="max-width: 100%; border-radius: 10px; margin-bottom: 12px; display: block"
          />
          <video
            v-if="resultVideo"
            :src="resultVideo"
            controls
            style="max-width: 100%; border-radius: 10px; margin-bottom: 12px; display: block"
          />
          <div
            v-if="result"
            style="
              padding: 12px 14px;
              background: rgba(0, 0, 0, 0.6);
              border-radius: 10px;
              border: 1px solid rgba(0, 234, 255, 0.3);
              white-space: pre-wrap;
            "
          >
            {{ result }}
          </div>
        </div>

        <el-divider content-position="left">最近使用记录</el-divider>

        <el-table v-if="isLoggedIn && logs.length" :data="logs" style="width: 100%" size="small">
          <el-table-column prop="created_at" label="时间" width="170" />
          <el-table-column label="场景" width="88">
            <template #default="{ row }">
              {{ sceneLabel(row.scene) }}
            </template>
          </el-table-column>
          <el-table-column prop="type" label="类型" width="88" />
          <el-table-column prop="status" label="状态" width="88" />
          <el-table-column prop="content" label="请求内容" min-width="200" show-overflow-tooltip />
        </el-table>
        <div v-else-if="isLoggedIn" class="text-muted-site" style="margin-top: 8px">
          暂无使用记录。
        </div>
        <div v-else class="text-muted-site" style="margin-top: 8px">登录后可查看你的使用记录。</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { apiUseAi, apiGetAiLogs, apiGetQuota } from "../api";
import {
  APP_CATEGORIES,
  CATEGORY_LABELS,
  sceneToRequestType
} from "../constants/appCategories";

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const error = ref("");
const result = ref("");
const resultImage = ref("");
const resultVideo = ref("");
const decibelBalance = ref(null);
const freeDecibelBalance = ref(null);
const monthlyFreeCap = ref(5);
const logs = ref([]);
const isLoggedIn = ref(!!localStorage.getItem("token"));

const activeScene = ref("copy");

const form = ref({
  type: "text",
  content: ""
});

const currentSceneLabel = computed(() => CATEGORY_LABELS[activeScene.value] || "文案");

const contentPlaceholder = computed(() => {
  const m = {
    copy: "例如：为我生成一段赛博朋克风的宣传文案",
    image: "描述你想要的画面风格与主体…",
    video: "描述镜头、风格与时长需求…",
    ecommerce: "例如：为店铺写一条促销短标题与卖点",
    self_media: "例如：短视频口播稿 / 标题文案",
    prompt: "输入或优化你的提示词…"
  };
  return m[activeScene.value] || "请输入请求内容";
});

function sceneLabel(scene) {
  if (!scene) return "—";
  return CATEGORY_LABELS[scene] || scene;
}

function applySceneToForm() {
  form.value.type = sceneToRequestType(activeScene.value);
}

function selectScene(key) {
  activeScene.value = key;
  applySceneToForm();
  router.replace({ query: { ...route.query, cat: key } });
}

function onTypeManualChange() {
  const t = form.value.type;
  if (t === "image") activeScene.value = "image";
  else if (t === "video") activeScene.value = "video";
  else if (t === "link") return;
  else {
    if (!["ecommerce", "self_media", "prompt"].includes(activeScene.value)) {
      activeScene.value = "copy";
    }
  }
}

const isMediaType = computed(() => {
  const t = form.value.type;
  return t === "image" || t === "video";
});

const canSubmitAi = computed(() => {
  if (!form.value.content?.trim()) return false;
  if (!isLoggedIn.value) return true;
  const d = decibelBalance.value ?? 0;
  const f = freeDecibelBalance.value ?? 0;
  if (isMediaType.value) {
    return f > 0 || d > 0;
  }
  return d > 0;
});

const quotaHint = computed(() => {
  const d = decibelBalance.value ?? 0;
  const f = freeDecibelBalance.value ?? 0;
  const cap = monthlyFreeCap.value ?? 5;
  return `本月免费分贝：${f} / ${cap}（与充值分贝等值，优先扣免费；生图/视频每次 1 分贝）；充值分贝：${d}（文本/链接仅扣充值分贝，每次 1 分贝）`;
});

const loadQuota = async () => {
  try {
    const res = await apiGetQuota();
    decibelBalance.value = res.data.decibel_balance;
    freeDecibelBalance.value = res.data.free_decibel_balance ?? res.data.free_image_remaining;
    monthlyFreeCap.value = res.data.monthly_free_decibel_cap ?? res.data.monthly_free_cap ?? 5;
  } catch {
    decibelBalance.value = null;
  }
};

const loadLogs = async () => {
  try {
    const res = await apiGetAiLogs();
    logs.value = res.data.logs || [];
  } catch {
    //
  }
};

const onSubmit = async () => {
  error.value = "";
  result.value = "";
  resultImage.value = "";
  resultVideo.value = "";
  if (!form.value.content?.trim()) {
    error.value = "请输入请求内容。";
    return;
  }
  if (!localStorage.getItem("token")) {
    ElMessage.warning("未登录，请先登录");
    return;
  }
  loading.value = true;
  try {
    const res = await apiUseAi({
      type: form.value.type,
      content: form.value.content,
      scene: activeScene.value
    });
    result.value = res.data.result || "";
    resultImage.value = res.data.image_url || "";
    resultVideo.value = res.data.video_url || "";
    await loadQuota();
    await loadLogs();
  } catch (e) {
    error.value = e.response?.data?.message || "AI 请求失败，请稍后重试。";
  } finally {
    loading.value = false;
  }
};

function initFromRoute() {
  const q = route.query.cat || route.query.scene;
  if (q && APP_CATEGORIES.some((c) => c.key === String(q))) {
    activeScene.value = String(q);
  }
  applySceneToForm();
  if (route.query.prefill === "1") {
    try {
      const draft = sessionStorage.getItem("noise_ai_prefill");
      if (draft) {
        form.value.content = draft;
        sessionStorage.removeItem("noise_ai_prefill");
      }
    } catch {
      //
    }
  }
}

watch(
  () => route.query.cat || route.query.scene,
  () => initFromRoute()
);

onMounted(async () => {
  initFromRoute();
  isLoggedIn.value = !!localStorage.getItem("token");
  if (!isLoggedIn.value) return;
  await loadQuota();
  await loadLogs();
});
</script>

<style scoped>
.ai-app-page {
  max-width: 1280px;
  margin: 0 auto;
  padding-left: 5%;
  padding-right: 5%;
}

.ai-app-shell {
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: 24px;
  align-items: start;
}

@media (max-width: 900px) {
  .ai-app-shell {
    grid-template-columns: 1fr;
  }
}

.ai-app-sidebar {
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

.ai-app-main {
  min-width: 0;
}

.scene-hint {
  font-size: 13px;
  color: #94a3b8;
  margin: -6px 0 14px;
}

.scene-hint strong {
  color: #38bdf8;
}

@media (max-width: 560px) {
  .category-grid {
    grid-template-columns: 1fr;
  }
}
</style>
