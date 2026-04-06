<template>
  <div class="page-wrapper dashboard-wrap">
    <div class="profile-shell" v-if="user">
      <aside class="profile-left">
        <div class="profile-user-card">
          <img :src="absUrl(user.avatar_url) || defaultAvatar" class="profile-big-avatar" alt="avatar" />
          <h3>{{ user.username }}</h3>
          <div class="vip-tag">VIP{{ vipLevel ?? user?.vip_level ?? 0 }}</div>
          <div class="balance-box">
            <p>账户余额（分贝）</p>
            <h4>{{ formatDecibel(decibelBalance) }}<span class="db-unit"> 分贝</span></h4>
            <div class="balance-actions">
              <el-button size="small" type="primary">计费标准</el-button>
              <el-button size="small" @click="rechargeVisible = true">充值</el-button>
            </div>
          </div>
          <div class="redeem-box">
            <p>兑换礼品码（激活码）</p>
            <div class="redeem-input-row">
              <input placeholder="请输入激活码" />
              <button>兑换</button>
            </div>
          </div>
        </div>
        <div class="dash-menu">
          <button
            type="button"
            class="menu-item"
            :class="{ active: panel === 'info' }"
            @click="panel = 'info'"
          >
            个人信息
          </button>
          <button
            type="button"
            class="menu-item"
            :class="{ active: panel === 'creator' }"
            @click="panel = 'creator'"
          >
            创作者计划
          </button>
          <button type="button" class="menu-item" @click="goAi">前往 AI 应用</button>
        </div>
      </aside>

      <section class="profile-right">
        <div v-show="panel === 'info'" class="panel-card">
          <div class="profile-head">
            <h2>个人信息</h2>
            <div style="display:flex; gap:8px">
              <el-button v-if="!editing" size="small" type="primary" @click="editing = true">编辑</el-button>
              <template v-else>
                <el-button size="small" @click="cancelEdit">取消</el-button>
                <el-button size="small" type="primary" :loading="savingProfile" @click="saveProfile">保存</el-button>
              </template>
            </div>
          </div>
          <div class="info-list">
            <div class="info-row"><span>ID</span><span class="value">{{ user.user_code || "-" }}</span></div>
            <div class="info-row">
              <span>昵称</span>
              <span class="value" v-if="!editing">{{ user.username }}</span>
              <el-input v-else v-model="profileForm.username" style="max-width:260px" />
            </div>
            <div class="info-row">
              <span>手机号</span>
              <span class="value" v-if="!editing">{{ maskedPhone }}</span>
              <el-input v-else v-model="profileForm.phone" style="max-width:260px" />
            </div>
            <div class="info-row">
              <span>邮箱</span>
              <span class="value" v-if="!editing">{{ user.email }}</span>
              <el-input v-else v-model="profileForm.email" style="max-width:260px" />
            </div>
            <div class="info-row">
              <span>安全问题一</span>
              <span class="value" v-if="!editing">{{ profileForm.security_question_1 || "未设置" }}</span>
              <el-input
                v-else
                v-model="profileForm.security_question_1"
                style="max-width:260px"
                placeholder="自定义安全问题"
              />
            </div>
            <div class="info-row">
              <span>答案一</span>
              <span class="value" v-if="!editing">{{ profileForm.security_question_1 ? "已设置" : "-" }}</span>
              <el-input
                v-else
                v-model="profileForm.security_answer_1"
                type="password"
                style="max-width:260px"
                placeholder="请输入答案"
              />
            </div>
            <div class="info-row">
              <span>安全问题二</span>
              <span class="value" v-if="!editing">{{ profileForm.security_question_2 || "未设置" }}</span>
              <el-input
                v-else
                v-model="profileForm.security_question_2"
                style="max-width:260px"
                placeholder="再设置一个不同的问题"
              />
            </div>
            <div class="info-row">
              <span>答案二</span>
              <span class="value" v-if="!editing">{{ profileForm.security_question_2 ? "已设置" : "-" }}</span>
              <el-input
                v-else
                v-model="profileForm.security_answer_2"
                type="password"
                style="max-width:260px"
                placeholder="请输入答案"
              />
            </div>
            <div class="info-row">
              <span>头像</span>
              <span class="value" v-if="!editing">
                <img :src="absUrl(user.avatar_url) || defaultAvatar" style="width:34px;height:34px;border-radius:50%;object-fit:cover" />
              </span>
              <span v-else style="display:flex;align-items:center;gap:8px">
                <el-upload :show-file-list="false" :http-request="uploadAvatarFile" accept="image/*">
                  <el-button size="small">上传本地头像</el-button>
                </el-upload>
                <img :src="absUrl(profileForm.avatar_url) || defaultAvatar" style="width:34px;height:34px;border-radius:50%;object-fit:cover" />
              </span>
            </div>
            <div class="info-row"><span>注册时间</span><span class="value">{{ createdDate }}</span></div>
            <div class="info-row"><span>会员等级</span><span class="vip-tag">VIP{{ vipLevel ?? user?.vip_level ?? 0 }}</span></div>
            <div class="info-row">
              <span>累计消费分贝</span>
              <span class="value">{{ lifetimeSpent ?? 0 }}（用于 VIP 升级）</span>
            </div>
            <div v-if="nextVipAt != null" class="info-row">
              <span>下一级 VIP 需累计消费</span>
              <span class="highlight">{{ nextVipAt }} 分贝</span>
            </div>
            <div class="info-row">
              <span>本月免费分贝剩余</span>
              <span>
                <span class="highlight">{{ formatDecibel(freeDecibelBalance) }} / {{ formatDecibel(monthlyFreeCap) }}</span>
                <span class="free-hint">（每月初按 VIP 重置；与充值分贝等值，优先用于生图/生视频）</span>
              </span>
            </div>
            <div class="info-row">
              <span>创作收益（分贝，可提现）</span>
              <span class="highlight">{{ user?.creator_wallet ?? 0 }}</span>
            </div>
          </div>
          <el-divider>社区提示词库投稿</el-divider>
          <el-form :model="promptForm" label-width="90px">
            <el-form-item label="标题">
              <el-input v-model="promptForm.title" placeholder="例如：电商主图生成提示词模板" />
            </el-form-item>
            <el-form-item label="分类">
              <el-select v-model="promptForm.category" style="width: 220px">
                <el-option v-for="c in APP_CATEGORIES" :key="c.key" :label="c.label" :value="c.key" />
              </el-select>
            </el-form-item>
            <el-form-item label="提示词">
              <el-input
                v-model="promptForm.prompt_text"
                type="textarea"
                :rows="5"
                placeholder="输入你要贡献到社区提示词库的内容"
              />
            </el-form-item>
            <el-form-item label="封面图">
              <el-upload :show-file-list="false" :http-request="uploadPromptCover" accept="image/*">
                <el-button size="small">上传封面</el-button>
              </el-upload>
              <img
                v-if="promptForm.cover_url"
                :src="absUrl(promptForm.cover_url)"
                alt=""
                style="margin-left: 10px; width: 92px; height: 92px; object-fit: cover; border-radius: 8px"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="submitPrompt">提交到社区提示词库</el-button>
            </el-form-item>
          </el-form>
        </div>

        <CreatorPlan v-if="panel === 'creator'" @refresh="onCreatorRefresh" />
      </section>
    </div>

    <el-dialog
      v-model="rechargeVisible"
      class="recharge-dialog"
      modal-class="recharge-dialog-overlay"
      title="充值分贝"
      width="420px"
      destroy-on-close
      align-center
      @closed="onRechargeDialogClosed"
    >
      <p class="recharge-desc">
        人民币与分贝为 <strong>1∶1</strong>。支付通道<strong class="recharge-desc-em">开发中</strong>，暂无法完成充值。
      </p>
      <div class="recharge-grid">
        <button
          v-for="y in rechargeAmounts"
          :key="y"
          type="button"
          class="recharge-amt-btn"
          :class="{ 'is-selected': selectedYuan === y }"
          @click="selectedYuan = y"
        >
          {{ y }} 元
        </button>
      </div>
      <div v-if="selectedYuan != null" class="recharge-pay-summary">
        <p class="recharge-pay-line">需支付金额：<strong>¥{{ selectedYuan }}.00</strong></p>
        <p class="recharge-pay-sub">到账分贝：<strong>{{ selectedYuan }}</strong>（与充值额 1∶1）</p>
      </div>
      <div class="recharge-confirm-row">
        <button
          type="button"
          class="recharge-submit-btn"
          :disabled="selectedYuan == null"
          @click="confirmRecharge"
        >
          确认充值
        </button>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import CreatorPlan from "./CreatorPlan.vue";
