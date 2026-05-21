/**
 * AI上下文构建器 — 分层压缩策略
 *
 * 将300万token的原始数据压缩为 ~1.5万token 的分层上下文：
 *   L0 元数据     ~500 tokens   — 表/字段/关系计数
 *   L1 全量统计   ~3000 tokens  — 每列 AVG/MIN/MAX/null%/unique (数据库预计算)
 *   L2 图谱结构   ~3000 tokens  — 图分析结果 (中心性/社区/路径)
 *   L3 本体精炼   ~3000 tokens  — 概念层级/约束/实例摘要
 *   L4 智能样本   ~3000 tokens  — 每表3-5行代表性数据
 *   ------------------------------------------
 *   总计         ~12500 tokens
 *
 * AI拿到分层上下文后，通过 Agent tools 按需钻取更深数据。
 */

class AIContextBuilder {
  /**
   * 构建分层AI上下文
   *
   * @param {Object} params
   * @param {Array}  params.tables           - 表结构
   * @param {Array}  params.relationships    - 表间关系
   * @param {Object} params.fullStatistics   - 全量统计 (from streamingSampleService)
   * @param {Object} params.graphAnalysis    - 图分析结果 (from Neo4j)
   * @param {Object} params.ontology         - 本体精炼结果 (from OntologyBrain)
   */
  buildLayeredContext({ tables, relationships, fullStatistics, graphAnalysis, ontology }) {
    return {
      // L0: 元数据
      metadata: this.buildMetadata(tables, relationships),

      // L1: 全量统计
      statistics: this.buildStatistics(fullStatistics),

      // L2: 图谱结构
      graph: this.buildGraphSummary(graphAnalysis),

      // L3: 本体精炼
      ontology: this.buildOntologySummary(ontology),

      // L4: 智能样本 (在 ontology.instances 中已处理)

      // 元信息
      _meta: {
        version: '1.0',
        compression: 'layered',
        estimatedTokens: this.estimateTokens(tables, fullStatistics, graphAnalysis)
      }
    };
  }

  /**
   * L0: 元数据
   */
  buildMetadata(tables, relationships) {
    const columnCount = tables.reduce((sum, t) => sum + (t.fields?.length || 0), 0);
    const pkCount = tables.reduce((sum, t) => sum + (t.fields?.filter(f => f.primary)?.length || 0), 0);

    return {
      tableCount: tables.length,
      columnCount,
      relationshipCount: relationships?.length || 0,
      primaryKeyCount: pkCount,
      tables: tables.map(t => ({
        name: t.name,
        comment: t.comment || '',
        columnCount: t.fields?.length || 0,
        primaryKey: t.fields?.find(f => f.primary)?.name || null
      }))
    };
  }

  /**
   * L1: 全量统计 — 每列的聚合值
   */
  buildStatistics(fullStatistics) {
    if (!fullStatistics || !fullStatistics.columns) return null;

    const tables = [];

    for (const [tableName, tableStats] of Object.entries(fullStatistics)) {
      if (!tableStats || tableStats.error) continue;

      const columns = {};
      const colStats = tableStats.columns || {};

      for (const [colName, colData] of Object.entries(colStats)) {
        if (!colData || colData.error) {
          columns[colName] = { dataType: colData?.dataType || 'unknown' };
          continue;
        }

        columns[colName] = {
          dataType: colData.dataType || 'unknown',
          nullRate: colData.nullRate,
          uniqueCount: colData.uniqueCount,
          totalCount: colData.count || colData.totalCount,
          nonNullCount: colData.nonNullCount
        };

        // 数值列：包含关键聚合值
        if (colData.avg !== undefined && colData.avg !== null) {
          columns[colName].avg = colData.avg;
        }
        if (colData.min !== undefined && colData.min !== null) {
          columns[colName].min = colData.min;
          columns[colName].max = colData.max;
        }
        if (colData.stddev !== undefined) {
          columns[colName].stddev = colData.stddev;
        }
      }

      tables.push({
        name: tableName,
        totalRows: tableStats.totalRows || 0,
        columns
      });
    }

    return { tables };
  }

