import axios from 'axios';

// 获取 API 基础 URL
const API_BASE_URL = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5174';

/**
 * 数据管理器 - 管理数据采样、缓存和查询
 */
class DataManager {
  constructor() {
    this.cache = new Map(); // 缓存采样数据
    this.connection = null;  // 数据库连接信息
    this.statistics = new Map(); // 统计信息缓存
  }

  /**
   * 设置数据库连接信息
   */
  setConnection(connectionInfo) {
    this.connection = connectionInfo;
  }

  /**
   * 采样单个表
   * 🔥 全量数据采集：不限制行数，读取全部数据
   */
  async sampleTable(tableName, limit = null) {
    if (!this.connection) {
      throw new Error('Database connection not set');
    }

    try {
      const response = await axios.post(`${API_BASE_URL}/api/sample-table`, {
        ...this.connection,
        table: tableName,
        limit
      });

      if (response.data.success) {
        // 缓存数据
        this.cache.set(tableName, {
          data: response.data.preview,
          sampleSize: response.data.sampleSize,
          timestamp: Date.now()
        });

        // 缓存统计信息
        console.log(`[DataManager] 缓存表 ${tableName} 的统计信息:`, response.data.statistics);
        this.statistics.set(tableName, response.data.statistics);

        return response.data;
      } else {
        throw new Error(response.data.error || 'Sample failed');
      }
    } catch (error) {
      console.error(`Failed to sample table ${tableName}:`, error);
      throw error;
    }
  }

  /**
   * 批量采样所有表
   * 🔥 全量数据采集：不限制行数，读取全部数据
   */
  async sampleAllTables(tableNames, limit = null) {
    if (!this.connection) {
      throw new Error('Database connection not set');
    }

    try {
      const response = await axios.post(`${API_BASE_URL}/api/sample-all-tables`, {
        ...this.connection,
        tables: tableNames,
        limit
      });

      if (response.data.success) {
        // 缓存所有表的数据和统计信息
        Object.entries(response.data.results).forEach(([tableName, result]) => {
          if (!result.error) {
            this.cache.set(tableName, {
              data: result.preview,
              sampleSize: result.sampleSize,
              timestamp: Date.now()
            });
            this.statistics.set(tableName, result.statistics);
          }
        });

        return response.data.results;
      } else {
        throw new Error(response.data.error || 'Batch sample failed');
      }
    } catch (error) {
      console.error('Failed to sample tables:', error);
      throw error;
    }
  }

  /**
   * 执行聚合查询
   */
  async executeAggregation(query, timeout = 30000) {
    if (!this.connection) {
      throw new Error('Database connection not set');
    }

    try {
      const response = await axios.post(`${API_BASE_URL}/api/aggregate-query`, {
        ...this.connection,
        query,
        timeout
      });

      if (response.data.success) {
        return response.data.results;
      } else {
        throw new Error(response.data.error || 'Query failed');
      }
    } catch (error) {
      console.error('Failed to execute query:', error);
      throw error;
    }
  }

  /**
   * 获取缓存的采样数据
   */
  getCachedData(tableName) {
    return this.cache.get(tableName);
  }

  /**
   * 获取缓存的统计信息
   */
  getStatistics(tableName) {
    return this.statistics.get(tableName);
  }

  /**
   * 获取所有统计信息
   */
  getAllStatistics() {
    const stats = {};
    this.statistics.forEach((value, key) => {
      stats[key] = value;
    });
    return stats;
  }

  /**
   * 清除缓存
   */
  clearCache() {
    this.cache.clear();
    this.statistics.clear();
  }

  /**
   * 检查缓存是否过期（默认24小时）
   */
  isCacheExpired(tableName, maxAge = 24 * 60 * 60 * 1000) {
    const cached = this.cache.get(tableName);
    if (!cached) return true;
    return Date.now() - cached.timestamp > maxAge;
  }

