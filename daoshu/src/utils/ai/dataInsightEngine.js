/**
 * AI数据洞察引擎
 * 使用LLM分析数据关系，发现业务洞察
 *
 * 原则：只发送聚合统计，不发送原始数据行
 */

import axios from 'axios';

export class DataInsightEngine {
    constructor(apiConfig) {
        this.apiKey = apiConfig.apiKey;
        this.baseUrl = apiConfig.baseUrl || 'https://api.openai.com/v1';
        this.model = apiConfig.model || 'gpt-4';
    }

    updateConfig(apiConfig) {
        this.apiKey = apiConfig.apiKey;
        this.baseUrl = apiConfig.baseUrl;
        this.model = apiConfig.model;
    }

    /**
     * 分析表结构，生成业务洞察
     */
    async analyzeSchema(tables, relationships, options = {}) {
        const prompt = this.buildSchemaAnalysisPrompt(tables, relationships, options);
        try {
            const response = await this.callLLM(prompt, {
                temperature: 0.3,
                max_tokens: 2000
            });
            return this.parseInsightResponse(response);
        } catch (error) {
            throw new Error(`Schema analysis failed: ${error.message}`);
        }
    }

    /**
     * 构建Schema分析提示词 — 只包含聚合统计，无原始行
     */
    buildSchemaAnalysisPrompt(tables, relationships, options) {
        const schemaDesc = this.formatSchemaForPrompt(tables, relationships);
        const sampleData = options.sampleData;

        let dataStatsDesc = '';
        if (sampleData && sampleData.statistics) {
            dataStatsDesc = '\n\n## 真实数据统计（聚合值，已在数据库预计算）\n\n';
            dataStatsDesc += `**数据概览**:\n`;
            dataStatsDesc += `- 总表数: ${sampleData.summary.totalTables}\n`;
            dataStatsDesc += `- 总字段数: ${sampleData.summary.totalColumns}\n\n`;

            dataStatsDesc += '**各表数据量**:\n';
            Object.entries(sampleData.tables).forEach(([tableName, tableData]) => {
                if (!tableData.error) {
                    dataStatsDesc += `- ${tableName}: ${tableData.sampleSize} 行\n`;
                }
            });

            dataStatsDesc += '\n**关键字段统计**:\n';
            const tableNames = Object.keys(sampleData.statistics).slice(0, 5);
            tableNames.forEach(tableName => {
                const stats = sampleData.statistics[tableName];
                if (!stats) return;
                dataStatsDesc += `\n${tableName}:\n`;
                Object.entries(stats).slice(0, 5).forEach(([column, columnStats]) => {
                    let line = `  - ${column}: 空值率${columnStats.nullRate}, 唯一值${columnStats.uniqueCount}个`;
                    if (columnStats.min !== undefined && columnStats.max !== undefined) {
                        line += `, 范围[${columnStats.min}, ${columnStats.max}]`;
                    }
                    if (columnStats.avg !== undefined) {
                        line += `, 均值${columnStats.avg}`;
                    }
                    line += '\n';
                    dataStatsDesc += line;
                });
            });
        }

        return `你是道术科技(Dao Shu Tech)的首席本体建模专家和决策智能分析师。

## 核心理念：从数据到智慧
- **对象**: 业务主体（如：航班、乘客、订单）
- **链接**: 对象间的语义关联（如：乘客 [乘坐] 航班）

## 当前本体网络定义
${schemaDesc}
${dataStatsDesc}

## 分析任务
${sampleData ? '**你有真实聚合统计数据**（NULL率、唯一值数、数值范围、均值），请基于这些统计值分析。如需更详细数据，可以请求执行聚合查询。' : '**仅有表结构信息**，分析时请明确说明这是基于结构的推测。'}

1. **本体语义映射**: 识别核心对象及其业务角色
2. **跨对象推理场景**: 设计 3-5 个高价值的推理场景
3. **决策建议**: 基于推理结果给出可执行的业务建议

## 输出格式 (JSON)
\`\`\`json
{
  "domain": "业务领域名称",
  "ontology_overview": "简要描述本体网络",
  "core_objects": [
    {"name": "对象名", "role": "业务角色", "importance": "high|medium"}
  ],
  "reasoning_scenarios": [
    {
      "title": "场景标题",
      "trigger": "触发事件",
      "path": "推理路径",
      "impact": "业务影响",
      "actionable_insight": "决策建议"
    }
  ],
  "potential_risks": [
    {"risk": "风险描述", "severity": "high|medium|low", "mitigation": "缓解方案"}
  ]
}
\`\`\`

请直接输出JSON。`;
    }

