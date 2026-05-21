import express from 'express';
import { query } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';
import { checkAILimit, incrementAIUsage } from '../middleware/permissions.js';

const router = express.Router();

/**
 * AI 数据库分析
 * POST /api/ai/analyze
 */
router.post('/analyze', authenticateToken, checkAILimit, async (req, res) => {
  // 🔥 增加超时时间到 10 分钟，支持大数据量分析
  req.setTimeout(600000); // 10 分钟
  res.setTimeout(600000);
  
  try {
    const userId = req.user.userId;
    const { project_id, schema_data, analysis_type = 'general', prompt } = req.body;
    
    if (!schema_data) {
      return res.status(400).json({ 
        success: false, 
        error: 'Schema data is required' 
      });
    }
    
    // 这里应该调用实际的 AI 服务（如 OpenAI API）
    // 目前返回模拟数据
    const mockAnalysis = generateMockAnalysis(schema_data, analysis_type);
    
    // 记录 AI 分析日志
    const logResult = await query(
      `INSERT INTO ai_analysis_logs (
        user_id, project_id, analysis_type, input_data, output_data, 
        tokens_used, cost, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      RETURNING id, created_at`,
      [
        userId,
        project_id || null,
        analysis_type,
        JSON.stringify({ schema_data, prompt }),
        JSON.stringify(mockAnalysis),
        mockAnalysis.tokens_used || 0,
        mockAnalysis.cost || 0
      ]
    );
    
    // 增加用户的 AI 使用次数
    await incrementAIUsage(userId);
    
    res.json({
      success: true,
      message: 'Analysis completed',
      analysis: mockAnalysis,
      log_id: logResult.rows[0].id,
      usage: {
        current: req.aiUsage.current + 1,
        limit: req.aiUsage.limit
      }
    });
  } catch (error) {
    console.error('AI analyze error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Analysis failed' 
    });
  }
});

/**
 * 获取 AI 分析历史
 * GET /api/ai/history
 */
