// pm2 start ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'hosxp-reset-password',
      cwd: __dirname,
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3011',
      // รันได้ instance เดียวเท่านั้น (admins.json / audit.log เขียนแบบไฟล์)
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 3011,
        // ค่าอื่นอ่านจาก .env.local ในโฟลเดอร์นี้
      },
      time: true,
    },
  ],
};
