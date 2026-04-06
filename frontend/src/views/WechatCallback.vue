<template>
  <div class="page-wrapper">
    <div class="page-card" style="text-align: center">
      <h2>微信登录</h2>
      <p class="page-subtitle" v-if="loading">正在验证微信授权，请稍候…</p>
      <p class="page-subtitle" v-else-if="error" style="color: #f87171">{{ error }}</p>
      <p class="page-subtitle" v-else>登录成功，即将跳转…</p>
      <el-button v-if="error" type="primary" @click="$router.push('/login')" style="margin-top: 16px">返回登录</el-button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import { apiWechatWebLogin, apiGetCurrentUser } from "../api";

const router = useRouter();
const route = useRoute();
const loading = ref(true);
const error = ref("");

onMounted(async () => {
  const code = route.query.code;
  if (!code) {
    error.value = "缺少授权参数";
    loading.value = false;
    return;
  }
  try {
    const res = await apiWechatWebLogin(code);
    localStorage.setItem("token", res.data.token);
    const meRes = await apiGetCurrentUser();
    localStorage.setItem("user", JSON.stringify(meRes.data.user));
    window.dispatchEvent(new Event("auth-updated"));
    loading.value = false;
    setTimeout(() => router.push("/profile"), 500);
  } catch (e) {
    error.value = e.response?.data?.message || "微信登录失败，请重试";
    loading.value = false;
  }
});
</script>
