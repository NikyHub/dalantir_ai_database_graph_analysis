/**
 * 本体大脑（Ontology Brain）
 * 
 * 核心职责：
 * 1. 多图数据库协调器 - 管理和协调多个图数据库
 * 2. 语义层聚合器 - 整合来自不同图库的语义信息
 * 3. AI接口统一层 - 为AI提供统一的数据接口
 * 4. 可视化数据转换器 - 将图数据转换为可视化格式
 * 5. 扩展功能管理器 - 支持插件式功能扩展
 */

import { getNeo4jGraphService } from './neo4jGraphService.js';

class OntologyBrain {
  constructor() {
    // 图数据库注册表
    this.graphDBs = new Map();

    // 语义层缓存
    this.semanticLayers = new Map();

    // 分析结果缓存
    this.analysisCache = new Map();

    // 配置
    this.config = {
      cacheTimeout: 300000, // 5分钟缓存
      enableAutoRefresh: true,
      maxGraphDBs: 10
    };

    console.log('🧠 本体大脑初始化完成');
  }

  /**
   * ========================================
   * 第一部分：图数据库管理
   * ========================================
   */

  /**
   * 注册图数据库（带重试机制）
   * 🔥 添加userId参数，实现多用户数据隔离
   */
  async registerGraphDB(name, type, config, userId) {
    if (this.graphDBs.size >= this.config.maxGraphDBs) {
      throw new Error(`已达到最大图数据库数量限制: ${this.config.maxGraphDBs}`);
    }

    console.log(`📝 注册图数据库: ${name} (${type}) - 用户ID: ${userId}`);

    let graphDB;

    switch (type.toLowerCase()) {
      case 'neo4j':
        graphDB = getNeo4jGraphService(config);
        // 使用带重试的连接方法
        await graphDB.connectWithRetry(3, 5000);
        break;

      default:
        throw new Error(`不支持的图数据库类型: ${type}`);
    }

    this.graphDBs.set(name, {
      type,
      instance: graphDB,
      config,
      userId, // 🔥 存储userId，用于数据隔离
      registeredAt: new Date(),
      status: 'active',
      lastHealthCheck: null
    });

    // 🔥 启动健康监控
    this.startHealthMonitoring(name);

    console.log(`✅ 图数据库 ${name} 注册成功 - 用户ID: ${userId}`);

    return {
      name,
      type,
      status: 'active',
      userId, // 🔥 返回userId
      metrics: graphDB.getMetrics()
    };
  }

  /**
   * 启动健康监控
   */
  startHealthMonitoring(name) {
    const db = this.graphDBs.get(name);
    if (!db) return;

    // 每30秒检查一次健康状态
    const intervalId = setInterval(async () => {
      try {
        const health = await db.instance.healthCheck();
        db.lastHealthCheck = health;

        if (!health.healthy) {
          console.warn(`⚠️ 图数据库 ${name} 健康检查失败:`, health.error);
          // 尝试重新连接
          try {
            await db.instance.connectWithRetry(2, 3000);
            console.log(`✅ 图数据库 ${name} 重新连接成功`);
          } catch (error) {
            console.error(`❌ 图数据库 ${name} 重新连接失败:`, error.message);
            db.status = 'unhealthy';
          }
        } else {
          db.status = 'active';
        }
      } catch (error) {
        console.error(`❌ 健康检查失败 (${name}):`, error.message);
      }
    }, 30000);

    // 保存定时器ID以便清理
    db.healthCheckInterval = intervalId;
  }

  /**
   * 获取图数据库实例
   */
  getGraphDB(name) {
    const db = this.graphDBs.get(name);
    if (!db) {
      throw new Error(`图数据库不存在: ${name}`);
    }
    return db.instance;
  }

  /**
   * 列出所有图数据库
   * 🔥 添加userId过滤，只返回当前用户的图数据库
   */
  listGraphDBs(userId = null) {
    const dbs = [];
    for (const [name, db] of this.graphDBs) {
      // 🔥 如果提供了userId，只返回该用户的图数据库
      if (userId && db.userId !== userId) {
        continue;
      }
      
      dbs.push({
        name,
        type: db.type,
        status: db.status,
        userId: db.userId, // 🔥 返回userId
        registeredAt: db.registeredAt
      });
    }
    return dbs;
  }

  /**
   * 注销图数据库
   */
  async unregisterGraphDB(name) {
    const db = this.graphDBs.get(name);
    if (!db) {
      throw new Error(`图数据库不存在: ${name}`);
    }

    // 🔥 停止健康监控
    if (db.healthCheckInterval) {
      clearInterval(db.healthCheckInterval);
    }

    // 断开连接
    if (db.instance && db.instance.disconnect) {
      await db.instance.disconnect();
    }

    // 清除缓存
    this.semanticLayers.delete(name);
    this.analysisCache.delete(name);

    // 移除注册
    this.graphDBs.delete(name);

    console.log(`✅ 图数据库 ${name} 已注销`);
  }

  /**
   * 执行Cypher查询
   * @param {string} graphDBName - 图数据库名称
   * @param {string} query - Cypher查询语句
   * @returns {Promise<Object>} 查询结果
   */
  async executeCypherQuery(graphDBName, query) {
    const db = this.graphDBs.get(graphDBName);
    if (!db) {
      throw new Error(`图数据库不存在: ${graphDBName}`);
    }

    if (!db.instance) {
      throw new Error(`图数据库未初始化: ${graphDBName}`);
    }

    try {
      console.log(`🔍 执行Cypher查询: ${query.substring(0, 100)}...`);
      
      // 执行查询
      const result = await db.instance.query(query);
      
      // 格式化结果
      const formattedResult = {
        fields: result.fields || [],
        records: result.records || [],
        summary: {
          recordCount: result.records?.length || 0,
          query: query
        }
      };

      console.log(`✅ 查询成功，返回 ${formattedResult.summary.recordCount} 条记录`);
      
      return formattedResult;
    } catch (error) {
      console.error(`❌ Cypher查询失败:`, error);
      throw new Error(`Cypher查询失败: ${error.message}`);
    }
  }

  /**
   * ========================================
   * 第二部分：数据导入与语义转换
   * ========================================
   */

