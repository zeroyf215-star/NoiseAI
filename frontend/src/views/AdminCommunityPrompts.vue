<template>
  <div class="admin-panel">
    <h2>社区提示词管理</h2>
    <p class="page-subtitle">审核、下架违规内容，或按热度查看；删除为永久移除。</p>

    <div class="admin-filters">
      <el-input
        v-model="q"
        placeholder="搜索标题 / 内容 / 作者"
        clearable
        style="max-width: 260px"
        @keyup.enter="search"
      />
      <el-select v-model="status" style="width: 120px" @change="filterChange">
        <el-option label="全部状态" value="all" />
        <el-option label="上架中" value="active" />
        <el-option label="已下架" value="inactive" />
      </el-select>
      <el-select v-model="category" style="width: 130px" @change="filterChange">
        <el-option label="全部分类" value="all" />
        <el-option v-for="c in APP_CATEGORIES" :key="c.key" :label="c.label" :value="c.key" />
      </el-select>
      <el-select v-model="sort" style="width: 140px" @change="filterChange">
        <el-option label="按热度" value="heat" />
        <el-option label="按时间" value="created" />
      </el-select>
      <el-button type="primary" @click="search">查询</el-button>
    </div>

    <el-table v-loading="loading" :data="prompts" size="small" style="width: 100%">
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="title" label="标题" min-width="140" show-overflow-tooltip />
      <el-table-column label="分类" width="88">
        <template #default="{ row }">{{ categoryLabel(row.category) }}</template>
      </el-table-column>
      <el-table-column prop="publisher_name" label="作者" width="100" />
      <el-table-column label="热度" width="72">
        <template #default="{ row }">{{ row.heat ?? calcHeat(row) }}</template>
      </el-table-column>
      <el-table-column prop="usage_count" label="使用" width="72" />
      <el-table-column prop="like_count" label="点赞" width="72" />
      <el-table-column label="状态" width="88">
        <template #default="{ row }">
          <el-tag :type="row.is_active ? 'success' : 'info'" size="small">
            {{ row.is_active ? "上架" : "下架" }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="created_at" label="提交时间" width="170" />
      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openDetail(row)">全文</el-button>
          <el-button
            size="small"
            :type="row.is_active ? 'warning' : 'success'"
            @click="toggleActive(row)"
          >
            {{ row.is_active ? "下架" : "上架" }}
          </el-button>
          <el-button size="small" type="danger" @click="removeRow(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="admin-pagination">
      <el-pagination
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        @current-change="onPageChange"
      />
    </div>

    <el-dialog v-model="detailVisible" title="提示词全文" width="560px" destroy-on-close>
      <p v-if="current" class="detail-meta">
        #{{ current.id }} · @{{ current.publisher_name }} · {{ categoryLabel(current.category) }}
      </p>
      <pre v-if="current" class="detail-body">{{ current.prompt_text }}</pre>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  apiAdminGetCommunityPrompts,
  apiAdminPatchCommunityPrompt,
  apiAdminDeleteCommunityPrompt
} from "../api";
import { APP_CATEGORIES, categoryLabel } from "../constants/appCategories";

const loading = ref(false);
const prompts = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const q = ref("");
const status = ref("all");
const category = ref("all");
const sort = ref("heat");

const detailVisible = ref(false);
const current = ref(null);

const calcHeat = (row) => Number(row.usage_count || 0) + Number(row.like_count || 0) * 2;

async function reload() {
  loading.value = true;
  try {
    const res = await apiAdminGetCommunityPrompts({
      q: q.value.trim(),
      status: status.value,
      category: category.value,
      sort: sort.value,
      page: page.value,
      page_size: pageSize.value
    });
    prompts.value = res.data.prompts || [];
    total.value = Number(res.data.total || 0);
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "加载失败");
    prompts.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function filterChange() {
  page.value = 1;
  reload();
}

function search() {
  page.value = 1;
  reload();
}

function onPageChange() {
  reload();
}

function openDetail(row) {
  current.value = row;
  detailVisible.value = true;
}

async function toggleActive(row) {
  const next = !Number(row.is_active);
  try {
    await apiAdminPatchCommunityPrompt(row.id, { is_active: next ? 1 : 0 });
    row.is_active = next ? 1 : 0;
    ElMessage.success(next ? "已上架" : "已下架");
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "操作失败");
  }
}

async function removeRow(row) {
  try {
    await ElMessageBox.confirm(`确定永久删除「${row.title}」？此操作不可恢复。`, "确认删除", {
      type: "warning"
    });
    await apiAdminDeleteCommunityPrompt(row.id);
    ElMessage.success("已删除");
    await reload();
  } catch (e) {
    if (e !== "cancel") {
      ElMessage.error(e.response?.data?.message || "删除失败");
    }
  }
}

onMounted(reload);
</script>

<style scoped>
.admin-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 14px;
}
.admin-pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
.detail-meta {
  font-size: 13px;
  color: #94a3b8;
  margin: 0 0 10px;
}
.detail-body {
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13px;
  line-height: 1.6;
  color: #e2e8f0;
  background: rgba(0, 0, 0, 0.35);
  padding: 12px;
  border-radius: 8px;
  max-height: 360px;
  overflow-y: auto;
}
</style>
