<template>
  <div class="page-wrapper">
    <div class="page-card">
      <h2>后台管理登录</h2>
      <p class="page-subtitle">仅管理员可登录后台。</p>
      <el-form :model="form" :rules="rules" ref="formRef" label-width="90px">
        <el-form-item label="账号/邮箱" prop="identifier">
          <el-input v-model="form.identifier" placeholder="请输入管理员账号或邮箱" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input v-model="form.password" type="password" show-password />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="loading" @click="submit" style="width: 100%">
            登录后台
          </el-button>
        </el-form-item>
      </el-form>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { apiAdminLogin } from "../api";

const router = useRouter();
const formRef = ref();
const loading = ref(false);
const form = ref({ identifier: "", password: "" });
const rules = {
  identifier: [{ required: true, message: "请输入账号或邮箱", trigger: "blur" }],
  password: [{ required: true, message: "请输入密码", trigger: "blur" }]
};

const submit = () => {
  formRef.value.validate(async (ok) => {
    if (!ok) return;
    loading.value = true;
    try {
      const res = await apiAdminLogin(form.value);
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      window.dispatchEvent(new Event("auth-updated"));
      ElMessage.success("后台登录成功");
      router.push("/admin/dashboard");
    } catch (e) {
      ElMessage.error(e.response?.data?.message || "后台登录失败");
    } finally {
      loading.value = false;
    }
  });
};
</script>

