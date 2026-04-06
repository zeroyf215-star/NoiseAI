<template>
  <div class="page-wrapper admin-wrap">
    <div class="admin-layout">
      <aside class="admin-sidebar">
        <h3>后台管理</h3>
        <RouterLink to="/admin/dashboard" class="admin-link" :class="{ active: isActive('/admin/dashboard') }">
          概览
        </RouterLink>
        <RouterLink to="/admin/users" class="admin-link" :class="{ active: isActive('/admin/users') }">
          用户管理
        </RouterLink>
        <RouterLink
          to="/admin/withdrawals"
          class="admin-link"
          :class="{ active: isActive('/admin/withdrawals') }"
        >
          提现审核
        </RouterLink>
        <RouterLink to="/admin/banners" class="admin-link" :class="{ active: isActive('/admin/banners') }">
          轮播管理
        </RouterLink>
        <RouterLink
          to="/admin/workflows"
          class="admin-link"
          :class="{ active: isActive('/admin/workflows') }"
        >
          每日推荐管理
        </RouterLink>
        <RouterLink to="/admin/ai-coze" class="admin-link" :class="{ active: isActive('/admin/ai-coze') }">
          AI 应用接口
        </RouterLink>
        <RouterLink
          to="/admin/app-categories"
          class="admin-link"
          :class="{ active: isActive('/admin/app-categories') }"
        >
          应用分类说明
        </RouterLink>
        <RouterLink
          to="/admin/community-prompts"
          class="admin-link"
          :class="{ active: isActive('/admin/community-prompts') }"
        >
          社区提示词
        </RouterLink>
        <RouterLink to="/admin/settings" class="admin-link" :class="{ active: isActive('/admin/settings') }">
          系统设置
        </RouterLink>
      </aside>
      <section class="admin-main">
        <RouterView />
      </section>
    </div>
  </div>
</template>

<script setup>
import { useRoute } from "vue-router";
const route = useRoute();
const isActive = (path) => route.path === path;
</script>

