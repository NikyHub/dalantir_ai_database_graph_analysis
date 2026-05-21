/**
 * 流式数据采样服务
 * 🔥 针对10亿级数据量优化，避免内存溢出
 */

import mysql from 'mysql2/promise';
import { Transform } from 'stream';

class StreamingSampleService {
  constructor() {
    this.batchSize = 1000; // 🔥 批量处理大小，避免栈溢出
    this.maxMemory = 2 * 1024 * 1024 * 1024; // 2GB内存限制（支持大数据量）
  }

  /**
   * 流式采样单个表
   * @param {Object} connection - 数据库连接配置
   * @param {string} tableName - 表名
   * @param {number} limit - 采样限制（null表示全量）
   * @param {Function} onProgress - 进度回调
   */
  async streamSampleTable(connection, tableName, limit = null, onProgress = null) {
    const conn = await mysql.createConnection(connection);
    
    try {
      // 1. 获取表总行数
      const [countResult] = await conn.query(`SELECT COUNT(*) as total FROM \`${tableName}\``);
      const totalRows = countResult[0].total;
      
      console.log(`📊 表 ${tableName}: 总行数 ${totalRows}`);
      
      // 2. 🔥 Palantir风格的智能采样策略
      let samplesToFetch;
      let strategy;
      
      if (limit !== null) {
        // 用户指定了限制，使用用户指定的值
        samplesToFetch = Math.min(limit, totalRows);
        strategy = 'user_defined';
      } else if (totalRows < 10000) {
        // 小表：全量导入
        samplesToFetch = totalRows;
        strategy = 'full';
      } else if (totalRows < 100000) {
        // 中表：采样5000行
        samplesToFetch = 5000;
        strategy = 'medium_sample';
      } else {
        // 大表：采样10000行
        samplesToFetch = 10000;
        strategy = 'large_sample';
      }
      
      console.log(`📊 采样策略: ${strategy}, 总行数 ${totalRows}, 采样 ${samplesToFetch} 行 (${(samplesToFetch/totalRows*100).toFixed(2)}%)`);
      
      // 3. 流式读取数据
      const samples = [];
      const columnStats = {};
      let processedRows = 0;
      
      // 使用游标方式分批读取
      const batchCount = Math.ceil(samplesToFetch / this.batchSize);
      
      for (let batch = 0; batch < batchCount; batch++) {
        const offset = batch * this.batchSize;
        const batchLimit = Math.min(this.batchSize, samplesToFetch - offset);
        
        const [rows] = await conn.query(
          `SELECT * FROM \`${tableName}\` LIMIT ${batchLimit} OFFSET ${offset}`
        );
        
        // 🔥 优化：逐行添加，避免展开运算符导致栈溢出
        for (const row of rows) {
          samples.push(row);
        }
        this.updateColumnStats(rows, columnStats);
        
        processedRows += rows.length;
        
        // 进度回调
        if (onProgress) {
          onProgress({
            tableName,
            processed: processedRows,
            total: samplesToFetch,
            percentage: (processedRows / samplesToFetch * 100).toFixed(2)
          });
        }
        
        // 内存检查
        const memUsage = process.memoryUsage().heapUsed;
        if (memUsage > this.maxMemory) {
          console.warn(`⚠️ 内存使用超过限制: ${(memUsage / 1024 / 1024).toFixed(2)}MB`);
          break;
        }
      }
      
      // 🔥 Palantir风格：采样数据 + 全量统计
      // 计算采样数据的统计信息
      const sampleStatistics = this.calculateFinalStats(columnStats, samples.length);
      
      // 🔥 获取全量统计信息（在MySQL执行聚合查询，很快）
      let fullStatistics = null;
      if (samples.length < totalRows) {
        console.log(`📊 获取全量统计信息（总行数: ${totalRows}）...`);
        fullStatistics = await this.getFullTableStatistics(conn, tableName, totalRows);
      }
      
      console.log(`📊 返回数据: ${samples.length} 行采样 + 全量统计`);
      
      return {
        tableName,
        totalRows,
        sampledRows: samples.length,
        samplingStrategy: strategy,
        samplingRatio: (samples.length / totalRows * 100).toFixed(2) + '%',
        rows: samples, // 🔥 采样数据
        sampleStatistics, // 采样数据的统计
        fullStatistics, // 🔥 全量统计（Palantir风格）
        fullDataAvailable: samples.length === totalRows
      };
      
    } finally {
      await conn.end();
    }
  }

  /**
   * 批量流式采样所有表
   */
  async streamSampleAllTables(connection, tableNames, limit = null, onProgress = null) {
    const results = {};
    
    for (let i = 0; i < tableNames.length; i++) {
      const tableName = tableNames[i];
      
      try {
        console.log(`\n🔄 [${i + 1}/${tableNames.length}] 采样表: ${tableName}`);
        
        const result = await this.streamSampleTable(
          connection,
          tableName,
          limit,
          (progress) => {
            if (onProgress) {
              onProgress({
                ...progress,
                tableIndex: i + 1,
                totalTables: tableNames.length
              });
            }
          }
        );
        
        results[tableName] = result;
        
        // 强制垃圾回收（如果可用）
        if (global.gc) {
          global.gc();
        }
        
      } catch (error) {
        console.error(`❌ 采样表 ${tableName} 失败:`, error.message);
        results[tableName] = {
          error: error.message,
          tableName
        };
      }
    }
    
    return results;
  }

