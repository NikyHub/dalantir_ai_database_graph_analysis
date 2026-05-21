/**
 * 数据处理工具函数
 * 从 server/index.js 提取的列统计和类型推断逻辑
 */

// 计算列统计信息
export function calculateColumnStats(rows) {
  if (!rows || rows.length === 0) return {};

  const stats = {};
  const columns = Object.keys(rows[0]);

  columns.forEach(col => {
    const values = rows.map(row => row[col]);
    const nonNullValues = values.filter(v => v !== null && v !== undefined);

    stats[col] = {
      totalCount: values.length,
      nullCount: values.length - nonNullValues.length,
      nullRate: ((values.length - nonNullValues.length) / values.length * 100).toFixed(2) + '%',
      uniqueCount: new Set(nonNullValues).size,
      dataType: inferDataType(nonNullValues),
    };

    // 数值类型的额外统计
    if (stats[col].dataType === 'number') {
      const numbers = nonNullValues.filter(v => typeof v === 'number' || !isNaN(v));
      if (numbers.length > 0) {
        const numValues = numbers.map(v => Number(v));
        stats[col].min = Math.min(...numValues);
        stats[col].max = Math.max(...numValues);
        stats[col].avg = (numValues.reduce((a, b) => a + b, 0) / numValues.length).toFixed(2);
      }
    }

    // 字符串类型的额外统计
    if (stats[col].dataType === 'string') {
      const strings = nonNullValues.filter(v => typeof v === 'string');
      if (strings.length > 0) {
        const lengths = strings.map(s => s.length);
        stats[col].minLength = Math.min(...lengths);
        stats[col].maxLength = Math.max(...lengths);
        stats[col].avgLength = (lengths.reduce((a, b) => a + b, 0) / lengths.length).toFixed(2);
      }
    }

    // 采样值（前5个唯一值）
    stats[col].sampleValues = [...new Set(nonNullValues)].slice(0, 5);
  });

  return stats;
}

// 推断数据类型
export function inferDataType(values) {
  if (values.length === 0) return 'unknown';

  const sample = values.slice(0, 100);
  let numberCount = 0;
  let dateCount = 0;
  let booleanCount = 0;

  sample.forEach(v => {
    if (typeof v === 'number' || (!isNaN(v) && v !== '')) {
      numberCount++;
    } else if (v instanceof Date || (typeof v === 'string' && !isNaN(Date.parse(v)))) {
      dateCount++;
    } else if (typeof v === 'boolean' || v === 'true' || v === 'false') {
      booleanCount++;
    }
  });

  const total = sample.length;
  if (numberCount / total > 0.8) return 'number';
  if (dateCount / total > 0.8) return 'date';
  if (booleanCount / total > 0.8) return 'boolean';
  return 'string';
}
