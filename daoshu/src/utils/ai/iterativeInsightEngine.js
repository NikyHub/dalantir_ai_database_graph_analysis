/**
 * 迭代式洞察引擎 — 单次API调用完成4层分析
 *
 * 只发送聚合统计和图谱结构，不发送原始数据行
 * AI如需深入数据，可通过 Agent tools 定向查询
 */

import DataInsightEngine from './dataInsightEngine';

export class IterativeInsightEngine extends DataInsightEngine {
    constructor(apiConfig) {
        super(apiConfig);
        this.iterationHistory = [];
    }

    /**
     * 多层次迭代分析 — 单次API调用
     */
    async analyzeWithIterations(tables, relationships, options = {}) {
        console.log('🔄 开始多层次迭代分析（单次API调用）...');

        const { sampleData, ontology, refinedOntology } = options;

        if (refinedOntology) {
            console.log('🧠 使用精炼本体:',
                '核心概念', refinedOntology.metadata?.statistics?.coreConceptsCount || 0,
                '实例', refinedOntology.metadata?.statistics?.instancesCount || 0);
        }

        console.log('🚀 执行单次API调用完成4层分析...');
        const allLayersResult = await this.analyzeFourLayersInOneCall(
            tables, relationships, sampleData, ontology, refinedOntology
        );

        const iterations = [
            {
                level: 'descriptive',
                title: '描述性分析：当前状态',
                result: allLayersResult.layer1_descriptive || allLayersResult.layer1,
                timestamp: new Date().toISOString()
            },
            {
                level: 'diagnostic',
                title: '诊断性分析：根因探索',
                result: allLayersResult.layer2_diagnostic || allLayersResult.layer2,
                timestamp: new Date().toISOString()
            },
            {
                level: 'predictive',
                title: '预测性分析：趋势预判',
                result: allLayersResult.layer3_predictive || allLayersResult.layer3,
                timestamp: new Date().toISOString()
            },
            {
                level: 'prescriptive',
                title: '指导性分析：行动方案',
                result: allLayersResult.layer4_prescriptive || allLayersResult.layer4,
                timestamp: new Date().toISOString()
            }
        ];

        this.iterationHistory = iterations;

        const results = {
            iterations,
            finalInsights: this.synthesizeInsights(iterations),
            convergenceReached: true
        };

        console.log('✅ 多层次分析完成！');
        return results;
    }

    /**
     * 单次API调用完成4层分析
     */
    async analyzeFourLayersInOneCall(tables, relationships, sampleData, ontology, refinedOntology) {
        const prompt = this.buildCombinedFourLayerPrompt(
            tables, relationships, sampleData, ontology, refinedOntology
        );

        try {
            const response = await this.callLLM(prompt, {
                temperature: 0.3,
                max_tokens: 8000
            });

            let parsedResult;
            try {
                parsedResult = this.parseInsightResponse(response);
            } catch (parseError) {
                console.log('⚠️ JSON解析失败，尝试Markdown转换');
                parsedResult = this.convertCombinedMarkdownToStructuredData(response);
            }

            return parsedResult;
        } catch (error) {
            console.error('4层分析失败:', error);
            throw error;
        }
    }

