/**
 * 数据统计分析工具
 * 用于计算数据的统计特征，为AI分析提供更丰富的上下文
 */

/**
 * 计算数据统计信息
 */
export function calculateDataStatistics(sampledData) {
  if (!sampledData || typeof sampledData !== 'object') {
    return {};
  }

  const stats = {};

  for (const [tableName, tableData] of Object.entries(sampledData)) {
    if (!tableData || !tableData.rows || !Array.isArray(tableData.rows)) {
      continue;
    }

    const rows = tableData.rows;
    if (rows.length === 0) {
      continue;
    }

    stats[tableName] = {
      rowCount: rows.length,
      sampleSize: tableData.sampleSize || rows.length,
      timestamp: tableData.timestamp,
      columns: analyzeColumns(rows),
      summary: generateSummary(rows, tableName)
    };
  }

  return stats;
}

/**
 * 分析列的统计特征
 */
function analyzeColumns(rows) {
  if (!rows || rows.length === 0) return {};

  const columns = {};
  const firstRow = rows[0];

  for (const columnName of Object.keys(firstRow)) {
    const values = rows.map(row => row[columnName]).filter(v => v !== null && v !== undefined);
    
    if (values.length === 0) {
      columns[columnName] = {
        type: 'unknown',
        nullCount: rows.length,
        nullRate: 1.0
      };
      continue;
    }

    const columnType = inferColumnType(values);
    const nullCount = rows.length - values.length;

    columns[columnName] = {
      type: columnType,
      nullCount: nullCount,
      nullRate: nullCount / rows.length,
      uniqueCount: new Set(values).size,
      ...getTypeSpecificStats(values, columnType)
    };
  }

  return columns;
}

/**
 * 推断列的数据类型
 */
function inferColumnType(values) {
  if (values.length === 0) return 'unknown';

  const sample = values[0];
  
  if (typeof sample === 'number') {
    return Number.isInteger(sample) ? 'integer' : 'float';
  }
  
  if (typeof sample === 'boolean') {
    return 'boolean';
  }
  
  if (sample instanceof Date || isDateString(sample)) {
    return 'date';
  }
  
  if (typeof sample === 'string') {
    // 检查是否是ID类型
    if (sample.match(/^[0-9]+$/) || sample.match(/^[a-f0-9-]{36}$/i)) {
      return 'id';
    }
    return 'string';
  }
  
  return 'unknown';
}

/**
 * 检查是否是日期字符串
 */
function isDateString(value) {
  if (typeof value !== 'string') return false;
  const date = new Date(value);
  return !isNaN(date.getTime());
}

/**
 * 获取特定类型的统计信息
 */
function getTypeSpecificStats(values, type) {
  switch (type) {
    case 'integer':
    case 'float':
      return getNumericStats(values);
    
    case 'string':
      return getStringStats(values);
    
    case 'date':
      return getDateStats(values);
    
    case 'boolean':
      return getBooleanStats(values);
    
    default:
      return {};
  }
}

/**
 * 数值型统计
 */
function getNumericStats(values) {
  const numbers = values.map(v => Number(v)).filter(n => !isNaN(n));
  
  if (numbers.length === 0) {
    return { min: null, max: null, avg: null, median: null };
  }

  const sorted = [...numbers].sort((a, b) => a - b);
  const sum = numbers.reduce((a, b) => a + b, 0);
  const avg = sum / numbers.length;
  const median = sorted[Math.floor(sorted.length / 2)];

  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    avg: Math.round(avg * 100) / 100,
    median: median,
    sum: sum
  };
}

/**
 * 字符串型统计
 */
function getStringStats(values) {
  const lengths = values.map(v => String(v).length);
  const avgLength = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  
  // 找出最常见的值
  const frequency = {};
  values.forEach(v => {
    frequency[v] = (frequency[v] || 0) + 1;
  });
  
  const topValues = Object.entries(frequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([value, count]) => ({ value, count, percentage: (count / values.length * 100).toFixed(1) + '%' }));

  return {
    avgLength: Math.round(avgLength * 10) / 10,
    minLength: Math.min(...lengths),
    maxLength: Math.max(...lengths),
    topValues: topValues
  };
}

/**
 * 日期型统计
 */
function getDateStats(values) {
  const dates = values.map(v => new Date(v)).filter(d => !isNaN(d.getTime()));
  
  if (dates.length === 0) {
    return { earliest: null, latest: null, range: null };
  }

  const timestamps = dates.map(d => d.getTime());
  const earliest = new Date(Math.min(...timestamps));
  const latest = new Date(Math.max(...timestamps));
  const rangeDays = Math.round((latest - earliest) / (1000 * 60 * 60 * 24));

  return {
    earliest: earliest.toISOString().split('T')[0],
    latest: latest.toISOString().split('T')[0],
    rangeDays: rangeDays
  };
}

/**
 * 布尔型统计
 */
function getBooleanStats(values) {
  const trueCount = values.filter(v => v === true || v === 'true' || v === 1).length;
  const falseCount = values.length - trueCount;

  return {
    trueCount: trueCount,
    falseCount: falseCount,
    trueRate: (trueCount / values.length * 100).toFixed(1) + '%',
    falseRate: (falseCount / values.length * 100).toFixed(1) + '%'
  };
}

