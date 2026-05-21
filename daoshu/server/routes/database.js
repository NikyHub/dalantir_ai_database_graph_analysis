/**
 * 数据库连接与数据采样路由
 * 从 server/index.js 提取的数据库相关API
 */

import express from 'express';
import mysql from 'mysql2/promise';
import databaseConnector from '../services/databaseConnector.js';
import streamingSampleService from '../services/streamingSampleService.js';
import { calculateColumnStats } from '../utils/dataUtils.js';

const router = express.Router();

// 数据库连接池缓存
const pools = new Map();

// 测试连接并获取数据库列表
router.post('/connect', async (req, res) => {
  const { type = 'mysql', host, port, user, password, database } = req.body;

  try {
    console.log(`🔌 尝试连接 ${type} 数据库: ${host}:${port}/${database}`);

    const dbConnection = await databaseConnector.createConnection(type, {
      host, port, user, password, database
    });

    // 如果指定了数据库，获取表结构
    if (database) {
      const tableNames = await dbConnection.getTables();
      console.log(`✅ 找到 ${tableNames.length} 个表`);

      const schema = {};
      for (const table of tableNames) {
        schema[table] = await dbConnection.getSchema(table);
      }

      await dbConnection.close();
      res.json({
        success: true,
        message: 'Connected successfully',
        type,
        tables: tableNames,
        schema
      });
    } else {
      await dbConnection.close();
      res.json({ success: true, message: 'Connection verified', type });
    }
  } catch (error) {
    console.error('❌ 连接失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 数据采样API
router.post('/sample-table', async (req, res) => {
  const { host, port, user, password, database, table, limit } = req.body;

  try {
    const connection = await mysql.createConnection({
      host, port: port || 3306, user, password, database
    });

    const limitClause = limit ? `LIMIT ${limit}` : '';
    const [rows] = await connection.query(`SELECT * FROM \`${table}\` ${limitClause}`);

    const columnStats = calculateColumnStats(rows);
    await connection.end();

    res.json({
      success: true,
      tableName: table,
      sampleSize: rows.length,
      preview: rows,
      statistics: columnStats
    });
  } catch (error) {
    console.error('Sample failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 批量采样所有表
router.post('/sample-all-tables', async (req, res) => {
  const { host, port, user, password, database, tables, limit } = req.body;

  try {
    const connection = {
      host, port: port || 3306, user, password, database
    };

    console.log(`🚀 开始批量采样 ${tables.length} 个表...`);

    const results = await streamingSampleService.streamSampleAllTables(
      connection, tables, limit,
      (progress) => {
        console.log(`📈 进度: ${progress.tableName} - ${progress.percentage}%`);
      }
    );

    const formattedResults = {};
    Object.entries(results).forEach(([tableName, result]) => {
      if (result.error) {
        formattedResults[tableName] = { error: result.error };
      } else {
        let statistics;
        if (result.fullStatistics && result.fullStatistics.columns) {
          statistics = result.fullStatistics.columns;
        } else {
          statistics = result.sampleStatistics;
        }

        formattedResults[tableName] = {
          sampleSize: result.sampledRows,
          statistics: statistics,
          preview: result.rows,
          allRows: result.rows,
          totalRows: result.totalRows
        };
      }
    });

    res.json({
      success: true,
      results: formattedResults,
      memoryUsage: streamingSampleService.getMemoryUsage()
    });
  } catch (error) {
    console.error('Batch sample failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 流式采样API - 支持10亿级数据
router.post('/stream-sample-all-tables', async (req, res) => {
  const { host, port, user, password, database, tables, limit } = req.body;

  try {
    const connection = {
      host, port: port || 3306, user, password, database
    };

    console.log(`🚀 开始流式采样 ${tables.length} 个表...`);

    const results = await streamingSampleService.streamSampleAllTables(
      connection, tables, limit,
      (progress) => {
        console.log(`📈 进度: ${progress.tableName} - ${progress.percentage}%`);
      }
    );

    res.json({
      success: true,
      results,
      memoryUsage: streamingSampleService.getMemoryUsage()
    });
  } catch (error) {
    console.error('Stream sample failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 聚合查询API - 执行统计查询
router.post('/aggregate-query', async (req, res) => {
  const { host, port, user, password, database, query, timeout } = req.body;

  // 安全检查：只允许SELECT语句
  if (!query.trim().toLowerCase().startsWith('select')) {
    return res.status(400).json({ success: false, error: 'Only SELECT queries are allowed' });
  }

  // 检查危险关键字
  const dangerousKeywords = ['drop', 'delete', 'update', 'insert', 'alter', 'create', 'truncate'];
  const lowerQuery = query.toLowerCase();
  for (const keyword of dangerousKeywords) {
    if (lowerQuery.includes(keyword)) {
      return res.status(400).json({ success: false, error: `Keyword '${keyword}' is not allowed` });
    }
  }

  try {
    const connection = await mysql.createConnection({
      host, port: port || 3306, user, password, database,
      connectTimeout: timeout || 30000
    });

    const [results] = await connection.execute(query);
    await connection.end();

    res.json({
      success: true,
      results,
      rowCount: results.length
    });
  } catch (error) {
    console.error('Query failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 执行 SQL 查询 (用于数据预览)
router.post('/query', async (req, res) => {
  const { host, port, user, password, database, sql } = req.body;

  if (!sql.trim().toLowerCase().startsWith('select')) {
    return res.status(400).json({ success: false, error: 'Only SELECT queries are allowed in this mode.' });
  }

  try {
    const connection = await mysql.createConnection({
      host, port: port || 3306, user, password, database
    });

    const [rows] = await connection.execute(sql);
    await connection.end();

    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