router.get('/history', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { limit = 20, offset = 0, project_id } = req.query;
    
    let queryText = `
      SELECT l.id, l.project_id, l.analysis_type, l.created_at,
             p.name as project_name
      FROM ai_analysis_logs l
      LEFT JOIN projects p ON l.project_id = p.id
      WHERE l.user_id = $1
    `;
    
    const params = [userId];
    
    if (project_id) {
      queryText += ` AND l.project_id = $${params.length + 1}`;
      params.push(project_id);
    }
    
    queryText += ` ORDER BY l.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);
    
    const result = await query(queryText, params);
    
    // 获取总数
    let countQuery = 'SELECT COUNT(*) as total FROM ai_analysis_logs WHERE user_id = $1';
    const countParams = [userId];
    
    if (project_id) {
      countQuery += ' AND project_id = $2';
      countParams.push(project_id);
    }
    
    const countResult = await query(countQuery, countParams);
    
    res.json({
      success: true,
      history: result.rows,
      total: parseInt(countResult.rows[0].total),
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (error) {
    console.error('Get AI history error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get history' 
    });
  }
});

/**
 * 获取单个 AI 分析详情
 * GET /api/ai/history/:logId
 */
router.get('/history/:logId', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { logId } = req.params;
    
    const result = await query(
      `SELECT l.id, l.project_id, l.analysis_type, l.input_data, l.output_data,
              l.tokens_used, l.cost, l.created_at,
              p.name as project_name
       FROM ai_analysis_logs l
       LEFT JOIN projects p ON l.project_id = p.id
       WHERE l.id = $1 AND l.user_id = $2`,
      [logId, userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'Analysis log not found' 
      });
    }
    
    res.json({
      success: true,
      log: result.rows[0]
    });
  } catch (error) {
    console.error('Get AI log error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get log' 
    });
  }
});

/**
 * AI 优化建议
 * POST /api/ai/optimize
 */
router.post('/optimize', authenticateToken, checkAILimit, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { project_id, schema_data, optimization_type = 'performance' } = req.body;
    
    if (!schema_data) {
      return res.status(400).json({ 
        success: false, 
        error: 'Schema data is required' 
      });
    }
    
    // 生成优化建议（模拟）
    const suggestions = generateOptimizationSuggestions(schema_data, optimization_type);
    
    // 记录日志
    await query(
      `INSERT INTO ai_analysis_logs (
        user_id, project_id, analysis_type, input_data, output_data, created_at
      ) VALUES ($1, $2, $3, $4, $5, NOW())`,
      [
        userId,
        project_id || null,
        `optimize_${optimization_type}`,
        JSON.stringify({ schema_data, optimization_type }),
        JSON.stringify(suggestions)
      ]
    );
    
    // 增加使用次数
    await incrementAIUsage(userId);
    
    res.json({
      success: true,
      message: 'Optimization suggestions generated',
      suggestions,
      usage: {
        current: req.aiUsage.current + 1,
        limit: req.aiUsage.limit
      }
    });
  } catch (error) {
    console.error('AI optimize error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Optimization failed' 
    });
  }
});

/**
 * AI 关系推断
 * POST /api/ai/infer-relationships
 */
router.post('/infer-relationships', authenticateToken, checkAILimit, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { project_id, tables } = req.body;
    
    if (!tables || !Array.isArray(tables)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Tables array is required' 
      });
    }
    
    // 推断表之间的关系（模拟）
    const relationships = inferRelationships(tables);
    
    // 记录日志
    await query(
      `INSERT INTO ai_analysis_logs (
        user_id, project_id, analysis_type, input_data, output_data, created_at
      ) VALUES ($1, $2, $3, $4, $5, NOW())`,
      [
        userId,
        project_id || null,
        'infer_relationships',
        JSON.stringify({ tables }),
        JSON.stringify(relationships)
      ]
    );
    
    // 增加使用次数
    await incrementAIUsage(userId);
    
    res.json({
      success: true,
      message: 'Relationships inferred',
      relationships,
      usage: {
        current: req.aiUsage.current + 1,
        limit: req.aiUsage.limit
      }
    });
  } catch (error) {
    console.error('AI infer relationships error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Inference failed' 
    });
  }
});

/**
 * 生成模拟分析结果
 */
function generateMockAnalysis(schema_data, analysis_type) {
  const tables = schema_data.tables || [];
  
  return {
    analysis_type,
    summary: `分析了 ${tables.length} 个表的数据库结构`,
    insights: [
      {
        type: 'info',
        title: '数据库结构概览',
        description: `当前数据库包含 ${tables.length} 个表，总计约 ${tables.reduce((sum, t) => sum + (t.fields?.length || 0), 0)} 个字段。`
      },
      {
        type: 'warning',
        title: '潜在的性能问题',
        description: '发现部分表缺少索引，可能影响查询性能。建议为常用查询字段添加索引。'
      },
      {
        type: 'success',
        title: '命名规范',
        description: '表名和字段名遵循了良好的命名规范，易于理解和维护。'
      }
    ],
    recommendations: [
      '为 user_id 和 created_at 等常用字段添加索引',
      '考虑对大表进行分区以提高查询效率',
      '建议添加外键约束以保证数据完整性'
    ],
    tokens_used: 1500,
    cost: 0.03,
    timestamp: new Date().toISOString()
  };
}

/**
 * 生成优化建议
 */
function generateOptimizationSuggestions(schema_data, optimization_type) {
  const suggestions = [];
  
  if (optimization_type === 'performance') {
    suggestions.push({
      priority: 'high',
      category: '索引优化',
      title: '添加复合索引',
      description: '为频繁一起查询的字段创建复合索引',
      impact: '可提升查询性能 30-50%',
      sql: 'CREATE INDEX idx_user_created ON users(user_id, created_at);'
    });
    
    suggestions.push({
      priority: 'medium',
      category: '查询优化',
      title: '避免 SELECT *',
      description: '只查询需要的字段，减少数据传输量',
      impact: '可减少网络传输 20-40%'
    });
  } else if (optimization_type === 'security') {
    suggestions.push({
      priority: 'high',
      category: '数据安全',
      title: '敏感字段加密',
      description: '对密码、身份证等敏感信息进行加密存储',
      impact: '提高数据安全性'
    });
  }
  
  return {
    optimization_type,
    suggestions,
    total_count: suggestions.length,
    high_priority: suggestions.filter(s => s.priority === 'high').length
  };
}

/**
 * 推断表关系
 */
function inferRelationships(tables) {
  const relationships = [];
  
  // 简单的关系推断逻辑
  tables.forEach((table, i) => {
    tables.slice(i + 1).forEach(otherTable => {
      // 查找可能的外键关系
      table.fields?.forEach(field => {
        if (field.name.endsWith('_id') || field.name.includes('_id_')) {
          const possibleRef = field.name.replace('_id', '');
          if (otherTable.name.toLowerCase().includes(possibleRef.toLowerCase())) {
            relationships.push({
              from_table: table.name,
              from_field: field.name,
              to_table: otherTable.name,
              to_field: 'id',
              relationship_type: 'many-to-one',
              confidence: 0.8
            });
          }
        }
      });
    });
  });
  
  return {
    relationships,
    total_count: relationships.length,
    confidence_threshold: 0.7
  };
}

export default router;