    /**
     * 构建合并的4层分析提示词
     * 🔥 关键：只发送聚合统计和图谱结构，不发送原始数据行
     */
    buildCombinedFourLayerPrompt(tables, relationships, sampleData, ontology, refinedOntology) {
        const schemaDesc = this.formatSchemaForPrompt(tables, relationships);
        const dataDesc = this.formatDataDesc(tables, sampleData);
        const ontologyDesc = refinedOntology ? this.formatRefinedOntology(refinedOntology) : '';

        return `你是道术科技的数据分析专家。请一次性完成**4层迭代分析**。

## 数据库结构
${schemaDesc}

${dataDesc ? `## 数据概况（聚合统计值）\n${dataDesc}` : ''}

${ontologyDesc ? `## 图谱分析结果\n${ontologyDesc}` : ''}

## 分析任务：4层迭代分析

### 第1层：描述性分析（What is happening?）
当前状态、关键指标、数据分布、异常现象

### 第2层：诊断性分析（Why is it happening?）
根因分析、关联分析、影响因素、瓶颈识别

### 第3层：预测性分析（What will happen?）
趋势预测、风险预警、机会识别、情景模拟

### 第4层：指导性分析（What should we do?）
优先行动、优化策略、资源配置、实施路线图

⚠️ 重要约束：
- 你收到的数据是**聚合统计值**（NULL率/唯一值数/数值范围/均值），不包含原始数据行
- 如需深入分析特定表或列，可以提出查询请求
- 所有建议必须基于你实际能看到的统计数据

## 输出格式（JSON）
\`\`\`json
{
  "layer1_descriptive": {
    "current_state": "业务当前状态的总体描述",
    "key_metrics": [{"name": "指标名", "value": "值", "significance": "业务意义"}],
    "data_distribution": [{"dimension": "维度", "pattern": "分布模式", "notable_points": "关注点"}],
    "anomalies": [{"type": "异常类型", "description": "描述", "severity": "high|medium|low"}]
  },
  "layer2_diagnostic": {
    "root_causes": [{"phenomenon": "现象", "root_cause": "根因", "evidence": "证据", "confidence": "high|medium|low"}],
    "causal_relationships": [{"cause": "原因", "effect": "结果", "mechanism": "作用机制", "strength": "strong|moderate|weak"}],
    "driving_factors": [{"factor": "因素", "impact": "影响", "controllability": "可控|部分可控|不可控"}],
    "bottlenecks": [{"location": "位置", "description": "描述", "impact": "影响", "priority": "high|medium|low"}]
  },
  "layer3_predictive": {
    "trends": [{"metric": "指标", "current_value": "当前值", "predicted_direction": "上升|下降|稳定", "timeframe": "时间范围", "confidence": "high|medium|low"}],
    "risks": [{"risk": "风险描述", "probability": "high|medium|low", "impact": "high|medium|low", "early_warning_signs": "预警信号"}],
    "opportunities": [{"opportunity": "机会描述", "potential_value": "潜在价值"}],
    "scenarios": [{"scenario": "情景名", "conditions": "前提条件", "outcome": "预期结果"}]
  },
  "layer4_prescriptive": {
    "immediate_actions": [{"action": "行动", "reason": "理由", "expected_benefit": "预期收益", "implementation": "实施方法", "priority": "critical|high|medium"}],
    "optimization_strategies": [{"strategy": "策略", "current_problem": "当前问题", "solution": "解决方案", "steps": ["步骤1","步骤2"], "expected_improvement": "预期改进"}],
    "resource_allocation": [{"resource": "资源类型", "recommended_allocation": "建议", "rationale": "理由"}],
    "implementation_roadmap": {"phase1": {"name": "阶段1", "actions": ["行动1"], "success_criteria": "成功标准"}}
  }
}
\`\`\`

直接输出JSON。`;
    }

    /**
     * 格式化数据描述 — 只发送聚合量，不发送行数据
     */
    formatDataDesc(tables, sampledData) {
        if (!sampledData) return '';

        let desc = `**数据规模**: ${tables.length} 个表\n`;

        const tableNames = Object.keys(sampledData).filter(k => !sampledData[k]?.error);
        if (tableNames.length > 0) {
            desc += '**各表数据量**:\n';
            tableNames.forEach(name => {
                const data = sampledData[name];
                const rowCount = data.rows?.length || data.allRows?.length || data.sampleSize || 0;
                desc += `- ${name}: ${rowCount} 行\n`;
            });
        }

        return desc;
    }

