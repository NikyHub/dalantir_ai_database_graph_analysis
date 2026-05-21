import { useState, useEffect, useRef } from 'react';
import { Button, Tag, Tooltip, Progress } from '@douyinfe/semi-ui';
import { IconClose, IconExpand, IconShrink, IconDownload } from '@douyinfe/semi-icons';
import * as d3 from 'd3';
import jsPDF from 'jspdf';
import * as htmlToImage from 'html-to-image';

/**
 * 道术AI智能洞察可视化组件
 */
export default function InsightVisualization({ insights, ontology, sampledData, onClose }) {
    const [activeView, setActiveView] = useState('overview');
    const [fullscreen, setFullscreen] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const contentRef = useRef(null);

    // 🔥 数据验证和默认值
    console.log('🎨 可视化组件接收数据:', { insights, ontology, sampledData });
    
    // 如果数据不完整，显示提示信息
    if (!insights || !ontology) {
        return (
            <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-sm z-50 flex items-center justify-center">
                <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 max-w-md">
                    <div className="text-center">
                        <div className="text-6xl mb-4">⚠️</div>
                        <h2 className="text-2xl font-bold text-white mb-4">数据未准备就绪</h2>
                        <p className="text-slate-300 mb-6">
                            请确保已完成以下步骤：
                        </p>
                        <div className="text-left space-y-2 mb-6">
                            <div className="flex items-center gap-2 text-slate-300">
                                <span className={insights ? "text-green-400" : "text-red-400"}>
                                    {insights ? "✅" : "❌"}
                                </span>
                                <span>AI洞察分析</span>
                            </div>
                            <div className="flex items-center gap-2 text-slate-300">
                                <span className={ontology ? "text-green-400" : "text-red-400"}>
                                    {ontology ? "✅" : "❌"}
                                </span>
                                <span>本体模型构建</span>
                            </div>
                        </div>
                        <Button
                            theme="solid"
                            className="w-full bg-blue-600 hover:bg-blue-700"
                            onClick={onClose}
                        >
                            返回
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    // 🔥 检查是否有图数据库分析结果
    const hasGraphAnalysis = ontology?.graphAnalysis &&
                            (ontology.graphAnalysis.centrality?.length > 0 ||
                             ontology.graphAnalysis.communities?.length > 0);

    return (
        <div
            ref={contentRef}
            className={`fixed inset-0 bg-slate-950/95 backdrop-blur-sm z-50 flex flex-col ${fullscreen ? '' : 'p-4'}`}
        >
            {/* 顶部工具栏 */}
            <div className="flex items-center justify-between p-4 border-b border-slate-700/50 bg-slate-900/50">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
                        <h2 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                            道术AI - 智能可视化分析
                        </h2>
                    </div>
                    {insights?.domain && (
                        <Tag color="cyan" size="large">
                            {insights.domain === 'aviation' ? '航空运营' :
                             insights.domain === 'ecommerce' ? '电商零售' :
                             insights.domain === 'finance' ? '金融服务' :
                             insights.domain === 'healthcare' ? '医疗健康' : '通用业务'}
                        </Tag>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        icon={fullscreen ? <IconShrink /> : <IconExpand />}
                        theme="borderless"
                        className="text-slate-400 hover:text-white"
                        onClick={() => setFullscreen(!fullscreen)}
                    />
                    <Button
                        icon={<IconDownload />}
                        theme="borderless"
                        className="text-slate-400 hover:text-white"
                        loading={isExporting}
                        onClick={() => exportReportAsMarkdown(insights, ontology)}
                    >
                        导出报告
                    </Button>
                    <Button
                        icon={<IconClose />}
                        theme="borderless"
                        className="text-slate-400 hover:text-white"
                        onClick={onClose}
                    />
                </div>
            </div>

            {/* 视图切换 */}
            <div className="flex gap-2 p-4 border-b border-slate-700/50 bg-slate-900/30">
                <ViewTab
                    active={activeView === 'overview'}
                    onClick={() => setActiveView('overview')}
                    icon="📊"
                    label="智能总览"
                />
                {hasGraphAnalysis && (
                    <ViewTab
                        active={activeView === 'graph'}
                        onClick={() => setActiveView('graph')}
                        icon="🕸️"
                        label="图分析"
                    />
                )}
                <ViewTab
                    active={activeView === 'metrics'}
                    onClick={() => setActiveView('metrics')}
                    icon="📈"
                    label="关键指标"
                />
                <ViewTab
                    active={activeView === 'actions'}
                    onClick={() => setActiveView('actions')}
                    icon="🎯"
                    label="行动方案"
                />
            </div>

            {/* 主内容区 */}
            <div className="flex-1 overflow-auto p-6">
                {activeView === 'overview' && (
                    <OverviewView insights={insights} ontology={ontology} sampledData={sampledData} />
                )}
                {activeView === 'graph' && hasGraphAnalysis && (
                    <GraphAnalysisView ontology={ontology} insights={insights} />
                )}
                {activeView === 'metrics' && (
                    <MetricsView insights={insights} sampledData={sampledData} />
                )}
                {activeView === 'actions' && (
                    <ActionsView insights={insights} />
                )}
            </div>
        </div>
    );
}

/**
 * 导出分析报告为PDF格式（使用HTML截图方式，完美支持中文）
 */
async function exportReportAsPDF(insights, ontology, contentRef, setIsExporting) {
    setIsExporting(true);
    
    try {
        const timestamp = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        }).replace(/\//g, '-').replace(/:/g, '-').replace(/ /g, '_');
        
        // 创建临时HTML容器用于生成PDF
        const reportContainer = document.createElement('div');
        reportContainer.style.cssText = `
            position: fixed;
            left: -9999px;
            top: 0;
            width: 210mm;
            background: white;
            padding: 20mm;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
        `;
        
        const layers = insights?.finalInsights?.layers;
        const domainNames = {
            aviation: '航空运营',
            ecommerce: '电商零售',
            finance: '金融服务',
            healthcare: '医疗健康',
            general: '通用业务'
        };
        
        // 构建HTML内容
        let htmlContent = `
            <div style="margin-bottom: 30px;">
                <h1 style="color: #3b82f6; font-size: 32px; margin-bottom: 10px;">道术AI - 智能分析报告</h1>
                <p style="color: #666; font-size: 14px;">生成时间: ${timestamp.replace(/_/g, ' ').replace(/-/g, ':')}</p>
                <hr style="border: none; border-top: 2px solid #e5e7eb; margin: 20px 0;">
            </div>
            
            <div style="margin-bottom: 30px;">
                <h2 style="color: #1f2937; font-size: 24px; margin-bottom: 15px;">📊 分析摘要</h2>
                <div style="background: #f3f4f6; padding: 15px; border-radius: 8px;">
                    <p style="margin: 8px 0;"><strong>业务领域:</strong> ${domainNames[insights?.domain] || '通用'}</p>
                    <p style="margin: 8px 0;"><strong>核心实体:</strong> ${ontology?.summary?.coreEntities || 0} 个</p>
                    <p style="margin: 8px 0;"><strong>关系网络:</strong> ${ontology?.summary?.totalRelationships || 0} 条</p>
                    <p style="margin: 8px 0;"><strong>数据质量:</strong> ${ontology?.dataQuality?.overall || 'N/A'}/100分</p>
                </div>
            </div>
        `;
        
        // 添加核心实体
        if (ontology?.coreEntities && ontology.coreEntities.length > 0) {
            htmlContent += `
                <div style="margin-bottom: 30px; page-break-inside: avoid;">
                    <h2 style="color: #1f2937; font-size: 24px; margin-bottom: 15px;">🎯 核心实体</h2>
            `;
            ontology.coreEntities.slice(0, 5).forEach((entity, idx) => {
                htmlContent += `
                    <div style="background: #f9fafb; padding: 12px; margin-bottom: 10px; border-left: 4px solid #3b82f6; border-radius: 4px;">
                        <h3 style="color: #1f2937; font-size: 16px; margin: 0 0 8px 0;">${idx + 1}. ${entity.displayName}</h3>
                        <p style="margin: 4px 0; font-size: 14px; color: #666;">类型: ${entity.type} | 重要性: ${entity.importance}</p>
                        <p style="margin: 4px 0; font-size: 14px; color: #666;">连接: 入链${entity.incomingLinks} / 出链${entity.outgoingLinks}</p>
                    </div>
                `;
            });
            htmlContent += `</div>`;
        }
        
        // 添加关键发现
        if (layers?.descriptive?.anomalies && layers.descriptive.anomalies.length > 0) {
            htmlContent += `
                <div style="margin-bottom: 30px; page-break-inside: avoid;">
                    <h2 style="color: #1f2937; font-size: 24px; margin-bottom: 15px;">💡 关键发现</h2>
            `;
            layers.descriptive.anomalies.slice(0, 5).forEach((anomaly, idx) => {
                htmlContent += `
                    <div style="background: #fef2f2; padding: 12px; margin-bottom: 10px; border-left: 4px solid #dc2626; border-radius: 4px;">
                        <h3 style="color: #dc2626; font-size: 16px; margin: 0 0 8px 0;">${idx + 1}. ${anomaly.type} [${anomaly.severity}]</h3>
                        <p style="margin: 0; font-size: 14px; color: #666;">${anomaly.description}</p>
                    </div>
                `;
            });
            htmlContent += `</div>`;
        }
        
        // 添加行动建议
        if (layers?.prescriptive?.immediate_actions && layers.prescriptive.immediate_actions.length > 0) {
            htmlContent += `
                <div style="margin-bottom: 30px; page-break-inside: avoid;">
                    <h2 style="color: #1f2937; font-size: 24px; margin-bottom: 15px;">🚀 立即行动建议</h2>
            `;
            layers.prescriptive.immediate_actions.slice(0, 5).forEach((action, idx) => {
                htmlContent += `
                    <div style="background: #f0fdf4; padding: 12px; margin-bottom: 15px; border-left: 4px solid #22c55e; border-radius: 4px;">
                        <h3 style="color: #22c55e; font-size: 16px; margin: 0 0 8px 0;">${idx + 1}. ${action.action} [${action.priority}]</h3>
                        <p style="margin: 6px 0; font-size: 14px; color: #666;"><strong>原因:</strong> ${action.reason}</p>
                        <p style="margin: 6px 0; font-size: 14px; color: #22c55e;"><strong>预期收益:</strong> ${action.expected_benefit}</p>
                        <p style="margin: 6px 0; font-size: 14px; color: #666;"><strong>实施:</strong> ${action.implementation}</p>
                    </div>
                `;
            });
            htmlContent += `</div>`;
        }
        
        htmlContent += `
            <div style="margin-top: 40px; padding-top: 20px; border-top: 2px solid #e5e7eb; text-align: center; color: #999; font-size: 12px;">
                <p>道术AI - 多层次智能分析引擎</p>
            </div>
        `;
        
        reportContainer.innerHTML = htmlContent;
        document.body.appendChild(reportContainer);
        
        // 等待渲染完成
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // 截图并生成PDF
        const dataUrl = await htmlToImage.toPng(reportContainer, {
            quality: 0.95,
            backgroundColor: '#ffffff',
            pixelRatio: 2
        });
        
        // 创建PDF
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        
        // 添加图片到PDF
        pdf.addImage(dataUrl, 'PNG', 0, 0, pageWidth, pageHeight);
        
        // 如果内容超过一页，需要分页处理
        const containerHeight = reportContainer.offsetHeight;
        const pxToMm = 0.264583;
        const contentHeightMm = containerHeight * pxToMm;
        
        if (contentHeightMm > pageHeight) {
            // 内容超过一页，需要分页
            const pages = Math.ceil(contentHeightMm / pageHeight);
            for (let i = 1; i < pages; i++) {
                pdf.addPage();
                const yOffset = -i * (pageHeight / pxToMm);
                const pageDataUrl = await htmlToImage.toPng(reportContainer, {
                    quality: 0.95,
                    backgroundColor: '#ffffff',
                    pixelRatio: 2,
                    style: {
                        transform: `translateY(${yOffset}px)`
                    }
                });
                pdf.addImage(pageDataUrl, 'PNG', 0, 0, pageWidth, pageHeight);
            }
        }
        
        // 清理临时元素
        document.body.removeChild(reportContainer);
        
        // 保存PDF
        pdf.save(`道术AI分析报告_${timestamp}.pdf`);
        console.log('✅ PDF报告导出成功');
        
    } catch (error) {
        console.error('❌ PDF导出失败:', error);
        alert(`PDF导出失败: ${error.message}`);
    } finally {
        setIsExporting(false);
    }
}

/**
 * 导出分析报告为Markdown格式（备用）
 */
function exportReportAsMarkdown(insights, ontology) {
    try {
        const timestamp = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        }).replace(/\//g, '-');
        
        const layers = insights?.finalInsights?.layers;
        const domainNames = {
            aviation: '航空运营',
            ecommerce: '电商零售',
            finance: '金融服务',
            healthcare: '医疗健康',
            general: '通用业务'
        };
        
        let markdown = `# 道术AI - 智能分析报告\n\n`;
        markdown += `**生成时间**: ${timestamp}\n\n`;
        markdown += `**业务领域**: ${domainNames[insights?.domain] || '通用'}\n\n`;
        markdown += `---\n\n`;
        
        // 1. 分析摘要
        markdown += `## 📊 分析摘要\n\n`;
        markdown += `- **核心实体**: ${ontology?.summary?.coreEntities || 0} 个主体对象\n`;
        markdown += `- **关系网络**: ${ontology?.summary?.totalRelationships || 0} 条关联\n`;
        markdown += `- **数据质量**: ${ontology?.dataQuality?.overall || 'N/A'}/100分\n`;
        markdown += `- **数据质量评级**: ${ontology?.dataQuality?.level === 'good' ? '良好' : ontology?.dataQuality?.level === 'fair' ? '一般' : '较差'}\n\n`;
        
        // 2. 核心实体
        if (ontology?.coreEntities && ontology.coreEntities.length > 0) {
            markdown += `## 🎯 核心实体\n\n`;
            ontology.coreEntities.forEach((entity, idx) => {
                markdown += `### ${idx + 1}. ${entity.displayName}\n`;
                markdown += `- **类型**: ${entity.type}\n`;
                markdown += `- **重要性得分**: ${entity.importance}\n`;
                markdown += `- **入链**: ${entity.incomingLinks} | **出链**: ${entity.outgoingLinks}\n`;
                markdown += `- **数据量**: ${entity.dataVolume || 0} 条记录\n`;
                if (entity.dataQuality) {
                    markdown += `- **数据质量**: ${entity.dataQuality}/100\n`;
                }
                markdown += `\n`;
            });
        }
        
        // 3. 关键发现
        if (layers?.descriptive?.anomalies && layers.descriptive.anomalies.length > 0) {
            markdown += `## 💡 关键发现\n\n`;
            layers.descriptive.anomalies.slice(0, 10).forEach((anomaly, idx) => {
                markdown += `### ${idx + 1}. ${anomaly.type} [${anomaly.severity}]\n`;
                markdown += `${anomaly.description}\n\n`;
                if (anomaly.impact) {
                    markdown += `**影响**: ${anomaly.impact}\n\n`;
                }
            });
        }
        
        // 4. 关键指标
        if (layers?.descriptive?.key_metrics && layers.descriptive.key_metrics.length > 0) {
            markdown += `## 📈 关键指标\n\n`;
            layers.descriptive.key_metrics.forEach((metric, idx) => {
                markdown += `### ${metric.name}\n`;
                markdown += `- **当前值**: ${metric.value}\n`;
                markdown += `- **意义**: ${metric.significance}\n\n`;
            });
        }
        
        // 5. 趋势预测
        if (layers?.predictive?.trends && layers.predictive.trends.length > 0) {
            markdown += `## 🔮 趋势预测\n\n`;
            layers.predictive.trends.forEach((trend, idx) => {
                markdown += `### ${trend.metric}\n`;
                markdown += `- **预测方向**: ${trend.predicted_direction}\n`;
                markdown += `- **当前值**: ${trend.current_value}\n`;
                markdown += `- **时间范围**: ${trend.timeframe}\n`;
                markdown += `- **推理依据**: ${trend.reasoning}\n\n`;
            });
        }
        
        // 6. 风险预警
        if (layers?.predictive?.risks && layers.predictive.risks.length > 0) {
            markdown += `## ⚠️ 风险预警\n\n`;
            layers.predictive.risks.forEach((risk, idx) => {
                markdown += `### ${idx + 1}. ${risk.risk}\n`;
                markdown += `- **概率**: ${risk.probability}\n`;
                markdown += `- **影响**: ${risk.impact}\n`;
                markdown += `- **触发条件**: ${risk.trigger_conditions}\n\n`;
            });
        }
        
        // 7. 立即行动建议
        if (layers?.prescriptive?.immediate_actions && layers.prescriptive.immediate_actions.length > 0) {
            markdown += `## 🚀 立即行动建议\n\n`;
            layers.prescriptive.immediate_actions.forEach((action, idx) => {
                markdown += `### ${idx + 1}. ${action.action} [${action.priority}]\n`;
                markdown += `**原因**: ${action.reason}\n\n`;
                markdown += `**预期收益**: ${action.expected_benefit}\n\n`;
                markdown += `**实施方法**: ${action.implementation}\n\n`;
                markdown += `**时间线**: ${action.timeline}\n\n`;
            });
        }
        
        // 8. 优化策略
        if (layers?.prescriptive?.optimization_strategies && layers.prescriptive.optimization_strategies.length > 0) {
            markdown += `## 📈 优化策略\n\n`;
            layers.prescriptive.optimization_strategies.forEach((strategy, idx) => {
                markdown += `### ${idx + 1}. ${strategy.strategy}\n`;
                markdown += `**当前问题**: ${strategy.current_problem}\n\n`;
                markdown += `**解决方案**: ${strategy.solution}\n\n`;
                if (strategy.steps && strategy.steps.length > 0) {
                    markdown += `**实施步骤**:\n`;
                    strategy.steps.forEach((step, i) => {
                        markdown += `${i + 1}. ${step}\n`;
                    });
                    markdown += `\n`;
                }
            });
        }
        
        // 9. 推理路径
        if (ontology?.reasoningPaths && ontology.reasoningPaths.length > 0) {
            markdown += `## 🔗 推理路径\n\n`;
            markdown += `系统发现以下实体间的关联路径：\n\n`;
            ontology.reasoningPaths.forEach((path, idx) => {
                markdown += `${idx + 1}. **${path.from}** → **${path.to}** (${path.hops}跳)\n`;
                markdown += `   - ${path.businessMeaning}\n\n`;
            });
        }
        
        // 10. 数据模式
        if (ontology?.dataPatterns && ontology.dataPatterns.length > 0) {
            markdown += `## 🔍 数据模式\n\n`;
            const patternsByType = {};
            ontology.dataPatterns.forEach(pattern => {
                if (!patternsByType[pattern.type]) {
                    patternsByType[pattern.type] = [];
                }
                patternsByType[pattern.type].push(pattern);
            });
            
            Object.entries(patternsByType).forEach(([type, patterns]) => {
                const typeNames = {
                    'unique_identifier': '唯一标识符',
                    'categorical': '分类字段',
                    'data_quality_issue': '数据质量问题'
                };
                markdown += `### ${typeNames[type] || type}\n\n`;
                patterns.slice(0, 5).forEach(pattern => {
                    markdown += `- **${pattern.entity}.${pattern.column}**: ${pattern.insight}\n`;
                });
                markdown += `\n`;
            });
        }
        
        markdown += `---\n\n`;
        markdown += `*本报告由道术AI自动生成，采用多层次智能分析引擎*\n`;
        
        // 创建下载
        const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `道术AI分析报告_${timestamp.replace(/:/g, '-').replace(/ /g, '_')}.md`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        console.log('✅ 报告导出成功');
    } catch (error) {
        console.error('❌ 报告导出失败:', error);
        alert('导出报告失败，请查看控制台了解详情');
    }
}

function ViewTab({ active, onClick, icon, label }) {
    return (
        <button
            onClick={onClick}
            className={`px-4 py-2 rounded-lg font-medium transition-all flex items-center gap-2 ${
                active
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
                    : 'bg-slate-800/50 text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
        >
            <span className="text-lg">{icon}</span>
            <span>{label}</span>
        </button>
    );
}

/**
 * 总览视图
 */
function OverviewView({ insights, ontology, sampledData }) {
    const layers = insights?.finalInsights?.layers;
    const domainNames = {
        aviation: '航空运营',
        ecommerce: '电商零售',
        finance: '金融服务',
        healthcare: '医疗健康',
        general: '通用业务'
    };
    
    // 🔥 数据验证
    console.log('📊 OverviewView数据:', {
        hasInsights: !!insights,
        hasOntology: !!ontology,
        hasSampledData: !!sampledData,
        layers: layers
    });
    
    return (
        <div className="space-y-6">
            {/* 分析摘要卡片 */}
            <div className="bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-blue-500/30 rounded-xl p-6">
                <h3 className="text-2xl font-bold text-white mb-4">🎯 分析摘要</h3>
                <div className="grid grid-cols-4 gap-4">
                    <StatCard
                        label="业务领域"
                        value={domainNames[insights?.domain || 'general'] || '通用'}
                        subtitle={insights?.domain || 'general'}
                        color="blue"
                    />
                    <StatCard
                        label="核心实体"
                        value={ontology?.summary?.coreEntities || ontology?.coreEntities?.length || 0}
                        subtitle="个主体对象"
                        color="green"
                    />
                    <StatCard
                        label="关系网络"
                        value={ontology?.summary?.totalRelationships || ontology?.links?.length || 0}
                        subtitle="条关联"
                        color="purple"
                    />
                    <StatCard
                        label="数据质量"
                        value={ontology?.dataQuality?.overall || 'N/A'}
                        subtitle={ontology?.dataQuality?.overall ? "/100分" : ""}
                        color="cyan"
                    />
                </div>
            </div>

            {/* 知识图谱 + 关键发现 */}
            <div className="grid grid-cols-3 gap-6">
                {/* 知识图谱 */}
                <div className="col-span-2">
                    <EnhancedGraphView ontology={ontology} insights={insights} sampledData={sampledData} />
                </div>

                {/* 关键发现 */}
                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                    <h3 className="text-xl font-bold text-white mb-4">💡 关键发现</h3>
                    <div className="space-y-3">
                        {layers?.descriptive?.anomalies?.slice(0, 5).map((anomaly, idx) => (
                            <div key={idx} className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-sm font-medium text-red-300">{anomaly.type}</span>
                                    <Tag size="small" color="red">{anomaly.severity}</Tag>
                                </div>
                                <p className="text-xs text-slate-300">{anomaly.description}</p>
                            </div>
                        ))}
                        {(!layers?.descriptive?.anomalies || layers.descriptive.anomalies.length === 0) && (
                            <div className="text-center py-8">
                                <div className="text-4xl mb-2">✓</div>
                                <p className="text-slate-500 text-sm">未发现异常</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* 优先行动 */}
            <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                <h3 className="text-xl font-bold text-white mb-4">🚀 优先行动建议</h3>
                <div className="grid grid-cols-3 gap-4">
                    {layers?.prescriptive?.immediate_actions?.slice(0, 6).map((action, idx) => (
                        <div key={idx} className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 hover:border-green-500/50 transition-all cursor-pointer">
                            <div className="flex items-start justify-between mb-2">
                                <span className="text-sm font-bold text-green-300">{action.action}</span>
                                <Tag size="small" color={
                                    action.priority === 'critical' ? 'red' :
                                    action.priority === 'high' ? 'orange' : 'blue'
                                }>
                                    {action.priority}
                                </Tag>
                            </div>
                            <p className="text-xs text-slate-400 mb-2 line-clamp-2">{action.reason}</p>
                            <div className="text-xs text-green-400 bg-green-500/10 rounded px-2 py-1">
                                💰 {action.expected_benefit}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

/**
 * 增强版知识图谱 - 在总览中使用
 */
function EnhancedGraphView({ ontology, insights, sampledData }) {
    const svgRef = useRef(null);
    const [selectedNode, setSelectedNode] = useState(null);
    const [hoveredNode, setHoveredNode] = useState(null);

    useEffect(() => {
        if (!svgRef.current || !ontology) return;

        d3.select(svgRef.current).selectAll('*').remove();

        const width = svgRef.current.clientWidth;
        const height = svgRef.current.clientHeight;

        const svg = d3.select(svgRef.current)
            .attr('width', width)
            .attr('height', height);

        // 添加渐变定义
        const defs = svg.append('defs');
        
        // 高重要性渐变
        const highGradient = defs.append('radialGradient')
            .attr('id', 'highImportance');
        highGradient.append('stop')
            .attr('offset', '0%')
            .attr('stop-color', '#60a5fa')
            .attr('stop-opacity', 1);
        highGradient.append('stop')
            .attr('offset', '100%')
            .attr('stop-color', '#3b82f6')
            .attr('stop-opacity', 0.8);

        // 中重要性渐变
        const mediumGradient = defs.append('radialGradient')
            .attr('id', 'mediumImportance');
        mediumGradient.append('stop')
            .attr('offset', '0%')
            .attr('stop-color', '#a78bfa')
            .attr('stop-opacity', 1);
        mediumGradient.append('stop')
            .attr('offset', '100%')
            .attr('stop-color', '#8b5cf6')
            .attr('stop-opacity', 0.8);

        // 准备所有实体数据（使用全部实体，不只是核心实体）
        const allEntities = ontology.entities || ontology.coreEntities || [];
        
        // 计算每个实体的重要性等级
        const sortedByImportance = [...allEntities].sort((a, b) => b.importance - a.importance);
        const topThreshold = sortedByImportance[Math.min(2, sortedByImportance.length - 1)]?.importance || 0;
        
        const nodes = allEntities.map(entity => ({
            id: entity.id,
            name: entity.displayName,
            type: entity.type,
            importance: entity.importance >= topThreshold ? 'high' : 'medium',
            incomingLinks: entity.incomingLinks || 0,
            outgoingLinks: entity.outgoingLinks || 0,
            attributes: (entity.attributes || []).map(attr => attr.name || attr)
        }));

        // 准备所有关系数据 - 修复数据结构
        const links = [];
        console.log('🔍 本体数据结构:', ontology);
        
        if (ontology.links && Array.isArray(ontology.links)) {
            // 使用links数组
            console.log('📊 找到links数组，长度:', ontology.links.length);
            ontology.links.forEach(link => {
                // 🔥 添加空值检查
                if (!link || !link.source || !link.target) {
                    console.warn('⚠️ 跳过无效连接:', link);
                    return;
                }
                
                // 尝试多种方式匹配节点
                const sourceNode = nodes.find(n =>
                    n.name === link.source ||
                    n.id === link.source ||
                    (n.name && link.source && n.name.toLowerCase().includes(link.source.toLowerCase())) ||
                    (link.source && n.name && link.source.toLowerCase().includes(n.name.toLowerCase()))
                );
                const targetNode = nodes.find(n =>
                    n.name === link.target ||
                    n.id === link.target ||
                    (n.name && link.target && n.name.toLowerCase().includes(link.target.toLowerCase())) ||
                    (link.target && n.name && link.target.toLowerCase().includes(n.name.toLowerCase()))
                );
                
                if (sourceNode && targetNode) {
                    links.push({
                        source: sourceNode.id,
                        target: targetNode.id,
                        type: link.type || 'related_to',
                        cardinality: link.cardinality || '1:N',
                        label: link.semanticLabel || ''
                    });
                    console.log('✅ 添加连线:', sourceNode.name, '->', targetNode.name);
                } else {
                    console.warn('⚠️ 无法匹配节点:', link.source, '->', link.target);
                }
            });
        }
        
        console.log('📈 最终节点数:', nodes.length, '连线数:', links.length);

        // 创建力导向图 - 优化参数以适应更多节点
        const simulation = d3.forceSimulation(nodes)
            .force('link', d3.forceLink(links).id(d => d.id).distance(d => {
                // 根据节点重要性调整距离
                const sourceNode = nodes.find(n => n.id === d.source.id || n.id === d.source);
                const targetNode = nodes.find(n => n.id === d.target.id || n.id === d.target);
                if (sourceNode?.importance === 'high' && targetNode?.importance === 'high') {
                    return 150;
                }
                return 100;
            }))
            .force('charge', d3.forceManyBody().strength(d => {
                // 高重要性节点排斥力更强，但整体降低以适应更多节点
                return d.importance === 'high' ? -400 : -250;
            }))
            .force('center', d3.forceCenter(width / 2, height / 2))
            .force('collision', d3.forceCollide().radius(d => {
                const totalLinks = d.incomingLinks + d.outgoingLinks;
                return d.importance === 'high' ? Math.min(50, 30 + totalLinks * 2) : Math.min(40, 25 + totalLinks * 1.5);
            }));

        // 绘制连线（带箭头）
        const linkGroup = svg.append('g').attr('class', 'links');
        
        const link = linkGroup.selectAll('g')
            .data(links)
            .enter()
            .append('g');

        // 连线路径
        link.append('path')
            .attr('class', 'link-path')
            .attr('stroke', d => {
                // 根据关系类型使用不同颜色
                const colors = {
                    'one-to-many': '#3b82f6',
                    'many-to-one': '#8b5cf6',
                    'one-to-one': '#10b981',
                    'many-to-many': '#f59e0b'
                };
                return colors[d.type] || '#64748b';
            })
            .attr('stroke-width', 2)
            .attr('stroke-opacity', 0.6)
            .attr('fill', 'none')
            .attr('marker-end', 'url(#arrowhead)');

        // 添加箭头标记
        defs.append('marker')
            .attr('id', 'arrowhead')
            .attr('viewBox', '-0 -5 10 10')
            .attr('refX', 25)
            .attr('refY', 0)
            .attr('orient', 'auto')
            .attr('markerWidth', 8)
            .attr('markerHeight', 8)
            .append('path')
            .attr('d', 'M 0,-5 L 10,0 L 0,5')
            .attr('fill', '#64748b')
            .attr('opacity', 0.6);

        // 关系类型标签
        link.append('text')
            .attr('class', 'link-label')
            .attr('text-anchor', 'middle')
            .attr('dy', -5)
            .attr('fill', '#94a3b8')
            .attr('font-size', '10px')
            .text(d => d.cardinality);

        // 绘制节点组
        const nodeGroup = svg.append('g').attr('class', 'nodes');
        
        const node = nodeGroup.selectAll('g')
            .data(nodes)
            .enter()
            .append('g')
            .attr('class', 'node')
            .call(d3.drag()
                .on('start', dragstarted)
                .on('drag', dragged)
                .on('end', dragended))
            .on('click', (event, d) => {
                event.stopPropagation();
                setSelectedNode(d);
            })
            .on('mouseenter', (event, d) => {
                event.stopPropagation();
                setHoveredNode(d);
            })
            .on('mouseleave', (event) => {
                event.stopPropagation();
                setHoveredNode(null);
            });

        // 节点外圈（光晕效果）
        node.append('circle')
            .attr('r', d => (d.importance === 'high' ? 45 : 35))
            .attr('fill', d => d.importance === 'high' ? 'url(#highImportance)' : 'url(#mediumImportance)')
            .attr('opacity', 0.3);

        // 节点主体
        node.append('circle')
            .attr('r', d => {
                const totalLinks = d.incomingLinks + d.outgoingLinks;
                // 根据连接数动态调整大小
                if (d.importance === 'high') return Math.min(40, 25 + totalLinks * 2);
                return Math.min(30, 20 + totalLinks * 1.5);
            })
            .attr('fill', d => d.importance === 'high' ? 'url(#highImportance)' : 'url(#mediumImportance)')
            .attr('stroke', '#1e293b')
            .attr('stroke-width', 3)
            .style('cursor', 'pointer');

        // 节点图标/类型标识 - 使用语义化图标
        node.append('text')
            .attr('text-anchor', 'middle')
            .attr('dy', 5)
            .attr('fill', 'white')
            .attr('font-size', d => d.importance === 'high' ? '20px' : '16px')
            .text(d => {
                // 根据实体名称显示语义化图标
                const name = d.name.toLowerCase();
                
                // 航空相关
                if (name.includes('flight') || name.includes('航班')) return '✈️';
                if (name.includes('airline') || name.includes('航空')) return '🛫';
                if (name.includes('airport') || name.includes('机场')) return '🏢';
                if (name.includes('passenger') || name.includes('乘客')) return '👤';
                if (name.includes('employee') || name.includes('员工')) return '👨‍💼';
                if (name.includes('pilot') || name.includes('飞行员')) return '👨‍✈️';
                if (name.includes('weather') || name.includes('天气')) return '🌤️';
                if (name.includes('airplane') || name.includes('飞机')) return '🛩️';
                if (name.includes('booking') || name.includes('预订')) return '📝';
                
                // 电商相关
                if (name.includes('product') || name.includes('商品')) return '📦';
                if (name.includes('order') || name.includes('订单')) return '🛒';
                if (name.includes('customer') || name.includes('客户')) return '👥';
                if (name.includes('payment') || name.includes('支付')) return '💳';
                if (name.includes('shipping') || name.includes('物流')) return '🚚';
                
                // 金融相关
                if (name.includes('account') || name.includes('账户')) return '💰';
                if (name.includes('transaction') || name.includes('交易')) return '💸';
                if (name.includes('bank') || name.includes('银行')) return '🏦';
                
                // 通用
                if (name.includes('user') || name.includes('用户')) return '👤';
                if (name.includes('log') || name.includes('日志')) return '📋';
                if (name.includes('schedule') || name.includes('计划')) return '📅';
                if (name.includes('location') || name.includes('位置')) return '📍';
                if (name.includes('geo') || name.includes('地理')) return '🌍';
                
                // 默认图标
                return '⚪';
            });

        // 连接数标识
        node.append('text')
            .attr('text-anchor', 'middle')
            .attr('dy', 8)
            .attr('fill', 'white')
            .attr('font-size', '11px')
            .attr('font-weight', 'bold')
            .text(d => d.incomingLinks + d.outgoingLinks);

        // 节点名称
        node.append('text')
            .attr('text-anchor', 'middle')
            .attr('dy', d => (d.importance === 'high' ? 55 : 45))
            .attr('fill', '#e2e8f0')
            .attr('font-size', d => d.importance === 'high' ? '13px' : '11px')
            .attr('font-weight', 'bold')
            .text(d => {
                // 限制名称长度
                return d.name.length > 10 ? d.name.substring(0, 10) + '...' : d.name;
            });

        // 更新位置 - 添加边界约束
        simulation.on('tick', () => {
            // 约束节点在画布内
            nodes.forEach(d => {
                const radius = d.importance === 'high' ? 50 : 40;
                d.x = Math.max(radius, Math.min(width - radius, d.x));
                d.y = Math.max(radius, Math.min(height - radius, d.y));
            });

            link.select('.link-path')
                .attr('d', d => {
                    const dx = d.target.x - d.source.x;
                    const dy = d.target.y - d.source.y;
                    return `M${d.source.x},${d.source.y} L${d.target.x},${d.target.y}`;
                });

            link.select('.link-label')
                .attr('x', d => (d.source.x + d.target.x) / 2)
                .attr('y', d => (d.source.y + d.target.y) / 2);

            node.attr('transform', d => `translate(${d.x},${d.y})`);
        });

        function dragstarted(event) {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            event.subject.fx = event.subject.x;
            event.subject.fy = event.subject.y;
        }

        function dragged(event) {
            event.subject.fx = event.x;
            event.subject.fy = event.y;
        }

        function dragended(event) {
            if (!event.active) simulation.alphaTarget(0);
            event.subject.fx = null;
            event.subject.fy = null;
        }

        return () => {
            simulation.stop();
        };
    }, [ontology]);

    return (
        <div className="bg-slate-900/50 border border-slate-700 rounded-xl overflow-hidden relative" style={{ height: '500px' }}>
            <div className="absolute top-4 left-4 z-10">
                <h3 className="text-xl font-bold text-white mb-2">🕸️ 知识图谱</h3>
                <div className="bg-slate-800/90 border border-slate-700 rounded-lg p-3 text-xs text-slate-400 space-y-2">
                    <div className="font-bold text-slate-300 mb-2">图例说明</div>
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-400 to-blue-600"></div>
                        <span>高重要性实体</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full bg-gradient-to-br from-purple-400 to-purple-600"></div>
                        <span>普通实体</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-0.5 bg-blue-500"></div>
                        <span>1:N 关系</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-0.5 bg-purple-500"></div>
                        <span>N:1 关系</span>
                    </div>
                    <div className="text-slate-500 mt-2 pt-2 border-t border-slate-700">
                        节点大小 = 连接数量<br/>
                        可拖拽节点调整布局
                    </div>
                </div>
            </div>

            <svg ref={svgRef} className="w-full h-full"></svg>

            {/* 悬浮信息 */}
            {hoveredNode && (
                <div className="absolute bottom-4 right-4 bg-slate-800/95 border border-slate-600 rounded-lg p-4 max-w-xs z-10">
                    <div className="text-sm font-bold text-white mb-2">{hoveredNode.name}</div>
                    <div className="text-xs text-slate-400 space-y-1">
                        <div>类型: {hoveredNode.type}</div>
                        <div>入链: {hoveredNode.incomingLinks} | 出链: {hoveredNode.outgoingLinks}</div>
                        <div>属性数: {hoveredNode.attributes.length}</div>
                    </div>
                </div>
            )}

            {/* 选中详情 */}
            {selectedNode && (
                <div className="absolute top-4 right-4 bg-slate-800/95 border border-slate-600 rounded-lg p-4 w-64 z-10">
                    <div className="flex items-center justify-between mb-3">
                        <h4 className="text-lg font-bold text-white">{selectedNode.name}</h4>
                        <button
                            onClick={() => setSelectedNode(null)}
                            className="text-slate-400 hover:text-white"
                        >
                            ✕
                        </button>
                    </div>
                    <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500">类型</span>
                            <Tag size="small">{selectedNode.type}</Tag>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500">重要性</span>
                            <Tag size="small" color={selectedNode.importance === 'high' ? 'red' : 'blue'}>
                                {selectedNode.importance}
                            </Tag>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500">入链</span>
                            <span className="text-blue-400 font-bold">{selectedNode.incomingLinks}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500">出链</span>
                            <span className="text-purple-400 font-bold">{selectedNode.outgoingLinks}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500">总连接</span>
                            <span className="text-green-400 font-bold">
                                {selectedNode.incomingLinks + selectedNode.outgoingLinks}
                            </span>
                        </div>
                        {selectedNode.attributes.length > 0 && (
                            <div className="pt-2 border-t border-slate-700">
                                <div className="text-slate-500 mb-1">属性 ({selectedNode.attributes.length})</div>
                                <div className="text-xs text-slate-400 max-h-32 overflow-y-auto">
                                    {selectedNode.attributes.slice(0, 5).map((attr, idx) => (
                                        <div key={idx} className="py-1">• {attr}</div>
                                    ))}
                                    {selectedNode.attributes.length > 5 && (
                                        <div className="text-slate-500">...还有 {selectedNode.attributes.length - 5} 个</div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

/**
 * 关键指标视图
 */
function MetricsView({ insights, sampledData }) {
    const layers = insights?.finalInsights?.layers;
    const metrics = layers?.descriptive?.key_metrics || [];

    return (
        <div className="grid grid-cols-3 gap-6">
            {/* 关键指标卡片 */}
            {metrics.map((metric, idx) => (
                <div key={idx} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                    <div className="text-sm text-slate-400 mb-2">{metric.name}</div>
                    <div className="text-3xl font-bold text-white mb-2">{metric.value}</div>
                    <div className="text-xs text-slate-500">{metric.significance}</div>
                </div>
            ))}

            {/* 趋势预测 */}
            <div className="col-span-3 bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                <h3 className="text-xl font-bold text-white mb-4">📈 趋势预测</h3>
                <div className="grid grid-cols-2 gap-4">
                    {layers?.predictive?.trends?.map((trend, idx) => (
                        <div key={idx} className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-4">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-bold text-purple-300">{trend.metric}</span>
                                <Tag color={
                                    trend.predicted_direction === '上升' ? 'green' :
                                    trend.predicted_direction === '下降' ? 'red' : 'blue'
                                }>
                                    {trend.predicted_direction}
                                </Tag>
                            </div>
                            <div className="text-xs text-slate-400 mb-2">
                                当前: {trend.current_value} | {trend.timeframe}
                            </div>
                            <div className="text-xs text-slate-500">{trend.reasoning}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* 风险预警 */}
            <div className="col-span-3 bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                <h3 className="text-xl font-bold text-white mb-4">⚠️ 风险预警</h3>
                <div className="space-y-3">
                    {layers?.predictive?.risks?.map((risk, idx) => (
                        <div key={idx} className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-bold text-red-300">{risk.risk}</span>
                                <div className="flex gap-2">
                                    <Tag size="small" color="red">概率: {risk.probability}</Tag>
                                    <Tag size="small" color="orange">影响: {risk.impact}</Tag>
                                </div>
                            </div>
                            <div className="text-xs text-slate-400">
                                触发条件: {risk.trigger_conditions}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

/**
 * 行动方案视图
 */
function ActionsView({ insights }) {
    const layers = insights?.finalInsights?.layers;
    const actions = layers?.prescriptive?.immediate_actions || [];
    const strategies = layers?.prescriptive?.optimization_strategies || [];

    return (
        <div className="space-y-6">
            {/* 立即行动 */}
            <div>
                <h2 className="text-2xl font-bold text-white mb-4">🚀 立即行动</h2>
                <div className="grid grid-cols-2 gap-4">
                    {actions.map((action, idx) => (
                        <div key={idx} className="bg-gradient-to-br from-green-500/10 to-blue-500/10 border border-green-500/30 rounded-xl p-6">
                            <div className="flex items-start justify-between mb-3">
                                <h3 className="text-lg font-bold text-green-300">{action.action}</h3>
                                <Tag color={
                                    action.priority === 'critical' ? 'red' :
                                    action.priority === 'high' ? 'orange' : 'blue'
                                }>
                                    {action.priority}
                                </Tag>
                            </div>
                            <div className="space-y-3 text-sm">
                                <div>
                                    <span className="text-slate-500">原因：</span>
                                    <p className="text-slate-300 mt-1">{action.reason}</p>
                                </div>
                                <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
                                    <span className="text-slate-500">预期收益：</span>
                                    <p className="text-green-400 mt-1 font-medium">{action.expected_benefit}</p>
                                </div>
                                <div>
                                    <span className="text-slate-500">实施方法：</span>
                                    <p className="text-slate-300 mt-1">{action.implementation}</p>
                                </div>
                                <div className="flex items-center justify-between text-xs text-slate-500">
                                    <span>⏱️ {action.timeline}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* 优化策略 */}
            <div>
                <h2 className="text-2xl font-bold text-white mb-4">📈 优化策略</h2>
                <div className="space-y-4">
                    {strategies.map((strategy, idx) => (
                        <div key={idx} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                            <h3 className="text-lg font-bold text-white mb-3">{strategy.strategy}</h3>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <span className="text-slate-500">当前问题：</span>
                                    <p className="text-slate-300 mt-1">{strategy.current_problem}</p>
                                </div>
                                <div>
                                    <span className="text-slate-500">解决方案：</span>
                                    <p className="text-blue-300 mt-1">{strategy.solution}</p>
                                </div>
                            </div>
                            {strategy.steps && strategy.steps.length > 0 && (
                                <div className="mt-4">
                                    <span className="text-slate-500 text-sm">实施步骤：</span>
                                    <div className="mt-2 space-y-2">
                                        {strategy.steps.map((step, i) => (
                                            <div key={i} className="flex items-start gap-2 text-sm text-slate-300">
                                                <span className="text-blue-400 font-bold">{i + 1}.</span>
                                                <span>{step}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

/**
 * 🔥 图数据库分析视图 - 新增
 * 展示NebulaGraph的图算法分析结果
 */
function GraphAnalysisView({ ontology, insights }) {
    const graphAnalysis = ontology?.graphAnalysis || {};
    const centrality = graphAnalysis.centrality || [];
    const communities = graphAnalysis.communities || [];
    const statistics = graphAnalysis.statistics || {};

    return (
        <div className="space-y-6">
            {/* 图统计概览 */}
            <div className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-xl p-6">
                <h3 className="text-2xl font-bold text-white mb-4">🕸️ 图数据库分析</h3>
                <div className="grid grid-cols-4 gap-4">
                    <StatCard
                        label="节点总数"
                        value={statistics.nodes || 0}
                        subtitle="个实体"
                        color="blue"
                    />
                    <StatCard
                        label="边总数"
                        value={statistics.edges || 0}
                        subtitle="条关系"
                        color="purple"
                    />
                    <StatCard
                        label="Tag类型"
                        value={statistics.tags || 0}
                        subtitle="种实体类型"
                        color="green"
                    />
                    <StatCard
                        label="Edge类型"
                        value={statistics.edgeTypes || 0}
                        subtitle="种关系类型"
                        color="cyan"
                    />
                </div>
            </div>

            {/* 中心性分析 */}
            {centrality.length > 0 && (
                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                    <h3 className="text-xl font-bold text-white mb-4">⭐ 中心性分析（PageRank）</h3>
                    <p className="text-sm text-slate-400 mb-4">
                        识别图中最重要的节点，基于入度和出度计算影响力得分
                    </p>
                    <div className="space-y-3">
                        {centrality.slice(0, 10).map((item, idx) => {
                            const importancePercent = Math.min(100, (item.importance / centrality[0].importance) * 100);
                            return (
                                <div key={idx} className="bg-slate-900/50 border border-slate-700 rounded-lg p-4">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-3">
                                            <span className="text-2xl font-bold text-blue-400">#{idx + 1}</span>
                                            <div>
                                                <div className="text-sm font-bold text-slate-200">{item.node}</div>
                                                <div className="text-xs text-slate-500">{item.role || '实体'}</div>
                                            </div>
                                        </div>
                                        <Tag color="blue" size="large">
                                            重要性: {item.importance.toFixed(1)}
                                        </Tag>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4 text-xs text-slate-400 mb-2">
                                        <div>入度: <span className="text-green-400 font-bold">{item.inDegree}</span></div>
                                        <div>出度: <span className="text-purple-400 font-bold">{item.outDegree}</span></div>
                                    </div>
                                    <div className="w-full bg-slate-700 rounded-full h-2">
                                        <div
                                            className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all"
                                            style={{ width: `${importancePercent}%` }}
                                        ></div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* 社区发现 */}
            {communities.length > 0 && (
                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                    <h3 className="text-xl font-bold text-white mb-4">🔍 社区发现</h3>
                    <p className="text-sm text-slate-400 mb-4">
                        基于连接密度识别的实体聚类，揭示业务模块划分
                    </p>
                    <div className="grid grid-cols-2 gap-4">
                        {communities.slice(0, 8).map((community, idx) => (
                            <div key={idx} className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-4">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-bold text-purple-300">
                                        {community.source_type} ↔ {community.target_type}
                                    </span>
                                    <Tag size="small" color="purple">
                                        {community.connections} 连接
                                    </Tag>
                                </div>
                                <div className="text-xs text-slate-400">
                                    连接强度: {((community.connections / communities[0].connections) * 100).toFixed(0)}%
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 推理路径 */}
            {ontology.reasoningPaths && ontology.reasoningPaths.length > 0 && (
                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                    <h3 className="text-xl font-bold text-white mb-4">🔗 推理路径分析</h3>
                    <p className="text-sm text-slate-400 mb-4">
                        图数据库发现的跨实体推理路径，支持复杂业务逻辑分析
                    </p>
                    <div className="space-y-3">
                        {ontology.reasoningPaths.slice(0, 10).map((path, idx) => (
                            <div key={idx} className="bg-indigo-500/10 border border-indigo-500/30 rounded-lg p-4">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="text-sm font-bold text-indigo-300">
                                        {path.from} → {path.to}
                                    </div>
                                    <Tag size="small" color="indigo">
                                        {path.hops} 跳
                                    </Tag>
                                </div>
                                <div className="text-xs text-slate-400 font-mono mb-2 bg-slate-900/50 p-2 rounded">
                                    {path.path}
                                </div>
                                <div className="text-xs text-slate-300">
                                    💡 {path.businessMeaning}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 图算法说明 */}
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <div className="text-sm font-bold text-blue-400 mb-2">📚 图算法说明</div>
                <div className="text-xs text-slate-300 space-y-1">
                    <div>• <strong>PageRank中心性</strong>: 评估节点在图中的重要性，入度权重更高</div>
                    <div>• <strong>社区发现</strong>: 基于连接密度识别紧密相关的实体群组</div>
                    <div>• <strong>路径分析</strong>: 发现实体间的关联路径，支持跨对象推理</div>
                    <div>• <strong>度分布</strong>: 分析节点的连接模式，识别枢纽节点</div>
                </div>
            </div>
        </div>
    );
}

// 辅助组件
function StatCard({ label, value, subtitle, color }) {
    const colors = {
        blue: 'from-blue-500/20 to-blue-600/20 border-blue-500/30 text-blue-400',
        purple: 'from-purple-500/20 to-purple-600/20 border-purple-500/30 text-purple-400',
        green: 'from-green-500/20 to-green-600/20 border-green-500/30 text-green-400',
        cyan: 'from-cyan-500/20 to-cyan-600/20 border-cyan-500/30 text-cyan-400'
    };

    return (
        <div className={`bg-gradient-to-br ${colors[color]} border rounded-lg p-4`}>
            <div className="text-xs text-slate-400 mb-1">{label}</div>
            <div className={`text-2xl font-bold ${colors[color].split(' ')[2]}`}>{value}</div>
            {subtitle && <div className="text-xs text-slate-500 mt-1">{subtitle}</div>}
        </div>
    );
}