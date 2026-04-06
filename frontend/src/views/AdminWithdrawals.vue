<template>
  <div class="admin-panel">
    <h2>创作收益提取审核</h2>
    <p class="page-subtitle">用户仅可提取创作者收益分贝；通过后从对方「创作收益」余额扣除。充值分贝不可提现。</p>
    <el-radio-group v-model="filterStatus" style="margin-bottom: 12px" @change="load">
      <el-radio-button label="pending">待审核</el-radio-button>
      <el-radio-button label="approved">已通过</el-radio-button>
      <el-radio-button label="rejected">已拒绝</el-radio-button>
      <el-radio-button label="all">全部</el-radio-button>
    </el-radio-group>
    <el-table v-loading="loading" :data="rows" size="small" style="width: 100%">
      <el-table-column prop="id" label="单号" width="80" />
      <el-table-column prop="user_code" label="用户ID" width="120" />
      <el-table-column prop="username" label="用户名" width="120" />
      <el-table-column prop="amount" label="申请分贝" width="100" />
      <el-table-column prop="creator_wallet" label="当前收益余额" width="120" />
      <el-table-column prop="status" label="状态" width="90" />
      <el-table-column prop="created_at" label="申请时间" min-width="160" />
      <el-table-column prop="reviewed_at" label="审核时间" min-width="160" />
      <el-table-column prop="admin_note" label="备注" min-width="120" show-overflow-tooltip />
      <el-table-column v-if="filterStatus === 'pending'" label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button size="small" type="success" @click="openApprove(row)">通过</el-button>
          <el-button size="small" type="danger" @click="openReject(row)">拒绝</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dlgVisible" :title="dlgTitle" width="440px" destroy-on-close @closed="note = ''">
      <el-input v-model="note" type="textarea" :rows="3" placeholder="备注（可选）" />
      <template #footer>
        <el-button @click="dlgVisible = false">取消</el-button>
        <el-button type="primary" :loading="dlgLoading" @click="confirmDlg">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from "vue";
import { ElMessage } from "element-plus";
import {
  apiAdminGetWithdrawals,
  apiAdminApproveWithdrawal,
  apiAdminRejectWithdrawal
} from "../api";

const loading = ref(false);
const rows = ref([]);
const filterStatus = ref("pending");
const dlgVisible = ref(false);
const dlgLoading = ref(false);
const note = ref("");
const dlgMode = ref("approve");
const currentId = ref(null);

const dlgTitle = computed(() => (dlgMode.value === "approve" ? "通过提取申请" : "拒绝提取申请"));

const load = async () => {
  loading.value = true;
  try {
    const status = filterStatus.value === "all" ? "all" : filterStatus.value;
    const res = await apiAdminGetWithdrawals({ status });
    rows.value = res.data.withdrawals || [];
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "加载失败");
  } finally {
    loading.value = false;
  }
};

const openApprove = (row) => {
  dlgMode.value = "approve";
  currentId.value = row.id;
  note.value = "";
  dlgVisible.value = true;
};

const openReject = (row) => {
  dlgMode.value = "reject";
  currentId.value = row.id;
  note.value = "";
  dlgVisible.value = true;
};

const confirmDlg = async () => {
  if (!currentId.value) return;
  dlgLoading.value = true;
  try {
    if (dlgMode.value === "approve") {
      await apiAdminApproveWithdrawal(currentId.value, note.value);
      ElMessage.success("已通过并扣除用户创作收益");
    } else {
      await apiAdminRejectWithdrawal(currentId.value, note.value);
      ElMessage.success("已拒绝");
    }
    dlgVisible.value = false;
    await load();
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "操作失败");
  } finally {
    dlgLoading.value = false;
  }
};

onMounted(load);
</script>