  /**
   * 导入数据到指定图数据库
   * 🔥 添加userId参数，确保数据导入时带上用户标识
   */
  async importData(graphDBName, tables, relationships, sampledData, userId) {
    console.log(`🔄 开始导入数据到 ${graphDBName}... - 用户ID: ${userId}`);

    const graphDB = this.getGraphDB(graphDBName);

    // 🔥 执行导入，传递userId
    const result = await graphDB.importFromRelationalDB(
      tables,
      relationships,
      sampledData,
      userId
    );

    // 清除该图库的缓存
    this.semanticLayers.delete(graphDBName);
    this.analysisCache.delete(graphDBName);

    console.log(`✅ 数据导入完成: ${result.nodesCount} 节点, ${result.edgesCount} 边 - 用户ID: ${userId}`);

    return result;
  }

  /**
   * 从图数据库提取语义层
   */
  async extractSemanticLayer(graphDBName) {
    console.log(`🔍 提取语义层: ${graphDBName}`);

    // 检查缓存
    if (this.semanticLayers.has(graphDBName)) {
      const cached = this.semanticLayers.get(graphDBName);
      if (Date.now() - cached.timestamp < this.config.cacheTimeout) {
        console.log('  ✓ 使用缓存的语义层');
        return cached.data;
      }
    }

    const graphDB = this.getGraphDB(graphDBName);

    // 执行图分析
    const analysis = await graphDB.analyzeGraph();

    // 构建语义层
    const semanticLayer = {
      source: graphDBName,
      timestamp: new Date(),

      // 核心对象（重要节点）
      coreObjects: analysis.centrality.map(node => ({
        id: node.node,
        importance: node.importance,
        inDegree: node.inDegree,
        outDegree: node.outDegree,
        role: this.inferNodeRole(node)
      })),

      // 关系网络
      relationships: analysis.communities,

      // 推理路径
      reasoningPaths: analysis.paths,

      // 统计信息
      statistics: analysis.statistics,

      // 元数据
      metadata: {
        extractedAt: new Date(),
        graphDB: graphDBName,
        version: '1.0'
      }
    };

    // 缓存
    this.semanticLayers.set(graphDBName, {
      data: semanticLayer,
      timestamp: Date.now()
    });

    console.log(`✅ 语义层提取完成`);

    return semanticLayer;
  }

  /**
   * 推断节点角色
   */
  inferNodeRole(node) {
    const { inDegree, outDegree, importance } = node;

    if (importance > 50) return 'hub'; // 枢纽节点
    if (inDegree > outDegree * 2) return 'sink'; // 汇聚节点
    if (outDegree > inDegree * 2) return 'source'; // 源节点
    if (inDegree > 0 && outDegree > 0) return 'bridge'; // 桥接节点

    return 'isolated'; // 孤立节点
  }

  /**
   * ========================================
   * 第三部分：语义层聚合
   * ========================================
   */

  /**
   * 聚合所有图数据库的语义层
   */
  async aggregateSemanticLayers() {
    console.log('🔗 聚合所有语义层...');

    const layers = [];

    for (const [name, db] of this.graphDBs) {
      if (db.status !== 'active') continue;

      try {
        const layer = await this.extractSemanticLayer(name);
        layers.push(layer);
      } catch (error) {
        console.error(`  ❌ 提取 ${name} 语义层失败:`, error.message);
      }
    }

    // 合并语义层
    const aggregated = this.mergeSemanticLayers(layers);

    console.log(`✅ 聚合完成: ${layers.length} 个语义层`);

    return aggregated;
  }

  /**
   * 合并多个语义层
   */
  mergeSemanticLayers(layers) {
    if (layers.length === 0) {
      return null;
    }

    if (layers.length === 1) {
      return layers[0];
    }

    // 合并核心对象
    const allCoreObjects = [];
    const allRelationships = [];
    const allPaths = [];

    for (const layer of layers) {
      allCoreObjects.push(...(layer.coreObjects || []));
      allRelationships.push(...(layer.relationships || []));
      allPaths.push(...(layer.reasoningPaths || []));
    }

    // 去重和排序
    const uniqueObjects = this.deduplicateObjects(allCoreObjects);
    const topObjects = uniqueObjects
      .sort((a, b) => b.importance - a.importance);
      // 🔥 不再限制数量，使用全量数据

    return {
      source: 'aggregated',
      timestamp: new Date(),
      coreObjects: topObjects,
      relationships: allRelationships,
      reasoningPaths: allPaths,
      statistics: this.aggregateStatistics(layers),
      metadata: {
        sources: layers.map(l => l.source),
        layerCount: layers.length,
        aggregatedAt: new Date()
      }
    };
  }

  /**
   * 去重对象
   */
  deduplicateObjects(objects) {
    const seen = new Map();

    for (const obj of objects) {
      const key = obj.id;
      if (!seen.has(key) || seen.get(key).importance < obj.importance) {
        seen.set(key, obj);
      }
    }

    return Array.from(seen.values());
  }

  /**
   * 聚合统计信息
   */
  aggregateStatistics(layers) {
    const stats = {
      totalNodes: 0,
      totalEdges: 0,
      totalTags: 0,
      totalEdgeTypes: 0
    };

    for (const layer of layers) {
      if (layer.statistics) {
        stats.totalNodes += layer.statistics.nodes || 0;
        stats.totalEdges += layer.statistics.edges || 0;
        stats.totalTags += layer.statistics.tags || 0;
        stats.totalEdgeTypes += layer.statistics.edgeTypes || 0;
      }
    }

    return stats;
  }

  /**
   * ========================================
   * 第四部分：AI接口
   * ========================================
   */

  /**
   * 为AI准备上下文
   */
  async prepareAIContext(options = {}) {
    console.log('🤖 准备AI分析上下文...');

    const {
      graphDBName = null, // 指定图库，null表示聚合所有
      includeRawData = false,
      maxObjects = 20,
      maxPaths = 10
    } = options;

    // 获取语义层
    let semanticLayer;
    if (graphDBName) {
      semanticLayer = await this.extractSemanticLayer(graphDBName);
    } else {
      semanticLayer = await this.aggregateSemanticLayers();
    }

    if (!semanticLayer) {
      throw new Error('无可用的语义层数据');
    }

    // 构建AI上下文
    const context = {
      // 核心对象描述
      coreObjects: semanticLayer.coreObjects
        .slice(0, maxObjects)
        .map(obj => ({
          id: obj.id,
          role: obj.role,
          importance: obj.importance,
          connections: {
            incoming: obj.inDegree,
            outgoing: obj.outDegree
          }
        })),

      // 关系网络描述
      relationships: semanticLayer.relationships.map(rel => ({
        from: rel.source_type,
        to: rel.target_type,
        strength: rel.connections
      })),

      // 推理路径
      reasoningPaths: (semanticLayer.reasoningPaths || [])
        .slice(0, maxPaths),

      // 统计摘要
      summary: {
        totalNodes: semanticLayer.statistics?.nodes || 0,
        totalEdges: semanticLayer.statistics?.edges || 0,
        coreObjectsCount: semanticLayer.coreObjects?.length || 0,
        relationshipTypesCount: semanticLayer.relationships?.length || 0
      },

      // 元数据
      metadata: semanticLayer.metadata
    };

    // 生成自然语言描述
    context.naturalLanguageDescription = this.generateNLDescription(context);

    console.log('✅ AI上下文准备完成');

    return context;
  }