import {
  apiGetCurrentUser,
  apiGetQuota,
  apiUpdateProfile,
  apiGetSecurityQuestions,
  apiUpdateSecurityQuestions,
  apiUploadAvatar,
  apiCreateCommunityPrompt,
  apiUploadCommunityCover
} from "../api";
import { ElMessage } from "element-plus";
import { APP_CATEGORIES } from "../constants/appCategories";

const router = useRouter();
const panel = ref("info");
const user = ref(null);
const decibelBalance = ref(null);
const freeDecibelBalance = ref(null);
const monthlyFreeCap = ref(5);
const vipLevel = ref(0);
const lifetimeSpent = ref(null);
const nextVipAt = ref(null);
const rechargeVisible = ref(false);
const selectedYuan = ref(null);
const rechargeAmounts = [1, 5, 10, 100];
const loadingUser = ref(false);
const savingProfile = ref(false);
const editing = ref(false);
const avatarUploading = ref(false);
const avatarUploadProgress = ref(0);
const defaultAvatar = "https://api.dicebear.com/9.x/shapes/svg?seed=noise";
const profileForm = ref({
  username: "",
  phone: "",
  email: "",
  avatar_url: "",
  security_question_1: "",
  security_answer_1: "",
  security_question_2: "",
  security_answer_2: ""
});
const promptForm = ref({
  title: "",
  prompt_text: "",
  category: "prompt",
  cover_url: ""
});

