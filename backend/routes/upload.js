const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const authMiddleware = require("../middleware/auth");
const adminMiddleware = require("../middleware/admin");

const router = express.Router();
const uploadRoot = path.join(__dirname, "..", "uploads");
const avatarDir = path.join(uploadRoot, "avatars");
const bannerDir = path.join(uploadRoot, "banners");
const communityDir = path.join(uploadRoot, "community");

[uploadRoot, avatarDir, bannerDir, communityDir].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const type = req.params.type;
    if (type === "avatar") return cb(null, avatarDir);
    if (type === "banner") return cb(null, bannerDir);
    if (type === "community") return cb(null, communityDir);
    return cb(new Error("不支持的上传类型"));
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase() || ".png";
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("仅支持图片文件"));
    }
    cb(null, true);
  }
});

router.post("/:type", authMiddleware, (req, res, next) => {
  if (req.params.type === "banner" && req.user.role !== "admin") {
    return adminMiddleware(req, res, next);
  }
  next();
}, upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ message: "请选择文件" });
  const type = req.params.type;
  const folder =
    type === "banner" ? "banners" : type === "community" ? "community" : "avatars";
  const url = `/uploads/${folder}/${req.file.filename}`;
  return res.json({ url });
});

module.exports = router;

