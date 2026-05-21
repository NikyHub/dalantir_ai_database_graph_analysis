import React, { useState, useMemo } from 'react';
import { Tag, Card, Divider } from '@douyinfe/semi-ui';
import { IconChevronDown, IconChevronRight } from '@douyinfe/semi-icons';

/**
 * 专业的AI洞察展示组件
 * 参考图2的设计风格，提供美观、清晰的数据展示
 */
export default function MarkdownInsightsDisplay({ insights }) {
    const [expandedLayers, setExpandedLayers] = useState(['layer4']); // 默认展开第4层

    // 解析Markdown内容，提取4层分析
    const parsedLayers = useMemo(() => {
        if (!insights || !insights.iterations) {
            return [];
        }

        return insights.iterations.map((iteration, index) => {
            const { level, title, result } = iteration;
            
            // 🔥 完整提取JSON数据，不做任何截断
            let content = '';
            let structuredData = null;
            
            if (result && typeof result === 'object') {
                // 🔥 优先使用 _raw_markdown 或 details
                if (result._raw_markdown) {
                    content = result._raw_markdown;
                    structuredData = result;
                } else if (result.details) {
                    content = result.details;
                    structuredData = result;
                } else if (result.summary) {
                    content = result.summary;
                    structuredData = result;
                } else {
                    // 如果都没有，使用整个对象
                    structuredData = result;
                    content = JSON.stringify(result, null, 2);
                }
            } else if (typeof result === 'string') {
                content = result;
            }

            // 解析内容为结构化数据（如果还没有）
            const parsed = structuredData || parseMarkdownContent(content, index);

            return {
                key: `layer${index + 1}`,
                level,
                title,
                icon: getLayerIcon(index),
                color: getLayerColor(index),
                content,
                parsed,
                structuredData,  // 🔥 保存原始结构化数据
                index: index + 1
            };
        });
    }, [insights]);

    const toggleLayer = (key) => {
        setExpandedLayers(prev =>
            prev.includes(key)
                ? prev.filter(k => k !== key)
                : [...prev, key]
        );
    };

    if (!parsedLayers || parsedLayers.length === 0) {
        return (
            <div className="text-center py-8 text-slate-400">
                暂无分析结果
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* 分析摘要卡片 */}
            <div className="bg-gradient-to-br from-blue-600/20 via-purple-600/20 to-pink-600/20 border border-blue-500/30 rounded-xl p-5 shadow-lg">
                <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-500 rounded-lg flex items-center justify-center text-2xl shadow-lg">
                        🎯
                    </div>
                    <div>
                        <div className="text-lg font-bold text-white">4层迭代分析完成</div>
                        <div className="text-xs text-blue-200">已完成从描述到指导的完整分析链路</div>
                    </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                    <Tag color="blue" size="large" className="font-medium">📊 描述性分析</Tag>
                    <Tag color="amber" size="large" className="font-medium">🔍 诊断性分析</Tag>
                    <Tag color="purple" size="large" className="font-medium">🔮 预测性分析</Tag>
                    <Tag color="green" size="large" className="font-medium">🎯 指导性分析</Tag>
                </div>
            </div>

            {/* 各层分析结果 */}
            {parsedLayers.map((layer) => {
                const isExpanded = expandedLayers.includes(layer.key);
                const isLast = layer.index === 4;

                return (
                    <div
                        key={layer.key}
                        className={`rounded-xl overflow-hidden transition-all shadow-lg ${
                            isLast
                                ? 'border-2 border-green-500/50 bg-gradient-to-br from-green-900/20 to-emerald-900/20'
                                : 'border border-slate-700/50 bg-gradient-to-br from-slate-800/50 to-slate-900/50'
                        }`}
                    >
                        {/* 层标题 */}
                        <div
                            className={`p-5 cursor-pointer hover:bg-white/5 transition-all ${
                                isExpanded ? 'bg-white/5' : ''
                            }`}
                            onClick={() => toggleLayer(layer.key)}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className={`w-14 h-14 rounded-xl flex items-center justify-center text-3xl shadow-lg ${
                                        getLayerBgClass(layer.index)
                                    }`}>
                                        {layer.icon}
                                    </div>
                                    <div>
                                        <div className="text-lg font-bold text-white mb-1">
                                            {layer.title}
                                        </div>
                                        <div className="text-xs text-slate-400">
                                            {getLayerSubtitle(layer.index)}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    {isLast && (
                                        <Tag color="green" size="large" className="font-bold">
                                            ⭐ 最终建议
                                        </Tag>
                                    )}
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                        isExpanded ? 'bg-blue-500/20' : 'bg-slate-700/50'
                                    }`}>
                                        {isExpanded ? (
                                            <IconChevronDown className="text-blue-400" />
                                        ) : (
                                            <IconChevronRight className="text-slate-400" />
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 层内容 */}
                        {isExpanded && (
                            <div className="border-t border-slate-700/50 bg-slate-900/80 backdrop-blur-sm">
                                <LayerContent layer={layer} />
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

/**
 * 层内容展示组件
 * 🔥 完整展示JSON结构化数据，不做任何截断
 */
function LayerContent({ layer }) {
    const { parsed, structuredData, content } = layer;
    
    // 🔥 如果有结构化数据，优先使用它
    const data = structuredData || parsed;
    
    // 🔥 尝试渲染结构化字段
    const renderedFields = renderAllFields(data, layer.index);
    const hasRenderedContent = Array.isArray(renderedFields) && renderedFields.length > 0;

    return (
        <div className="p-6 space-y-6 max-h-[700px] overflow-y-auto custom-scrollbar">
            {/* 🔥 完整展示所有JSON字段 */}
            {hasRenderedContent && renderedFields}
            
            {/* 🔥 如果没有渲染任何结构化内容，显示原始Markdown */}
            {!hasRenderedContent && content && (
                <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50 rounded-lg p-6">
                    <div className="prose prose-invert prose-sm max-w-none">
                        <div className="text-slate-300 leading-relaxed whitespace-pre-wrap font-mono text-xs">
                            {content}
                        </div>
                    </div>
                </div>
            )}
            
            {/* 以下是兼容旧格式的Markdown解析内容（仅在没有结构化数据时显示） */}
            {!structuredData && parsed.metrics && parsed.metrics.length > 0 && (
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-blue-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-blue-400">关键指标</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        {parsed.metrics.map((metric, idx) => (
                            <div key={idx} className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50 rounded-lg p-4 hover:border-blue-500/50 transition-all">
                                <div className="text-xs text-slate-400 mb-1">{metric.name}</div>
                                <div className="text-xl font-bold text-white mb-1">{metric.value}</div>
                                <div className="text-xs text-slate-500">{metric.description}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {!structuredData && parsed.findings && parsed.findings.length > 0 && (
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-yellow-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-yellow-400">关键发现</h3>
                    </div>
                    <div className="space-y-3">
                        {parsed.findings.map((finding, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-yellow-900/20 to-orange-900/20 border border-yellow-700/30 rounded-lg p-4">
                                <div className="flex items-start gap-3">
                                    <div className="w-6 h-6 bg-yellow-500/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                                        <span className="text-yellow-400 text-xs font-bold">{idx + 1}</span>
                                    </div>
                                    <div className="flex-1">
                                        <div className="text-sm font-medium text-yellow-200 mb-1">{finding.title}</div>
                                        <div className="text-xs text-slate-300 leading-relaxed">{finding.description}</div>
                                        {finding.tag && (
                                            <Tag color="amber" size="small" className="mt-2">{finding.tag}</Tag>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {!structuredData && parsed.recommendations && parsed.recommendations.length > 0 && (
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-green-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-green-400">行动建议</h3>
                    </div>
                    <div className="space-y-3">
                        {parsed.recommendations.map((rec, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-green-900/20 to-emerald-900/20 border border-green-700/30 rounded-lg p-4 hover:border-green-500/50 transition-all">
                                <div className="flex items-start gap-3">
                                    <div className="w-8 h-8 bg-green-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                                        <span className="text-green-400 text-lg">💡</span>
                                    </div>
                                    <div className="flex-1">
                                        <div className="text-sm font-bold text-green-200 mb-2">{rec.title}</div>
                                        <div className="text-xs text-slate-300 leading-relaxed mb-2">{rec.description}</div>
                                        {rec.priority && (
                                            <Tag color={rec.priority === 'high' ? 'red' : rec.priority === 'medium' ? 'amber' : 'blue'} size="small">
                                                {rec.priority === 'high' ? '🔥 高优先级' : rec.priority === 'medium' ? '⚡ 中优先级' : '📌 低优先级'}
                                            </Tag>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {!structuredData && parsed.tables && parsed.tables.length > 0 && (
                <div>
                    {parsed.tables.map((table, tableIdx) => (
                        <div key={tableIdx} className="mb-6">
                            {table.title && (
                                <div className="flex items-center gap-2 mb-3">
                                    <div className="w-1 h-5 bg-purple-500 rounded-full"></div>
                                    <h4 className="text-sm font-bold text-purple-400">{table.title}</h4>
                                </div>
                            )}
                            <div className="overflow-x-auto rounded-lg border border-slate-700/50">
                                <table className="w-full text-xs">
                                    <thead className="bg-slate-800">
                                        <tr>
                                            {table.headers.map((header, idx) => (
                                                <th key={idx} className="px-4 py-3 text-left text-blue-400 font-semibold border-b border-slate-700">
                                                    {header}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="bg-slate-900/50">
                                        {table.rows.map((row, rowIdx) => (
                                            <tr key={rowIdx} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                                                {row.map((cell, cellIdx) => (
                                                    <td key={cellIdx} className="px-4 py-3 text-slate-300">
                                                        {cell}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {!structuredData && parsed.codeBlocks && parsed.codeBlocks.length > 0 && (
                <div>
                    {parsed.codeBlocks.map((code, idx) => (
                        <div key={idx} className="mb-4">
                            {code.language && (
                                <div className="flex items-center gap-2 mb-2">
                                    <Tag color="cyan" size="small">{code.language}</Tag>
                                </div>
                            )}
                            <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto custom-scrollbar">
                                <code className="text-xs text-green-400 font-mono leading-relaxed">
                                    {code.content}
                                </code>
                            </pre>
                        </div>
                    ))}
                </div>
            )}

            {/* 🔥 已移除原始内容显示，因为renderAllFields已经完整展示了所有JSON字段 */}
        </div>
    );
}

/**
 * 解析Markdown内容为结构化数据
 */
function parseMarkdownContent(content, layerIndex) {
    const result = {
        metrics: [],
        findings: [],
        recommendations: [],
        tables: [],
        codeBlocks: []
    };

    if (!content) return result;

    const lines = content.split('\n');
    
    // 提取表格
    let currentTable = null;
    let inTable = false;
    
    // 提取代码块
    let inCodeBlock = false;
    let currentCodeBlock = { language: '', content: '' };
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        
        // 代码块
        if (line.trim().startsWith('```')) {
            if (inCodeBlock) {
                result.codeBlocks.push({ ...currentCodeBlock });
                currentCodeBlock = { language: '', content: '' };
                inCodeBlock = false;
            } else {
                inCodeBlock = true;
                currentCodeBlock.language = line.trim().replace(/```/g, '').trim();
            }
            continue;
        }
        
        if (inCodeBlock) {
            currentCodeBlock.content += line + '\n';
            continue;
        }
        
        // 表格
        if (line.trim().startsWith('|')) {
            if (!inTable) {
                inTable = true;
                currentTable = { title: '', headers: [], rows: [] };
            }
            
            const cells = line.split('|').map(c => c.trim()).filter(c => c);
            
            if (cells.every(c => c.match(/^[\-:]+$/))) {
                // 分隔行，跳过
                continue;
            }
            
            if (currentTable.headers.length === 0) {
                currentTable.headers = cells;
            } else {
                currentTable.rows.push(cells);
            }
        } else if (inTable) {
            result.tables.push(currentTable);
            currentTable = null;
            inTable = false;
        }
        
        // 提取指标（包含数字的行）
        if (line.match(/\d+[个条辆台份张%]|约?\d+%|至少\d+|\d+万|\d+千/)) {
            const match = line.match(/^[\-\*\d\.]\s*(.+?)[:：]?\s*(.+)$/);
            if (match) {
                result.metrics.push({
                    name: match[1].trim(),
                    value: match[2].trim(),
                    description: ''
                });
            }
        }
        
        // 提取建议（包含"建议"、"应该"、"需要"等关键词）
        if (line.match(/建议|应该|需要|推荐|优化|改进/)) {
            const cleanLine = line.replace(/^[\-\*\d\.]\s*/, '').trim();
            if (cleanLine) {
                result.recommendations.push({
                    title: cleanLine.substring(0, 50),
                    description: cleanLine,
                    priority: line.match(/重要|紧急|高优先级/) ? 'high' : 
                               line.match(/中等|一般/) ? 'medium' : 'low'
                });
            }
        }
        
        // 提取发现（包含"发现"、"问题"、"异常"等关键词）
        if (line.match(/发现|问题|异常|风险|瓶颈|延迟/)) {
            const cleanLine = line.replace(/^[\-\*\d\.]\s*/, '').trim();
            if (cleanLine) {
                result.findings.push({
                    title: cleanLine.substring(0, 50),
                    description: cleanLine,
                    tag: line.match(/严重|高/) ? 'high' : line.match(/中等/) ? 'medium' : 'low'
                });
            }
        }
    }
    
    // 处理剩余的表格
    if (inTable && currentTable) {
        result.tables.push(currentTable);
    }
    
    return result;
}

/**
 * 获取层级图标
 */
function getLayerIcon(index) {
    const icons = ['📊', '🔍', '🔮', '🎯'];
    return icons[index] || '📄';
}

/**
 * 获取层级颜色
 */
function getLayerColor(index) {
    const colors = ['blue', 'amber', 'purple', 'green'];
    return colors[index] || 'gray';
}

/**
 * 获取层级背景类
 */
function getLayerBgClass(index) {
    const classes = [
        'bg-gradient-to-br from-blue-500 to-cyan-500',
        'bg-gradient-to-br from-amber-500 to-orange-500',
        'bg-gradient-to-br from-purple-500 to-pink-500',
        'bg-gradient-to-br from-green-500 to-emerald-500'
    ];
    return classes[index - 1] || 'bg-slate-700';
}

/**
 * 获取层级副标题
 */
function getLayerSubtitle(index) {
    const subtitles = [
        '发生了什么？当前状态、关键指标、数据分布',
        '为什么发生？根因分析、关联分析、瓶颈识别',
        '将会发生什么？趋势预测、风险预警、机会识别',
        '应该做什么？优先行动、优化策略、实施路线图'
    ];
    return subtitles[index - 1] || '';
}

/**
 * 🔥 完整渲染所有JSON字段（不做任何截断）
 */
function renderAllFields(data, layerIndex) {
    if (!data || typeof data !== 'object') return null;
    
    const sections = [];
    
    // 第1层：描述性分析
    if (layerIndex === 1) {
        if (data.current_state) {
            sections.push(
                <div key="current_state" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-blue-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-blue-400">业务当前状态</h3>
                    </div>
                    <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50 rounded-lg p-4">
                        <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{data.current_state}</p>
                    </div>
                </div>
            );
        }
        
        if (data.key_metrics && data.key_metrics.length > 0) {
            sections.push(
                <div key="key_metrics" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-blue-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-blue-400">关键指标</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        {data.key_metrics.map((metric, idx) => (
                            <div key={idx} className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50 rounded-lg p-4 hover:border-blue-500/50 transition-all">
                                <div className="text-xs text-slate-400 mb-1">{metric.name}</div>
                                <div className="text-xl font-bold text-white mb-1">{metric.value}</div>
                                <div className="text-xs text-slate-500 whitespace-pre-wrap">{metric.significance}</div>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.data_distribution && data.data_distribution.length > 0) {
            sections.push(
                <div key="data_distribution" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-cyan-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-cyan-400">数据分布</h3>
                    </div>
                    <div className="space-y-3">
                        {data.data_distribution.map((dist, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-cyan-900/20 to-blue-900/20 border border-cyan-700/30 rounded-lg p-4">
                                <div className="text-sm font-medium text-cyan-200 mb-2">{dist.dimension}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap">{dist.pattern}</div>
                                {dist.notable_points && (
                                    <div className="text-xs text-slate-400 mt-2 whitespace-pre-wrap">💡 {dist.notable_points}</div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.anomalies && data.anomalies.length > 0) {
            sections.push(
                <div key="anomalies" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-red-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-red-400">异常现象</h3>
                    </div>
                    <div className="space-y-3">
                        {data.anomalies.map((anomaly, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-red-900/20 to-orange-900/20 border border-red-700/30 rounded-lg p-4">
                                <div className="flex items-start gap-3">
                                    <div className="w-6 h-6 bg-red-500/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                                        <span className="text-red-400 text-xs font-bold">{idx + 1}</span>
                                    </div>
                                    <div className="flex-1">
                                        <div className="text-sm font-medium text-red-200 mb-1">{anomaly.type}</div>
                                        <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{anomaly.description}</div>
                                        {anomaly.severity && (
                                            <Tag color={anomaly.severity === 'high' ? 'red' : anomaly.severity === 'medium' ? 'amber' : 'green'} size="small" className="mt-2">{anomaly.severity}</Tag>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
    }
    
    // 第2层：诊断性分析
    if (layerIndex === 2) {
        if (data.root_causes && data.root_causes.length > 0) {
            sections.push(
                <div key="root_causes" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-amber-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-amber-400">根本原因</h3>
                    </div>
                    <div className="space-y-3">
                        {data.root_causes.map((cause, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-amber-900/20 to-orange-900/20 border border-amber-700/30 rounded-lg p-4">
                                <div className="flex items-start gap-3">
                                    <div className="w-6 h-6 bg-amber-500/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                                        <span className="text-amber-400 text-xs font-bold">{idx + 1}</span>
                                    </div>
                                    <div className="flex-1">
                                        <div className="text-sm font-medium text-amber-200 mb-2 whitespace-pre-wrap">{cause.phenomenon}</div>
                                        <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap"><span className="font-bold text-amber-400">根因：</span>{cause.root_cause}</div>
                                        <div className="text-xs text-slate-400 mb-1 whitespace-pre-wrap"><span className="font-bold text-amber-400">证据：</span>{cause.evidence}</div>
                                        {cause.confidence && (
                                            <Tag color="amber" size="small" className="mt-2">{cause.confidence}</Tag>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.causal_relationships && data.causal_relationships.length > 0) {
            sections.push(
                <div key="causal_relationships" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-orange-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-orange-400">因果关系</h3>
                    </div>
                    <div className="space-y-3">
                        {data.causal_relationships.map((rel, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-orange-900/20 to-red-900/20 border border-orange-700/30 rounded-lg p-4">
                                <div className="text-sm font-medium text-orange-200 mb-2 whitespace-pre-wrap">{rel.cause} → {rel.effect}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap">{rel.mechanism}</div>
                                {rel.strength && (
                                    <Tag color="orange" size="small" className="mt-2">{rel.strength}</Tag>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.driving_factors && data.driving_factors.length > 0) {
            sections.push(
                <div key="driving_factors" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-yellow-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-yellow-400">驱动因素</h3>
                    </div>
                    <div className="space-y-3">
                        {data.driving_factors.map((factor, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-yellow-900/20 to-amber-900/20 border border-yellow-700/30 rounded-lg p-4">
                                <div className="text-sm font-medium text-yellow-200 mb-2 whitespace-pre-wrap">{factor.factor}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap">{factor.impact}</div>
                                {factor.controllability && (
                                    <Tag color="yellow" size="small" className="mt-2">{factor.controllability}</Tag>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.bottlenecks && data.bottlenecks.length > 0) {
            sections.push(
                <div key="bottlenecks" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-red-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-red-400">系统瓶颈</h3>
                    </div>
                    <div className="space-y-3">
                        {data.bottlenecks.map((bottleneck, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-red-900/20 to-orange-900/20 border border-red-700/30 rounded-lg p-4">
                                <div className="text-sm font-medium text-red-200 mb-2 whitespace-pre-wrap">🔴 {bottleneck.location}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap">{bottleneck.description}</div>
                                <div className="text-xs text-slate-400 whitespace-pre-wrap">影响: {bottleneck.impact}</div>
                                {bottleneck.priority && (
                                    <Tag color={bottleneck.priority === 'high' ? 'red' : bottleneck.priority === 'medium' ? 'amber' : 'green'} size="small" className="mt-2">{bottleneck.priority}</Tag>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
    }
    
    // 第3层：预测性分析
    if (layerIndex === 3) {
        if (data.trends && data.trends.length > 0) {
            sections.push(
                <div key="trends" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-purple-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-purple-400">趋势预测</h3>
                    </div>
                    <div className="space-y-3">
                        {data.trends.map((trend, idx) => {
                            const arrow = trend.predicted_direction === '上升' ? '📈' : trend.predicted_direction === '下降' ? '📉' : '➡️';
                            return (
                                <div key={idx} className="bg-gradient-to-r from-purple-900/20 to-pink-900/20 border border-purple-700/30 rounded-lg p-4">
                                    <div className="text-sm font-medium text-purple-200 mb-2 whitespace-pre-wrap">{arrow} {trend.metric}</div>
                                    <div className="grid grid-cols-2 gap-2 mb-2">
                                        <div className="text-xs text-slate-300 whitespace-pre-wrap"><span className="font-bold text-purple-400">当前值：</span>{trend.current_value}</div>
                                        <div className="text-xs text-slate-300 whitespace-pre-wrap"><span className="font-bold text-purple-400">预测方向：</span>{trend.predicted_direction}</div>
                                    </div>
                                    <div className="text-xs text-slate-400 mb-1 whitespace-pre-wrap">时间范围: {trend.timeframe}</div>
                                    <div className="text-xs text-slate-400 whitespace-pre-wrap">依据: {trend.reasoning}</div>
                                    {trend.confidence && (
                                        <Tag color="purple" size="small" className="mt-2">{trend.confidence}</Tag>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            );
        }
        
        if (data.risks && data.risks.length > 0) {
            sections.push(
                <div key="risks" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-red-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-red-400">风险预警</h3>
                    </div>
                    <div className="space-y-3">
                        {data.risks.map((risk, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-red-900/20 to-orange-900/20 border border-red-700/30 rounded-lg p-4">
                                <div className="text-sm font-medium text-red-200 mb-2 whitespace-pre-wrap">⚠️ {risk.risk}</div>
                                <div className="text-xs text-slate-300 mb-1">概率: {risk.probability} | 影响: {risk.impact}</div>
                                <div className="text-xs text-slate-400 mb-1 whitespace-pre-wrap">触发条件: {risk.trigger_conditions}</div>
                                {risk.early_warning_signs && (
                                    <div className="text-xs text-slate-400 whitespace-pre-wrap">预警信号: {risk.early_warning_signs}</div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.opportunities && data.opportunities.length > 0) {
            sections.push(
                <div key="opportunities" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-green-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-green-400">机会识别</h3>
                    </div>
                    <div className="space-y-3">
                        {data.opportunities.map((opp, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-green-900/20 to-emerald-900/20 border border-green-700/30 rounded-lg p-4">
                                <div className="text-sm font-medium text-green-200 mb-2 whitespace-pre-wrap">💎 {opp.opportunity}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap">潜在价值: {opp.potential_value}</div>
                                <div className="text-xs text-slate-400 mb-1 whitespace-pre-wrap">时间窗口: {opp.window}</div>
                                {opp.requirements && (
                                    <div className="text-xs text-slate-400 whitespace-pre-wrap">所需条件: {opp.requirements}</div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.scenarios && data.scenarios.length > 0) {
            sections.push(
                <div key="scenarios" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-indigo-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-indigo-400">情景模拟</h3>
                    </div>
                    <div className="space-y-3">
                        {data.scenarios.map((scenario, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-indigo-900/20 to-purple-900/20 border border-indigo-700/30 rounded-lg p-4">
                                <div className="text-sm font-medium text-indigo-200 mb-2 whitespace-pre-wrap">{scenario.scenario}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap">前提条件: {scenario.conditions}</div>
                                <div className="text-xs text-slate-400 mb-1 whitespace-pre-wrap">预期结果: {scenario.outcome}</div>
                                {scenario.probability && (
                                    <Tag color="indigo" size="small" className="mt-2">{scenario.probability}</Tag>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
    }
    
    // 第4层：指导性分析
    if (layerIndex === 4) {
        if (data.immediate_actions && data.immediate_actions.length > 0) {
            sections.push(
                <div key="immediate_actions" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-green-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-green-400">优先行动</h3>
                    </div>
                    <div className="space-y-3">
                        {data.immediate_actions.map((action, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-green-900/20 to-emerald-900/20 border border-green-700/30 rounded-lg p-4 hover:border-green-500/50 transition-all">
                                <div className="flex items-start gap-3">
                                    <div className="w-8 h-8 bg-green-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                                        <span className="text-green-400 text-lg">💡</span>
                                    </div>
                                    <div className="flex-1">
                                        <div className="text-sm font-bold text-green-200 mb-2 whitespace-pre-wrap">{idx + 1}. {action.action}</div>
                                        <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap"><span className="font-bold text-green-400">原因：</span>{action.reason}</div>
                                        <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap"><span className="font-bold text-green-400">预期收益：</span>{action.expected_benefit}</div>
                                        <div className="text-xs text-slate-400 mb-1 whitespace-pre-wrap"><span className="font-bold text-green-400">实施方法：</span>{action.implementation}</div>
                                        <div className="text-xs text-slate-400 whitespace-pre-wrap"><span className="font-bold text-green-400">时间要求：</span>{action.timeline}</div>
                                        {action.priority && (
                                            <Tag color={action.priority === 'critical' ? 'red' : action.priority === 'high' ? 'amber' : 'green'} size="small" className="mt-2">
                                                {action.priority === 'critical' ? '🔥 紧急' : action.priority === 'high' ? '⚡ 高优先级' : '📌 中优先级'}
                                            </Tag>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.optimization_strategies && data.optimization_strategies.length > 0) {
            sections.push(
                <div key="optimization_strategies" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-blue-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-blue-400">优化策略</h3>
                    </div>
                    <div className="space-y-3">
                        {data.optimization_strategies.map((strategy, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-blue-900/20 to-cyan-900/20 border border-blue-700/30 rounded-lg p-4">
                                <div className="text-sm font-bold text-blue-200 mb-2 whitespace-pre-wrap">{idx + 1}. {strategy.strategy}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap"><span className="font-bold text-blue-400">当前问题：</span>{strategy.current_problem}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap"><span className="font-bold text-blue-400">解决方案：</span>{strategy.solution}</div>
                                <div className="text-xs text-slate-400 whitespace-pre-wrap"><span className="font-bold text-blue-400">预期改进：</span>{strategy.expected_improvement}</div>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.resource_allocation && data.resource_allocation.length > 0) {
            sections.push(
                <div key="resource_allocation" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-purple-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-purple-400">资源配置</h3>
                    </div>
                    <div className="space-y-3">
                        {data.resource_allocation.map((allocation, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-purple-900/20 to-pink-900/20 border border-purple-700/30 rounded-lg p-4">
                                <div className="text-sm font-medium text-purple-200 mb-2 whitespace-pre-wrap">{allocation.area}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap">建议配置: {allocation.recommended_allocation}</div>
                                <div className="text-xs text-slate-400 mb-1 whitespace-pre-wrap">理由: {allocation.rationale}</div>
                                {allocation.expected_roi && (
                                    <div className="text-xs text-slate-400 whitespace-pre-wrap">预期ROI: {allocation.expected_roi}</div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        
        if (data.implementation_roadmap && data.implementation_roadmap.length > 0) {
            sections.push(
                <div key="implementation_roadmap" className="mb-6">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-6 bg-indigo-500 rounded-full"></div>
                        <h3 className="text-base font-bold text-indigo-400">实施路线图</h3>
                    </div>
                    <div className="space-y-3">
                        {data.implementation_roadmap.map((phase, idx) => (
                            <div key={idx} className="bg-gradient-to-r from-indigo-900/20 to-blue-900/20 border border-indigo-700/30 rounded-lg p-4">
                                <div className="text-sm font-bold text-indigo-200 mb-2 whitespace-pre-wrap">阶段 {idx + 1}: {phase.phase}</div>
                                <div className="text-xs text-slate-300 mb-1 whitespace-pre-wrap">目标: {phase.objectives}</div>
                                <div className="text-xs text-slate-400 mb-1 whitespace-pre-wrap">关键活动: {phase.key_activities}</div>
                                <div className="text-xs text-slate-400 mb-1 whitespace-pre-wrap">时间线: {phase.timeline}</div>
                                {phase.success_metrics && (
                                    <div className="text-xs text-slate-400 whitespace-pre-wrap">成功指标: {phase.success_metrics}</div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
    }
    
    return sections.length > 0 ? sections : null;
}