  /**
   * 生成自然语言描述
   */
  generateNLDescription(context) {
    const { coreObjects, relationships, summary } = context;

    let description = `数据图谱包含 ${summary.totalNodes} 个节点和 ${summary.totalEdges} 条边。\n\n`;

    // 核心对象描述
    if (coreObjects.length > 0) {
      description += `核心对象（按重要性排序）：\n`;
      // 🔥 显示所有核心对象（无限制）
      coreObjects.forEach((obj, i) => {
        description += `${i + 1}. ${obj.id} - 角色: ${obj.role}, 重要性: ${obj.importance.toFixed(2)}, `;
        description += `入度: ${obj.connections.incoming}, 出度: ${obj.connections.outgoing}\n`;
      });
      description += '\n';
    }

    // 关系描述
    if (relationships.length > 0) {
      description += `主要关系类型：\n`;
      // 🔥 显示所有关系（无限制）
      relationships.forEach((rel, i) => {
        description += `${i + 1}. ${rel.from} → ${rel.to} (${rel.strength} 个连接)\n`;
      });
    }

    return description;
  }

  /**
   * ========================================
   * 第五部分：本体精炼算法（5步）
   * ========================================
   */

  /**
   * 🔥 步骤1: 确定范围
   * 从Neo4j语义层中提取核心概念和领域边界
   */
  defineScopeFromGraph(semanticLayer, options = {}) {
    const {
      importanceThreshold = 1,  // 🔥 降低阈值到1，让所有表都能成为核心概念
      maxCoreConcepts = 20      // 🔥 增加到20，确保所有表都能包含
    } = options;

    console.log('📏 步骤1/5: 确定本体范围...');

    // 检查语义层数据
    if (!semanticLayer.coreObjects || semanticLayer.coreObjects.length === 0) {
      console.warn('  ⚠️ 语义层中没有核心对象数据');
      return {
        coreConcepts: [],
        extendedConcepts: [],
        domainBoundary: 'general',
        statistics: {
          coreCount: 0,
          extendedCount: 0,
          importanceRange: { min: 0, max: 0 }
        }
      };
    }

    // 1. 基于重要性筛选
    let importantObjects = semanticLayer.coreObjects
      .filter(obj => obj.importance > importanceThreshold)
      .sort((a, b) => b.importance - a.importance)
      .slice(0, maxCoreConcepts);

    // 🔥 如果阈值过滤后没有结果，直接取前N个
    if (importantObjects.length === 0) {
      console.warn(`  ⚠️ 没有对象超过重要性阈值 ${importanceThreshold}，取前 ${maxCoreConcepts} 个`);
      importantObjects = semanticLayer.coreObjects
        .sort((a, b) => b.importance - a.importance)
        .slice(0, maxCoreConcepts);
    }

    console.log(`  ✓ 筛选出 ${importantObjects.length} 个核心对象`);

    // 2. 基于连通性扩展(包含直接相关的节点)
    const coreIds = new Set(importantObjects.map(o => o.id));
    const extendedConcepts = new Set(coreIds);

    if (semanticLayer.relationships && semanticLayer.relationships.length > 0) {
      semanticLayer.relationships.forEach(rel => {
        if (coreIds.has(rel.source_type) || coreIds.has(rel.target_type)) {
          extendedConcepts.add(rel.source_type);
          extendedConcepts.add(rel.target_type);
        }
      });
    }

    // 3. 推断领域边界(基于节点类型分布)
    const domainBoundary = this.inferDomainBoundary(importantObjects);

    console.log(`  ✓ 扩展至 ${extendedConcepts.size} 个相关概念`);
    console.log(`  ✓ 领域: ${domainBoundary}`);

    return {
      coreConcepts: Array.from(coreIds),
      extendedConcepts: Array.from(extendedConcepts),
      domainBoundary,
      statistics: {
        coreCount: coreIds.size,
        extendedCount: extendedConcepts.size,
        importanceRange: importantObjects.length > 0 ? {
          min: Math.min(...importantObjects.map(o => o.importance)),
          max: Math.max(...importantObjects.map(o => o.importance))
        } : { min: 0, max: 0 }
      }
    };
  }

  /**
   * 推断领域边界
   * 🔥 改进：基于所有对象的综合分析，而不仅仅是第一个
   */
  inferDomainBoundary(objects) {
    if (objects.length === 0) return 'general';

    // 收集所有对象名称
    const allNames = objects.map(o => o.id.toLowerCase()).join(' ');

    // 🔥 扩展的领域关键词映射
    const domainKeywords = {
      // 物流运输
      logistics: ['delivery', 'trip', 'truck', 'driver', 'load', 'route', 'freight', 'shipment', 'cargo', 'transport'],
      // 电商
      ecommerce: ['order', 'product', 'cart', 'payment', 'customer', 'purchase', 'checkout'],
      // 航空
      aviation: ['flight', 'aircraft', 'airport', 'passenger', 'booking'],
      // 金融
      finance: ['account', 'transaction', 'payment', 'invoice', 'revenue', 'billing'],
      // 身份管理
      identity: ['user', 'profile', 'authentication', 'permission', 'role'],
      // 内容管理
      content: ['article', 'post', 'comment', 'media', 'document']
    };

    // 计算每个领域的匹配分数
    const scores = {};
    for (const [domain, keywords] of Object.entries(domainKeywords)) {
      scores[domain] = keywords.filter(kw => allNames.includes(kw)).length;
    }

    // 找到最高分的领域
    const maxScore = Math.max(...Object.values(scores));
    if (maxScore > 0) {
      const bestDomain = Object.keys(scores).find(d => scores[d] === maxScore);
      console.log(`  🎯 识别领域: ${bestDomain} (匹配度: ${maxScore})`);
      return bestDomain;
    }

    return 'business_operations';
  }

