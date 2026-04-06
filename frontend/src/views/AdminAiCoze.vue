<template>
  <div class="admin-panel admin-ai-coze">
    <h2>AI 应用接口（Coze）</h2>
    <p class="page-subtitle">
      配置网站与小程序「AI 应用」中<strong>生图 / 生视频</strong>调用的 Coze 工作流接口。在线客服仍使用独立服务，与此无关。
    </p>

    <el-alert
      v-if="form.has_coze_token"
      type="success"
      :closable="false"
      show-icon
      title="已在服务器环境变量中检测到 COZE_API_TOKEN"
      style="margin-bottom: 16px; max-width: 800px"
    />
    <el-alert
      v-else
      type="warning"
      :closable="false"
      show-icon
      title="未检测到 COZE_API_TOKEN：请在服务器 backend/.env 中配置后重启 PM2，否则只能返回演示文案。"
      style="margin-bottom: 16px; max-width: 800px"
    />

    <div class="admin-card" style="max-width: 820px">
      <h3>请求地址</h3>
      <p class="hint">实际请求 URL =「API 根地址」+「工作流路径」。国内一般为 api.coze.cn，海外可能为 api.coze.com。</p>
      <el-form label-width="150px" class="coze-form">
        <el-form-item label="API 根地址">
          <el-input
            v-model="form.coze_api_base"
            placeholder="https://api.coze.cn"
            clearable
          />
          <div class="form-tip">留空则使用环境变量 COZE_API_BASE 或默认 https://api.coze.cn</div>
        </el-form-item>
        <el-form-item label="工作流路径">
          <el-input
            v-model="form.coze_workflow_path"
            placeholder="/v1/workflow/run"
            clearable
          />
          <div class="form-tip">Coze OpenAPI 工作流运行路径，默认 /v1/workflow/run（按官方文档调整）</div>
        </el-form-item>
      </el-form>
    </div>

    <div class="admin-card" style="max-width: 820px; margin-top: 16px">
      <h3>工作流 ID</h3>
      <p class="hint">在 Coze 控制台复制发布后的工作流 ID，分别对应 AI 应用中的「图片生成」「视频生成」。</p>
      <el-form label-width="150px" class="coze-form">
        <el-form-item label="图片工作流 ID">
          <el-input v-model="form.image_workflow_id" placeholder="例如 744xxxxxxxx" clearable />
        </el-form-item>
        <el-form-item label="视频工作流 ID">
          <el-input v-model="form.video_workflow_id" placeholder="例如 744xxxxxxxx" clearable />
        </el-form-item>
      </el-form>
    </div>

    <div class="admin-card" style="max-width: 820px; margin-top: 16px">
      <h3>入参键名（与画布变量一致）</h3>
      <p class="hint">
        请求体中为 <code>parameters: { [键名]: 用户输入内容 }</code>。若画布中变量名不是 input，请在此填写；图片/视频可单独覆盖。
      </p>
      <el-form label-width="150px" class="coze-form">
        <el-form-item label="默认键名">
          <el-input v-model="form.param_key" placeholder="input" clearable />
        </el-form-item>
        <el-form-item label="图片（可选）">
          <el-input v-model="form.param_key_image" placeholder="留空则使用默认键名" clearable />
        </el-form-item>
        <el-form-item label="视频（可选）">
          <el-input v-model="form.param_key_video" placeholder="留空则使用默认键名" clearable />
        </el-form-item>
      </el-form>
    </div>

    <div style="margin-top: 20px; max-width: 820px">
      <el-button type="primary" :loading="saving" @click="save">保存配置</el-button>
      <el-button @click="load">重新加载</el-button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { ElMessage } from "element-plus";
import { apiAdminGetCozeWorkflows, apiAdminPutCozeWorkflows } from "../api";

const saving = ref(false);
const form = ref({
  coze_api_base: "",
  coze_workflow_path: "/v1/workflow/run",
  image_workflow_id: "",
  video_workflow_id: "",
  param_key: "input",
  param_key_image: "",
  param_key_video: "",
  env_coze_api_base: "",
  has_coze_token: false
});

const load = async () => {
  try {
    const res = await apiAdminGetCozeWorkflows();
    form.value = { ...form.value, ...res.data };
    if (!form.value.coze_workflow_path) {
      form.value.coze_workflow_path = "/v1/workflow/run";
    }
  } catch {
    ElMessage.error("加载配置失败");
  }
};

const save = async () => {
  saving.value = true;
  try {
    await apiAdminPutCozeWorkflows({
      coze_api_base: form.value.coze_api_base,
      coze_workflow_path: form.value.coze_workflow_path,
      image_workflow_id: form.value.image_workflow_id,
      video_workflow_id: form.value.video_workflow_id,
      param_key: form.value.param_key,
      param_key_image: form.value.param_key_image,
      param_key_video: form.value.param_key_video
    });
    ElMessage.success("已保存");
    await load();
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "保存失败");
  } finally {
    saving.value = false;
  }
};

onMounted(load);
</script>

<style scoped>
.admin-ai-coze .hint {
  font-size: 13px;
  color: #9dadde;
  margin: 0 0 14px;
  line-height: 1.5;
}
.admin-ai-coze .hint code {
  color: #93c5fd;
  font-size: 12px;
}
.admin-ai-coze h3 {
  margin: 0 0 8px;
  font-size: 16px;
  color: #e8edff;
}
.form-tip {
  font-size: 12px;
  color: #64748b;
  margin-top: 6px;
}
.coze-form :deep(.el-form-item) {
  margin-bottom: 18px;
}
</style>
