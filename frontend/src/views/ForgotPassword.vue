<template>
  <div class="page-wrapper">
    <div class="page-card">
      <h2>找回密码</h2>
      <p class="page-subtitle">
        {{
          step === 1
            ? "请输入注册时的用户名或邮箱，验证通过后将显示您设置的安全问题。"
            : "请回答安全问题并设置新密码。"
        }}
      </p>

      <el-form
        v-if="step === 1"
        :model="form1"
        :rules="rules1"
        ref="formRef1"
        label-width="110px"
      >
        <el-form-item label="账号/邮箱" prop="identifier">
          <el-input v-model="form1.identifier" placeholder="请输入用户名或邮箱" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="loading" @click="loadQuestions" style="width: 100%">
            下一步
          </el-button>
        </el-form-item>
        <el-form-item v-if="error">
          <el-alert type="error" :closable="false" :description="error" show-icon />
        </el-form-item>
      </el-form>

      <el-form
        v-else
        :model="form2"
        :rules="rules2"
        ref="formRef2"
        label-width="100px"
      >
        <div class="security-q-block">
          <p class="security-q-title">问题一</p>
          <p class="security-q-body">{{ questions.security_question_1 }}</p>
        </div>
        <el-form-item label="答案一" prop="answer_1">
          <el-input v-model="form2.answer_1" placeholder="请输入您当时设置的答案" />
        </el-form-item>
        <div class="security-q-block">
          <p class="security-q-title">问题二</p>
          <p class="security-q-body">{{ questions.security_question_2 }}</p>
        </div>
        <el-form-item label="答案二" prop="answer_2">
          <el-input v-model="form2.answer_2" placeholder="请输入您当时设置的答案" />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input
            v-model="form2.newPassword"
            type="password"
            show-password
            placeholder="至少 6 位"
          />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirmPassword">
          <el-input
            v-model="form2.confirmPassword"
            type="password"
            show-password
            placeholder="再次输入新密码"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="loading" @click="submitReset" style="width: 100%">
            重置密码
          </el-button>
        </el-form-item>
        <el-form-item>
          <el-button @click="goBackStep" style="width: 100%">上一步</el-button>
        </el-form-item>
        <el-form-item v-if="error">
          <el-alert type="error" :closable="false" :description="error" show-icon />
        </el-form-item>
        <el-form-item v-if="success">
          <el-alert type="success" :closable="false" :description="success" show-icon />
        </el-form-item>
      </el-form>

      <div style="width: 100%; text-align: right; color: #888; margin-top: 8px">
        <RouterLink to="/login" style="color: #00eaff">返回登录</RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import { apiRecoveryQuestions, apiRecoveryReset } from "../api";

const router = useRouter();
const step = ref(1);
const loading = ref(false);
const error = ref("");
const success = ref("");
const formRef1 = ref();
const formRef2 = ref();

const form1 = ref({ identifier: "" });
const form2 = ref({
  answer_1: "",
  answer_2: "",
  newPassword: "",
  confirmPassword: ""
});

const questions = ref({ security_question_1: "", security_question_2: "" });

const rules1 = {
  identifier: [{ required: true, message: "请输入用户名或邮箱", trigger: "blur" }]
};

const rules2 = {
  answer_1: [{ required: true, message: "请输入答案", trigger: "blur" }],
  answer_2: [{ required: true, message: "请输入答案", trigger: "blur" }],
  newPassword: [
    { required: true, message: "请输入新密码", trigger: "blur" },
    { min: 6, message: "密码至少 6 位", trigger: "blur" }
  ],
  confirmPassword: [
    { required: true, message: "请再次输入新密码", trigger: "blur" },
    {
      validator: (rule, value, callback) => {
        if (!value) return callback(new Error("请再次输入新密码"));
        if (value !== form2.value.newPassword) {
          return callback(new Error("两次输入的密码不一致"));
        }
        callback();
      },
      trigger: "blur"
    }
  ]
};

const loadQuestions = () => {
  error.value = "";
  formRef1.value.validate(async (valid) => {
    if (!valid) return;
    loading.value = true;
    try {
      const res = await apiRecoveryQuestions(form1.value.identifier.trim());
      questions.value = {
        security_question_1: res.data.security_question_1,
        security_question_2: res.data.security_question_2
      };
      step.value = 2;
    } catch (e) {
      error.value = e.response?.data?.message || "操作失败，请稍后重试";
    } finally {
      loading.value = false;
    }
  });
};

const goBackStep = () => {
  error.value = "";
  success.value = "";
  step.value = 1;
};

const submitReset = () => {
  error.value = "";
  success.value = "";
  formRef2.value.validate(async (valid) => {
    if (!valid) return;
    loading.value = true;
    try {
      await apiRecoveryReset({
        identifier: form1.value.identifier.trim(),
        answer_1: form2.value.answer_1,
        answer_2: form2.value.answer_2,
        newPassword: form2.value.newPassword,
        confirmPassword: form2.value.confirmPassword
      });
      success.value = "密码已重置，即将跳转登录页…";
      setTimeout(() => router.push("/login"), 1500);
    } catch (e) {
      error.value = e.response?.data?.message || "重置失败，请检查答案与密码";
    } finally {
      loading.value = false;
    }
  });
};
</script>

<style scoped>
.security-q-block {
  margin-bottom: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(0, 234, 255, 0.2);
  background: rgba(0, 0, 0, 0.25);
}
.security-q-title {
  color: #00eaff;
  font-size: 12px;
  margin-bottom: 6px;
}
.security-q-body {
  color: #e6ecff;
  font-size: 14px;
  line-height: 1.5;
  margin: 0;
}
</style>
