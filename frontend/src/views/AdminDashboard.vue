<template>
  <div class="admin-panel">
    <h2>后台管理中心</h2>
    <p class="page-subtitle">欢迎进入管理员后台。</p>
    <div class="admin-cards">
      <div class="admin-card">
        <h3>用户管理</h3>
        <p>查看和审查全部注册用户。</p>
        <el-button type="primary" @click="goUsers">进入</el-button>
      </div>
      <div class="admin-card">
        <h3>轮播管理</h3>
        <p>上传本地图片并维护首页轮播。</p>
        <el-button type="primary" @click="goBanners">进入</el-button>
      </div>
      <div class="admin-card">
        <h3>AI 应用接口</h3>
        <p>配置 Coze 生图 / 生视频工作流与 API 地址。</p>
        <el-button type="primary" @click="goAiCoze">进入</el-button>
      </div>
      <div class="admin-card">
        <h3>应用分类说明</h3>
        <p>查看与前台 AI 应用、社区、提示词库一致的应用分类 key。</p>
        <el-button @click="goAppCategories">进入</el-button>
      </div>
      <div class="admin-card">
        <h3>社区提示词</h3>
        <p>审核、下架或删除用户提交的社区提示词。</p>
        <el-button type="primary" @click="goCommunityPrompts">进入</el-button>
      </div>
      <div class="admin-card">
        <h3>系统设置</h3>
        <p>查看服务状态与快捷入口。</p>
        <el-button @click="goSettings">进入</el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from "vue-router";
const router = useRouter();
const goUsers = () => router.push("/admin/users");
const goBanners = () => router.push("/admin/banners");
const goSettings = () => router.push("/admin/settings");
const goAiCoze = () => router.push("/admin/ai-coze");
const goAppCategories = () => router.push("/admin/app-categories");
const goCommunityPrompts = () => router.push("/admin/community-prompts");
</script>

