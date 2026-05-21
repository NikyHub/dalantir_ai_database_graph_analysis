/**
 * AI Agent 路由 — 提供 function-call 工具，让AI按需钻取数据
 *
 * 可用工具:
 *   get_table_schema      — 获取表字段定义
 *   get_column_stats      — 获取列统计信息
 *   get_sample_rows       — 获取代表性样本行
 *   query_aggregation     — 执行聚合SQL (安全限制)
 *   get_graph_neighbors   — Neo4j图谱邻居查询
 *   find_anomalies        — 基于统计规则找异常值
 */

import express from 'express';
import { getOntologyBrain } from '../services/ontologyBrain.js';
import aiContextBuilder from '../services/aiContextBuilder.js';
import streamingSampleService from '../services/streamingSampleService.js';

const router = express.Router();

// 内存中的缓存，用于Agent会话
const agentCache = new Map();

/**
 * 注册Agent工具
 * GET /api/agent/tools
 */
router.get('/tools', (req, res) => {
  res.json({
    success: true,
    tools: [
      {
        name: 'get_table_schema',
        description: '获取指定表的完整字段定义（字段名、类型、主键、非空、注释）',
        parameters: { tableName: 'string (required)' }
      },
      {
        name: 'get_column_stats',
        description: '获取指定列的统计信息（空值率、唯一值数、AVG/MIN/MAX/STDDEV）',
        parameters: { tableName: 'string (required)', columnName: 'string (required)' }
      },
      {
        name: 'get_sample_rows',
        description: '获取表的前N行样本数据（默认5行）',
        parameters: { tableName: 'string (required)', limit: 'number (optional, default 5)' }
      },
      {
        name: 'query_aggregation',
        description: '执行聚合SQL查询（只允许SELECT + 聚合函数）',
        parameters: {
          connection: 'object {host, port, user, password, database} (required)',
          sql: 'string (required, only SELECT with aggregate functions)'
        }
      },
      {
        name: 'get_graph_neighbors',
        description: '查询某节点在图谱中的关联节点和关系类型',
        parameters: { nodeLabel: 'string (required)' }
      },
      {
        name: 'find_anomalies',
        description: '基于统计规则找出异常值行（高空值率、极值、偏离均值超过2σ）',
        parameters: { tableName: 'string (required)', connection: 'object (required)' }
      }
    ]
  });
});

/**
 * 执行Agent工具调用
 * POST /api/agent/tool-call
 */