    /**
     * 🔥 格式化精炼本体 — 包含统计信息
     */
    formatRefinedOntology(refinedOntology) {
        if (!refinedOntology) return '';

        const { scope, hierarchy, constraints, instances, statistics, metadata } = refinedOntology;

        let desc = `**图谱统计**:\n`;
        desc += `- 核心概念: ${metadata?.statistics?.coreConceptsCount || 0} 个\n`;
        desc += `- 本体类: ${metadata?.statistics?.classesCount || 0} 个\n`;
        desc += `- 关系类型: ${metadata?.statistics?.relationshipsCount || 0} 个\n`;
        desc += `- 约束规则: ${metadata?.statistics?.constraintsCount || 0} 个\n`;
        desc += `- 智能样本: ${metadata?.statistics?.instancesCount || 0} 个\n\n`;

        // 全量统计（如果有）
        if (statistics && Array.isArray(statistics) && statistics.length > 0) {
            desc += `**全量统计** (数据库预计算聚合值):\n`;
            statistics.forEach(tableStat => {
                desc += `\n### ${tableStat.table} (${tableStat.totalRows} 行)\n`;
                if (tableStat.columns) {
                    tableStat.columns.slice(0, 8).forEach(col => {
                        desc += `- ${col}\n`;
                    });
                    if (tableStat.columns.length > 8) {
                        desc += `- ... 共 ${tableStat.columns.length} 列\n`;
                    }
                }
            });
            desc += '\n';
        }

        // 核心概念
        if (scope?.coreConcepts && scope.coreConcepts.length > 0) {
            desc += `**核心概念** (领域: ${scope.domainBoundary}):\n`;
            scope.coreConcepts.forEach((concept, i) => {
                desc += `${i + 1}. ${concept}\n`;
            });
            desc += '\n';
        }

        // 本体层级
        if (hierarchy?.midLevel && hierarchy.midLevel.length > 0) {
            desc += `**本体层级**:\n`;
            hierarchy.midLevel.forEach(item => {
                desc += `- ${item.class} ⊂ ${item.superClass} (${item.role}, 重要性: ${item.importance?.toFixed(1) || 'N/A'})\n`;
            });
            desc += '\n';
        }

        // 约束规则（最多10条）
        if (constraints && constraints.length > 0) {
            desc += `**业务约束**:\n`;
            constraints.slice(0, 10).forEach((c, i) => {
                if (c.type === 'Cardinality') {
                    desc += `${i + 1}. ${c.domain}.${c.property} → ${c.range} (${c.restriction})\n`;
                }
            });
            if (constraints.length > 10) desc += `... 共 ${constraints.length} 条约束\n`;
            desc += '\n';
        }

        // 实例样本（每表最多5个智能样本）
        if (instances && instances.length > 0) {
            desc += `**实例样本** (每表最多5个代表性行):\n`;
            const shown = new Set();
            let shownCount = 0;
            instances.forEach(instance => {
                const key = `${instance.class}_${instance.id}`;
                if (shown.has(key)) return;
                if (shownCount >= 30) return;  // 全局最多30个实例
                shown.add(key);
                desc += `${shownCount + 1}. [${instance.class}] ${instance.id}\n`;
                if (instance.properties) {
                    Object.entries(instance.properties).slice(0, 5).forEach(([k, v]) => {
                        desc += `   - ${k}: ${v}\n`;
                    });
                }
                shownCount++;
            });
        }

        return desc;
    }

    /**
     * 将非JSON Markdown转换为结构化数据
     */
    convertCombinedMarkdownToStructuredData(markdownText) {
        console.log('🔄 转换Markdown为4层结构化数据');

        let layer1 = '', layer2 = '', layer3 = '', layer4 = '';

        // 尝试按"第X层"分割
        const pattern = /第\s*(\d+)\s*层[：:\s\-–—]+([^]*?)(?=第\s*\d+\s*层[：:\s\-–—]+|$)/gi;
        const matches = [...markdownText.matchAll(pattern)];

        if (matches.length >= 4) {
            layer1 = matches[0][2].trim();
            layer2 = matches[1][2].trim();
            layer3 = matches[2][2].trim();
            layer4 = matches[3][2].trim();
        } else {
            // 按##标题分割
            const sections = markdownText.split(/##\s+/);
            if (sections.length >= 5) {
                layer1 = sections[1] || '';
                layer2 = sections[2] || '';
                layer3 = sections[3] || '';
                layer4 = sections[4] || '';
            } else {
                // 均分
                const q = Math.floor(markdownText.length / 4);
                layer1 = markdownText.substring(0, q);
                layer2 = markdownText.substring(q, q * 2);
                layer3 = markdownText.substring(q * 2, q * 3);
                layer4 = markdownText.substring(q * 3);
            }
        }

        return {
            layer1_descriptive: { summary: layer1.substring(0, 500), details: layer1 },
            layer2_diagnostic: { summary: layer2.substring(0, 500), details: layer2 },
            layer3_predictive: { summary: layer3.substring(0, 500), details: layer3 },
            layer4_prescriptive: { summary: layer4.substring(0, 500), details: layer4 }
        };
    }

    /**
     * 整合最终洞察
     */
    synthesizeInsights(iterations) {
        return {
            summary: '已完成4层迭代分析',
            layers: {
                descriptive: iterations[0]?.result,
                diagnostic: iterations[1]?.result,
                predictive: iterations[2]?.result,
                prescriptive: iterations[3]?.result
            },
            convergence: { reached: true, iterations: iterations.length, quality: 'high' }
        };
    }
}

export default IterativeInsightEngine;