/**
 * 生成表的摘要信息
 */
function generateSummary(rows, tableName) {
  const summary = {
    totalRows: rows.length,
    columns: Object.keys(rows[0] || {}).length,
    insights: []
  };

  // 生成一些基本洞察
  const columns = analyzeColumns(rows);
  
  // 检查高空值率的列
  const highNullColumns = Object.entries(columns)
    .filter(([_, stats]) => stats.nullRate > 0.5)
    .map(([name, _]) => name);
  
  if (highNullColumns.length > 0) {
    summary.insights.push({
      type: 'data_quality',
      message: `${highNullColumns.length} 个列的空值率超过50%: ${highNullColumns.slice(0, 3).join(', ')}${highNullColumns.length > 3 ? '...' : ''}`
    });
  }

  // 检查唯一值列（可能是主键）
  const uniqueColumns = Object.entries(columns)
    .filter(([_, stats]) => stats.uniqueCount === rows.length && stats.nullCount === 0)
    .map(([name, _]) => name);
  
  if (uniqueColumns.length > 0) {
    summary.insights.push({
      type: 'schema',
      message: `发现 ${uniqueColumns.length} 个可能的主键列: ${uniqueColumns.join(', ')}`
    });
  }

  return summary;
}

/**
 * 生成统计报告的文本描述
 */
export function generateStatisticsReport(statistics) {
  if (!statistics || Object.keys(statistics).length === 0) {
    return '暂无统计数据';
  }

  const lines = [];
  lines.push('## 数据统计概览\n');

  for (const [tableName, stats] of Object.entries(statistics)) {
    lines.push(`### ${tableName}`);
    lines.push(`- 记录数: ${stats.rowCount}`);
    lines.push(`- 列数: ${stats.columns ? Object.keys(stats.columns).length : 0}`);
    
    if (stats.summary && stats.summary.insights.length > 0) {
      lines.push('\n**数据洞察**:');
      stats.summary.insights.forEach(insight => {
        lines.push(`- ${insight.message}`);
      });
    }

    // 列出重要的列统计
    if (stats.columns) {
      const importantColumns = Object.entries(stats.columns)
        .filter(([_, colStats]) => colStats.type === 'integer' || colStats.type === 'float')
        .slice(0, 3);

      if (importantColumns.length > 0) {
        lines.push('\n**关键数值列**:');
        importantColumns.forEach(([colName, colStats]) => {
          if (colStats.min !== undefined && colStats.max !== undefined) {
            lines.push(`- ${colName}: 范围 [${colStats.min}, ${colStats.max}], 平均 ${colStats.avg}`);
          }
        });
      }
    }

    lines.push('');
  }

  return lines.join('\n');
}

/**
 * 检测数据异常
 */
export function detectAnomalies(sampledData) {
  const anomalies = [];

  for (const [tableName, tableData] of Object.entries(sampledData)) {
    if (!tableData || !tableData.rows) continue;

    const rows = tableData.rows;
    const columns = analyzeColumns(rows);

    // 检测异常高的空值率
    for (const [colName, colStats] of Object.entries(columns)) {
      if (colStats.nullRate > 0.8) {
        anomalies.push({
          table: tableName,
          column: colName,
          type: 'high_null_rate',
          severity: 'warning',
          message: `列 ${colName} 的空值率达到 ${(colStats.nullRate * 100).toFixed(1)}%`
        });
      }
    }

    // 检测数值异常
    for (const [colName, colStats] of Object.entries(columns)) {
      if ((colStats.type === 'integer' || colStats.type === 'float') && colStats.min !== null) {
        // 检测极端值
        const range = colStats.max - colStats.min;
        if (range > 0 && colStats.avg !== null) {
          const deviation = Math.abs(colStats.avg - (colStats.min + colStats.max) / 2);
          if (deviation > range * 0.4) {
            anomalies.push({
              table: tableName,
              column: colName,
              type: 'skewed_distribution',
              severity: 'info',
              message: `列 ${colName} 的数据分布可能存在偏斜`
            });
          }
        }
      }
    }
  }

  return anomalies;
}

/**
 * 查找数据相关性（简化版）
 */
export function findCorrelations(sampledData) {
  const correlations = [];

  // 这里实现简化的相关性分析
  // 实际应用中可以使用更复杂的统计方法

  for (const [tableName, tableData] of Object.entries(sampledData)) {
    if (!tableData || !tableData.rows || tableData.rows.length < 2) continue;

    const rows = tableData.rows;
    const columns = analyzeColumns(rows);

    // 查找数值列之间的潜在关系
    const numericColumns = Object.entries(columns)
      .filter(([_, stats]) => stats.type === 'integer' || stats.type === 'float')
      .map(([name, _]) => name);

    if (numericColumns.length >= 2) {
      correlations.push({
        table: tableName,
        type: 'numeric_columns',
        columns: numericColumns,
        message: `表 ${tableName} 包含 ${numericColumns.length} 个数值列，可能存在相关性`
      });
    }
  }

  return correlations;
}