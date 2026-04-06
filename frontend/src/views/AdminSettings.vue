<template>
  <div class="admin-panel">
    <h2>系统设置</h2>
    <p class="page-subtitle">运行状态与快捷操作。</p>
    <div class="admin-cards">
      <div class="admin-card">
        <h3>后端健康检查</h3>
        <p>状态：{{ health.status || "未知" }}</p>
        <p style="font-size:12px;color:#9dadde;">{{ health.timestamp || "-" }}</p>
        <el-button @click="checkHealth">刷新状态</el-button>
      </div>
      <div class="admin-card">
        <h3>快捷入口</h3>
        <p>快速跳转到用户与轮播管理。</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <el-button type="primary" @click="go('/admin/users')">用户管理</el-button>
          <el-button @click="go('/admin/banners')">轮播管理</el-button>
        </div>
      </div>
      <div class="admin-card">
        <h3>AI 应用（Coze）</h3>
        <p>生图 / 生视频工作流与接口地址请在专门页面配置。</p>
        <el-button type="primary" @click="go('/admin/ai-coze')">打开 AI 应用接口</el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import apiClient from "../api";

const router = useRouter();
const health = ref({});

const go = (path) => router.push(path);

const checkHealth = async () => {
  const res = await apiClient.get("/health");
  health.value = res.data || {};
};

onMounted(async () => {
  try {
    await checkHealth();
  } catch {
    health.value = { status: "error", timestamp: "" };
  }
});
</script>
