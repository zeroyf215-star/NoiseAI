const mysql = require("mysql2/promise");
const config = require("./config");

const pool = mysql.createPool({
  host: config.db.host,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

async function testConnection() {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    console.log("MySQL 连接成功");
    conn.release();
  } catch (err) {
    console.error("MySQL 连接失败:", err.message);
  }
}

testConnection();

module.exports = pool;

