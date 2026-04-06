const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const path = require("path");
const config = require("./config");
const authRoutes = require("./routes/auth");
const aiRoutes = require("./routes/ai");
const bannerRoutes = require("./routes/banners");
const workflowRoutes = require("./routes/workflows");
const uploadRoutes = require("./routes/upload");
const adminRoutes = require("./routes/admin");
const communityRoutes = require("./routes/community");
const walletRoutes = require("./routes/wallet");
const creatorRoutes = require("./routes/creator");
const wechatRoutes = require("./routes/wechat");
const { getCategories } = require("./lib/appCategories");

const app = express();

app.use(
  cors({
    origin: "*",
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);
app.use(bodyParser.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/meta/app-categories", (req, res) => {
  res.json({ categories: getCategories() });
});

app.use("/api/auth", authRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/banners", bannerRoutes);
app.use("/api/workflows", workflowRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/community", communityRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/creator", creatorRoutes);
app.use("/api/wechat", wechatRoutes);

const distDir = path.join(__dirname, "..", "frontend", "dist");
if (process.env.NODE_ENV === "production") {
  const fs = require("fs");
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
}

app.listen(config.port, () => {
  console.log(`后端服务器已启动，端口: ${config.port}`);
});

