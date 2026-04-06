<template>
  <div class="admin-panel">
    <h2>应用分类（与前台同步）</h2>
    <p class="page-subtitle">
      AI 应用、社区 AI 应用、提示词库侧边栏与创作者发布分类共用下表 key；修改名称或增删分类需同时改代码库中
      backend/lib/appCategories.js 与 frontend/src/constants/appCategories.js。
    </p>
    <el-alert
      v-if="note"
      :title="note"
      type="info"
      show-icon
      :closable="false"
      style="margin-bottom: 16px"
    />
    <el-table v-loading="loading" :data="categories" size="small" style="width: 100%; max-width: 520px">
      <el-table-column prop="key" label="Key" width="160" />
      <el-table-column prop="label" label="显示名称" />
    </el-table>
  </div>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { apiAdminGetAppCategories } from "../api";

const loading = ref(true);
const categories = ref([]);
const note = ref("");

onMounted(async () => {
  loading.value = true;
  try {
    const res = await apiAdminGetAppCategories();
    categories.value = res.data.categories || [];
    note.value = res.data.note || "";
  } catch {
    categories.value = [];
  } finally {
    loading.value = false;
  }
});
</script>
