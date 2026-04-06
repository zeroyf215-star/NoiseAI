<template>
  <div class="admin-panel">
    <h2>已注册用户列表</h2>
    <p class="page-subtitle">后台查看所有注册用户信息。</p>
    <el-input v-model="keyword" placeholder="按用户名/邮箱搜索" style="max-width:280px;margin-bottom:12px" />
    <el-table :data="filteredUsers" size="small" style="width:100%">
      <el-table-column prop="id" label="主键" width="70" />
      <el-table-column prop="user_code" label="用户ID" width="130" />
      <el-table-column prop="username" label="用户名" width="120" />
      <el-table-column prop="email" label="邮箱" min-width="180" />
      <el-table-column prop="phone" label="手机号" width="140" />
      <el-table-column label="角色" width="130">
        <template #default="{ row }">
          <el-select
            :model-value="row.role"
            size="small"
            style="width:100px"
            @change="(val) => changeRole(row, val)"
          >
            <el-option label="user" value="user" />
            <el-option label="admin" value="admin" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <span :style="{ color: row.is_disabled ? '#f87171' : '#34d399' }">
            {{ row.is_disabled ? "禁用" : "正常" }}
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="decibel_balance" label="分贝余额" width="100" />
      <el-table-column prop="created_at" label="注册时间" min-width="160" />
      <el-table-column label="操作" width="210">
        <template #default="{ row }">
          <el-button size="small" @click="resetCredits(row)">重置额度</el-button>
          <el-button
            size="small"
            :type="row.is_disabled ? 'success' : 'danger'"
            @click="toggleDisabled(row)"
          >
            {{ row.is_disabled ? "启用" : "禁用" }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from "vue";
import { ElMessage } from "element-plus";
import {
  apiGetAdminUsers,
  apiAdminUpdateUserRole,
  apiAdminUpdateUserCredits,
  apiAdminUpdateUserStatus
} from "../api";

const users = ref([]);
const keyword = ref("");
const filteredUsers = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  if (!k) return users.value;
  return users.value.filter(
    (u) =>
      String(u.username || "").toLowerCase().includes(k) ||
      String(u.email || "").toLowerCase().includes(k)
  );
});

const loadUsers = async () => {
  const res = await apiGetAdminUsers();
  users.value = res.data.users || [];
};

const changeRole = async (row, role) => {
  try {
    await apiAdminUpdateUserRole(row.id, role);
    ElMessage.success("角色更新成功");
    await loadUsers();
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "角色更新失败");
  }
};

const resetCredits = async (row) => {
  try {
    await apiAdminUpdateUserCredits(row.id, 0);
    ElMessage.success("分贝余额已重置为 0");
    await loadUsers();
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "额度重置失败");
  }
};

const toggleDisabled = async (row) => {
  try {
    await apiAdminUpdateUserStatus(row.id, row.is_disabled ? 0 : 1);
    ElMessage.success(row.is_disabled ? "账号已启用" : "账号已禁用");
    await loadUsers();
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "状态更新失败");
  }
};

onMounted(async () => {
  try {
    await loadUsers();
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "获取用户列表失败");
  }
});
</script>


