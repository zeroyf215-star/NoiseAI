<template>
  <div class="app-shell">
    <div id="particles" v-if="!isAdminLogin"></div>
    <LayoutHeader v-if="!isAdminLogin" />
    <main class="app-main">
      <RouterView />
    </main>
    <div id="noise-ai-root" aria-live="polite" v-if="!isAdminLogin">
      <div id="ai-panel">
        <div id="ai-panel-header">在线客服 · 小诺</div>
        <div id="ai-messages"></div>
        <div id="ai-footer">
          <textarea
            id="ai-input"
            placeholder="请输入..."
            maxlength="2000"
          ></textarea>
          <button id="ai-send" type="button">发送</button>
        </div>
      </div>
      <button id="ai-widget-btn" type="button" aria-label="打开或关闭在线客服">
        <img
          src="https://ai.imnoise.com/ai-customer-icon.png"
          alt=""
          width="58"
          height="58"
          decoding="async"
          onerror="this.style.display='none';this.parentNode.textContent='💬';"
        />
      </button>
      <div id="ai-widget-tip">有问题可以问我</div>
    </div>
    <LayoutFooter v-if="!isAdminLogin" />
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, computed } from "vue";
import { useRoute } from "vue-router";
import LayoutHeader from "./components/LayoutHeader.vue";
import LayoutFooter from "./components/LayoutFooter.vue";
const route = useRoute();
const isAdminLogin = computed(() => route.path === "/noise-admin");
const cleanupFns = [];