const uploadBase = import.meta.env.VITE_UPLOAD_BASE || "";
const securityQuestionsCache = ref({ security_question_1: "", security_question_2: "" });

const absUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${uploadBase}${url}`;
};

const formatDecibel = (n) => {
  const v = Number(n);
  if (Number.isNaN(v)) return "0.00";
  return v.toFixed(2);
};

const maskedPhone = computed(() => {
  const raw = String(user.value?.phone || "");
  if (raw.length < 7) return raw || "-";
  return `${raw.slice(0, 3)}****${raw.slice(-4)}`;
});
const createdDate = computed(() => String(user.value?.created_at || "").slice(0, 10) || "-");

const loadUser = async () => {
  try {
    loadingUser.value = true;
    const res = await apiGetCurrentUser();
    user.value = res.data.user;
    profileForm.value.username = user.value.username || "";
    profileForm.value.phone = user.value.phone || "";
    profileForm.value.email = user.value.email || "";
    profileForm.value.avatar_url = absUrl(user.value.avatar_url || "");
    localStorage.setItem("user", JSON.stringify(user.value));
    window.dispatchEvent(new Event("auth-updated"));
  } catch {
    user.value = null;
  } finally {
    loadingUser.value = false;
  }
};

const loadSecurityQuestions = async () => {
  try {
    const res = await apiGetSecurityQuestions();
    const q1 = res.data.security_question_1 || "";
    const q2 = res.data.security_question_2 || "";
    securityQuestionsCache.value = { security_question_1: q1, security_question_2: q2 };
    profileForm.value.security_question_1 = q1;
    profileForm.value.security_question_2 = q2;
    profileForm.value.security_answer_1 = "";
    profileForm.value.security_answer_2 = "";
  } catch {
    securityQuestionsCache.value = { security_question_1: "", security_question_2: "" };
    profileForm.value.security_question_1 = "";
    profileForm.value.security_question_2 = "";
    profileForm.value.security_answer_1 = "";
    profileForm.value.security_answer_2 = "";
  }
};

const loadQuota = async () => {
  try {
    const res = await apiGetQuota();
    decibelBalance.value = res.data.decibel_balance;
    freeDecibelBalance.value = res.data.free_decibel_balance ?? res.data.free_image_remaining;
    monthlyFreeCap.value = res.data.monthly_free_decibel_cap ?? res.data.monthly_free_cap ?? 5;
    vipLevel.value = res.data.vip_level ?? 0;
    lifetimeSpent.value = res.data.lifetime_spent_decibels ?? 0;
    nextVipAt.value =
      res.data.next_vip_threshold !== undefined && res.data.next_vip_threshold !== null
        ? res.data.next_vip_threshold
        : null;
    if (user.value && res.data.vip_level != null) {
      user.value.vip_level = res.data.vip_level;
      localStorage.setItem("user", JSON.stringify(user.value));
      window.dispatchEvent(new Event("auth-updated"));
    }
  } catch {
    decibelBalance.value = null;
    freeDecibelBalance.value = null;
  }
};

const onRechargeDialogClosed = () => {
  selectedYuan.value = null;
};

const confirmRecharge = () => {
  if (selectedYuan.value == null) return;
  ElMessage.error("充值失败");
};

const goAi = () => {
  router.push("/ai");
};

const onCreatorRefresh = async () => {
  await loadUser();
  await loadQuota();
};

const saveProfile = async () => {
  if (!profileForm.value.username || !profileForm.value.phone) {
    ElMessage.error("用户名和手机号不能为空");
    return;
  }
  savingProfile.value = true;
  try {
    const raw = String(profileForm.value.avatar_url || "");
    const avatarUrl = uploadBase && raw.startsWith(uploadBase)
      ? raw.slice(uploadBase.length)
      : raw;
    await apiUpdateProfile({
      username: profileForm.value.username,
      phone: profileForm.value.phone,
      email: profileForm.value.email,
      avatar_url: avatarUrl
    });

    const hasAnswer1 = String(profileForm.value.security_answer_1 || "").trim().length > 0;
    const hasAnswer2 = String(profileForm.value.security_answer_2 || "").trim().length > 0;
    // 只有当用户填写了答案时才提交安全问题，避免用户只改资料就误触发校验
    if (hasAnswer1 || hasAnswer2) {
      if (!hasAnswer1 || !hasAnswer2) {
        ElMessage.error("答案一和答案二都需要填写");
        return;
      }
      await apiUpdateSecurityQuestions({
        security_question_1: profileForm.value.security_question_1,
        security_answer_1: profileForm.value.security_answer_1,
        security_question_2: profileForm.value.security_question_2,
        security_answer_2: profileForm.value.security_answer_2
      });
    }

    ElMessage.success("资料已更新");
    await loadUser();
    await loadSecurityQuestions();
    editing.value = false;
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "更新资料失败");
  } finally {
    savingProfile.value = false;
  }
};

const cancelEdit = () => {
  if (!user.value) return;
  profileForm.value.username = user.value.username || "";
  profileForm.value.phone = user.value.phone || "";
  profileForm.value.email = user.value.email || "";
  profileForm.value.avatar_url = absUrl(user.value.avatar_url || "");
  profileForm.value.security_question_1 = securityQuestionsCache.value.security_question_1 || "";
  profileForm.value.security_question_2 = securityQuestionsCache.value.security_question_2 || "";
  profileForm.value.security_answer_1 = "";
  profileForm.value.security_answer_2 = "";
  editing.value = false;
};

const uploadAvatarFile = async (options) => {
  const maxSize = 5 * 1024 * 1024;
  if (!options.file.type.startsWith("image/")) {
    ElMessage.error("仅支持图片文件");
    return;
  }
  if (options.file.size > maxSize) {
    ElMessage.error("头像图片不能超过5MB");
    return;
  }
  try {
    avatarUploading.value = true;
    avatarUploadProgress.value = 20;
    const res = await apiUploadAvatar(options.file);
    avatarUploadProgress.value = 100;
    profileForm.value.avatar_url = absUrl(res.data.url);
    ElMessage.success("头像上传成功");
  } catch {
    ElMessage.error("头像上传失败");
  } finally {
    setTimeout(() => {
      avatarUploading.value = false;
      avatarUploadProgress.value = 0;
    }, 400);
  }
};

const uploadPromptCover = async (options) => {
  const file = options.file;
  if (!file?.type?.startsWith("image/")) {
    ElMessage.error("仅支持图片文件");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.error("图片不能超过5MB");
    return;
  }
  try {
    const res = await apiUploadCommunityCover(file);
    promptForm.value.cover_url = res.data.url;
    ElMessage.success("封面上传成功");
  } catch {
    ElMessage.error("上传失败");
  }
};

const submitPrompt = async () => {
  if (!promptForm.value.title.trim()) {
    ElMessage.error("标题不能为空");
    return;
  }
  if (!promptForm.value.prompt_text.trim()) {
    ElMessage.error("提示词不能为空");
    return;
  }
  try {
    await apiCreateCommunityPrompt({
      title: promptForm.value.title,
      prompt_text: promptForm.value.prompt_text,
      category: promptForm.value.category,
      cover_url: promptForm.value.cover_url
    });
    ElMessage.success("已提交到社区提示词库");
    promptForm.value = {
      title: "",
      prompt_text: "",
      category: "prompt",
      cover_url: ""
    };
  } catch (e) {
    ElMessage.error(e.response?.data?.message || "提交失败");
  }
};

onMounted(async () => {
  await loadUser();
  await loadQuota();
  await loadSecurityQuestions();
});
</script>

