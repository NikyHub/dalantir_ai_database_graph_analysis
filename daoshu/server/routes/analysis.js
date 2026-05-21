import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import pool from '../config/database.js';

const router = express.Router();

/**
 * 保存分析结果
 * POST /api/analysis/save
 */
router.post('/save', authenticateToken, async (req, res) => {
  const { analysisType, graphDBName, analysisTitle, analysisParams, analysisResult } = req.body;
  const userId = req.user.id;

  try {
    const result = await pool.query(
      `INSERT INTO analysis_history 
       (user_id, analysis_type, graph_db_name, analysis_title, analysis_params, analysis_result, status) 
       VALUES ($1, $2, $3, $4, $5, $6, 'completed')
       RETURNING id`,
      [userId, analysisType, graphDBName, analysisTitle, JSON.stringify(analysisParams), JSON.stringify(analysisResult)]
    );

    res.json({
      success: true,
      data: {
        id: result.rows[0].id,
        message: '分析结果已保存'
      }
    });
  } catch (error) {
    console.error('保存分析结果失败:', error);
    res.status(500).json({
      success: false,
      error: '保存分析结果失败'
    });
  }
});

/**
 * 获取用户的分析历史列表
 * GET /api/analysis/history
 */
router.get('/history', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const { analysisType, graphDBName, page = 1, pageSize = 20 } = req.query;
  
  try {
    let query = `
      SELECT 
        ah.*,
        (SELECT COUNT(*) FROM analysis_favorites WHERE analysis_id = ah.id) as favorite_count,
        (SELECT COUNT(*) FROM analysis_favorites WHERE analysis_id = ah.id AND user_id = $1) as is_favorited,
        (SELECT STRING_AGG(tag_name, ',') FROM analysis_tags WHERE analysis_id = ah.id) as tags
      FROM analysis_history ah
      WHERE ah.user_id = $1
    `;
    
    const params = [userId];
    let paramIndex = 2;
    
    if (analysisType) {
      query += ` AND ah.analysis_type = $${paramIndex}`;
      params.push(analysisType);
      paramIndex++;
    }
    
    if (graphDBName) {
      query += ` AND ah.graph_db_name = $${paramIndex}`;
      params.push(graphDBName);
      paramIndex++;
    }
    
    query += ' ORDER BY ah.created_at DESC';
    
    // 分页
    const offset = (page - 1) * pageSize;
    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(parseInt(pageSize), offset);
    
    const result = await pool.query(query, params);
    
    // 获取总数
    let countQuery = 'SELECT COUNT(*) as total FROM analysis_history WHERE user_id = $1';
    const countParams = [userId];
    let countParamIndex = 2;
    
    if (analysisType) {
      countQuery += ` AND analysis_type = $${countParamIndex}`;
      countParams.push(analysisType);
      countParamIndex++;
    }
    
    if (graphDBName) {
      countQuery += ` AND graph_db_name = $${countParamIndex}`;
      countParams.push(graphDBName);
    }
    
    const countResult = await pool.query(countQuery, countParams);
    
    // 格式化结果
    const formattedRows = result.rows.map(row => ({
      ...row,
      is_favorited: parseInt(row.is_favorited) > 0,
      tags: row.tags ? row.tags.split(',') : []
    }));
    
    res.json({
      success: true,
      data: {
        list: formattedRows,
        total: parseInt(countResult.rows[0].total),
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      }
    });
  } catch (error) {
    console.error('获取分析历史失败:', error);
    res.status(500).json({
      success: false,
      error: '获取分析历史失败'
    });
  }
});

/**
 * 获取单个分析详情
 * GET /api/analysis/:id
 */
router.get('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  
  try {
    const result = await pool.query(
      `SELECT 
        ah.*,
        (SELECT COUNT(*) FROM analysis_favorites WHERE analysis_id = ah.id AND user_id = $1) as is_favorited,
        (SELECT STRING_AGG(tag_name, ',') FROM analysis_tags WHERE analysis_id = ah.id) as tags
       FROM analysis_history ah
       WHERE ah.id = $2 AND ah.user_id = $1`,
      [userId, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: '分析记录不存在'
      });
    }
    
    const analysis = {
      ...result.rows[0],
      is_favorited: parseInt(result.rows[0].is_favorited) > 0,
      tags: result.rows[0].tags ? result.rows[0].tags.split(',') : []
    };
    
    res.json({
      success: true,
      data: analysis
    });
  } catch (error) {
    console.error('获取分析详情失败:', error);
    res.status(500).json({
      success: false,
      error: '获取分析详情失败'
    });
  }
});