  /**
   * L2: 图谱结构摘要
   */
  buildGraphSummary(graphAnalysis) {
    if (!graphAnalysis) return null;

    const summary = {
      nodeCount: graphAnalysis.statistics?.nodes || 0,
      edgeCount: graphAnalysis.statistics?.edges || 0,
      labelCount: graphAnalysis.statistics?.labels || 0,
      relationshipTypeCount: graphAnalysis.statistics?.edgeTypes || 0
    };

    // 中心节点（按重要性排序，前10）
    if (graphAnalysis.centrality && graphAnalysis.centrality.length > 0) {
      summary.topNodes = graphAnalysis.centrality
        .slice(0, 10)
        .map(n => ({
          name: n.node,
          importance: n.importance,
          inDegree: n.inDegree,
          outDegree: n.outDegree,
          nodeCount: n.nodeCount
        }));
    }

    // 社区关系
    if (graphAnalysis.communities && graphAnalysis.communities.length > 0) {
      summary.communities = graphAnalysis.communities
        .slice(0, 10)
        .map(c => ({
          source: c.source_type,
          target: c.target_type,
          connections: c.connections
        }));
    }

    return summary;
  }

  /**
   * L3: 本体精炼摘要
   */
  buildOntologySummary(ontology) {
    if (!ontology) return null;

    return {
      domain: ontology.scope?.domainBoundary || 'unknown',
      coreConcepts: ontology.scope?.coreConcepts || [],
      conceptCount: ontology.scope?.coreConcepts?.length || 0,
      classCount: ontology.terms?.classes?.length || 0,
      constraintCount: ontology.constraints?.length || 0,
      instanceCount: ontology.instances?.length || 0
    };
  }

  /**
   * 估算总token数
   */
  estimateTokens(tables, fullStatistics, graphAnalysis) {
    let estimate = 0;

    // L0: 每表 ~20 tokens
    estimate += (tables?.length || 0) * 20;

    // L1: 每列 ~30 tokens (聚合值文本)
    if (fullStatistics?.columns) {
      const colCount = Object.values(fullStatistics.columns)
        .reduce((sum, t) => sum + Object.keys(t).length, 0);
      estimate += colCount * 30;
    }

    // L2: 图谱节点和边
    if (graphAnalysis) {
      estimate += (graphAnalysis.centrality?.length || 0) * 25;
      estimate += (graphAnalysis.communities?.length || 0) * 20;
    }

    return Math.round(estimate);
  }

  /**
   * 将分层上下文拼接为自然语言（用于直接注入LLM prompt）
   */
  toNaturalLanguage(context) {
    const { metadata, statistics, graph, ontology } = context;

    let text = `## 数据库概览\n`;
    text += `- ${metadata.tableCount} 个表，${metadata.columnCount} 个字段，${metadata.relationshipCount} 个关系\n`;
    text += `- 表列表: ${metadata.tables.map(t => t.name).join(', ')}\n\n`;

    if (statistics?.tables) {
      text += `## 全量统计（数据库预计算聚合值）\n`;
      statistics.tables.forEach(t => {
        text += `\n### ${t.name} (${t.totalRows} 行)\n`;
        Object.entries(t.columns).forEach(([col, stats]) => {
          let line = `  - ${col}: ${stats.dataType}`;
          if (stats.nullRate) line += `, 空值率${stats.nullRate}`;
          if (stats.uniqueCount !== undefined) line += `, ${stats.uniqueCount}个唯一值`;
          if (stats.min !== undefined) line += `, 范围[${stats.min}, ${stats.max}]`;
          if (stats.avg !== undefined) line += `, 均值${stats.avg}`;
          text += line + '\n';
        });
      });
      text += '\n';
    }

    if (graph) {
      text += `## 图谱结构\n`;
      text += `- ${graph.nodeCount} 个节点，${graph.edgeCount} 条边\n`;
      if (graph.topNodes) {
        text += `- 核心节点: ${graph.topNodes.map(n => n.name).join(', ')}\n`;
      }
      if (graph.communities) {
        text += `- 关键关系: ${graph.communities.map(c => `${c.source}→${c.target}`).join(', ')}\n`;
      }
      text += '\n';
    }

    if (ontology) {
      text += `## 本体结构\n`;
      text += `- 领域: ${ontology.domain}\n`;
      text += `- 核心概念: ${ontology.coreConcepts?.join(', ') || ''}\n`;
      text += `- ${ontology.classCount} 个本体类，${ontology.constraintCount} 条约束\n`;
    }

    return text;
  }
}

export default new AIContextBuilder();
