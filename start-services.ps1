# 启动脚本：初始化数据库（需 MySQL 在 PATH），然后启动后端和前端

param(
  [string]$MySqlRootUser = "root"
)

Write-Host "=== 第一步：使用 root 账号初始化数据库、用户和表 ===" -ForegroundColor Cyan
Write-Host "如果提示输入密码，请输入 MySQL root 账号的密码。" -ForegroundColor Yellow

$backendPath = Join-Path $PSScriptRoot "backend"
$frontendPath = Join-Path $PSScriptRoot "frontend"
$dbInitPath = Join-Path $backendPath "db-init.sql"

if (-not (Test-Path $dbInitPath)) {
  Write-Error "找不到 db-init.sql：$dbInitPath"
  exit 1
}

# 执行 SQL 初始化
& mysql -u $MySqlRootUser -p < "$dbInitPath"

Write-Host "=== 第二步：启动后端服务（端口 4000） ===" -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
  "-NoExit",
  "-Command",
  "cd `"$backendPath`"; if (-not (Test-Path node_modules)) { npm install }; npm run dev"
)

Write-Host "=== 第三步：启动前端服务（端口 5173） ===" -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
  "-NoExit",
  "-Command",
  "cd `"$frontendPath`"; if (-not (Test-Path node_modules)) { npm install }; npm run dev"
)

Write-Host ""
Write-Host "全部命令已执行：" -ForegroundColor Green
Write-Host "1. 已尝试初始化数据库 noise_ai_platform、用户 web/6542860abc。"
Write-Host "2. 已在新窗口启动后端：http://localhost:4000/api/health"
Write-Host "3. 已在新窗口启动前端：http://localhost:5173"
Write-Host ""
Write-Host "请在浏览器访问前端：http://localhost:5173" -ForegroundColor Green

