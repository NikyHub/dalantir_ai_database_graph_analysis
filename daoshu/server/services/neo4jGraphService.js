/**
 * Neo4j 图数据库服务
 * 负责与Neo4j交互，实现语义层转换
 */

import neo4j from 'neo4j-driver';
import dotenv from 'dotenv';

dotenv.config();

class Neo4jGraphService {
  constructor(config = {}) {
    // 🔥 修复：使用空字符串合并而不是 ||，确保空字符串也能回退到环境变量
    this.config = {
      uri: config.uri || process.env.NEO4J_URI || 'bolt://localhost:7687',
      user: config.user || process.env.NEO4J_USER || 'neo4j',
      password: (config.password !== undefined && config.password !== null && config.password !== '') 
        ? config.password 
        : (process.env.NEO4J_PASSWORD || 'li8245172'),
      // 🔥 Neo4j Community版只支持默认数据库，强制使用 'neo4j'
      database: 'neo4j',
      maxConnectionPoolSize: config.maxConnectionPoolSize || 50,
      connectionTimeout: config.connectionTimeout || 30000
    };
    
    this.driver = null;
    this.connected = false;
    
    // 性能监控指标
    this.metrics = {
      totalQueries: 0,
      successfulQueries: 0,
      failedQueries: 0,
      avgResponseTime: 0
    };
  }

  /**
   * 连接到Neo4j（带重试机制）
   */
  async connect() {
    try {
      this.driver = neo4j.driver(
        this.config.uri,
        neo4j.auth.basic(this.config.user, this.config.password),
        {
          maxConnectionPoolSize: this.config.maxConnectionPoolSize,
          connectionAcquisitionTimeout: this.config.connectionTimeout,
          maxTransactionRetryTime: 30000
        }
      );
      
      // 验证连接
      await this.driver.verifyConnectivity();
      
      this.connected = true;
      console.log('✅ Neo4j连接成功');
      
      // 确保数据库存在
      await this.ensureDatabase();
      
      return true;
    } catch (error) {
      console.error('❌ Neo4j连接失败:', error);
      this.connected = false;
      throw error;
    }
  }

  /**
   * 带重试机制的连接
   */
  async connectWithRetry(maxRetries = 3, retryDelay = 5000) {
    for (let i = 0; i < maxRetries; i++) {
      try {
        console.log(`🔄 尝试连接 Neo4j (${i + 1}/${maxRetries})...`);
        await this.connect();
        return true;
      } catch (error) {
        console.error(`❌ 连接失败 (${i + 1}/${maxRetries}):`, error.message);
        if (i < maxRetries - 1) {
          console.log(`⏳ ${retryDelay/1000}秒后重试...`);
          await this.sleep(retryDelay);
        }
      }
    }
    throw new Error('Neo4j连接失败，已达最大重试次数');
  }

  /**
   * 健康检查
   */
  async healthCheck() {
    try {
      const startTime = Date.now();
      const session = this.driver.session({ database: this.config.database });
      
      try {
        await session.run('RETURN 1 as health');
        const responseTime = Date.now() - startTime;
        
        return {
          healthy: true,
          responseTime,
          timestamp: new Date()
        };
      } finally {
        await session.close();
      }
    } catch (error) {
      return {
        healthy: false,
        error: error.message,
        timestamp: new Date()
      };
    }
  }

  /**
   * 确保数据库存在
   */
  async ensureDatabase() {
    const session = this.driver.session({ database: 'system' });
    try {
      // 检查数据库是否存在
      const result = await session.run(
        'SHOW DATABASES WHERE name = $name',
        { name: this.config.database }
      );
      
      if (result.records.length === 0) {
        // 创建数据库（仅企业版支持，社区版使用默认neo4j数据库）
        console.log(`⚠️ 数据库 ${this.config.database} 不存在，使用默认数据库`);
      } else {
        console.log(`✅ 使用数据库: ${this.config.database}`);
      }
    } catch (error) {
      // 社区版不支持多数据库，忽略错误
      console.log(`✅ 使用默认数据库: ${this.config.database}`);
    } finally {
      await session.close();
    }
  }

