/**
 * 生产环境配置
 * 🔥 针对10亿级数据量优化
 */

module.exports = {
  // 数据采样配置
  sampling: {
    // 默认采样行数（快速预览）
    defaultLimit: 50,
    
    // 最大采样行数（null表示不限制）
    maxLimit: null,
    
    // 批量采样时每个表的默认行数
    batchDefaultLimit: 50,
    
    // 是否启用智能采样（根据表大小动态调整）
    enableSmartSampling: true,
    
    // 智能采样规则
    smartSamplingRules: {
      // 小表（< 1000行）：全量采样
      small: { threshold: 1000, sampleRate: 1.0 },
      
      // 中表（1000-100万行）：采样100行
      medium: { threshold: 1000000, sampleSize: 100 },
      
      // 大表（100万-1亿行）：采样500行
      large: { threshold: 100000000, sampleSize: 500 },
      
      // 超大表（> 1亿行）：采样1000行
      xlarge: { threshold: Infinity, sampleSize: 1000 }
    }
  },

  // 本体精炼配置
  ontology: {
    // 实例数量限制（null表示不限制，使用全部采样数据）
    maxInstances: null,
    
    // 重要性阈值（降低以确保不遗漏重要对象）
    importanceThreshold: 10,
    
    // 核心概念最大数量
    maxCoreConcepts: 20,
    
    // 是否启用增量精炼（大数据量时推荐）
    enableIncrementalRefinement: true
  },

  // 图数据库配置
  graphDB: {
    // 批量导入大小
    batchSize: 1000,
    
    // 连接池大小
    poolSize: 50,
    
    // 查询超时（毫秒）
    queryTimeout: 60000,
    
    // 是否启用查询缓存
    enableQueryCache: true,
    
    // 缓存过期时间（毫秒）
    cacheExpiration: 300000
  },

  // 性能优化配置
  performance: {
    // 是否启用并行处理
    enableParallel: true,
    
    // 并行任务数量
    parallelTasks: 4,
    
    // 内存限制（MB）
    memoryLimit: 4096,
    
    // 是否启用流式处理（大数据量推荐）
    enableStreaming: true
  },

  // 统计分析配置
  statistics: {
    // 是否计算高级统计（大数据量时可能较慢）
    enableAdvancedStats: false,
    
    // 统计采样率（0.01 = 1%）
    samplingRate: 0.01,
    
    // 是否使用近似算法
    useApproximation: true
  },

  // 日志配置
  logging: {
    // 日志级别：debug, info, warn, error
    level: 'info',
    
    // 是否记录性能指标
    enablePerformanceMetrics: true,
    
    // 是否记录详细的SQL查询
    logQueries: false
  }
};