onMounted(() => {
  if (isAdminLogin.value) return;
  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/particles.js/2.0.0/particles.min.js";
  script.onload = () => {
    if (window.particlesJS) {
      window.particlesJS("particles", {
        particles: {
          number: { value: 80, density: { enable: true, value_area: 800 } },
          color: { value: ["#ff006e", "#845ec2", "#00eaff"] },
          shape: { type: "circle" },
          opacity: { value: 0.5, random: true },
          size: { value: 3, random: true },
          line_linked: {
            enable: true,
            distance: 150,
            color: "#00eaff",
            opacity: 0.2,
            width: 1
          },
          move: {
            enable: true,
            speed: 2,
            direction: "none",
            random: true,
            straight: false,
            out_mode: "out",
            bounce: false
          }
        },
        interactivity: {
          detect_on: "canvas",
          events: {
            onhover: { enable: true, mode: "grab" },
            onclick: { enable: true, mode: "push" },
            resize: true
          },
          modes: {
            grab: { distance: 140, line_linked: { opacity: 0.5 } },
            push: { particles_nb: 4 }
          }
        },
        retina_detect: true
      });
    }
  };
  document.body.appendChild(script);

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
        }
      });
    },
    { threshold: 0.1 }
  );
  const observeSections = () => {
    document
      .querySelectorAll(".section")
      .forEach((section) => observer.observe(section));
  };
  setTimeout(observeSections, 500);

  (function () {
    const API_BASE = "https://ai.imnoise.com";
    const btn = document.getElementById("ai-widget-btn");
    const panel = document.getElementById("ai-panel");
    const panelHeader = document.getElementById("ai-panel-header");
    const root = document.getElementById("noise-ai-root");
    const tip = document.getElementById("ai-widget-tip");
    const messages = document.getElementById("ai-messages");
    const input = document.getElementById("ai-input");
    const sendBtn = document.getElementById("ai-send");
    let sessionId = localStorage.getItem("_ai_cs_sid") || "";
    const userId = "web_" + Math.random().toString(36).slice(2, 10);

    if (!btn || !panel || !messages || !input || !sendBtn || !root) return;

    panel.classList.remove("open");
    const placePanel = () => {
      const rect = root.getBoundingClientRect();
      const panelWidth = Math.min(window.innerWidth * 0.92, 380);
      const panelHeight = Math.min(window.innerHeight * 0.72, 560);
      const margin = 12;
      const canOpenUp = rect.top >= panelHeight + margin;
      const canOpenLeft = rect.right >= panelWidth + margin;
      panel.classList.remove("open-up", "open-down", "open-left");
      panel.classList.add(canOpenUp ? "open-up" : "open-down");
      if (!canOpenLeft) {
        panel.classList.add("open-left");
      }
    };

    function addMsg(role, text) {
      const row = document.createElement("div");
      row.className = "ai-msg " + (role === "user" ? "user" : "bot");
      const bubble = document.createElement("div");
      bubble.className = "ai-bubble";
      bubble.textContent = text;
      row.appendChild(bubble);
      messages.appendChild(row);
      messages.scrollTop = messages.scrollHeight;
    }

    async function doSend() {
      const msg = (input.value || "").trim();
      if (!msg) return;
      input.value = "";
      addMsg("user", msg);
      sendBtn.disabled = true;
      sendBtn.textContent = "发送中…";
      try {
        const r = await fetch(API_BASE + "/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: msg,
            session_id: sessionId || undefined,
            user_id: userId,
            channel: "web"
          })
        });
        const d = await r.json();
        if (!r.ok) {
          addMsg("bot", "请求失败：" + (d.detail || "未知错误"));
          return;
        }
        sessionId = d.session_id || sessionId;
        localStorage.setItem("_ai_cs_sid", sessionId);
        addMsg("bot", d.answer || "暂无回复");
      } catch (e) {
        addMsg("bot", "网络异常，请稍后再试");
      } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = "发送";
      }
    }

    let suppressClick = false;
    btn.addEventListener("click", (e) => {
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
        return;
      }
      if (!panel.classList.contains("open")) {
        placePanel();
      }
      panel.classList.toggle("open");
    });
    sendBtn.addEventListener("click", doSend);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        doSend();
      }
    });

    addMsg("bot", "您好，我是小诺，很高兴为您服务。");

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let currentLeft = 0;
    let currentTop = 0;
    let hasMoved = false;
    const DRAG_THRESHOLD = 6;
    const startDrag = (e) => {
      if (e.button !== 0) return;
      const rect = root.getBoundingClientRect();
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      currentLeft = rect.left;
      currentTop = rect.top;
      hasMoved = false;
      root.classList.add("dragging");
      e.preventDefault();
    };
    const onMove = (e) => {
      if (!dragging) return;
      const deltaX = e.clientX - startX;
      const deltaY = e.clientY - startY;
      if (!hasMoved && Math.hypot(deltaX, deltaY) > DRAG_THRESHOLD) {
        hasMoved = true;
      }
      const maxLeft = window.innerWidth - root.offsetWidth;
      const maxTop = window.innerHeight - root.offsetHeight;
      const nextLeft = Math.min(Math.max(8, currentLeft + deltaX), Math.max(8, maxLeft - 8));
      const nextTop = Math.min(Math.max(8, currentTop + deltaY), Math.max(8, maxTop - 8));
      root.style.left = `${nextLeft}px`;
      root.style.top = `${nextTop}px`;
      root.style.right = "auto";
      root.style.bottom = "auto";
    };
    const endDrag = () => {
      if (!dragging) return;
      if (hasMoved) {
        suppressClick = true;
        if (panel.classList.contains("open")) {
          placePanel();
        }
      }
      dragging = false;
      root.classList.remove("dragging");
    };
    btn.addEventListener("mousedown", startDrag);
    if (panelHeader) panelHeader.addEventListener("mousedown", startDrag);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", endDrag);
    window.addEventListener("resize", placePanel);

    let tipHideTimer = null;
    const showTip = () => {
      if (!tip || panel.classList.contains("open")) return;
      tip.classList.add("show");
      if (tipHideTimer) clearTimeout(tipHideTimer);
      tipHideTimer = setTimeout(() => {
        tip.classList.remove("show");
      }, 3600);
    };
    const tipInterval = setInterval(showTip, 12000);
    showTip();

    cleanupFns.push(() => {
      btn.removeEventListener("mousedown", startDrag);
      if (panelHeader) panelHeader.removeEventListener("mousedown", startDrag);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", endDrag);
      window.removeEventListener("resize", placePanel);
      clearInterval(tipInterval);
      if (tipHideTimer) clearTimeout(tipHideTimer);
    });
  })();
});

onBeforeUnmount(() => {
  cleanupFns.forEach((fn) => fn());
});
</script>