  /**
   * 🔥 步骤2: 枚举术语
   * 从范围内提取类、属性和关系
   */
  enumerateTerms(scope, semanticLayer) {
    console.log('📝 步骤2/5: 枚举本体术语...');

    const terms = {
      classes: [],
      properties: [],
      relationships: []
    };

    // 检查输入数据
    if (!scope.coreConcepts || scope.coreConcepts.length === 0) {
      console.warn('  ⚠️ 范围中没有核心概念');
      return terms;
    }

    // 提取类(从核心对象)
    scope.coreConcepts.forEach(conceptId => {
      const nodeData = semanticLayer.coreObjects?.find(o => o.id === conceptId);
      if (nodeData) {
        terms.classes.push({
          name: this.capitalize(conceptId),
          originalName: conceptId,
          role: nodeData.role,
          importance: nodeData.importance,
          inDegree: nodeData.inDegree || 0,
          outDegree: nodeData.outDegree || 0
        });
      }
    });

    // 提取关系(ObjectProperty)
    if (semanticLayer.relationships && semanticLayer.relationships.length > 0) {
      semanticLayer.relationships.forEach(rel => {
        // 🔥 使用扩展概念集合，而不是只用核心概念
        if (scope.extendedConcepts.includes(rel.source_type) &&
          scope.extendedConcepts.includes(rel.target_type)) {
          terms.relationships.push({
            name: `links_${rel.source_type}_to_${rel.target_type}`,
            domain: this.capitalize(rel.source_type),
            range: this.capitalize(rel.target_type),
            strength: rel.connections,
            sourceType: rel.source_type,
            targetType: rel.target_type
          });
        }
      });
    }

    console.log(`  ✓ 类: ${terms.classes.length} 个`);
    console.log(`  ✓ 关系: ${terms.relationships.length} 个`);

    return terms;
  }

  /**
   * 🔥 步骤3: 构建层级
   * 建立is-a关系树
   */
  buildHierarchy(terms) {
    console.log('🏗️ 步骤3/5: 构建本体层级...');

    const hierarchy = {
      topLevel: [],    // 顶层抽象类
      midLevel: [],    // 中层业务类
      metadata: {
        depth: 2,      // 层级深度
        structure: 'tree'
      }
    };

    // 基于角色推断父类
    const roleSuperClassMap = {
      hub: 'CoreEntity',      // 枢纽 → 核心实体
      sink: 'Event',          // 汇聚 → 事件
      source: 'Resource',     // 源 → 资源
      bridge: 'Connector',    // 桥接 → 连接器
      isolated: 'Artifact'    // 孤立 → 工件
    };

    const superClasses = new Set();

    // 构建中层
    terms.classes.forEach(cls => {
      const superClass = roleSuperClassMap[cls.role] || 'Thing';
      superClasses.add(superClass);

      hierarchy.midLevel.push({
        class: cls.name,
        superClass: superClass,
        role: cls.role,
        importance: cls.importance,
        level: 1
      });
    });

    // 构建顶层
    superClasses.forEach(sc => {
      hierarchy.topLevel.push({
        class: sc,
        superClass: 'Thing',  // OWL标准顶层
        level: 0,
        description: this.getSuperClassDescription(sc)
      });
    });

    console.log(`  ✓ 顶层类: ${hierarchy.topLevel.length} 个`);
    console.log(`  ✓ 中层类: ${hierarchy.midLevel.length} 个`);

    return hierarchy;
  }

  /**
   * 获取父类描述
   */
  getSuperClassDescription(superClass) {
    const descriptions = {
      CoreEntity: '核心业务实体,系统的主要操作对象',
      Event: '业务事件或记录,表示发生的动作',
      Resource: '资源类,提供数据或服务',
      Connector: '连接器,桥接不同实体',
      Artifact: '独立工件,辅助性数据',
      Thing: 'OWL顶层类,所有概念的根'
    };
    return descriptions[superClass] || '业务概念';
  }

  /**
   * 🔥 步骤4: 加约束
   * 从Neo4j推理路径和关系强度提取约束
   */
  addConstraints(hierarchy, semanticLayer) {
    console.log('⚙️ 步骤4/5: 添加本体约束...');

    const constraints = [];

    // 从推理路径提取基数约束
    if (semanticLayer.reasoningPaths && semanticLayer.reasoningPaths.length > 0) {
      semanticLayer.reasoningPaths.forEach(pathObj => {
        // pathObj 格式: {path: [...], length: ...}
        const path = pathObj.path || pathObj;
        
        // 确保 path 是数组且长度足够
        if (Array.isArray(path) && path.length >= 3) {
          const [domain, through, range] = path;

          constraints.push({
            type: 'Cardinality',
            property: `has${this.capitalize(through)}`,
            domain: this.capitalize(domain),
            range: this.capitalize(through),
            restriction: 'exactly 1',
            confidence: 0.8,
            source: 'reasoning_path'
          });
        }
      });
    }

    // 从关系强度推断功能性约束
    if (semanticLayer.relationships && semanticLayer.relationships.length > 0) {
      semanticLayer.relationships.forEach(rel => {
        if (rel.connections > 50) {  // 强关系
          constraints.push({
            type: 'FunctionalProperty',
            property: `links_to_${rel.target_type}`,
            domain: this.capitalize(rel.source_type),
            reasoning: `强关系(${rel.connections}条边)`,
            confidence: 0.7,
            source: 'relationship_strength'
          });
        }
      });
    }

    // 🔥 新增：去重约束检测（防止冗余）
    const uniqueConstraints = this.deduplicateConstraints(constraints);
    const removedCount = constraints.length - uniqueConstraints.length;
    
    if (removedCount > 0) {
      console.log(`  🔄 去重: 移除 ${removedCount} 个重复约束`);
    }

    console.log(`  ✓ 约束: ${uniqueConstraints.length} 个`);

    return uniqueConstraints;
  }

  /**
   * 🔥 去重约束（防止冗余）
   */
  deduplicateConstraints(constraints) {
    const seen = new Set();
    const unique = [];

    for (const constraint of constraints) {
      // 生成约束的唯一标识
      const key = `${constraint.type}|${constraint.domain}|${constraint.property}|${constraint.range || ''}`;
      
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(constraint);
      } else {
        console.log(`    - 跳过重复约束: ${constraint.domain}.${constraint.property}`);
      }
    }