  /**
   * 生成数据质量报告
   */
  generateDataQualityReport(tableName) {
    const stats = this.statistics.get(tableName);
    if (!stats) return null;

    const issues = [];
    const warnings = [];

    Object.entries(stats).forEach(([column, columnStats]) => {
      // 检查空值率
      const nullRate = parseFloat(columnStats.nullRate);
      if (nullRate > 50) {
        issues.push({
          type: 'high_null_rate',
          column,
          message: `字段 ${column} 的空值率过高: ${columnStats.nullRate}`,
          severity: 'error'
        });
      } else if (nullRate > 20) {
        warnings.push({
          type: 'moderate_null_rate',
          column,
          message: `字段 ${column} 的空值率较高: ${columnStats.nullRate}`,
          severity: 'warning'
        });
      }

      // 检查唯一值数量
      if (columnStats.uniqueCount === 1) {
        warnings.push({
          type: 'single_value',
          column,
          message: `字段 ${column} 只有一个唯一值，可能是常量`,
          severity: 'info'
        });
      }

      // 检查数据类型一致性
      if (columnStats.dataType === 'unknown') {
        warnings.push({
          type: 'unknown_type',
          column,
          message: `字段 ${column} 的数据类型无法确定`,
          severity: 'warning'
        });
      }
    });

    return {
      tableName,
      totalIssues: issues.length,
      totalWarnings: warnings.length,
      issues,
      warnings,
      overallQuality: this.calculateQualityScore(stats)
    };
  }

  /**
   * 计算数据质量分数（0-100）
   */
  calculateQualityScore(stats) {
    if (!stats || typeof stats !== 'object') {
      return 0;
    }
    
    let score = 100;
    const columns = Object.values(stats);

    columns.forEach(columnStats => {
      if (!columnStats) return;
      
      const nullRate = parseFloat(columnStats.nullRate);
      
      // 空值率扣分
      if (nullRate > 50) {
        score -= 10;
      } else if (nullRate > 20) {
        score -= 5;
      } else if (nullRate > 10) {
        score -= 2;
      }

      // 数据类型未知扣分
      if (columnStats.dataType === 'unknown') {
        score -= 3;
      }
    });

    return Math.max(0, score);
  }

  /**
   * 生成数据分析摘要
   */
  generateAnalysisSummary() {
    console.log('[DataManager] 开始生成分析摘要, statistics.size:', this.statistics.size);
    const entries = Array.from(this.statistics.entries());
    console.log('[DataManager] statistics 内容:', entries);
    
    // 🔥 详细检查每个表的统计数据
    entries.forEach(([tableName, stats]) => {
      console.log(`[DataManager] 表 ${tableName} 的统计数据:`, stats);
      if (stats) {
        console.log(`[DataManager] 表 ${tableName} 的字段数:`, Object.keys(stats).length);
      }
    });
    
    const summary = {
      totalTables: this.statistics.size,
      totalColumns: 0,
      avgQualityScore: 0,
      topIssues: [],
      dataTypes: {},
      nullRateDistribution: {
        low: 0,    // < 10%
        medium: 0, // 10-30%
        high: 0    // > 30%
      }
    };

    const qualityScores = [];

    this.statistics.forEach((stats, tableName) => {
      // 检查stats是否有效 - 只检查null和类型，允许空对象通过
      if (!stats || typeof stats !== 'object') {
        console.debug(`跳过无效的统计数据: ${tableName}, stats:`, stats);
        return;
      }
      
      // 如果是空对象，也记录一下
      if (Object.keys(stats).length === 0) {
        console.debug(`表 ${tableName} 的统计数据为空对象`);
      }
      
      const columns = Object.keys(stats);
      summary.totalColumns += columns.length;

      // 计算质量分数
      const qualityScore = this.calculateQualityScore(stats);
      qualityScores.push(qualityScore);

      // 统计数据类型
      columns.forEach(col => {
        if (!stats[col]) return;
        
        const type = stats[col].dataType;
        summary.dataTypes[type] = (summary.dataTypes[type] || 0) + 1;

        // 统计空值率分布
        const nullRate = parseFloat(stats[col].nullRate);
        if (!isNaN(nullRate)) {
          if (nullRate < 10) {
            summary.nullRateDistribution.low++;
          } else if (nullRate < 30) {
            summary.nullRateDistribution.medium++;
          } else {
            summary.nullRateDistribution.high++;
          }
        }
      });

      // 收集问题
      const report = this.generateDataQualityReport(tableName);
      if (report && report.issues.length > 0) {
        summary.topIssues.push(...report.issues.slice(0, 3));
      }
    });

    // 计算平均质量分数
    if (qualityScores.length > 0) {
      summary.avgQualityScore = (
        qualityScores.reduce((a, b) => a + b, 0) / qualityScores.length
      ).toFixed(2);
    }

    // 只保留前10个问题
    summary.topIssues = summary.topIssues.slice(0, 10);

    return summary;
  }
}

// 创建单例
const dataManager = new DataManager();

export default dataManager;