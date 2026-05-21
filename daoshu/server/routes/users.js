import express from 'express';
import bcrypt from 'bcrypt';
import { query } from '../config/database.js';
import { generateToken, authenticateToken } from '../middleware/auth.js';
import { getUserLimits } from '../middleware/permissions.js';

const router = express.Router();

/**
 * 用户注册（开发模式 - 简化版）
 * POST /api/users/register
 */
router.post('/register', async (req, res) => {
  try {
    const { email, password, nickname, subscription_plan = 'free' } = req.body;
    
    // 验证必填字段
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email and password are required' 
      });
    }
    
    // 检查邮箱是否已存在
    const existingUser = await query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );
    
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ 
        success: false, 
        error: 'Email already registered' 
      });
    }
    
    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // 根据订阅计划设置限制
    const limits = {
      free: { ai_limit: 3, max_tables: 5 },
      pro: { ai_limit: 50, max_tables: 50 },
      enterprise: { ai_limit: 999999, max_tables: 999999 }
    };
    
    const planLimits = limits[subscription_plan] || limits.free;
    
    // 创建用户
    const result = await query(
      `INSERT INTO users (
        email, password_hash, nickname, subscription_plan, 
        ai_analysis_limit, max_tables, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
      RETURNING id, email, nickname, subscription_plan, ai_analysis_count, ai_analysis_limit, max_tables`,
      [email, hashedPassword, nickname || email.split('@')[0], subscription_plan, planLimits.ai_limit, planLimits.max_tables]
    );
    
    const user = result.rows[0];
    
    // 生成 Token
    const token = generateToken(user.id, user.email);
    
    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        subscription_plan: user.subscription_plan,
        ai_analysis_count: user.ai_analysis_count,
        ai_analysis_limit: user.ai_analysis_limit,
        max_tables: user.max_tables
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Registration failed' 
    });
  }
});

/**
 * 用户登录
 * POST /api/users/login
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email and password are required' 
      });
    }
    
    // 查找用户
    const result = await query(
      `SELECT id, email, password_hash, nickname, avatar_url, subscription_plan, 
              ai_analysis_count, ai_analysis_limit, max_tables
       FROM users WHERE email = $1`,
      [email]
    );
    
    if (result.rows.length === 0) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid email or password' 
      });
    }
    
    const user = result.rows[0];
    
    // 验证密码
    const validPassword = await bcrypt.compare(password, user.password_hash);
    
    if (!validPassword) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid email or password' 
      });
    }
    
    // 更新最后登录时间
    await query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [user.id]
    );
    
    // 生成 Token
    const token = generateToken(user.id, user.email);
    
    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        avatar_url: user.avatar_url,
        subscription_plan: user.subscription_plan,
        ai_analysis_count: user.ai_analysis_count,
        ai_analysis_limit: user.ai_analysis_limit,
        max_tables: user.max_tables
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Login failed' 
    });
  }
});

/**
 * 获取当前用户信息
 * GET /api/users/me
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const result = await query(
      `SELECT id, email, phone, nickname, avatar_url, subscription_plan,
              ai_analysis_count, ai_analysis_limit, max_tables,
              created_at, last_login_at
       FROM users WHERE id = $1`,
      [req.user.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }
    
    const user = result.rows[0];
    
    // 获取用户限制信息
    const limits = await getUserLimits(user.id);
    
    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        nickname: user.nickname,
        avatar_url: user.avatar_url,
        subscription_plan: user.subscription_plan,
        ai_analysis_count: user.ai_analysis_count,
        ai_analysis_limit: user.ai_analysis_limit,
        max_tables: user.max_tables,
        created_at: user.created_at,
        last_login_at: user.last_login_at,
        limits
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get user info' 
    });
  }
});

/**
 * 更新用户信息
 * PUT /api/users/me
 */
router.put('/me', authenticateToken, async (req, res) => {
  try {
    const { nickname, avatar_url } = req.body;
    const userId = req.user.userId;
    
    const updates = [];
    const values = [];
    let paramIndex = 1;
    
    if (nickname !== undefined) {
      updates.push(`nickname = $${paramIndex++}`);
      values.push(nickname);
    }
    
    if (avatar_url !== undefined) {
      updates.push(`avatar_url = $${paramIndex++}`);
      values.push(avatar_url);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'No fields to update' 
      });
    }
    
    updates.push(`updated_at = NOW()`);
    values.push(userId);
    
    const result = await query(
      `UPDATE users SET ${updates.join(', ')} 
       WHERE id = $${paramIndex}
       RETURNING id, email, nickname, avatar_url, subscription_plan`,
      values
    );
    
    res.json({
      success: true,
      message: 'User updated successfully',
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to update user' 
    });
  }
});

/**
 * 获取用户使用统计
 * GET /api/users/stats
 */
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // 获取用户限制信息
    const limits = await getUserLimits(userId);
    
    if (!limits) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }
    
    // 获取最近的 AI 分析记录
    const recentAnalysis = await query(
      `SELECT id, analysis_type, created_at 
       FROM ai_analysis_logs 
       WHERE user_id = $1 
       ORDER BY created_at DESC 
       LIMIT 10`,
      [userId]
    );
    
    res.json({
      success: true,
      stats: {
        limits,
        recentAnalysis: recentAnalysis.rows
      }
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get stats' 
    });
  }
});

/**
 * 模拟登录（开发模式）
 * POST /api/users/mock-login
 */
router.post('/mock-login', async (req, res) => {
  try {
    const { subscription_plan = 'free' } = req.body;
    
    // 创建或获取测试用户
    const email = `test_${subscription_plan}@daoshu.tech`;
    
    let result = await query(
      'SELECT id, email, nickname, subscription_plan, ai_analysis_count, ai_analysis_limit, max_tables FROM users WHERE email = $1',
      [email]
    );
    
    let user;
    
    if (result.rows.length === 0) {
      // 创建测试用户
      const limits = {
        free: { ai_limit: 3, max_tables: 5 },
        pro: { ai_limit: 50, max_tables: 50 },
        enterprise: { ai_limit: 999999, max_tables: 999999 }
      };
      
      const planLimits = limits[subscription_plan] || limits.free;
      
      result = await query(
        `INSERT INTO users (
          email, password_hash, nickname, subscription_plan, 
          ai_analysis_limit, max_tables, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
        RETURNING id, email, nickname, subscription_plan, ai_analysis_count, ai_analysis_limit, max_tables`,
        [email, 'mock', `测试用户(${subscription_plan})`, subscription_plan, planLimits.ai_limit, planLimits.max_tables]
      );
      
      user = result.rows[0];
    } else {
      user = result.rows[0];
    }
    
    // 生成 Token
    const token = generateToken(user.id, user.email);
    
    res.json({
      success: true,
      message: 'Mock login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        subscription_plan: user.subscription_plan,
        ai_analysis_count: user.ai_analysis_count,
        ai_analysis_limit: user.ai_analysis_limit,
        max_tables: user.max_tables
      }
    });
  } catch (error) {
    console.error('Mock login error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Mock login failed' 
    });
  }
});

export default router;