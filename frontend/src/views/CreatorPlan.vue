<template>
  <div class="creator-plan">
    <el-alert
      type="success"
      :closable="false"
      show-icon
      style="margin-bottom: 14px"
      :title="`创作收益账户（分贝）：${wallet}`"
      description="他人使用你的应用时，按单次定价扣除对方「充值分贝」；约 95% 计入你的创作收益（5% 为平台服务费）。充值分贝不可提现；创作收益可申请提现，审核通过后从本账户扣除。你使用自己的应用不消耗分贝。"
    />

    <div class="panel-card" style="margin-bottom: 16px">
      <h3 style="margin-bottom: 12px; color: #e8edff">创作收益提现</h3>
      <p style="color: #9dadde; font-size: 13px; margin-bottom: 10px">
        仅可提取上表「创作收益」中的分贝，与账户充值分贝无关。提交后由管理员审核，通过后从创作收益中扣除。
      </p>
      <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center">
        <el-input-number v-model="withdrawAmount" :min="1" :max="Math.max(1, wallet)" :disabled="wallet < 1" />
        <el-button type="primary" :loading="withdrawLoading" :disabled="wallet < 1 || withdrawAmount < 1" @click="submitWithdraw">
          提交提取申请
        </el-button>
      </div>
      <el-table v-if="withdrawals.length" :data="withdrawals" size="small" style="width: 100%; margin-top: 14px">
        <el-table-column prop="created_at" label="申请时间" width="170" />
        <el-table-column prop="amount" label="分贝" width="90" />
        <el-table-column prop="status" label="状态" width="90" />
        <el-table-column prop="reviewed_at" label="审核时间" width="170" />
        <el-table-column prop="admin_note" label="备注" min-width="120" show-overflow-tooltip />
      </el-table>
    </div>

    <div class="panel-card" style="margin-bottom: 16px">
      <div class="publish-head">
        <h3 style="color: #e8edff">发布内容</h3>
        <div class="publish-tabs">
          <button
            type="button"
            class="publish-tab-btn"
            :class="{ active: publishMode === 'app' }"
            @click="publishMode = 'app'"
          >
            提交应用
          </button>
          <button
            type="button"
            class="publish-tab-btn"
            :class="{ active: publishMode === 'prompt' }"
            @click="publishMode = 'prompt'"
          >
            提交提示词
          </button>
        </div>
      </div>

      <el-form v-if="publishMode === 'app'" :model="form" label-width="120px" @submit.prevent>
        <el-form-item label="应用标题">
          <el-input v-model="form.title" placeholder="给你的应用起个名字" />
        </el-form-item>
        <el-form-item label="应用说明">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="简要说明用途" />
        </el-form-item>
        <el-form-item label="单次消耗分贝">
          <el-input-number v-model="form.credits_per_use" :min="1" :max="10000" />
          <span style="margin-left: 8px; color: #9dadde; font-size: 12px">他人每次使用消耗的充值分贝</span>
        </el-form-item>
        <el-form-item label="生成类型">
          <el-select v-model="form.ai_type" style="width: 200px">
            <el-option label="文本" value="text" />
            <el-option label="图片" value="image" />
            <el-option label="视频" value="video" />
            <el-option label="链接" value="link" />
          </el-select>
        </el-form-item>
        <el-form-item label="应用分类">
          <el-select v-model="form.category" style="width: 220px">
            <el-option v-for="c in APP_CATEGORIES" :key="c.key" :label="c.label" :value="c.key" />
          </el-select>
        </el-form-item>
        <el-form-item label="封面图">
          <el-upload :show-file-list="false" :http-request="uploadCover" accept="image/*">
            <el-button size="small">上传封面</el-button>
          </el-upload>
          <img
            v-if="form.cover_url"
            :src="absUrl(form.cover_url)"
            alt=""
            style="margin-top: 8px; width: 160px; height: 90px; object-fit: cover; border-radius: 8px"
          />
        </el-form-item>
        <el-form-item label="VIP 展示">
          <el-switch v-model="form.is_vip" />
          <span style="margin-left: 8px; color: #9dadde; font-size: 12px">在社区卡片左上角显示 VIP 角标</span>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="saving" @click="createApp">发布应用</el-button>
        </el-form-item>
      </el-form>

      <el-form v-else :model="promptForm" label-width="120px" @submit.prevent>
        <el-form-item label="提示词标题">
          <el-input v-model="promptForm.title" placeholder="例如：电商主图提示词模板" />
        </el-form-item>
        <el-form-item label="提示词分类">
          <el-select v-model="promptForm.category" style="width: 220px">
            <el-option v-for="c in APP_CATEGORIES" :key="c.key" :label="c.label" :value="c.key" />
          </el-select>
        </el-form-item>
        <el-form-item label="提示词内容">
          <el-input
            v-model="promptForm.prompt_text"
            type="textarea"
            :rows="5"
            placeholder="输入你要投稿到社区提示词库的内容"
          />
        </el-form-item>
        <el-form-item label="封面图">
          <el-upload :show-file-list="false" :http-request="uploadPromptCover" accept="image/*">
            <el-button size="small">上传封面</el-button>
          </el-upload>
          <img
            v-if="promptForm.cover_url"
            :src="absUrl(promptForm.cover_url)"
            alt=""
            style="margin-top: 8px; width: 160px; height: 90px; object-fit: cover; border-radius: 8px"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="publishingPrompt" @click="submitPrompt">提交提示词</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="panel-card" style="margin-bottom: 16px">
      <h3 style="margin-bottom: 12px; color: #e8edff">我的应用</h3>
      <el-table v-if="myApps.length" :data="myApps" size="small" style="width: 100%">
        <el-table-column prop="title" label="标题" min-width="120" />
        <el-table-column prop="credits_per_use" label="单次分贝" width="100" />
        <el-table-column prop="ai_type" label="类型" width="80" />
        <el-table-column label="分类" width="88">
          <template #default="{ row }">
            {{ catLabel(row.category) }}
          </template>
        </el-table-column>
        <el-table-column label="上架" width="80">
          <template #default="{ row }">
            {{ row.is_active ? "是" : "否" }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button size="small" @click="openEdit(row)">编辑</el-button>
            <el-button size="small" type="danger" @click="removeApp(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <p v-else style="color: #888">暂无已发布的应用。</p>
    </div>

    <div class="panel-card">
      <h3 style="margin-bottom: 12px; color: #e8edff">收益明细（他人使用）</h3>
      <el-table v-if="earnings.length" :data="earnings" size="small" style="width: 100%">
        <el-table-column prop="created_at" label="时间" width="170" />
        <el-table-column prop="app_title" label="应用" min-width="120" />
        <el-table-column prop="consumer_name" label="使用者" width="100" />
        <el-table-column prop="credits_total" label="对方支付(分贝)" width="120" />
        <el-table-column prop="platform_fee" label="平台费" width="80" />
        <el-table-column prop="creator_net" label="你获得" width="90">
          <template #default="{ row }">
            <span style="color: #34d399; font-weight: 600">{{ row.creator_net }}</span>
          </template>
        </el-table-column>
      </el-table>
      <p v-else style="color: #888">暂无他人使用记录。</p>
    </div>

    <el-dialog v-model="editVisible" title="编辑应用" width="480px" destroy-on-close>
      <el-form v-if="editForm" label-width="110px">
        <el-form-item label="标题">
          <el-input v-model="editForm.title" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="editForm.description" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="单次分贝">
          <el-input-number v-model="editForm.credits_per_use" :min="1" :max="10000" />
        </el-form-item>
        <el-form-item label="生成类型">
          <el-select v-model="editForm.ai_type">
            <el-option label="文本" value="text" />
            <el-option label="图片" value="image" />
            <el-option label="视频" value="video" />
            <el-option label="链接" value="link" />
          </el-select>
        </el-form-item>
        <el-form-item label="应用分类">
          <el-select v-model="editForm.category" style="width: 100%">
            <el-option v-for="c in APP_CATEGORIES" :key="c.key" :label="c.label" :value="c.key" />
          </el-select>
        </el-form-item>
        <el-form-item label="封面">
          <el-upload :show-file-list="false" :http-request="uploadEditCover" accept="image/*">
            <el-button size="small">更换封面</el-button>
          </el-upload>
          <img
            v-if="editForm.cover_url"
            :src="absUrl(editForm.cover_url)"
            alt=""
            style="margin-top: 8px; width: 160px; height: 90px; object-fit: cover; border-radius: 8px"
          />
        </el-form-item>
        <el-form-item label="VIP">
          <el-switch v-model="editForm.is_vip" />
        </el-form-item>
        <el-form-item label="上架">
          <el-switch v-model="editForm.is_active" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="editLoading" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { ElMessageBox } from "element-plus";
import {
  apiGetMyCommunityApps,
  apiCreateCommunityApp,
  apiCreateCommunityPrompt,
  apiUpdateCommunityApp,
  apiDeleteCommunityApp,
  apiGetCreatorEarnings,
  apiCreatorWithdraw,
  apiGetCreatorWithdrawals,
  apiUploadCommunityCover
} from "../api";
import { ElMessage } from "element-plus";
import { APP_CATEGORIES, categoryLabel } from "../constants/appCategories";

const emit = defineEmits(["refresh"]);

const wallet = ref(0);
const myApps = ref([]);
const earnings = ref([]);
const withdrawals = ref([]);
const withdrawAmount = ref(1);
const withdrawLoading = ref(false);
const saving = ref(false);
const publishingPrompt = ref(false);
const publishMode = ref("app");
const form = ref({
  title: "",
  description: "",
  credits_per_use: 1,
  ai_type: "text",
  category: "copy",
  cover_url: "",
  is_vip: false
});
const promptForm = ref({
  title: "",
  prompt_text: "",
  category: "prompt",
  cover_url: ""
});

const absUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${import.meta.env.VITE_UPLOAD_BASE || ""}${url}`;
};

const catLabel = (c) => categoryLabel(c);

const uploadCover = async (options) => {
  const file = options.file;
  if (!file.type.startsWith("image/")) return ElMessage.error("仅支持图片");
  if (file.size > 5 * 1024 * 1024) return ElMessage.error("不超过 5MB");
  try {
    const res = await apiUploadCommunityCover(file);
    form.value.cover_url = res.data.url;
    ElMessage.success("封面上传成功");
  } catch {
    ElMessage.error("上传失败");
  }
};

const uploadEditCover = async (options) => {
  const file = options.file;
  if (!file.type.startsWith("image/")) return ElMessage.error("仅支持图片");
  if (file.size > 5 * 1024 * 1024) return ElMessage.error("不超过 5MB");
  try {
    const res = await apiUploadCommunityCover(file);
    if (editForm.value) editForm.value.cover_url = res.data.url;
    ElMessage.success("封面上传成功");
  } catch {
    ElMessage.error("上传失败");
  }
};

const uploadPromptCover = async (options) => {
  const file = options.file;
  if (!file.type.startsWith("image/")) return ElMessage.error("仅支持图片");
  if (file.size > 5 * 1024 * 1024) return ElMessage.error("不超过 5MB");
  try {
    const res = await apiUploadCommunityCover(file);
    promptForm.value.cover_url = res.data.url;
    ElMessage.success("封面上传成功");
  } catch {
    ElMessage.error("上传失败");
  }
};

const editVisible = ref(false);
const editLoading = ref(false);
const editForm = ref(null);

const loadAll = async () => {
  const [rMine, rEarn, rWd] = await Promise.allSettled([
    apiGetMyCommunityApps(),
    apiGetCreatorEarnings(),
    apiGetCreatorWithdrawals()
  ]);

  if (rMine.status === "rejected") {
    ElMessage.error(
      rMine.reason?.response?.data?.message || "加载我的应用失败，请检查登录状态或稍后重试"
    );
    return;
  }
  if (rEarn.status === "rejected") {
    ElMessage.error(
      rEarn.reason?.response?.data?.message || "加载创作收益失败，请稍后重试"
    );
    return;
  }

  myApps.value = rMine.value.data.apps || [];
  earnings.value = rEarn.value.data.earnings || [];
  wallet.value = rEarn.value.data.creator_wallet ?? 0;

  if (rWd.status === "fulfilled") {
    withdrawals.value = rWd.value.data.withdrawals || [];
  } else {
    withdrawals.value = [];
    const msg = rWd.reason?.response?.data?.message;
    if (msg) console.warn("提现记录加载失败:", msg);
  }

  if (withdrawAmount.value > wallet.value) withdrawAmount.value = Math.max(1, wallet.value);
};

const submitWithdraw = async () => {
  const n = Number(withdrawAmount.value);
  if (!Number.isInteger(n) || n < 1) {
    ElMessage.error("请输入有效整数分贝");
    return;
  }
  if (n > wallet.value) {
    ElMessage.error("超过创作收益余额");
    return;
  }
  withdrawLoading.value = true;
  try {
    await apiCreatorWithdraw(n);
    ElMessage.success("已提交，请等待审核");
    await loadAll();
    emit("refresh");
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "提交失败");
  } finally {
    withdrawLoading.value = false;
  }
};

const createApp = async () => {
  if (!form.value.title?.trim()) {
    ElMessage.error("请填写标题");
    return;
  }
  saving.value = true;
  try {
    await apiCreateCommunityApp({
      title: form.value.title.trim(),
      description: form.value.description || "",
      credits_per_use: form.value.credits_per_use,
      ai_type: form.value.ai_type,
      category: form.value.category,
      cover_url: form.value.cover_url || "",
      is_vip: form.value.is_vip
    });
    ElMessage.success("发布成功");
    form.value = {
      title: "",
      description: "",
      credits_per_use: 1,
      ai_type: "text",
      category: "copy",
      cover_url: "",
      is_vip: false
    };
    await loadAll();
    emit("refresh");
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "发布失败");
  } finally {
    saving.value = false;
  }
};

const submitPrompt = async () => {
  if (!promptForm.value.title?.trim()) {
    ElMessage.error("请填写标题");
    return;
  }
  if (!promptForm.value.prompt_text?.trim()) {
    ElMessage.error("请填写提示词内容");
    return;
  }
  publishingPrompt.value = true;
  try {
    await apiCreateCommunityPrompt({
      title: promptForm.value.title.trim(),
      prompt_text: promptForm.value.prompt_text.trim(),
      category: promptForm.value.category,
      cover_url: promptForm.value.cover_url || ""
    });
    ElMessage.success("投稿成功，已进入社区提示词库");
    promptForm.value = {
      title: "",
      prompt_text: "",
      category: "prompt",
      cover_url: ""
    };
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "投稿失败");
  } finally {
    publishingPrompt.value = false;
  }
};

const openEdit = (row) => {
  editForm.value = {
    id: row.id,
    title: row.title,
    description: row.description || "",
    credits_per_use: row.credits_per_use,
    ai_type: row.ai_type || "text",
    category: row.category || "copy",
    cover_url: row.cover_url || "",
    is_vip: !!row.is_vip,
    is_active: !!row.is_active
  };
  editVisible.value = true;
};

const saveEdit = async () => {
  if (!editForm.value?.title?.trim()) {
    ElMessage.error("标题不能为空");
    return;
  }
  editLoading.value = true;
  try {
    await apiUpdateCommunityApp(editForm.value.id, {
      title: editForm.value.title.trim(),
      description: editForm.value.description,
      credits_per_use: editForm.value.credits_per_use,
      ai_type: editForm.value.ai_type,
      category: editForm.value.category,
      cover_url: editForm.value.cover_url || "",
      is_vip: editForm.value.is_vip,
      is_active: editForm.value.is_active
    });
    ElMessage.success("已保存");
    editVisible.value = false;
    await loadAll();
    emit("refresh");
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "保存失败");
  } finally {
    editLoading.value = false;
  }
};

const removeApp = async (row) => {
  try {
    await ElMessageBox.confirm("确定删除该应用？", "提示", { type: "warning" });
    await apiDeleteCommunityApp(row.id);
    ElMessage.success("已删除");
    await loadAll();
    emit("refresh");
  } catch (e) {
    if (e !== "cancel") ElMessage.error(e.response?.data?.message || "删除失败");
  }
};

onMounted(loadAll);
</script>

<style scoped>
.creator-plan {
  width: 100%;
}

.publish-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.publish-tabs {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px;
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.72);
  border: 1px solid rgba(71, 85, 105, 0.55);
}

.publish-tab-btn {
  border: 0;
  min-width: 96px;
  height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  background: transparent;
  color: #9fb0d6;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.publish-tab-btn:hover {
  color: #e2e8f0;
}

.publish-tab-btn.active {
  color: #fff;
  background: linear-gradient(135deg, #ec4899, #8b5cf6);
  box-shadow: 0 4px 14px rgba(168, 85, 247, 0.32);
}
</style>
