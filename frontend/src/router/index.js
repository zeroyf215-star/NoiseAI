import { createRouter, createWebHistory } from "vue-router";
import Home from "../views/Home.vue";
import Login from "../views/Login.vue";
import Register from "../views/Register.vue";
import ForgotPassword from "../views/ForgotPassword.vue";
import AiApp from "../views/AiApp.vue";
import Profile from "../views/Profile.vue";
import Community from "../views/Community.vue";
import AdminLogin from "../views/AdminLogin.vue";
import AdminLayout from "../views/AdminLayout.vue";
import AdminDashboard from "../views/AdminDashboard.vue";
import AdminUsers from "../views/AdminUsers.vue";
import AdminBanners from "../views/AdminBanners.vue";
import AdminSettings from "../views/AdminSettings.vue";
import AdminWorkflows from "../views/AdminWorkflows.vue";
import AdminWithdrawals from "../views/AdminWithdrawals.vue";
import AdminAiCoze from "../views/AdminAiCoze.vue";
import WechatCallback from "../views/WechatCallback.vue";

const routes = [
  { path: "/", name: "Home", component: Home },
  { path: "/login", name: "Login", component: Login },
  { path: "/register", name: "Register", component: Register },
  { path: "/forgot-password", name: "ForgotPassword", component: ForgotPassword },
  {
    path: "/noise-admin",
    name: "AdminLogin",
    component: AdminLogin,
    meta: { adminEntry: true }
  },
  { path: "/admin/login", redirect: "/noise-admin" },
  {
    path: "/ai",
    name: "AiApp",
    component: AiApp
  },
  {
    path: "/profile",
    name: "Profile",
    component: Profile,
    meta: { requiresAuth: true }
  },
  {
    path: "/community",
    name: "Community",
    component: Community
  },
  {
    path: "/wechat-callback",
    name: "WechatCallback",
    component: WechatCallback
  },
  {
    path: "/admin",
    component: AdminLayout,
    meta: { requiresAuth: true, requiresAdmin: true },
    children: [
      {
        path: "",
        redirect: "/admin/dashboard"
      },
      {
        path: "dashboard",
        name: "AdminDashboard",
        component: AdminDashboard
      },
      {
        path: "users",
        name: "AdminUsers",
        component: AdminUsers
      },
      {
        path: "banners",
        name: "AdminBanners",
        component: AdminBanners
      },
      {
        path: "settings",
        name: "AdminSettings",
        component: AdminSettings
      },
      {
        path: "ai-coze",
        name: "AdminAiCoze",
        component: AdminAiCoze
      },
      {
        path: "workflows",
        name: "AdminWorkflows",
        component: AdminWorkflows
      },
      {
        path: "withdrawals",
        name: "AdminWithdrawals",
        component: AdminWithdrawals
      }
    ]
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

router.beforeEach((to, from, next) => {
  const token = localStorage.getItem("token");
  let user = null;
  try {
    const raw = localStorage.getItem("user");
    user = raw ? JSON.parse(raw) : null;
  } catch {
    user = null;
  }
  if (to.meta.requiresAuth && !token) {
    if (to.meta.requiresAdmin) {
      next({ name: "AdminLogin", query: { redirect: to.fullPath } });
    } else {
      next({ name: "Login", query: { redirect: to.fullPath } });
    }
  } else if (to.meta.requiresAdmin && user?.role !== "admin") {
    next({ name: "Home" });
  } else {
    next();
  }
});

export default router;