  /**
   * 更新列统计信息（增量）- 优化版，避免栈溢出
   */
  updateColumnStats(rows, columnStats) {
    if (rows.length === 0) return;
    
    const columns = Object.keys(rows[0]);
    
    columns.forEach(column => {
      if (!columnStats[column]) {
        columnStats[column] = {
          nullCount: 0,
          uniqueValues: new Set(),
          totalCount: 0,
          dataTypes: new Set()
        };
      }
      
      const stats = columnStats[column];
      
      rows.forEach(row => {
        const value = row[column];
        stats.totalCount++;
        
        if (value === null || value === undefined) {
          stats.nullCount++;
        } else {
          // 🔥 优化：安全地转换为字符串，避免栈溢出
          try {
            let strValue;
            if (typeof value === 'object') {
              // 对象类型：使用安全的序列化
              strValue = this.safeStringify(value);
            } else {
              // 基本类型：直接转换
              strValue = String(value);
            }
            
            // 🔥 限制唯一值数量，避免内存溢出
            if (stats.uniqueValues.size < 10000) {
              stats.uniqueValues.add(strValue);
            }
          } catch (error) {
            // 转换失败，跳过
            console.warn(`⚠️ 无法转换值: ${column}`, error.message);
          }
          
          stats.dataTypes.add(typeof value);
        }
      });
    });
  }

  /**
   * 安全的字符串化（避免栈溢出）
   */
  safeStringify(obj, maxLength = 100) {
    if (obj === null) return 'null';
    if (obj === undefined) return 'undefined';
    
    try {
      // 尝试使用 JSON.stringify，但限制长度
      const str = JSON.stringify(obj);
      return str.length > maxLength ? str.substring(0, maxLength) + '...' : str;
    } catch (error) {
      // 如果失败（循环引用等），返回类型信息
      return `[${obj.constructor?.name || 'Object'}]`;
    }
  }

  /**
   * 计算最终统计信息
   */
  calculateFinalStats(columnStats, totalRows) {
    const finalStats = {};
    
    Object.entries(columnStats).forEach(([column, stats]) => {
      finalStats[column] = {
        nullCount: stats.nullCount,
        nullRate: ((stats.nullCount / totalRows) * 100).toFixed(2) + '%',
        uniqueCount: stats.uniqueValues.size,
        dataType: this.inferDataType(stats.dataTypes),
        totalCount: stats.totalCount
      };
      
      // 清理Set以释放内存
      stats.uniqueValues.clear();
      stats.dataTypes.clear();
    });
    
    return finalStats;
  }

  /**
   * 推断数据类型
   */
  inferDataType(dataTypes) {
    if (dataTypes.has('number')) return 'number';
    if (dataTypes.has('boolean')) return 'boolean';
    if (dataTypes.has('object')) return 'object';
    return 'string';
  }

  /**
   * 获取内存使用情况
   */
  getMemoryUsage() {
    const usage = process.memoryUsage();
    return {
      heapUsed: (usage.heapUsed / 1024 / 1024).toFixed(2) + ' MB',
      heapTotal: (usage.heapTotal / 1024 / 1024).toFixed(2) + ' MB',
      external: (usage.external / 1024 / 1024).toFixed(2) + ' MB',
      rss: (usage.rss / 1024 / 1024).toFixed(2) + ' MB'
    };
  }

  /**
   * 🔥 Palantir风格：获取全量统计信息
   * 在MySQL执行聚合查询，速度很快（即使18M行也只需几秒）
   */
  async getFullTableStatistics(connection, tableName, totalRows) {
    console.log(`  📊 执行全量统计查询...`);
    const startTime = Date.now();
    
    try {
      // 获取表的所有列名
      const [columns] = await connection.query(`
        SELECT COLUMN_NAME, DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
      `, [tableName]);
      
      const stats = {
        totalRows,
        columns: {},
        executionTime: 0
      };
      
      // 为每个列执行统计查询
      for (const col of columns) {
        const columnName = col.COLUMN_NAME;
        const dataType = col.DATA_TYPE;
        
        try {
          // 根据数据类型执行不同的统计
          if (['int', 'bigint', 'decimal', 'float', 'double'].includes(dataType)) {
            // 数值类型：计算聚合统计
            const [result] = await connection.query(`
              SELECT
                COUNT(*) as count,
                COUNT(DISTINCT \`${columnName}\`) as uniqueCount,
                COUNT(\`${columnName}\`) as nonNullCount,
                AVG(\`${columnName}\`) as avg,
                MIN(\`${columnName}\`) as min,
                MAX(\`${columnName}\`) as max,
                STDDEV(\`${columnName}\`) as stddev
              FROM \`${tableName}\`
            `);
            
            stats.columns[columnName] = {
              dataType,
              ...result[0],
              nullCount: totalRows - result[0].nonNullCount,
              nullRate: ((totalRows - result[0].nonNullCount) / totalRows * 100).toFixed(2) + '%'
            };
          } else {
            // 文本/日期类型：基础统计
            const [result] = await connection.query(`
              SELECT
                COUNT(*) as count,
                COUNT(DISTINCT \`${columnName}\`) as uniqueCount,
                COUNT(\`${columnName}\`) as nonNullCount
              FROM \`${tableName}\`
            `);
            
            stats.columns[columnName] = {
              dataType,
              ...result[0],
              nullCount: totalRows - result[0].nonNullCount,
              nullRate: ((totalRows - result[0].nonNullCount) / totalRows * 100).toFixed(2) + '%'
            };
          }
        } catch (error) {
          console.warn(`  ⚠️ 列 ${columnName} 统计失败:`, error.message);
          stats.columns[columnName] = {
            dataType,
            error: error.message
          };
        }
      }
      
      stats.executionTime = Date.now() - startTime;
      console.log(`  ✅ 全量统计完成，耗时: ${stats.executionTime}ms`);
      
      return stats;
    } catch (error) {
      console.error(`  ❌ 全量统计失败:`, error);
      return null;
    }
  }
}

export default new StreamingSampleService();