/**
 * 删除分析记录
 * DELETE /api/analysis/:id
 */
router.delete('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  
  try {
    const result = await pool.query(
      'DELETE FROM analysis_history WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    
    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: '分析记录不存在或无权删除'
      });
    }
    
    res.json({
      success: true,
      message: '分析记录已删除'
    });
  } catch (error) {
    console.error('删除分析记录失败:', error);
    res.status(500).json({
      success: false,
      error: '删除分析记录失败'
    });
  }
});

/**
 * 收藏/取消收藏分析
 * POST /api/analysis/:id/favorite
 */
router.post('/:id/favorite', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  
  try {
    // 检查分析是否存在
    const analysis = await pool.query(
      'SELECT id FROM analysis_history WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    
    if (analysis.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: '分析记录不存在'
      });
    }
    
    // 检查是否已收藏
    const existing = await pool.query(
      'SELECT id FROM analysis_favorites WHERE user_id = $1 AND analysis_id = $2',
      [userId, id]
    );
    
    if (existing.rows.length > 0) {
      // 取消收藏
      await pool.query(
        'DELETE FROM analysis_favorites WHERE user_id = $1 AND analysis_id = $2',
        [userId, id]
      );
      
      res.json({
        success: true,
        data: { favorited: false },
        message: '已取消收藏'
      });
    } else {
      // 添加收藏
      await pool.query(
        'INSERT INTO analysis_favorites (user_id, analysis_id) VALUES ($1, $2)',
        [userId, id]
      );
      
      res.json({
        success: true,
        data: { favorited: true },
        message: '已收藏'
      });
    }
  } catch (error) {
    console.error('收藏操作失败:', error);
    res.status(500).json({
      success: false,
      error: '收藏操作失败'
    });
  }
});

/**
 * 添加标签
 * POST /api/analysis/:id/tags
 */
router.post('/:id/tags', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { tags } = req.body;
  const userId = req.user.id;
  
  if (!Array.isArray(tags) || tags.length === 0) {
    return res.status(400).json({
      success: false,
      error: '标签格式不正确'
    });
  }
  
  try {
    // 检查分析是否存在
    const analysis = await pool.query(
      'SELECT id FROM analysis_history WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    
    if (analysis.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: '分析记录不存在'
      });
    }
    
    // 删除旧标签
    await pool.query('DELETE FROM analysis_tags WHERE analysis_id = $1', [id]);
    
    // 添加新标签
    if (tags.length > 0) {
      const values = tags.map((tag, index) => `($1, $${index + 2})`).join(',');
      const params = [id, ...tags];
      await pool.query(
        `INSERT INTO analysis_tags (analysis_id, tag_name) VALUES ${values}`,
        params
      );
    }
    
    res.json({
      success: true,
      message: '标签已更新'
    });
  } catch (error) {
    console.error('更新标签失败:', error);
    res.status(500).json({
      success: false,
      error: '更新标签失败'
    });
  }
});

/**
 * 获取收藏的分析列表
 * GET /api/analysis/favorites/list
 */
router.get('/favorites/list', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const { page = 1, pageSize = 20 } = req.query;
  
  try {
    const offset = (page - 1) * pageSize;
    
    const result = await pool.query(
      `SELECT 
        ah.*,
        af.created_at as favorited_at,
        (SELECT STRING_AGG(tag_name, ',') FROM analysis_tags WHERE analysis_id = ah.id) as tags
       FROM analysis_history ah
       INNER JOIN analysis_favorites af ON ah.id = af.analysis_id
       WHERE af.user_id = $1
       ORDER BY af.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, parseInt(pageSize), offset]
    );
    
    const countResult = await pool.query(
      'SELECT COUNT(*) as total FROM analysis_favorites WHERE user_id = $1',
      [userId]
    );
    
    const formattedRows = result.rows.map(row => ({
      ...row,
      is_favorited: true,
      tags: row.tags ? row.tags.split(',') : []
    }));
    
    res.json({
      success: true,
      data: {
        list: formattedRows,
        total: parseInt(countResult.rows[0].total),
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      }
    });
  } catch (error) {
    console.error('获取收藏列表失败:', error);
    res.status(500).json({
      success: false,
      error: '获取收藏列表失败'
    });
  }
});

export default router;
