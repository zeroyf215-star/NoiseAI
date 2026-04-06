const express = require("express");
const fs = require("fs");
const path = require("path");
const pool = require("../db");
const authMiddleware = require("../middleware/auth");
const adminMiddleware = require("../middleware/admin");

const router = express.Router();

function removeLocalUploadFile(fileUrl) {
  if (!fileUrl || !fileUrl.startsWith("/uploads/")) return;
  const filePath = path.join(__dirname, "..", fileUrl.replace("/uploads/", "uploads/"));
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.warn("删除旧工作流图片失败:", filePath, e.message);
    }
  }
}

router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT id, title, description, image_url, button_text, button_link, sort_order FROM home_workflows WHERE is_active = 1 ORDER BY sort_order ASC, id DESC"
    );
    return res.json({ workflows: rows });
  } catch (err) {
    console.error("获取推荐工作流失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/admin", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT id, title, description, image_url, button_text, button_link, is_active, sort_order, created_at FROM home_workflows ORDER BY sort_order ASC, id DESC"
    );
    return res.json({ workflows: rows });
  } catch (err) {
    console.error("管理员获取推荐工作流失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { title, description, image_url, button_text, button_link, is_active, sort_order } =
      req.body;
    if (!title || !image_url) {
      return res.status(400).json({ message: "标题和图片不能为空" });
    }
    await pool.execute(
      "INSERT INTO home_workflows (title, description, image_url, button_text, button_link, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        title,
        description || "",
        image_url,
        button_text || "立即前往",
        button_link || "/ai",
        is_active ? 1 : 0,
        Number(sort_order || 0)
      ]
    );
    return res.status(201).json({ message: "推荐工作流创建成功" });
  } catch (err) {
    console.error("创建推荐工作流失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.put("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { title, description, image_url, button_text, button_link, is_active, sort_order } =
      req.body;
    if (!id) return res.status(400).json({ message: "无效ID" });
    if (!title || !image_url) {
      return res.status(400).json({ message: "标题和图片不能为空" });
    }
    const [oldRows] = await pool.execute(
      "SELECT image_url FROM home_workflows WHERE id = ? LIMIT 1",
      [id]
    );
    await pool.execute(
      "UPDATE home_workflows SET title = ?, description = ?, image_url = ?, button_text = ?, button_link = ?, is_active = ?, sort_order = ? WHERE id = ?",
      [
        title,
        description || "",
        image_url,
        button_text || "立即前往",
        button_link || "/ai",
        is_active ? 1 : 0,
        Number(sort_order || 0),
        id
      ]
    );
    const oldImage = oldRows[0]?.image_url || "";
    if (oldImage && oldImage !== image_url) {
      removeLocalUploadFile(oldImage);
    }
    return res.json({ message: "推荐工作流更新成功" });
  } catch (err) {
    console.error("更新推荐工作流失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "无效ID" });
    const [oldRows] = await pool.execute(
      "SELECT image_url FROM home_workflows WHERE id = ? LIMIT 1",
      [id]
    );
    await pool.execute("DELETE FROM home_workflows WHERE id = ?", [id]);
    const oldImage = oldRows[0]?.image_url || "";
    if (oldImage) removeLocalUploadFile(oldImage);
    return res.json({ message: "推荐工作流删除成功" });
  } catch (err) {
    console.error("删除推荐工作流失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

module.exports = router;
