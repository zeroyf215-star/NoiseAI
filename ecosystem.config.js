module.exports = {
  apps: [
    {
      name: "noise-api",
      cwd: "./backend",
      script: "server.js",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: 4000
      },
      max_memory_restart: "300M",
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      error_file: "./logs/noise-api-error.log",
      out_file: "./logs/noise-api-out.log",
      merge_logs: true
    }
  ]
};
