/**
 * 图数据库相关API路由
 */

import express from 'express';
import { getOntologyBrain } from '../services/ontologyBrain.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * 注册图数据库
 * POST /api/graph/register
 * 本地版本：移除认证要求
 */
router.post('/register', async (req, res) => {
  try {
    const { name, type, config } = req.body;
    const userId = 'local_user'; // 本地版本使用固定用户ID

    if (!name || !type) {
      return res.status(400).json({
        success: false,
        error: 'name和type是必需的'
      });
    }

    const brain = getOntologyBrain();
    const result = await brain.registerGraphDB(name, type, config || {}, userId);

    res.json({
      success: true,
      message: '图数据库注册成功',
      data: result
    });
  } catch (error) {
    console.error('注册图数据库失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 列出所有图数据库
 * GET /api/graph/list
 * 本地版本：移除认证要求
 */
router.get('/list', async (req, res) => {
  try {
    const userId = 'local_user'; // 本地版本使用固定用户ID
    
    const brain = getOntologyBrain();
    const dbs = brain.listGraphDBs(userId);

    res.json({
      success: true,
      data: dbs
    });
  } catch (error) {
    console.error('获取图数据库列表失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 导入数据到图数据库
 * POST /api/graph/import
 * 本地版本：移除认证要求
 */
router.post('/import', async (req, res) => {
  try {
    const { graphDBName, tables, relationships, sampledData } = req.body;
    const userId = 'local_user'; // 本地版本使用固定用户ID

    if (!graphDBName || !tables || !relationships) {
      return res.status(400).json({
        success: false,
        error: '缺少必需参数'
      });
    }

    const brain = getOntologyBrain();
    const result = await brain.importData(
      graphDBName,
      tables,
      relationships,
      sampledData || {},
      userId
    );

    res.json({
      success: true,
      message: '数据导入成功',
      data: result
    });
  } catch (error) {
    console.error('导入数据失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 提取语义层
 * GET /api/graph/semantic-layer/:graphDBName
 */
router.get('/semantic-layer/:graphDBName', async (req, res) => {
  try {
    const { graphDBName } = req.params;

    const brain = getOntologyBrain();
    const semanticLayer = await brain.extractSemanticLayer(graphDBName);

    res.json({
      success: true,
      data: semanticLayer
    });
  } catch (error) {
    console.error('提取语义层失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 🔥 新增：获取语义层统计摘要（快速加载）
 * GET /api/graph/semantic-summary/:graphDBName
 */
router.get('/semantic-summary/:graphDBName', async (req, res) => {
  try {
    const { graphDBName } = req.params;
    const brain = getOntologyBrain();
    
    // 只返回统计信息，不返回详细数据
    const summary = await brain.getSemanticSummary(graphDBName);

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('获取语义摘要失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 🔥 新增：分页获取核心对象
 * GET /api/graph/core-objects/:graphDBName
 */
router.get('/core-objects/:graphDBName', async (req, res) => {
  try {
    const { graphDBName } = req.params;
    const { page = 1, pageSize = 20, minImportance = 0 } = req.query;
    
    const brain = getOntologyBrain();
    const result = await brain.getCoreObjectsPaginated(
      graphDBName,
      parseInt(page),
      parseInt(pageSize),
      parseFloat(minImportance)
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('获取核心对象失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 🔥 新增：获取关系统计（用于图表展示）
 * GET /api/graph/relationship-stats/:graphDBName
 */
router.get('/relationship-stats/:graphDBName', async (req, res) => {
  try {
    const { graphDBName } = req.params;
    const brain = getOntologyBrain();
    
    const stats = await brain.getRelationshipStatistics(graphDBName);

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('获取关系统计失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 聚合所有语义层
 * GET /api/graph/semantic-layer-aggregate
 */
router.get('/semantic-layer-aggregate', async (req, res) => {
  try {
    const brain = getOntologyBrain();
    const aggregated = await brain.aggregateSemanticLayers();

    res.json({
      success: true,
      data: aggregated
    });
  } catch (error) {
    console.error('聚合语义层失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 准备AI上下文
 * POST /api/graph/ai-context
 */
router.post('/ai-context', async (req, res) => {
  try {
    const options = req.body || {};

    const brain = getOntologyBrain();
    const context = await brain.prepareAIContext(options);

    res.json({
      success: true,
      data: context
    });
  } catch (error) {
    console.error('准备AI上下文失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 🔥 本体精炼(为AI准备结构化上下文)
 * POST /api/graph/refine-ontology
 */
router.post('/refine-ontology', async (req, res) => {
  try {
    const { graphDBName, sampledData, options } = req.body;

    if (!graphDBName) {
      return res.status(400).json({
        success: false,
        error: 'graphDBName是必需的'
      });
    }

    const brain = getOntologyBrain();
    const refinedContext = await brain.prepareRefinedAIContext(
      graphDBName,
      sampledData || {},
      options || {}
    );

    res.json({
      success: true,
      message: '本体精炼完成',
      data: refinedContext
    });
  } catch (error) {
    console.error('本体精炼失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 获取可视化数据
 * POST /api/graph/visualization
 */
router.post('/visualization', async (req, res) => {
  try {
    const options = req.body || {};

    const brain = getOntologyBrain();
    const vizData = await brain.getVisualizationData(options);

    res.json({
      success: true,
      data: vizData
    });
  } catch (error) {
    console.error('获取可视化数据失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 执行自定义查询
 * POST /api/graph/query
 */
router.post('/query', async (req, res) => {
  try {
    const { graphDBName, query } = req.body;

    if (!graphDBName || !query) {
      return res.status(400).json({
        success: false,
        error: 'graphDBName和query是必需的'
      });
    }

    const brain = getOntologyBrain();
    const result = await brain.executeCustomQuery(graphDBName, query);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('执行查询失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 获取系统状态
 * GET /api/graph/status
 */
router.get('/status', async (req, res) => {
  try {
    const brain = getOntologyBrain();
    const status = brain.getSystemStatus();

    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    console.error('获取系统状态失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 清除缓存
 * POST /api/graph/clear-cache
 */
router.post('/clear-cache', async (req, res) => {
  try {
    const brain = getOntologyBrain();
    brain.clearAllCaches();

    res.json({
      success: true,
      message: '缓存已清除'
    });
  } catch (error) {
    console.error('清除缓存失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 注销图数据库
 * DELETE /api/graph/:name
 */
router.delete('/:name', async (req, res) => {
  try {
    const { name } = req.params;

    const brain = getOntologyBrain();
    await brain.unregisterGraphDB(name);

    res.json({
      success: true,
      message: '图数据库已注销'
    });
  } catch (error) {
    console.error('注销图数据库失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 执行Cypher查询
 * POST /api/graph/cypher-query
 */
router.post('/cypher-query', async (req, res) => {
  try {
    const { graphDBName, query } = req.body;

    if (!graphDBName || !query) {
      return res.status(400).json({
        success: false,
        error: '缺少必需参数: graphDBName 和 query'
      });
    }

    const brain = getOntologyBrain();
    const startTime = Date.now();
    
    // 执行Cypher查询
    const result = await brain.executeCypherQuery(graphDBName, query);
    
    const executionTime = Date.now() - startTime;

    res.json({
      success: true,
      data: {
        ...result,
        executionTime
      }
    });
  } catch (error) {
    console.error('Cypher查询失败:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