    return unique;
  }

  /**
   * 🔥 步骤5: 放实例 (自适应智能样本)
   *
   * 采样数量随表大小自适应：
   *   < 100行       → 全取
   *   100-1K行      → 15个
   *   1K-10K行      → 20个
   *   10K-100K行    → 25个
   *   100K-1M行     → 30个
   *   > 1M行        → 30个
   *   全局上限: 500个实例
   *
   * 选取策略（按优先级）：
   *   1. 首行/尾行 — 数据边界
   *   2. 每数值列 min/max 行 — 极值代表
   *   3. 统计异常行 — 偏离均值>2σ的行
   *   4. 分位数桶 — 最重要数值列每十分位取1行 → 展示分布形状
   *   5. 高缺失行 — NULL值最多的行
   *   6. 均匀采样 — 填充剩余名额
   */
  populateInstances(constraints, sampledData, maxInstances = null) {
    const GLOBAL_CAP = 500;

    const instances = [];

    if (!sampledData || Object.keys(sampledData).length === 0) {
      console.log('  ⚠️ 无采样数据');
      return instances;
    }

    for (const [tableName, tableData] of Object.entries(sampledData)) {
      // 防止超出全局上限
      if (instances.length >= GLOBAL_CAP) break;

      const rows = tableData.rows || tableData.data || tableData.preview || [];
      if (rows.length === 0) continue;

      const totalRows = rows.length;

      // 自适应计算每表配额
      let perTableLimit;
      if (maxInstances !== null) {
        perTableLimit = maxInstances;
      } else if (totalRows < 100) {
        perTableLimit = totalRows;  // 小表全取
      } else if (totalRows < 1000) {
        perTableLimit = 15;
      } else if (totalRows < 10000) {
        perTableLimit = 20;
      } else if (totalRows < 100000) {
        perTableLimit = totalRows < 50000 ? 20 : 25;
      } else {
        perTableLimit = 30;  // 10万行以上
      }

      // 不超过全局剩余配额
      perTableLimit = Math.min(perTableLimit, GLOBAL_CAP - instances.length);

      // 小于配额的直接全取
      if (totalRows <= perTableLimit) {
        for (let idx = 0; idx < totalRows; idx++) {
          instances.push(this.buildInstance(tableName, rows[idx], idx, constraints));
        }
        continue;
      }

      const selectedIndices = new Set();
      const keys = Object.keys(rows[0] || {});

      // --- 策略1: 首行 + 尾行 ---
      selectedIndices.add(0);
      selectedIndices.add(totalRows - 1);

      // --- 策略2: 每数值列的 min/max 行 ---
      for (const key of keys) {
        if (selectedIndices.size >= perTableLimit) break;
        let minIdx = -1, maxIdx = -1;
        let minVal = Infinity, maxVal = -Infinity;
        for (let i = 0; i < rows.length; i++) {
          const v = parseFloat(rows[i][key]);
          if (!isNaN(v)) {
            if (v < minVal) { minVal = v; minIdx = i; }
            if (v > maxVal) { maxVal = v; maxIdx = i; }
          }
        }
        if (minIdx >= 0) selectedIndices.add(minIdx);
        if (maxIdx >= 0 && selectedIndices.size < perTableLimit) selectedIndices.add(maxIdx);
      }

      // --- 策略3: 统计异常行 (>2σ偏离) ---
      if (selectedIndices.size < perTableLimit) {
        for (const key of keys) {
          if (selectedIndices.size >= perTableLimit) break;
          // 快速计算均值和标准差
          let sum = 0, count = 0;
          for (let i = 0; i < rows.length; i++) {
            const v = parseFloat(rows[i][key]);
            if (!isNaN(v)) { sum += v; count++; }
          }
          if (count < 10) continue;
          const mean = sum / count;
          let sqSum = 0;
          for (let i = 0; i < rows.length; i++) {
            const v = parseFloat(rows[i][key]);
            if (!isNaN(v)) sqSum += (v - mean) ** 2;
          }
          const stddev = Math.sqrt(sqSum / count);
          if (stddev === 0) continue;

          // 找偏离 > 2σ 的行（最多3个）
          let outlierCount = 0;
          for (let i = 0; i < rows.length && outlierCount < 3; i++) {
            const v = parseFloat(rows[i][key]);
            if (!isNaN(v) && Math.abs(v - mean) > 2 * stddev && !selectedIndices.has(i)) {
              selectedIndices.add(i);
              outlierCount++;
            }
          }
        }
      }

      // --- 策略4: 分位数桶 (展示分布形状) ---
      if (selectedIndices.size < perTableLimit) {
        // 选最重要的一列：非ID、数值型、唯一值最多
        let bestCol = null, bestScore = -1;
        const idPatterns = /^(id|_id|uuid|guid|pk)$/i;
        for (const key of keys) {
          if (idPatterns.test(key)) continue;
          let numCount = 0;
          for (let i = 0; i < Math.min(rows.length, 500); i++) {
            if (!isNaN(parseFloat(rows[i][key]))) numCount++;
          }
          if (numCount > 100 && numCount > bestScore) {
            bestScore = numCount;
            bestCol = key;
          }
        }

        if (bestCol) {
          // 对最佳列排序并取十分位
          const indexed = rows.map((r, i) => ({ idx: i, val: parseFloat(r[bestCol]) }))
            .filter(x => !isNaN(x.val))
            .sort((a, b) => a.val - b.val);

          if (indexed.length >= 10) {
            for (let p = 0; p <= 9 && selectedIndices.size < perTableLimit; p++) {
              const pos = Math.floor(indexed.length * p / 10);
              const idx = Math.min(pos, indexed.length - 1);
              selectedIndices.add(indexed[idx].idx);
            }
          }
        }
      }

      // --- 策略5: 高NULL值行 ---
      if (selectedIndices.size < perTableLimit) {
        let worstIdx = -1, worstNulls = -1;
        for (let i = 0; i < rows.length; i++) {
          let nulls = 0;
          for (const key of keys) {
            if (rows[i][key] === null || rows[i][key] === undefined) nulls++;
          }
          if (nulls > worstNulls && !selectedIndices.has(i)) {
            worstNulls = nulls;
            worstIdx = i;
          }
        }
        if (worstIdx >= 0) selectedIndices.add(worstIdx);
      }

      // --- 策略6: 均匀采样填满剩余名额 ---
      if (selectedIndices.size < perTableLimit) {
        const remaining = perTableLimit - selectedIndices.size;
        const step = Math.max(1, Math.floor(totalRows / (remaining + 1)));
        for (let i = step; i < totalRows && selectedIndices.size < perTableLimit; i += step) {
          selectedIndices.add(i);
        }
      }

      // --- 构建实例 ---
      for (const idx of selectedIndices) {
        instances.push(this.buildInstance(tableName, rows[idx], idx, constraints));
      }
    }

    console.log(`  ✓ 智能实例: ${instances.length} 个 (${Object.keys(sampledData).length} 个表, 全局上限${GLOBAL_CAP})`);
    return instances;
  }

  /**
   * 构建单个实例对象
   */
  buildInstance(tableName, row, idx, constraints) {
    const instanceId = row.id || row[Object.keys(row)[0]] || `${tableName}_${idx}`;
    return {
      class: this.capitalize(tableName),
      id: instanceId,
      type: this.capitalize(tableName),
      properties: this.extractProperties(row, constraints),
      relations: this.extractRelations(row, constraints),
      source: 'sampled_data'
    };
  }

  /**
   * 辅助:提取属性
   */
  extractProperties(row, constraints) {
    const properties = {};

    // 过滤掉ID和外键
    Object.entries(row).forEach(([key, value]) => {
      if (!key.toLowerCase().includes('_id') && value !== null) {
        properties[key] = value;
      }
    });

    return properties;
  }

  /**
   * 辅助:提取关系
   */
  extractRelations(row, constraints) {
    const relations = {};

    // 查找外键
    Object.entries(row).forEach(([key, value]) => {
      if (key.toLowerCase().includes('_id') && key !== 'id' && value !== null) {
        const relatedEntity = key.replace(/_id$/i, '');
        relations[`has${this.capitalize(relatedEntity)}`] = value;
      }
    });

    return relations;
  }

  /**
   * 辅助:首字母大写
   */
  capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /**
   * 🔥 主函数: 本体精炼
   * 整合5步算法,将Neo4j混沌数据转化为结构化本体
   */
  async refineOntology(graphDBName, sampledData, options = {}) {
    console.log('🧠 开始本体精炼流程...');
    console.log(`  图数据库: ${graphDBName}`);

    const startTime = Date.now();

    try {
      // 1. 获取Neo4j语义层
      const semanticLayer = await this.extractSemanticLayer(graphDBName);

      if (!semanticLayer) {
        throw new Error('无法获取语义层数据');
      }

      // 2. 执行5步精炼
      const scope = this.defineScopeFromGraph(semanticLayer, options);
      const terms = this.enumerateTerms(scope, semanticLayer);
      const hierarchy = this.buildHierarchy(terms);
      const constraints = this.addConstraints(hierarchy, semanticLayer);
      // 🔥 默认使用全量实例数据（maxInstances = null/undefined）
      const instances = this.populateInstances(constraints, sampledData, options.maxInstances);

      // 3. 组装结构化本体
      const refinedOntology = {
        scope,
        terms,
        hierarchy,
        constraints,
        instances,
        metadata: {
          sourceGraph: graphDBName,
          refinedAt: new Date(),
          processingTime: Date.now() - startTime,
          algorithmVersion: '1.0',
          statistics: {
            coreConceptsCount: scope.coreConcepts.length,
            classesCount: terms.classes.length,
            relationshipsCount: terms.relationships.length,
            constraintsCount: constraints.length,
            instancesCount: instances.length
          }
        }
      };

      console.log('✅ 本体精炼完成!');
      console.log(`  耗时: ${refinedOntology.metadata.processingTime}ms`);
      console.log(`  核心概念: ${refinedOntology.metadata.statistics.coreConceptsCount} 个`);
      console.log(`  类: ${refinedOntology.metadata.statistics.classesCount} 个`);
      console.log(`  约束: ${refinedOntology.metadata.statistics.constraintsCount} 个`);
      console.log(`  实例: ${refinedOntology.metadata.statistics.instancesCount} 个`);

      return refinedOntology;

    } catch (error) {
      console.error('❌ 本体精炼失败:', error);
      throw error;
    }
  }

  /**
   * 🔥 为AI准备精炼后的上下文
   * 这是AI分析的核心输入接口
   * @param {string} graphDBName - 图数据库名称
   * @param {Object} sampledData - 采样数据
   * @param {Object} options - 选项
   * @param {Object} fullStatistics - 全量统计信息（来自 getFullTableStatistics）
   */
  async prepareRefinedAIContext(graphDBName, sampledData, options = {}) {
    console.log('🤖 为AI准备精炼后的本体上下文...');

    // 执行本体精炼（含智能样本实例）
    const refined = await this.refineOntology(graphDBName, sampledData, options);

    // 生成自然语言描述
    const nlDescription = this.generateOntologyNL(refined);

    // 生成本体摘要(供AI快速理解)
    const summary = this.generateOntologySummary(refined);

    // 格式化全量统计（如果提供了）
    const statisticsForAI = options.fullStatistics
      ? this.formatStatisticsForAI(options.fullStatistics)
      : null;

    return {
      // 核心本体数据
      scope: refined.scope,
      hierarchy: refined.hierarchy,
      constraints: refined.constraints,
      instances: refined.instances,

      // 全量统计（LLM友好的文本，不包含原始行）
      statistics: statisticsForAI,

      // 自然语言描述
      naturalLanguageDescription: nlDescription,

      // 本体摘要
      summary,

      // 元数据
      metadata: refined.metadata
    };
  }

  /**
   * 🔥 将全量统计信息格式化为LLM友好的文本
   * 只发送聚合值（AVG/MIN/MAX/null%/unique/STDDEV），不发送任何原始行数据
   */
  formatStatisticsForAI(fullStatistics) {
    if (!fullStatistics || !fullStatistics.columns) return null;

    const tableStats = [];

    for (const [tableName, tableData] of Object.entries(fullStatistics)) {
      if (!tableData || tableData.error) continue;

      const columns = [];

      // 优先使用全量统计，否则使用sampleStatistics
      const stats = (tableData.fullStatistics && tableData.fullStatistics.columns)
        ? tableData.fullStatistics.columns
        : tableData.columns;

      if (!stats) continue;

      for (const [colName, colStats] of Object.entries(stats)) {
        if (!colStats || colStats.error) {
          columns.push(`${colName}: ${colStats?.dataType || 'unknown'} [统计不可用]`);
          continue;
        }

        let statText = `${colName}(${colStats.dataType || 'unknown'}): `;

        // 基本信息
        if (colStats.nullRate) statText += `空值率${colStats.nullRate}, `;
        if (colStats.uniqueCount !== undefined) statText += `唯一值${colStats.uniqueCount}, `;

        // 数值列：发送分析相关的聚合统计
        if (colStats.avg !== undefined) statText += `均值${colStats.avg}, `;
        if (colStats.min !== undefined && colStats.max !== undefined) {
          statText += `范围[${colStats.min}, ${colStats.max}], `;
        }
        if (colStats.stddev !== undefined) statText += `标准差${colStats.stddev}, `;

        columns.push(statText.replace(/, $/, ''));
      }

      tableStats.push({
        table: tableName,
        totalRows: tableData.totalRows || tableData.sampleSize || 0,
        columns
      });
    }

    return tableStats;
  }

  /**
   * 生成本体的自然语言描述
   */
  generateOntologyNL(refinedOntology) {
    const { scope, terms, hierarchy, constraints, instances } = refinedOntology;

    let description = `# ${scope.domainBoundary.toUpperCase()} 领域本体\n\n`;

    // 1. 范围描述
    description += `## 本体范围\n`;
    description += `本体覆盖 ${scope.coreConcepts.length} 个核心概念,扩展至 ${scope.extendedConcepts.length} 个相关概念。\n\n`;
    description += `**核心概念**: ${scope.coreConcepts.join(', ')}\n\n`;

    // 2. 层级结构
    description += `## 概念层级\n`;
    if (hierarchy.topLevel.length > 0) {
      description += `**顶层抽象类**:\n`;
      hierarchy.topLevel.forEach(top => {
        description += `- ${top.class}: ${top.description}\n`;
      });
      description += '\n';
    }

    if (hierarchy.midLevel.length > 0) {
      description += `**业务类**:\n`;
      hierarchy.midLevel.forEach(mid => {
        description += `- ${mid.class} ⊂ ${mid.superClass} (${mid.role}, 重要性:${mid.importance.toFixed(1)})\n`;
      });
      description += '\n';
    }

    // 3. 关系网络
    if (terms.relationships.length > 0) {
      description += `## 关系网络\n`;
      terms.relationships.forEach(rel => {
        description += `- ${rel.domain} → ${rel.range} (强度:${rel.strength})\n`;
      });
      description += '\n';
    }

    // 4. 约束规则
    if (constraints.length > 0) {
      description += `## 本体约束\n`;
      constraints.forEach(con => {
        if (con.type === 'Cardinality') {
          description += `- ${con.domain}.${con.property} → ${con.range} (${con.restriction})\n`;
        } else {
          description += `- ${con.property}: ${con.reasoning}\n`;
        }
      });
      description += '\n';
    }

    // 5. 实例示例
    if (instances.length > 0) {
      description += `## 实例示例\n`;
      const examplesByClass = {};
      instances.forEach(inst => {
        if (!examplesByClass[inst.class]) {
          examplesByClass[inst.class] = [];
        }
        // 🔥 显示所有实例（无限制）
        examplesByClass[inst.class].push(inst);
      });

      Object.entries(examplesByClass).forEach(([className, insts]) => {
        description += `**${className}**:\n`;
        insts.forEach(inst => {
          const propStr = Object.entries(inst.properties)
            // 🔥 显示所有属性（无限制）
            .map(([k, v]) => `${k}=${v}`)
            .join(', ');
          description += `  - ${inst.id} (${propStr})\n`;
        });
      });
    }

    return description;
  }

  /**
   * 生成本体摘要(简洁版,供AI快速理解)
   */
  generateOntologySummary(refinedOntology) {
    const { scope, terms, hierarchy, constraints } = refinedOntology;

    return {
      domain: scope.domainBoundary,
      coreConceptsCount: scope.coreConcepts.length,
      topLevelClasses: hierarchy.topLevel.map(t => t.class),
      businessClasses: hierarchy.midLevel.map(m => ({
        class: m.class,
        role: m.role,
        importance: m.importance
      })),
      keyRelationships: terms.relationships.map(r => ({
        from: r.domain,
        to: r.range,
        strength: r.strength
      })),
      keyConstraints: constraints.map(c => ({
        type: c.type,
        description: `${c.domain}.${c.property}`
      }))
    };
  }

  /**
   * ========================================
   * 第五部分：可视化接口
   * ========================================
   */

  /**
   * 获取可视化数据
   */
  async getVisualizationData(options = {}) {
    console.log('📊 准备可视化数据...');

    const {
      graphDBName = null,
      layout = 'force', // force, hierarchical, circular
      maxNodes = 100,
      maxEdges = 200
    } = options;

    // 获取语义层
    let semanticLayer;
    if (graphDBName) {
      semanticLayer = await this.extractSemanticLayer(graphDBName);
    } else {
      semanticLayer = await this.aggregateSemanticLayers();
    }

    if (!semanticLayer) {
      throw new Error('无可用的语义层数据');
    }

    // 转换为可视化格式
    const vizData = {
      nodes: this.transformNodesToViz(semanticLayer.coreObjects, maxNodes),
      edges: this.transformEdgesToViz(semanticLayer.relationships, maxEdges),
      layout: layout,
      metadata: {
        source: semanticLayer.source,
        timestamp: semanticLayer.timestamp,
        statistics: semanticLayer.statistics
      }
    };

    console.log(`✅ 可视化数据准备完成: ${vizData.nodes.length} 节点, ${vizData.edges.length} 边`);

    return vizData;
  }

  /**
   * 转换节点为可视化格式
   */
  transformNodesToViz(coreObjects, maxNodes) {
    return coreObjects.slice(0, maxNodes).map(obj => ({
      id: obj.id,
      label: obj.id,
      size: Math.max(10, Math.min(50, obj.importance)),
      color: this.getNodeColor(obj.role),
      shape: this.getNodeShape(obj.role),
      data: {
        role: obj.role,
        importance: obj.importance,
        inDegree: obj.inDegree,
        outDegree: obj.outDegree
      }
    }));
  }

  /**
   * 转换边为可视化格式
   */
  transformEdgesToViz(relationships, maxEdges) {
    return relationships.slice(0, maxEdges).map((rel, index) => ({
      id: `edge_${index}`,
      source: rel.source_type,
      target: rel.target_type,
      label: `${rel.connections}`,
      width: Math.max(1, Math.min(10, rel.connections / 10)),
      data: {
        connections: rel.connections
      }
    }));
  }

  /**
   * 获取节点颜色
   */
  getNodeColor(role) {
    const colors = {
      hub: '#FF6B6B',      // 红色 - 枢纽
      sink: '#4ECDC4',     // 青色 - 汇聚
      source: '#95E1D3',   // 绿色 - 源
      bridge: '#F38181',   // 粉色 - 桥接
      isolated: '#CCCCCC'  // 灰色 - 孤立
    };
    return colors[role] || '#999999';
  }

  /**
   * 获取节点形状
   */
  getNodeShape(role) {
    const shapes = {
      hub: 'star',
      sink: 'triangle',
      source: 'square',
      bridge: 'diamond',
      isolated: 'circle'
    };
    return shapes[role] || 'circle';
  }

  /**
   * ========================================
   * 第六部分：扩展功能
   * ========================================
   */

  /**
   * 执行自定义查询
   */
  async executeCustomQuery(graphDBName, query) {
    const graphDB = this.getGraphDB(graphDBName);
    return await graphDB.execute(query);
  }

  /**
   * 获取系统状态（增强版）
   */
  getSystemStatus() {
    const dbsWithMetrics = [];
    for (const [name, db] of this.graphDBs) {
      dbsWithMetrics.push({
        name,
        type: db.type,
        status: db.status,
        registeredAt: db.registeredAt,
        lastHealthCheck: db.lastHealthCheck,
        metrics: db.instance.getMetrics ? db.instance.getMetrics() : null
      });
    }

    return {
      graphDBs: dbsWithMetrics,
      cacheSize: {
        semanticLayers: this.semanticLayers.size,
        analysis: this.analysisCache.size
      },
      config: this.config,
      uptime: process.uptime()
    };
  }

  /**
   * 🔥 新增：获取语义层统计摘要（快速加载）
   */
  async getSemanticSummary(graphDBName) {
    console.log(`📊 获取语义摘要: ${graphDBName}`);
    
    const graphDB = this.getGraphDB(graphDBName);
    
    // 只查询统计信息，不加载详细数据
    const stats = await graphDB.execute(`
      MATCH (n)
      WITH count(n) as nodeCount, labels(n) as labels
      UNWIND labels as label
      WITH nodeCount, label, count(*) as labelCount
      RETURN {
        totalNodes: nodeCount,
        labels: collect({label: label, count: labelCount})
      } as summary
      UNION
      MATCH ()-[r]->()
      WITH count(r) as edgeCount, type(r) as relType
      RETURN {
        totalEdges: edgeCount,
        relationshipTypes: collect({type: relType, count: count(*)})
      } as summary
    `);
    
    return {
      statistics: stats,
      timestamp: new Date()
    };
  }

  /**
   * 🔥 新增：分页获取核心对象
   */
  async getCoreObjectsPaginated(graphDBName, page = 1, pageSize = 20, minImportance = 0) {
    console.log(`📄 分页获取核心对象: ${graphDBName}, 页码: ${page}, 每页: ${pageSize}`);
    
    // 先获取完整语义层（使用缓存）
    const semanticLayer = await this.extractSemanticLayer(graphDBName);
    
    // 过滤和分页
    const filtered = semanticLayer.coreObjects.filter(obj => obj.importance >= minImportance);
    const total = filtered.length;
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const items = filtered.slice(start, end);
    
    return {
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasMore: end < total
      }
    };
  }

  /**
   * 🔥 新增：获取关系统计（用于图表展示）
   */
  async getRelationshipStatistics(graphDBName) {
    console.log(`📊 获取关系统计: ${graphDBName}`);
    
    const semanticLayer = await this.extractSemanticLayer(graphDBName);
    
    // 按类型统计关系
    const typeStats = {};
    const roleStats = {};
    const importanceDistribution = {
      high: 0,    // > 70
      medium: 0,  // 40-70
      low: 0      // < 40
    };
    
    // 统计关系类型
    for (const rel of semanticLayer.relationships) {
      const type = rel.type || 'unknown';
      typeStats[type] = (typeStats[type] || 0) + 1;
    }
    
    // 统计节点角色
    for (const obj of semanticLayer.coreObjects) {
      const role = obj.role || 'unknown';
      roleStats[role] = (roleStats[role] || 0) + 1;
      
      // 统计重要性分布
      if (obj.importance > 70) {
        importanceDistribution.high++;
      } else if (obj.importance >= 40) {
        importanceDistribution.medium++;
      } else {
        importanceDistribution.low++;
      }
    }
    
    // 计算连接度分布
    const degreeDistribution = semanticLayer.coreObjects.map(obj => ({
      id: obj.id,
      inDegree: obj.inDegree || 0,
      outDegree: obj.outDegree || 0,
      totalDegree: (obj.inDegree || 0) + (obj.outDegree || 0)
    })).sort((a, b) => b.totalDegree - a.totalDegree).slice(0, 20);
    
    return {
      relationshipTypes: Object.entries(typeStats).map(([type, count]) => ({
        type,
        count
      })),
      nodeRoles: Object.entries(roleStats).map(([role, count]) => ({
        role,
        count
      })),
      importanceDistribution,
      topConnectedNodes: degreeDistribution,
      summary: {
        totalRelationships: semanticLayer.relationships.length,
        totalNodes: semanticLayer.coreObjects.length,
        avgImportance: semanticLayer.coreObjects.reduce((sum, obj) => sum + obj.importance, 0) / semanticLayer.coreObjects.length
      }
    };
  }

  /**
   * 清除所有缓存
   */
  clearAllCaches() {
    this.semanticLayers.clear();
    this.analysisCache.clear();
    console.log('✅ 所有缓存已清除');
  }

  /**
   * 关闭所有连接
   */
  async shutdown() {
    console.log('🔌 关闭本体大脑...');

    for (const [name, db] of this.graphDBs) {
      try {
        await this.unregisterGraphDB(name);
      } catch (error) {
        console.error(`关闭 ${name} 失败:`, error);
      }
    }

    this.clearAllCaches();

    console.log('✅ 本体大脑已关闭');
  }
}

// 导出单例
let brainInstance = null;

export function getOntologyBrain() {
  if (!brainInstance) {
    brainInstance = new OntologyBrain();
  }
  return brainInstance;
}

export default OntologyBrain;