  /**
   * 执行Cypher查询（带性能监控）
   */
  async execute(query, params = {}) {
    if (!this.connected) {
      throw new Error('Neo4j未连接');
    }
    
    const startTime = Date.now();
    this.metrics.totalQueries++;
    
    const session = this.driver.session({ database: this.config.database });
    
    try {
      const result = await session.run(query, params);
      const responseTime = Date.now() - startTime;
      
      // 记录成功
      this.metrics.successfulQueries++;
      this.updateAvgResponseTime(responseTime);
      
      return this.parseResult(result);
    } catch (error) {
      // 记录失败
      this.metrics.failedQueries++;
      console.error('❌ Cypher执行失败:', query.substring(0, 100), error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * 带超时保护的查询执行
   */
  async executeWithTimeout(query, params = {}, timeout = 60000) {
    return Promise.race([
      this.execute(query, params),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`查询超时 (${timeout}ms)`)), timeout)
      )
    ]);
  }

  /**
   * 更新平均响应时间
   */
  updateAvgResponseTime(responseTime) {
    const total = this.metrics.totalQueries;
    this.metrics.avgResponseTime =
      (this.metrics.avgResponseTime * (total - 1) + responseTime) / total;
  }

  /**
   * 获取性能指标
   */
  getMetrics() {
    return {
      ...this.metrics,
      successRate: this.metrics.totalQueries > 0
        ? (this.metrics.successfulQueries / this.metrics.totalQueries * 100).toFixed(2) + '%'
        : '0%'
    };
  }

  /**
   * 解析查询结果
   */
  parseResult(result) {
    return result.records.map(record => {
      const obj = {};
      record.keys.forEach(key => {
        const value = record.get(key);
        obj[key] = this.parseValue(value);
      });
      return obj;
    });
  }

  /**
   * 解析值
   */
  parseValue(value) {
    if (value === null || value === undefined) {
      return null;
    }
    
    // Neo4j Integer类型
    if (neo4j.isInt(value)) {
      return value.toNumber();
    }
    
    // Neo4j Node类型
    if (value.constructor.name === 'Node') {
      return {
        identity: value.identity.toNumber(),
        labels: value.labels,
        properties: value.properties
      };
    }
    
    // Neo4j Relationship类型
    if (value.constructor.name === 'Relationship') {
      return {
        identity: value.identity.toNumber(),
        type: value.type,
        start: value.start.toNumber(),
        end: value.end.toNumber(),
        properties: value.properties
      };
    }
    
    // Neo4j Path类型
    if (value.constructor.name === 'Path') {
      return {
        start: this.parseValue(value.start),
        end: this.parseValue(value.end),
        segments: value.segments.map(seg => ({
          start: this.parseValue(seg.start),
          relationship: this.parseValue(seg.relationship),
          end: this.parseValue(seg.end)
        })),
        length: value.length
      };
    }
    
    // 数组
    if (Array.isArray(value)) {
      return value.map(v => this.parseValue(v));
    }
    
    // 对象
    if (typeof value === 'object') {
      const obj = {};
      for (const [k, v] of Object.entries(value)) {
        obj[k] = this.parseValue(v);
      }
      return obj;
    }
    
    return value;
  }

  /**
   * 从关系型数据库导入数据到图数据库
   * 这是核心的语义转换功能
   * 🔥 添加userId参数，实现多用户数据隔离
   */
  async importFromRelationalDB(tables, relationships, sampledData, userId) {
    console.log(`🔄 开始导入数据到Neo4j... - 用户ID: ${userId}`);
    
    try {
      // 1. 创建Schema（约束和索引）
      // 🔥 传递userId以创建userId索引
      await this.createSchema(tables, relationships, userId);
      
      // 2. 导入节点数据
      // 🔥 传递userId，为每个节点添加userId属性
      await this.importNodes(tables, sampledData, userId);
      
      // 3. 导入边数据（传入tables用于ID映射）
      // 🔥 传递userId，为每条边添加userId属性
      await this.importEdges(relationships, sampledData, tables, userId);
      
      console.log(`✅ 数据导入完成 - 用户ID: ${userId}`);
      
      return {
        success: true,
        nodesCount: await this.getNodesCount(userId),
        edgesCount: await this.getEdgesCount(userId)
      };
    } catch (error) {
      console.error('❌ 数据导入失败:', error);
      throw error;
    }
  }

  /**
   * 创建图Schema
   * 将表结构转换为约束和索引定义
   * 🔥 添加userId索引，优化多用户查询性能
   */
  async createSchema(tables, relationships, userId) {
    console.log(`📐 创建图Schema... - 用户ID: ${userId}`);
    
    const session = this.driver.session({ database: this.config.database });
    
    try {
      // 🔥 为每个表创建userId索引（最重要的优化）
      for (const table of tables) {
        const labelName = this.sanitizeName(table.name);
        
        // 🔥 创建userId索引（用于数据隔离查询）
        const userIdIndexName = `${labelName}_userId_index`;
        try {
          await session.run(`
            CREATE INDEX ${userIdIndexName} IF NOT EXISTS
            FOR (n:${labelName})
            ON (n.userId)
          `);
          console.log(`  ✓ 创建userId索引: ${userIdIndexName}`);
        } catch (error) {
          // 索引可能已存在，忽略错误
          console.log(`  ⚠️ userId索引已存在: ${userIdIndexName}`);
        }
        
        // 创建唯一性约束（主键）
        const pkField = table.fields.find(f => f.pk || f.primary);
        if (pkField) {
          const constraintName = `${labelName}_${this.sanitizeName(pkField.name)}_unique`;
          try {
            await session.run(`
              CREATE CONSTRAINT ${constraintName} IF NOT EXISTS
              FOR (n:${labelName})
              REQUIRE n.${this.sanitizeName(pkField.name)} IS UNIQUE
            `);
            console.log(`  ✓ 创建约束: ${constraintName}`);
          } catch (error) {
            // 约束可能已存在，忽略错误
            console.log(`  ⚠️ 约束已存在: ${constraintName}`);
          }
        }
        
        // 创建索引（常用查询字段）
        for (const field of table.fields) {
          if (field.name.toLowerCase().includes('name') ||
              field.name.toLowerCase().includes('id')) {
            const indexName = `${labelName}_${this.sanitizeName(field.name)}_index`;
            try {
              await session.run(`
                CREATE INDEX ${indexName} IF NOT EXISTS
                FOR (n:${labelName})
                ON (n.${this.sanitizeName(field.name)})
              `);
              console.log(`  ✓ 创建索引: ${indexName}`);
            } catch (error) {
              // 索引可能已存在，忽略错误
            }
          }
        }
      }
      
      // 等待Schema创建完成
      await this.sleep(2000);
    } finally {
      await session.close();
    }
  }

  /**
   * 导入节点（智能批量模式，带进度显示和错误恢复）
   * 🔥 添加userId参数，为每个节点添加userId属性
   */
  async importNodes(tables, sampledData, userId) {
    console.log(`📥 导入节点数据... - 用户ID: ${userId}`);
    
    // 🔥 启用垃圾回收提示（如果可用）
    const gcAvailable = global.gc !== undefined;
    if (gcAvailable) {
      console.log('  ℹ️ 垃圾回收已启用（使用 --expose-gc 标志）');
    }
    
    for (const table of tables) {
      const data = sampledData[table.name];
      if (!data || data.error) {
        console.log(`  ⚠️ 跳过表 ${table.name}: 无数据或错误`);
        continue;
      }
      
      // 🔥 优先使用allRows（全量数据），如果没有则使用rows（预览数据）
      const rows = data.allRows || data.rows || [];
      if (rows.length === 0) {
        console.log(`  ⚠️ 跳过表 ${table.name}: 无数据`);
        continue;
      }
      
      const labelName = this.sanitizeName(table.name);
      const totalRows = rows.length;
      
      // 智能计算批量大小
      const avgRowSize = JSON.stringify(rows[0] || {}).length;
      let batchSize = this.calculateOptimalBatchSize(totalRows, avgRowSize);
      
      console.log(`  📊 ${labelName}: 准备导入 ${totalRows} 行数据 (批量大小: ${batchSize})...`);
      
      let importedCount = 0;
      let failedBatches = [];
      
      // 分批插入节点
      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);
        const batchNum = Math.floor(i / batchSize) + 1;
        const totalBatches = Math.ceil(totalRows / batchSize);
        
        try {
          // 🔥 获取主键字段用于MERGE
          const pkField = table.fields.find(f => f.pk || f.primary);
          
          // 🔥 优化：逐行构建，避免大数组的map操作
          const batchData = [];
          for (const row of batch) {
            try {
              const nodeProps = this.buildNodeProperties(table.fields, row);
              // 🔥 为每个节点添加userId属性
              nodeProps.userId = userId;
              batchData.push(nodeProps);
            } catch (error) {
              console.error(`    ⚠️ 跳过问题行:`, error.message);
            }
          }
          
          // 如果批次数据为空，跳过
          if (batchData.length === 0) {
            continue;
          }
          
          let query;
          if (pkField) {
            // 如果有主键，使用MERGE避免重复
            const pkName = this.sanitizeName(pkField.name);
            // 🔥 在MERGE条件中包含userId，确保同一主键不同用户的数据不冲突
            query = `
              UNWIND $batch as row
              MERGE (n:${labelName} {${pkName}: row.${pkName}, userId: row.userId})
              SET n = row
            `;
          } else {
            // 如果没有主键，使用CREATE
            query = `
              UNWIND $batch as row
              CREATE (n:${labelName})
              SET n = row
            `;
          }
          
          // 🔥 优化：根据批量大小动态调整超时时间
          const timeout = Math.max(30000, batchData.length * 100); // 每行至少100ms
          await this.executeWithTimeout(query, { batch: batchData }, timeout);
          importedCount += batchData.length;
          failedBatches = []; // 成功后清空失败计数
          
          // 显示进度
          const progress = ((importedCount / totalRows) * 100).toFixed(1);
          console.log(`    ⏳ 批次 ${batchNum}/${totalBatches}: ${importedCount}/${totalRows} (${progress}%)`);
        } catch (error) {
          console.error(`    ❌ 批次 ${batchNum} 失败:`, error.message);
          failedBatches.push({ batchNum, error: error.message });
          
          // 如果连续失败3次，减小批量大小重试
          if (failedBatches.length >= 3) {
            const oldBatchSize = batchSize;
            batchSize = Math.max(5, Math.floor(batchSize / 2));
            console.log(`    ⚠️ 连续失败，批量大小调整: ${oldBatchSize} → ${batchSize}`);
            failedBatches = [];
          }
        }
        
        // 自适应延迟：成功则短延迟，失败则长延迟
        const delay = failedBatches.length > 0 ? 500 : 100;
        await this.sleep(delay);
        
        // 🔥 每处理1000个批次后，尝试触发垃圾回收
        if (batchNum % 1000 === 0 && global.gc) {
          global.gc();
          console.log(`    🧹 触发垃圾回收 (批次 ${batchNum})`);
        }
      }
      
      console.log(`  ✅ ${labelName}: 成功导入 ${importedCount}/${totalRows} 个节点`);
      
      // 🔥 表处理完成后触发垃圾回收
      if (global.gc && totalRows > 10000) {
        global.gc();
        console.log(`  🧹 表处理完成，触发垃圾回收`);
      }
      if (failedBatches.length > 0) {
        console.log(`  ⚠️ ${failedBatches.length} 个批次失败`);
      }
    }
  }

  /**
   * 计算最优批量大小（优化版 - 支持超大数据集）
   */
  calculateOptimalBatchSize(totalRows, avgRowSize) {
    // 基础批量大小
    let batchSize = 100;
    
    // 根据总行数调整
    if (totalRows < 100) {
      batchSize = 10;
    } else if (totalRows < 1000) {
      batchSize = 50;
    } else if (totalRows < 10000) {
      batchSize = 100;
    } else if (totalRows < 100000) {
      batchSize = 200;
    } else if (totalRows < 1000000) {
      // 🔥 10万-100万行：使用较小批量
      batchSize = 100;
    } else if (totalRows < 10000000) {
      // 🔥 100万-1000万行：使用更小批量
      batchSize = 50;
    } else {
      // 🔥 超过1000万行：使用最小批量
      batchSize = 20;
    }
    
    // 根据行大小调整
    if (avgRowSize > 1000) {
      batchSize = Math.floor(batchSize / 2);
    } else if (avgRowSize > 5000) {
      // 🔥 超大行：进一步减小批量
      batchSize = Math.floor(batchSize / 4);
    }
    
    return Math.max(5, Math.min(batchSize, 200));
  }

  /**
   * 导入边（修复版 - 使用正确的主键字段）
   * 🔥 添加userId参数，确保边只在同一用户的节点间创建
   */
  async importEdges(relationships, sampledData, tables, userId) {
    console.log(`🔗 导入边数据... - 用户ID: ${userId}`);
    
    // 创建表ID到表对象的映射
    const tableMap = {};
    if (tables) {
      for (const table of tables) {
        tableMap[table.id] = table;
        tableMap[table.name] = table; // 同时支持按名称查找
      }
    }
    
    let totalEdgesCreated = 0;
    
    for (const rel of relationships) {
      try {
        const relType = this.inferEdgeType(rel);
        
        // 获取源表和目标表名
        let sourceTableName = rel.startTableId;
        let targetTableName = rel.endTableId;
        
        // 如果是ID，转换为表名
        if (tableMap[sourceTableName] && tableMap[sourceTableName].name) {
          sourceTableName = tableMap[sourceTableName].name;
        }
        if (tableMap[targetTableName] && tableMap[targetTableName].name) {
          targetTableName = tableMap[targetTableName].name;
        }
        
        console.log(`  🔍 处理关系: ${sourceTableName} -> ${targetTableName} (类型: ${relType})`);
        
        // 获取表对象
        const sourceTable = tableMap[sourceTableName];
        const targetTable = tableMap[targetTableName];
        
        if (!sourceTable || !targetTable) {
          console.log(`  ⚠️ 跳过关系: 找不到表定义`);
          continue;
        }
        
        // 🔥 获取主键字段名
        const sourcePkField = sourceTable.fields.find(f => f.pk || f.primary);
        const targetPkField = targetTable.fields.find(f => f.pk || f.primary);
        
        if (!sourcePkField || !targetPkField) {
          console.log(`  ⚠️ 跳过关系: 找不到主键字段`);
          continue;
        }
        
        const sourcePkName = this.sanitizeName(sourcePkField.name);
        const targetPkName = this.sanitizeName(targetPkField.name);
        
        console.log(`  🔑 主键字段: ${sourceTableName}.${sourcePkName} -> ${targetTableName}.${targetPkName}`);
        
        // 🔥 获取外键字段信息（关键修复！）
        const startField = sourceTable.fields.find(f => f.id === rel.startFieldId);
        const endField = targetTable.fields.find(f => f.id === rel.endFieldId);
        
        if (!startField || !endField) {
          console.log(`  ⚠️ 跳过关系: 找不到外键字段 (startFieldId: ${rel.startFieldId}, endFieldId: ${rel.endFieldId})`);
          continue;
        }
        
        const startFieldName = startField.name;
        const endFieldName = endField.name;
        
        console.log(`  🔗 外键字段: ${sourceTableName}.${startFieldName} -> ${targetTableName}.${endFieldName}`);
        
        // 获取数据
        const fromData = sampledData[sourceTableName];
        const toData = sampledData[targetTableName];
        
        if (!fromData || !toData || fromData.error || toData.error) {
          console.log(`  ⚠️ 跳过关系: 数据不完整`);
          continue;
        }
        
        // 🔥 优先使用allRows（全量数据），如果没有则使用rows（预览数据）
        const fromRows = fromData.allRows || fromData.rows || [];
        const toRows = toData.allRows || toData.rows || [];
        
        console.log(`  📊 数据行数: ${sourceTableName}=${fromRows.length}, ${targetTableName}=${toRows.length}`);
        
        if (fromRows.length === 0 || toRows.length === 0) {
          console.log(`  ⚠️ 跳过关系: 无数据`);
          continue;
        }
        
        // 🔥 新策略：基于真实外键关系创建边
        const sourceLabel = this.sanitizeName(sourceTableName);
        const targetLabel = this.sanitizeName(targetTableName);
        
        console.log(`  📊 ${relType}: 开始基于外键创建边...`);
        
        let edgesCreated = 0;
        let skippedCount = 0;
        const batchSize = 100; // 增加批量大小以提高性能
        let edgeBatch = [];
        
        // 🔥 创建目标表的索引以加速查找
        const targetIndex = new Map();
        for (const toRow of toRows) {
          const endFieldValue = toRow[endFieldName];
          if (endFieldValue !== null && endFieldValue !== undefined) {
            targetIndex.set(String(endFieldValue), toRow);
          }
        }
        
        console.log(`  📊 目标表索引大小: ${targetIndex.size}`);
        
        // 🔥 基于外键值匹配创建边
        for (const fromRow of fromRows) {
          const foreignKeyValue = fromRow[startFieldName];
          
          if (foreignKeyValue === null || foreignKeyValue === undefined) {
            skippedCount++;
            continue;
          }
          
          // 在目标表中查找匹配的行
          const matchingToRow = targetIndex.get(String(foreignKeyValue));
          
          if (!matchingToRow) {
            skippedCount++;
            continue;
          }
          
          const fromPkValue = fromRow[sourcePkField.name];
          const toPkValue = matchingToRow[targetPkField.name];
          
          if (fromPkValue === null || fromPkValue === undefined ||
              toPkValue === null || toPkValue === undefined) {
            skippedCount++;
            continue;
          }
          
          edgeBatch.push({
            fromPk: fromPkValue,
            toPk: toPkValue
          });
          
          edgesCreated++;
          
          // 达到批量大小时执行插入
          if (edgeBatch.length >= batchSize) {
            try {
              // 🔥 使用正确的主键字段名匹配节点，并添加userId过滤
              const query = `
                UNWIND $batch as edge
                MATCH (from:${sourceLabel} {${sourcePkName}: edge.fromPk, userId: $userId})
                MATCH (to:${targetLabel} {${targetPkName}: edge.toPk, userId: $userId})
                MERGE (from)-[r:${relType}]->(to)
                SET r.userId = $userId
                RETURN count(r) as created
              `;
              
              const result = await this.executeWithTimeout(query, { batch: edgeBatch, userId }, 30000);
              const created = result[0]?.created || 0;
              totalEdgesCreated += created;
              
              console.log(`    ⏳ 已创建 ${totalEdgesCreated} 条边...`);
              
              edgeBatch = [];
              await this.sleep(100);
            } catch (error) {
              console.error(`    ❌ 批次失败:`, error.message);
              edgeBatch = [];
              await this.sleep(500);
            }
          }
        }
        
        // 插入剩余的边
        if (edgeBatch.length > 0) {
          try {
            // 🔥 添加userId过滤，确保边只在同一用户的节点间创建
            const query = `
              UNWIND $batch as edge
              MATCH (from:${sourceLabel} {${sourcePkName}: edge.fromPk, userId: $userId})
              MATCH (to:${targetLabel} {${targetPkName}: edge.toPk, userId: $userId})
              MERGE (from)-[r:${relType}]->(to)
              SET r.userId = $userId
              RETURN count(r) as created
            `;
            
            const result = await this.executeWithTimeout(query, { batch: edgeBatch, userId }, 30000);
            const created = result[0]?.created || 0;
            totalEdgesCreated += created;
          } catch (error) {
            console.error(`    ❌ 最后批次失败:`, error.message);
          }
        }
        
        console.log(`  ✅ ${relType}: 成功创建 ${edgesCreated} 条边`);
        
      } catch (error) {
        console.error(`  ❌ 创建边失败:`, error.message);
      }
    }
    
    console.log(`\n🎉 边导入完成！总共创建 ${totalEdgesCreated} 条边`);
  }

  /**
   * 随机打乱数组
   */
  shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /**
   * 生成节点ID
   */
  generateNodeId(tableName, row) {
    const pkValue = row.id || row.ID || Object.values(row)[0];
    return `${tableName}_${pkValue}`;
  }

  /**
   * 构建节点属性（优化版 - 避免栈溢出）
   */
  buildNodeProperties(fields, row) {
    const props = {};
    
    for (const field of fields) {
      const fieldName = this.sanitizeName(field.name);
      const value = row[field.name];
      
      if (value !== null && value !== undefined) {
        // 转换日期类型
        if (value instanceof Date) {
          props[fieldName] = value.toISOString();
        } else if (typeof value === 'object') {
          // 🔥 优化：使用安全的JSON序列化，避免栈溢出
          try {
            // 限制对象深度和大小
            const stringified = this.safeStringify(value, 3, 1000);
            props[fieldName] = stringified;
          } catch (error) {
            // 如果序列化失败，使用简单的字符串表示
            props[fieldName] = '[Complex Object]';
          }
        } else {
          props[fieldName] = value;
        }
      }
    }
    
    return props;
  }

  /**
   * 安全的JSON序列化（限制深度和大小，避免栈溢出）
   */
  safeStringify(obj, maxDepth = 3, maxLength = 1000) {
    const seen = new WeakSet();
    
    const stringify = (value, depth) => {
      // 达到最大深度
      if (depth > maxDepth) {
        return '[Max Depth]';
      }
      
      // null 和 undefined
      if (value === null) return 'null';
      if (value === undefined) return 'undefined';
      
      // 基本类型
      if (typeof value !== 'object') {
        const str = String(value);
        return str.length > maxLength ? str.substring(0, maxLength) + '...' : str;
      }
      
      // 检测循环引用
      if (seen.has(value)) {
        return '[Circular]';
      }
      seen.add(value);
      
      // 数组
      if (Array.isArray(value)) {
        const items = value.slice(0, 10).map(item => stringify(item, depth + 1));
        const result = '[' + items.join(',') + (value.length > 10 ? ',...' : '') + ']';
        return result.length > maxLength ? result.substring(0, maxLength) + '...]' : result;
      }
      
      // 对象
      const keys = Object.keys(value).slice(0, 10);
      const pairs = keys.map(key => {
        try {
          return `"${key}":${stringify(value[key], depth + 1)}`;
        } catch {
          return `"${key}":"[Error]"`;
        }
      });
      const result = '{' + pairs.join(',') + (Object.keys(value).length > 10 ? ',...' : '') + '}';
      return result.length > maxLength ? result.substring(0, maxLength) + '...}' : result;
    };
    
    return stringify(obj, 0);
  }

  /**
   * 推断边类型
   */
  inferEdgeType(relationship) {
    const sourceField = relationship.startFieldId || '';
    const fieldName = sourceField.toLowerCase();
    
    if (fieldName.includes('owner')) return 'OWNS';
    if (fieldName.includes('user')) return 'BELONGS_TO';
    if (fieldName.includes('parent')) return 'CHILD_OF';
    if (fieldName.includes('location')) return 'LOCATED_AT';
    if (fieldName.includes('flight')) return 'OPERATES';
    if (fieldName.includes('booking')) return 'BOOKED';
    
    return 'RELATED_TO';
  }

  /**
   * 清理名称（移除特殊字符）
   */
  sanitizeName(name) {
    return name.replace(/[^a-zA-Z0-9_]/g, '_');
  }

  /**
   * 获取节点数量
   * 🔥 添加userId过滤，只统计当前用户的节点
   */
  async getNodesCount(userId = null) {
    try {
      let query = 'MATCH (n) RETURN count(n) as count';
      let params = {};
      
      // 🔥 如果提供了userId，只统计该用户的节点
      if (userId) {
        query = 'MATCH (n {userId: $userId}) RETURN count(n) as count';
        params = { userId };
      }
      
      const result = await this.execute(query, params);
      return result[0]?.count || 0;
    } catch (error) {
      return 0;
    }
  }

  /**
   * 获取边数量
   * 🔥 添加userId过滤，只统计当前用户的边
   */
  async getEdgesCount(userId = null) {
    try {
      let query = 'MATCH ()-[r]->() RETURN count(r) as count';
      let params = {};
      
      // 🔥 如果提供了userId，只统计该用户的边
      if (userId) {
        query = 'MATCH ()-[r {userId: $userId}]->() RETURN count(r) as count';
        params = { userId };
      }
      
      const result = await this.execute(query, params);
      return result[0]?.count || 0;
    } catch (error) {
      return 0;
    }
  }

  /**
   * 执行图算法分析
   */
  async analyzeGraph() {
    console.log('🔍 执行图分析...');
    
    const analysis = {
      centrality: await this.calculateCentrality(),
      communities: await this.detectCommunities(),
      paths: await this.findImportantPaths(),
      statistics: await this.getGraphStatistics()
    };
    
    return analysis;
  }

  /**
   * 🌌 计算中心性（基于状态空间哲学）
   *
   * 核心思想：
   * - 每个表（标签）都是状态空间中的一个吸引子（稳定流形）
   * - 不应该用度数来区分重要性，因为它们都是独立的状态维度
   * - 按标签聚合，而不是按单个节点
   */
  async calculateCentrality() {
    try {
      // 🌌 按标签聚合：每个表都是一个吸引子
      const result = await this.execute(`
        MATCH (n)
        WITH labels(n)[0] as label,
             count(n) as nodeCount,
             sum(COUNT { (n)-->() }) as totalOut,
             sum(COUNT { (n)<--() }) as totalIn
        RETURN label,
               nodeCount,
               totalOut,
               totalIn
        ORDER BY nodeCount DESC
      `);
      
      return result.map(row => ({
        node: row.label,
        // 🌌 所有吸引子同等重要（状态空间的独立维度）
        // 重要性 = 维度容量（节点数）+ 连接性
        importance: Math.log(row.nodeCount + 1) * 10 + (row.totalIn + row.totalOut) * 0.1,
        inDegree: row.totalIn || 0,
        outDegree: row.totalOut || 0,
        nodeCount: row.nodeCount
      }));
    } catch (error) {
      console.error('中心性计算失败:', error);
      return [];
    }
  }

  /**
   * 社区发现
   */
  async detectCommunities() {
    try {
      // 基于连接密度分组
      const result = await this.execute(`
        MATCH (n)-[r]->(m)
        RETURN labels(n)[0] as source_type,
               labels(m)[0] as target_type,
               count(*) as connections
        ORDER BY connections DESC
      `);
      
      return result;
    } catch (error) {
      console.error('社区发现失败:', error);
      return [];
    }
  }

  /**
   * 查找重要路径
   */
  async findImportantPaths() {
    try {
      const result = await this.execute(`
        MATCH path = (a)-[*1..3]->(b)
        WHERE id(a) < id(b)
        RETURN [node IN nodes(path) | labels(node)[0]] as path,
               length(path) as length
      `);
      
      return result;
    } catch (error) {
      console.error('路径查找失败:', error);
      return [];
    }
  }

  /**
   * 获取图统计信息
   */
  async getGraphStatistics() {
    try {
      const stats = {
        nodes: await this.getNodesCount(),
        edges: await this.getEdgesCount(),
        labels: await this.getLabelsCount(),
        relationshipTypes: await this.getRelationshipTypesCount()
      };
      
      return stats;
    } catch (error) {
      console.error('统计信息获取失败:', error);
      return {};
    }
  }

  /**
   * 获取标签数量
   */
  async getLabelsCount() {
    try {
      const result = await this.execute('CALL db.labels()');
      return result.length;
    } catch (error) {
      return 0;
    }
  }

  /**
   * 获取关系类型数量
   */
  async getRelationshipTypesCount() {
    try {
      const result = await this.execute('CALL db.relationshipTypes()');
      return result.length;
    } catch (error) {
      return 0;
    }
  }

  /**
   * 清空图数据
   */
  async clearGraph() {
    try {
      await this.execute('MATCH (n) DETACH DELETE n');
      console.log('✅ 图数据已清空');
      return true;
    } catch (error) {
      console.error('❌ 清空图数据失败:', error);
      throw error;
    }
  }

  /**
   * 执行Cypher查询（兼容query方法名）
   * 返回格式化的结果，包含fields和records
   */
  async query(cypherQuery, params = {}) {
    if (!this.connected) {
      throw new Error('Neo4j未连接');
    }
    
    const startTime = Date.now();
    const session = this.driver.session({ database: this.config.database });
    
    try {
      const result = await session.run(cypherQuery, params);
      const responseTime = Date.now() - startTime;
      
      // 提取字段名
      const fields = result.records.length > 0 ? result.records[0].keys : [];
      
      // 解析记录
      const records = result.records.map(record => {
        const obj = {};
        record.keys.forEach(key => {
          const value = record.get(key);
          obj[key] = this.parseValue(value);
        });
        return obj;
      });
      
      console.log(`✅ Cypher查询成功: ${records.length} 条记录 (${responseTime}ms)`);
      
      return {
        fields,
        records,
        summary: {
          recordCount: records.length,
          executionTime: responseTime
        }
      };
    } catch (error) {
      console.error('❌ Cypher查询失败:', cypherQuery.substring(0, 100), error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * 关闭连接
   */
  async disconnect() {
    if (this.driver) {
      await this.driver.close();
      this.connected = false;
      console.log('✅ Neo4j连接已关闭');
    }
  }

  /**
   * 辅助函数：延迟
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// 导出单例
let neo4jInstance = null;

export function getNeo4jGraphService(config) {
  if (!neo4jInstance) {
    neo4jInstance = new Neo4jGraphService(config);
  }
  return neo4jInstance;
}

export default Neo4jGraphService;
