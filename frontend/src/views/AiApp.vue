<template>
  <div class="page-wrapper">
    <div class="page-card">
      <h2>AI 应用使用中心</h2>
      <p class="page-subtitle">
        {{
          isLoggedIn
            ? "在此提交 AI 请求，我们会记录每一次使用并为你展示结果与使用情况。"
            : "浏览无需登录；填写内容并点击提交时将跳转登录，登录后即可使用并扣减分贝。"
        }}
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
        title="未登录：可查看本页并填写内容，提交时将前往登录。"
        type="warning"
        :closable="false"
        show-icon
        style="margin-bottom: 16px"
      />

      <el-form
        :model="form"
        label-width="90px"
        style="margin-bottom: 16px"
      >
        <el-form-item label="请求类型">
          <el-select v-model="form.type" placeholder="请选择类型">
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
            placeholder="例如：为我生成一段赛博朋克风的宣传文案"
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

      <el-divider content-position="left">
        最近使用记录
      </el-divider>

      <el-table
        v-if="isLoggedIn && logs.length"
        :data="logs"
        style="width: 100%"
        size="small"
      >
        <el-table-column prop="created_at" label="时间" width="180" />
        <el-table-column prop="type" label="类型" width="100" />
        <el-table-column prop="status" label="状态" width="100" />
        <el-table-column
          prop="content"
          label="请求内容"
          min-width="200"
          show-overflow-tooltip
        />
      </el-table>
      <div v-else-if="isLoggedIn" class="text-muted-site" style="margin-top: 8px">
        暂无使用记录。
      </div>
      <div v-else class="text-muted-site" style="margin-top: 8px">
        登录后可查看你的使用记录。
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { apiUseAi, apiGetAiLogs, apiGetQuota } from "../api";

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

const form = ref({
  type: "text",
  content: ""
});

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
    router.push({ name: "Login", query: { redirect: "/ai" } });
    return;
  }
  loading.value = true;
  try {
    const res = await apiUseAi(form.value);
    result.value = res.data.result || "";
    resultImage.value = res.data.image_url || "";
    resultVideo.value = res.data.video_url || "";
    await loadQuota();
    await loadLogs();
  } catch (e) {
    error.value =
      e.response?.data?.message || "AI 请求失败，请稍后重试。";
  } finally {
    loading.value = false;
  }
};

onMounted(async () => {
  isLoggedIn.value = !!localStorage.getItem("token");
  if (!isLoggedIn.value) return;
  await loadQuota();
  await loadLogs();
});
</script>

