<template>
  <div class="header">
    <div class="nav nav-center">
      <RouterLink to="/" class="logo nav-logo">诺伊斯AI Noise.com</RouterLink>
      <div class="nav-right-group">
        <RouterLink to="/" class="nav-link" :class="linkClass('/')">首页</RouterLink>
        <RouterLink to="/prompts" class="nav-link" :class="linkClass('/prompts')">
          社区提示词库
        </RouterLink>
        <RouterLink to="/ai" class="nav-link" :class="linkClass('/ai')">
          AI应用
        </RouterLink>
        <RouterLink to="/community" class="nav-link" :class="linkClass('/community')">
          社区AI应用
        </RouterLink>
        <RouterLink
          v-if="user"
          to="/profile"
          class="nav-link"
          :class="linkClass('/profile')"
        >
          个人中心
        </RouterLink>
        <div v-if="user" class="user-chip">
          <img :src="absUrl(user.avatar_url) || defaultAvatar" alt="avatar" class="avatar" />
          <span class="username">{{ user.username }}</span>
          <button class="logout-btn" @click="logout">
            退出
          </button>
        </div>
        <template v-if="!user">
          <RouterLink to="/login" class="nav-link" :class="linkClass('/login')">
            登录
          </RouterLink>
          <RouterLink to="/register" class="nav-link" :class="linkClass('/register')">
            注册
          </RouterLink>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { apiGetCurrentUser } from "../api";

const route = useRoute();
const router = useRouter();
const user = ref(null);
const defaultAvatar = "https://api.dicebear.com/9.x/shapes/svg?seed=noise";
const absUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${import.meta.env.VITE_UPLOAD_BASE || ""}${url}`;
};

const linkClass = (path) => {
  if (path === "/community") {
    return route.path.startsWith("/community") ? "active-link" : "";
  }
  if (path === "/prompts") {
    return route.path.startsWith("/prompts") ? "active-link" : "";
  }
  return route.path === path ? "active-link" : "";
};

const syncUser = async () => {
  const token = localStorage.getItem("token");
  if (!token) {
    user.value = null;
    localStorage.removeItem("user");
    return;
  }
  const cached = localStorage.getItem("user");
  if (cached) {
    user.value = JSON.parse(cached);
  }
  try {
    const res = await apiGetCurrentUser();
    user.value = res.data.user;
    localStorage.setItem("user", JSON.stringify(res.data.user));
  } catch {
    user.value = null;
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }
};

const onAuthUpdated = () => {
  syncUser();
};

const logout = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  user.value = null;
  window.dispatchEvent(new Event("auth-updated"));
  router.push("/login");
};

onMounted(() => {
  syncUser();
  window.addEventListener("auth-updated", onAuthUpdated);
});

onBeforeUnmount(() => {
  window.removeEventListener("auth-updated", onAuthUpdated);
});
</script>

