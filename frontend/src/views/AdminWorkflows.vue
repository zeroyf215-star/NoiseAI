<template>
  <div class="admin-panel">
    <h2>每日推荐管理</h2>
    <p class="page-subtitle">维护首页“每日推荐”图片、文案和跳转链接。</p>

    <el-form :model="form" label-width="90px">
      <el-form-item label="标题"><el-input v-model="form.title" /></el-form-item>
      <el-form-item label="描述"><el-input v-model="form.description" /></el-form-item>
      <el-form-item label="图片上传">
        <el-upload :show-file-list="false" :http-request="uploadWorkflowFile" accept="image/*">
          <el-button>上传推荐图</el-button>
        </el-upload>
        <el-progress
          v-if="uploading"
          :percentage="progress"
          :stroke-width="8"
          style="width:200px;margin-top:10px"
        />
        <img
          v-if="form.image_url"
          :src="absUrl(form.image_url)"
          style="margin-top:10px;width:220px;height:100px;border-radius:8px;object-fit:cover;"
        />
      </el-form-item>
      <el-form-item label="按钮文字"><el-input v-model="form.button_text" /></el-form-item>
      <el-form-item label="按钮链接"><el-input v-model="form.button_link" /></el-form-item>
      <el-form-item label="排序"><el-input-number v-model="form.sort_order" :min="0" /></el-form-item>
      <el-form-item label="启用"><el-switch v-model="form.is_active" /></el-form-item>
      <el-form-item>
        <el-button type="primary" @click="saveWorkflow">
          {{ form.id ? "更新推荐项" : "新建推荐项" }}
        </el-button>
        <el-button @click="resetForm">重置</el-button>
      </el-form-item>
    </el-form>

    <el-table :data="workflows" size="small" style="margin-top:12px">
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="title" label="标题" min-width="130" />
      <el-table-column prop="button_link" label="跳转链接" min-width="160" />
      <el-table-column label="图片" width="140">
        <template #default="{ row }">
          <img
            :src="absUrl(row.image_url)"
            style="width:110px;height:50px;object-fit:cover;border-radius:6px;"
          />
        </template>
      </el-table-column>
      <el-table-column prop="sort_order" label="排序" width="80" />
      <el-table-column label="操作" width="170">
        <template #default="{ row }">
          <el-button size="small" @click="editWorkflow(row)">编辑</el-button>
          <el-button size="small" type="danger" @click="removeWorkflow(row.id)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import {
  apiGetAdminWorkflows,
  apiCreateWorkflow,
  apiUpdateWorkflow,
  apiDeleteWorkflow,
  apiUploadBanner
} from "../api";

const workflows = ref([]);
const uploading = ref(false);
const progress = ref(0);
const form = ref({
  id: null,
  title: "",
  description: "高质量，高效的完成您的工作",
  image_url: "",
  button_text: "立即前往",
  button_link: "/ai",
  is_active: true,
  sort_order: 0
});

const absUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${import.meta.env.VITE_UPLOAD_BASE || ""}${url}`;
};

const load = async () => {
  const res = await apiGetAdminWorkflows();
  workflows.value = res.data.workflows || [];
};

const resetForm = () => {
  form.value = {
    id: null,
    title: "",
    description: "高质量，高效的完成您的工作",
    image_url: "",
    button_text: "立即前往",
    button_link: "/ai",
    is_active: true,
    sort_order: 0
  };
};

const uploadWorkflowFile = async (options) => {
  const file = options.file;
  if (!file.type.startsWith("image/")) return ElMessage.error("仅支持图片文件");
  if (file.size > 5 * 1024 * 1024) return ElMessage.error("图片不能超过5MB");
  try {
    uploading.value = true;
    progress.value = 20;
    const res = await apiUploadBanner(file);
    progress.value = 100;
    form.value.image_url = res.data.url;
    ElMessage.success("上传成功");
  } catch {
    ElMessage.error("上传失败");
  } finally {
    setTimeout(() => {
      uploading.value = false;
      progress.value = 0;
    }, 300);
  }
};

const editWorkflow = (row) => {
  form.value = { ...row, is_active: !!row.is_active };
};

const saveWorkflow = async () => {
  if (!form.value.title || !form.value.image_url) {
    return ElMessage.error("标题和图片不能为空");
  }
  try {
    if (form.value.id) {
      await apiUpdateWorkflow(form.value.id, form.value);
      ElMessage.success("更新成功");
    } else {
      await apiCreateWorkflow(form.value);
      ElMessage.success("创建成功");
    }
    resetForm();
    await load();
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "保存失败");
  }
};

const removeWorkflow = async (id) => {
  try {
    await apiDeleteWorkflow(id);
    ElMessage.success("删除成功");
    await load();
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "删除失败");
  }
};

onMounted(async () => {
  try {
    await load();
  } catch {
    ElMessage.error("加载推荐工作流失败");
  }
});
</script>