router.post('/tool-call', async (req, res) => {
  const { tool, parameters } = req.body;

  try {
    let result;

    switch (tool) {
      case 'get_table_schema':
        result = await handleGetTableSchema(parameters);
        break;

      case 'get_column_stats':
        result = await handleGetColumnStats(parameters);
        break;

      case 'get_sample_rows':
        result = await handleGetSampleRows(parameters);
        break;

      case 'query_aggregation':
        result = await handleQueryAggregation(parameters);
        break;

      case 'get_graph_neighbors':
        result = await handleGetGraphNeighbors(parameters);
        break;

      case 'find_anomalies':
        result = await handleFindAnomalies(parameters);
        break;

      default:
        return res.status(400).json({
          success: false,
          error: `Unknown tool: ${tool}`
        });
    }

    res.json({ success: true, tool, result });
  } catch (error) {
    console.error(`Tool call [${tool}] failed:`, error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 构建分层_context并分析 (供前端直接调用)
 * POST /api/agent/analyze
 *
 * body: { tables, relationships, graphDBName, sampledData, fullStatistics, graphAnalysis, ontology }
 */
router.post('/analyze', async (req, res) => {
  const { tables, relationships, graphDBName, sampledData, fullStatistics, graphAnalysis, ontology } = req.body;

  try {
    // 1. 获取或构建本体
    let ontologyData = ontology;
    if (!ontologyData && graphDBName) {
      try {
        const brain = getOntologyBrain();
        const refined = await brain.prepareRefinedAIContext(
          graphDBName, sampledData || {},
          { fullStatistics, maxInstances: 5 }
        );
        ontologyData = refined;
      } catch (e) {
        console.warn('⚠️ 本体精炼失败，使用基础上下文:', e.message);
      }
    }

    // 2. 构建分层上下文
    const context = aiContextBuilder.buildLayeredContext({
      tables: tables || [],
      relationships: relationships || [],
      fullStatistics,
      graphAnalysis,
      ontology: ontologyData
    });

    // 3. 生成自然语言上下文
    const nlContext = aiContextBuilder.toNaturalLanguage(context);

    res.json({
      success: true,
      data: {
        context,
        naturalLanguage: nlContext,
        tokenEstimate: context._meta?.estimatedTokens || 0
      }
    });
  } catch (error) {
    console.error('Agent analyze failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== Tool Handlers ====================

/**
 * get_table_schema — 获取表字段定义
 */
async function handleGetTableSchema({ tableName, tables }) {
  if (!tables || !Array.isArray(tables)) {
    // 从agentCache中查找
    tables = agentCache.get('tables') || [];
  }

  const table = tables.find(t => t.name === tableName || t.id === tableName);
  if (!table) {
    return { error: `Table not found: ${tableName}` };
  }

  return {
    name: table.name,
    comment: table.comment || '',
    fields: table.fields?.map(f => ({
      name: f.name,
      type: f.type,
      primary: !!f.primary,
      unique: !!f.unique,
      notNull: !!f.notNull,
      comment: f.comment || ''
    }))
  };
}

/**
 * get_column_stats — 获取列统计
 */
async function handleGetColumnStats({ tableName, columnName, statistics }) {
  if (!statistics) {
    return { error: 'No statistics available' };
  }

  // statistics[tableName] → 优先 fullStatistics.columns，否则 columns
  const tableStats = statistics[tableName];
  if (!tableStats) {
    return { error: `No statistics for table: ${tableName}` };
  }

  const cols = tableStats.fullStatistics?.columns || tableStats.columns;
  const colStats = cols?.[columnName];

  if (!colStats) {
    return { error: `Column not found: ${tableName}.${columnName}` };
  }

  return {
    tableName,
    columnName,
    ...colStats
  };
}

/**
 * get_sample_rows — 获取样本行
 */
async function handleGetSampleRows({ tableName, limit = 5, sampledData }) {
  if (!sampledData) {
    return { error: 'No sampled data available' };
  }

  const tableData = sampledData[tableName];
  if (!tableData || tableData.error) {
    return { error: `No data for table: ${tableName}` };
  }

  const rows = tableData.rows || tableData.allRows || tableData.preview || [];
  if (rows.length === 0) {
    return { tableName, rows: [], message: 'No rows available' };
  }

  return {
    tableName,
    totalRows: tableData.totalRows || rows.length,
    sampleSize: Math.min(limit, rows.length),
    rows: rows.slice(0, limit)
  };
}

/**
 * query_aggregation — 安全聚合查询
 */
async function handleQueryAggregation({ connection, sql }) {
  // 安全检查
  const trimmed = sql.trim();
  const upperSql = trimmed.toUpperCase();

  if (!upperSql.startsWith('SELECT')) {
    return { error: 'Only SELECT queries are allowed' };
  }

  // 必须包含聚合函数
  const aggFuncs = ['COUNT(', 'SUM(', 'AVG(', 'MIN(', 'MAX(', 'STDDEV(', 'GROUP BY'];
  const hasAgg = aggFuncs.some(f => upperSql.includes(f));
  if (!hasAgg) {
    return { error: 'Only aggregate queries with COUNT/SUM/AVG/MIN/MAX/STDDEV/GROUP BY are allowed' };
  }

  // 禁止危险关键字
  const dangerous = ['DROP', 'DELETE', 'UPDATE', 'INSERT', 'ALTER', 'CREATE', 'TRUNCATE', 'INTO ', 'EXEC'];
  for (const kw of dangerous) {
    if (upperSql.includes(kw)) {
      return { error: `Dangerous keyword '${kw}' is not allowed` };
    }
  }

  try {
    const mysql = await import('mysql2/promise');
    const conn = await mysql.default.createConnection({
      host: connection.host,
      port: connection.port || 3306,
      user: connection.user,
      password: connection.password,
      database: connection.database,
      connectTimeout: 30000
    });

    const [results] = await conn.execute(sql);
    await conn.end();

    return {
      sql,
      rowCount: results.length,
      rows: results.slice(0, 100) // 最多返回100行
    };
  } catch (error) {
    return { error: `Query failed: ${error.message}` };
  }
}

/**
 * get_graph_neighbors — Neo4j图谱邻居
 */
async function handleGetGraphNeighbors({ nodeLabel, graphDBName }) {
  if (!graphDBName) {
    // 尝试从缓存获取
    graphDBName = agentCache.get('graphDBName');
  }

  if (!graphDBName) {
    return { error: 'No graph database available. Build ontology first.' };
  }

  try {
    const brain = getOntologyBrain();
    const result = await brain.executeCypherQuery(
      graphDBName,
      `MATCH (n) WHERE labels(n)[0] = $label
       OPTIONAL MATCH (n)-[r]->(m)
       RETURN labels(n)[0] as node, type(r) as relType, labels(m)[0] as target
       LIMIT 30`,
      { label: nodeLabel }
    );

    return {
      node: nodeLabel,
      neighbors: result.records || [],
      count: result.summary?.recordCount || 0
    };
  } catch (error) {
    return { error: `Graph query failed: ${error.message}` };
  }
}

/**
 * find_anomalies — 基于统计找异常值
 */
async function handleFindAnomalies({ tableName, connection, sampledData }) {
  if (!sampledData || !sampledData[tableName]) {
    return { error: `No data for table: ${tableName}` };
  }

  const tableData = sampledData[tableName];
  const rows = tableData.rows || tableData.allRows || [];
  if (rows.length === 0) {
    return { tableName, anomalies: [], message: 'No rows to analyze' };
  }

  const stats = tableData.fullStatistics?.columns || tableData.columns || {};
  const anomalies = [];

  // 找每列的异常行
  for (const [colName, colStats] of Object.entries(stats)) {
    if (!colStats || colStats.error) continue;

    // 高 uniqueCount + 低行数 = 可能是ID列，跳过
    if (colStats.uniqueCount && colStats.uniqueCount === rows.length) continue;

    // 数值列：找偏离均值 > 2σ 的行
    if (colStats.avg !== undefined && colStats.stddev && colStats.stddev > 0) {
      const threshold = 2 * colStats.stddev;
      const avg = parseFloat(colStats.avg);

      for (let i = 0; i < Math.min(rows.length, 1000); i++) {
        const val = parseFloat(rows[i][colName]);
        if (!isNaN(val) && Math.abs(val - avg) > threshold) {
          anomalies.push({
            tableName,
            rowIndex: i,
            column: colName,
            value: val,
            expectedRange: `[${(avg - threshold).toFixed(2)}, ${(avg + threshold).toFixed(2)}]`,
            deviation: `${((Math.abs(val - avg) / colStats.stddev).toFixed(1))}σ`
          });
          if (anomalies.length >= 20) break;
        }
      }
    }

    if (anomalies.length >= 20) break;
  }

  return { tableName, anomalies, anomalyCount: anomalies.length };
}

export default router;