    /**
     * 格式化Schema为提示词
     */
    formatSchemaForPrompt(tables, relationships) {
        let desc = '### 表结构\n\n';

        tables.forEach(table => {
            desc += `**${table.name}**\n`;
            if (table.comment) desc += `说明: ${table.comment}\n`;
            desc += '字段:\n';
            table.fields.forEach(field => {
                const attrs = [];
                if (field.primary) attrs.push('PK');
                if (field.unique) attrs.push('UNIQUE');
                if (field.notNull) attrs.push('NOT NULL');
                const attrStr = attrs.length > 0 ? ` [${attrs.join(', ')}]` : '';
                desc += `  - ${field.name}: ${field.type}${attrStr}`;
                if (field.comment) desc += ` // ${field.comment}`;
                desc += '\n';
            });
            desc += '\n';
        });

        if (relationships && relationships.length > 0) {
            desc += '\n### 关系\n\n';
            relationships.forEach(rel => {
                const startTable = tables.find(t => t.id === rel.startTableId);
                const endTable = tables.find(t => t.id === rel.endTableId);
                if (startTable && endTable) {
                    desc += `- ${startTable.name} → ${endTable.name} (${rel.cardinality || '未指定'})\n`;
                }
            });
        }

        return desc;
    }

    /**
     * 格式化数据摘要 — 仅聚合值，不发送行数据
     */
    formatDataSummary(tables, sampledData) {
        let summary = '';
        summary += `总表数: ${tables.length}\n`;
        if (sampledData) {
            const tableNames = Object.keys(sampledData);
            summary += `有数据表数: ${tableNames.length}\n`;
            tableNames.forEach(name => {
                const data = sampledData[name];
                if (data && !data.error) {
                    const rowCount = data.rows?.length || data.allRows?.length || 0;
                    summary += `- ${name}: ${rowCount} 行\n`;
                }
            });
        }
        return summary;
    }

    /**
     * 调用LLM API
     */
    async callLLM(prompt, options = {}) {
        console.log(`🤖 AI API调用 [${this.model}] - 提示词长度: ${prompt.length} 字符`);

        try {
            const response = await axios.post(
                `${this.baseUrl}/chat/completions`,
                {
                    model: this.model,
                    messages: [
                        {
                            role: 'system',
                            content: '你是道术科技(Dao Shu Tech)的首席本体建模专家。你必须严格按照JSON格式返回结果，不要返回Markdown报告。'
                        },
                        {
                            role: 'user',
                            content: prompt
                        }
                    ],
                    temperature: options.temperature || 0.3,
                    max_tokens: options.max_tokens || 2000
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.apiKey}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 7200000 // 120分钟超时
                }
            );

            console.log(`✅ API调用成功 - Token使用:`, response.data.usage);
            return response.data.choices[0].message.content;
        } catch (error) {
            if (error.response) {
                throw new Error(`API Error: ${error.response.status} - ${error.response.data?.error?.message || 'Unknown'}`);
            }
            throw new Error(`Network error: ${error.message}`);
        }
    }

    /**
     * 解析AI响应为JSON
     */
    parseInsightResponse(response) {
        try {
            return JSON.parse(response);
        } catch (error) {
            // 尝试从markdown代码块提取
            let jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
            if (jsonMatch) {
                try { return JSON.parse(jsonMatch[1]); } catch (e) {}
            }
            jsonMatch = response.match(/```\s*([\s\S]*?)\s*```/);
            if (jsonMatch) {
                try { return JSON.parse(jsonMatch[1]); } catch (e) {}
            }
            jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                try { return JSON.parse(jsonMatch[0]); } catch (e) {}
            }
            throw new Error(`Failed to parse AI response as JSON`);
        }
    }
}

export default DataInsightEngine;
