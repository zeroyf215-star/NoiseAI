<template>
  <div class="page-wrapper">
    <div class="page-card">
      <h2>登录Noise AI平台</h2>
      <p class="page-subtitle">
        使用账号或邮箱登录，开启你的 AI 创造之旅。
      </p>
      <el-form :model="form" :rules="rules" ref="formRef" label-width="110px">
        <el-form-item label="账号/邮箱" prop="identifier">
          <el-input v-model="form.identifier" placeholder="请输入用户名或邮箱" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            show-password
          />
        </el-form-item>
        <el-form-item>
          <el-button
            type="primary"
            :loading="loading"
            @click="onSubmit"
            style="width: 100%"
          >
            登录
          </el-button>
        </el-form-item>
        <el-form-item>
          <el-alert
            v-if="error"
            type="error"
            :closable="false"
            :description="error"
            show-icon
          />
        </el-form-item>
        <el-form-item>
          <div style="width: 100%; display: flex; justify-content: space-between; align-items: center; color: #888">
            <RouterLink to="/forgot-password" style="color: #00eaff">找回密码</RouterLink>
            <span>
              还没有账号？
              <RouterLink to="/register" style="color: #00eaff">立即注册</RouterLink>
            </span>
          </div>
        </el-form-item>
        <el-form-item>
          <div class="wechat-login-divider"><span class="divider-line"></span><span class="divider-text">或</span><span class="divider-line"></span></div>
        </el-form-item>
        <el-form-item>
          <button class="wechat-login-btn" @click="wechatLogin" :disabled="wxLoading">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="#fff" style="margin-right:8px"><path d="M8.691 2.188C3.891 2.188 0 5.476 0 9.534c0 2.22 1.174 4.223 3.014 5.618l-.752 2.26 2.626-1.346c.876.252 1.82.398 2.803.398.348 0 .69-.022 1.029-.058a5.7 5.7 0 0 1-.233-1.606c0-3.597 3.423-6.512 7.642-6.512.345 0 .684.025 1.017.065C16.457 4.857 12.9 2.188 8.691 2.188zm-2.6 4.408c.552 0 1 .448 1 1s-.448 1-1 1-1-.448-1-1 .448-1 1-1zm5.2 0c.553 0 1 .448 1 1s-.447 1-1 1c-.552 0-1-.448-1-1s.448-1 1-1zm5.038 4.044c-3.635 0-6.586 2.526-6.586 5.64s2.951 5.64 6.586 5.64c.779 0 1.525-.128 2.222-.357l2.08 1.068-.596-1.79c1.453-1.138 2.38-2.776 2.38-4.561 0-3.114-2.952-5.64-6.586-5.64zm-2.322 3.14c.414 0 .75.336.75.75s-.336.75-.75.75-.75-.336-.75-.75.336-.75.75-.75zm4.644 0c.415 0 .75.336.75.75s-.335.75-.75.75-.75-.336-.75-.75.335-.75.75-.75z"/></svg>
            {{ wxLoading ? '跳转中...' : '微信登录' }}
          </button>
        </el-form-item>
      </el-form>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { useRouter, useRoute } from "vue-router";
import { apiLogin, apiGetCurrentUser, apiGetWechatLoginUrl } from "../api";

const router = useRouter();
const route = useRoute();

const formRef = ref();
const loading = ref(false);
const error = ref("");
const wxLoading = ref(false);

const wechatLogin = async () => {
  wxLoading.value = true;
  try {
    const res = await apiGetWechatLoginUrl();
    window.location.href = res.data.url;
  } catch {
    wxLoading.value = false;
    error.value = "微信登录暂不可用，请使用账号密码登录";
  }
};

const form = ref({
  identifier: "",
  password: ""
});

const rules = {
  identifier: [{ required: true, message: "请输入账号或邮箱", trigger: "blur" }],
  password: [{ required: true, message: "请输入密码", trigger: "blur" }]
};

const onSubmit = () => {
  error.value = "";
  formRef.value.validate(async (valid) => {
    if (!valid) return;
    loading.value = true;
    try {
      const res = await apiLogin(form.value);
      const token = res.data.token;
      localStorage.setItem("token", token);
      const meRes = await apiGetCurrentUser();
      localStorage.setItem("user", JSON.stringify(meRes.data.user));
      window.dispatchEvent(new Event("auth-updated"));
      const redirect = route.query.redirect || "/profile";
      router.push(redirect);
    } catch (e) {
      error.value =
        e.response?.data?.message || "登录失败，请检查账号和密码。";
    } finally {
      loading.value = false;
    }
  });
};
</script>

