import express from 'express';
import jwt from 'jsonwebtoken';

const router = express.Router();

// 延迟导入数据库连接，避免启动时连接失败
let pool = null;
async function getPool() {
  if (!pool) {
    const { default: dbPool } = await import('../config/database.js');
    pool = dbPool;
  }
  return pool;
}

// 验证token
router.get('/verify-token', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ message: '未提供token' });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'your-secret-key-change-in-production'
    );

    const dbPool = await getPool();
    const client = await dbPool.connect();

    try {
      const result = await client.query(
        'SELECT id, phone, nickname, avatar_url FROM users WHERE id = $1',
        [decoded.userId]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({ message: '用户不存在' });
      }

      res.json({
        valid: true,
        user: result.rows[0]
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Token验证失败:', error);
    res.status(401).json({ message: 'Token无效或已过期' });
  }
});

export default router;
