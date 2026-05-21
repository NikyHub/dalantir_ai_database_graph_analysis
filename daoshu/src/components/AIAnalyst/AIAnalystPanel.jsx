import React, { useState, useEffect, memo, useMemo } from "react";
import { Button, Spin, Toast, Input, Tag, Collapse, Empty, Tabs, TabPane } from "@douyinfe/semi-ui";
import { IconClose, IconSetting, IconCheckCircleStroked, IconAlertCircle, IconDownload } from "@douyinfe/semi-icons";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { BASE_URL } from "../../api/client";
import { useDiagram } from "../../hooks";
import relationshipInferenceEngine from "../../utils/ai/relationshipInference";
import DataInsightEngine from "../../utils/ai/dataInsightEngine";
import IterativeInsightEngine from "../../utils/ai/iterativeInsightEngine";
import dataManager from "../../utils/dataManager";
import graphDBClient from "../../utils/graphDBClient";
import { calculateDataStatistics, generateStatisticsReport, detectAnomalies, findCorrelations } from "../../utils/dataStatistics";
import pdfReportGenerator from "../../utils/pdfReportGenerator";
import OntologyCharts from "../DataVisualization/OntologyCharts";
import PaginatedCoreObjects from "../DataVisualization/PaginatedCoreObjects";
import CypherQueryPanel from "./CypherQueryPanel";
import MarkdownInsightsDisplay from "./MarkdownInsightsDisplay";

export default function AIAnalystPanel({ onClose }) {
    const { t } = useTranslation();
    const { tables, relationships, addRelationship } = useDiagram();

    const [activeTab, setActiveTab] = useState("data");
    const [configMode, setConfigMode] = useState(false);
    const [testing, setTesting] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [useIterative, setUseIterative] = useState(true); // 默认使用迭代分析

    const [config, setConfig] = useState({
        apiKey: localStorage.getItem('ai_api_key') || '',
        baseUrl: localStorage.getItem('ai_base_url') || 'https://api.openai.com/v1',
        model: localStorage.getItem('ai_model') || 'gpt-4'
    });

    const [relationshipSuggestions, setRelationshipSuggestions] = useState([]);
    const [appliedRelationships, setAppliedRelationships] = useState(new Set());
    const [insights, setInsights] = useState(null);
    const [insightError, setInsightError] = useState(null);
    const [ontology, setOntology] = useState(null);
    const [ontologyLoading, setOntologyLoading] = useState(false);
    const [dataSampling, setDataSampling] = useState(false);
    const [sampledData, setSampledData] = useState(null);
    const [dataQuality, setDataQuality] = useState(null);
    const [downloadingPDF, setDownloadingPDF] = useState(false);

    // 🔥 图数据库状态
    const [graphDBName, setGraphDBName] = useState(null);
    const [graphDBStatus, setGraphDBStatus] = useState('disconnected'); // disconnected, connecting, connected, error
    
    // 🔥 AI分析进度状态
    const [analysisProgress, setAnalysisProgress] = useState({ current: 0, total: 100, message: '' });

    // 🔥 PDF下载功能
    const downloadPDFReport = async () => {
        if (!insights) {
            Toast.warning("请先进行AI分析");
            return;
        }

        setDownloadingPDF(true);
        try {
            console.log('📄 开始生成PDF报告...');
            console.log('📊 Insights数据:', insights);
            
            const metadata = {
                generatedAt: new Date().toLocaleString('zh-CN'),
                projectName: '数据分析项目',
                database: tables.length > 0 ? `${tables.length}个表` : 'N/A'
            };

            console.log('📋 元数据:', metadata);
            
            await pdfReportGenerator.generateReport(insights, metadata);
            Toast.success("PDF报告已下载！");
            console.log('✅ PDF报告生成成功');
        } catch (error) {
            console.error('❌ PDF生成失败:', error);
            console.error('错误堆栈:', error.stack);
            Toast.error(`PDF生成失败: ${error.message}`);
        } finally {
            setDownloadingPDF(false);
        }
    };

    useEffect(() => {
        if (config.apiKey) localStorage.setItem('ai_api_key', config.apiKey);
        if (config.baseUrl) localStorage.setItem('ai_base_url', config.baseUrl);
        if (config.model) localStorage.setItem('ai_model', config.model);
    }, [config]);

    useEffect(() => {
        if (tables.length > 0 && activeTab === "relationships") {
            analyzeRelationships();
        }
    }, [tables, relationships, activeTab]);

    const testConnection = async () => {
        if (!config.apiKey || !config.baseUrl) {
            Toast.warning("请先填写API Key和Base URL");
            return;
        }

        setTesting(true);
        const engine = new DataInsightEngine(config);

        try {
            await engine.callLLM("test", { max_tokens: 5 });
            Toast.success(`连接成功！模型: ${config.model}`);
        } catch (error) {
            Toast.error(`连接失败: ${error.message}`);
        } finally {
            setTesting(false);
        }
    };

    const analyzeRelationships = () => {
        if (tables.length < 2) {
            setRelationshipSuggestions([]);
            return;
        }
        const suggestions = relationshipInferenceEngine.inferRelationships(tables, relationships);
        setRelationshipSuggestions(suggestions);
    };

    const applyRelationship = (suggestion) => {
        try {
            const newRelationship = relationshipInferenceEngine.applyRelationship(suggestion);
            addRelationship(newRelationship);
            setAppliedRelationships(prev => new Set([...prev, suggestion.id]));
            Toast.success(`已创建关系: ${suggestion.sourceTable.name} → ${suggestion.targetTable.name}`);
        } catch (error) {
            Toast.error(`创建关系失败: ${error.message}`);
        }
    };

    const applyAllHighConfidence = () => {
        const highConfidence = relationshipSuggestions.filter(s =>
            s.confidence >= 80 && !appliedRelationships.has(s.id)
        );

        if (highConfidence.length === 0) {
            Toast.info("没有高置信度的关系建议");
            return;
        }

        highConfidence.forEach(suggestion => {
            try {
                const newRelationship = relationshipInferenceEngine.applyRelationship(suggestion);
                addRelationship(newRelationship);
                setAppliedRelationships(prev => new Set([...prev, suggestion.id]));
            } catch (error) {
                console.error("Failed to apply relationship:", error);
            }
        });

        Toast.success(`已应用 ${highConfidence.length} 个关系`);
    };

    const analyzeInsights = async () => {
        if (!config.apiKey) {
            Toast.warning("请先配置API Key");
            setConfigMode(true);
            return;
        }

        if (tables.length === 0) {
            Toast.warning("请先添加表结构");
            return;
        }

        setAnalyzing(true);
        setInsightError(null);
        
        // 🔥 初始化进度状态
        setAnalysisProgress({ current: 0, total: 100, message: '开始AI分析...' });
        
        // 🔥 模拟进度更新
        let progressValue = 0;
        const progressInterval = setInterval(() => {
            progressValue += Math.random() * 5;
            if (progressValue < 90) {
                const messages = [
                    '正在精炼本体模型...',
                    '正在分析数据结构...',
                    '正在进行AI深度分析...',
                    '正在生成洞察报告...'
                ];
                const messageIndex = Math.floor(progressValue / 25);
                setAnalysisProgress({
                    current: Math.min(progressValue, 90),
                    total: 100,
                    message: messages[messageIndex] || '处理中...'
                });
            }
        }, 1500);
        
        // 显示进度提示
        Toast.info("🔄 开始AI分析，预计需要5-15分钟，请耐心等待...", { duration: 5 });

        try {
            let result;

            if (graphDBName) {
                // 🔥 基于本体精炼的AI分析
                console.log('🧠 开始本体精炼流程...');
                setAnalysisProgress({ current: 10, total: 100, message: '步骤1/2: 正在精炼本体模型...' });
                Toast.info("📊 步骤1/2: 正在精炼本体模型...", { duration: 3 });

                // 🔥 准备采样数据（用于本体精炼API）
                let sampledDataForAPI = null;
                if (dataManager.cache.size > 0) {
                    sampledDataForAPI = {};
                    for (const [tableName, cacheData] of dataManager.cache.entries()) {
                        sampledDataForAPI[tableName] = {
                            rows: cacheData.data || [],
                            sampleSize: cacheData.sampleSize,
                            timestamp: cacheData.timestamp
                        };
                    }
                    console.log('📊 准备采样数据:', Object.keys(sampledDataForAPI).length, '个表');
                } else {
                    console.warn('⚠️ 没有采样数据，将使用空数据进行精炼');
                }

                // 1. 🔥 本体精炼 - 将Neo4j语义层精炼为结构化本体
                console.log('📊 正在调用本体精炼API...');
                const refinedResponse = await axios.post(`${BASE_URL}/api/graph/refine-ontology`, {
                    graphDBName,
                    sampledData: sampledDataForAPI,
                    options: {
                        maxInstances: null,
                        importanceThreshold: 10,
                        maxCoreConcepts: 20
                    }
                }, {
                    timeout: 1800000  // 🔥 延长到30分钟超时（1800秒）
                });

                if (!refinedResponse.data.success) {
                    throw new Error(refinedResponse.data.error || '本体精炼失败');
                }

                const refinedOntology = refinedResponse.data.data;
                console.log('✅ 本体精炼完成!');
                setAnalysisProgress({ current: 50, total: 100, message: '本体精炼完成！' });
                Toast.success("✅ 本体精炼完成！");
                
                // 2. 调用AI分析(使用精炼后的本体上下文)
                setAnalysisProgress({ current: 60, total: 100, message: '步骤2/2: 正在进行AI深度分析...' });
                Toast.info("🤖 步骤2/2: 正在进行AI深度分析...", { duration: 3 });
                
                if (useIterative) {
                    const iterativeEngine = new IterativeInsightEngine(config);

                    result = await iterativeEngine.analyzeWithIterations(
                        tables,
                        relationships,
                        {
                            sampleData: null, // 🔥 不传递采样数据，AI使用refinedOntology（来自Neo4j分析）
                            ontology,
                            refinedOntology: refinedOntology
                        }
                    );

                    Toast.success("🎯 4层迭代分析完成！");
                } else {
                    const engine = new DataInsightEngine(config);

                    result = await engine.analyzeSchema(tables, relationships, {
                            sampleData: null, // 🔥 不传递采样数据，AI使用refinedOntology（来自Neo4j分析）
                        refinedOntology: refinedOntology
                    });

                    Toast.success("✅ AI分析完成！");
                }
            } else {
                Toast.warning("请先构建本体模型");
                return;
            }

            // 🔥 完成进度
            clearInterval(progressInterval);
            setAnalysisProgress({ current: 100, total: 100, message: '分析完成！' });
            
            setInsights(result);
        } catch (error) {
            // 🔥 清理进度
            clearInterval(progressInterval);
            setAnalysisProgress({ current: 0, total: 100, message: '分析失败' });
            
            console.error('AI分析失败:', error);
            
            // 🔥 更友好的错误提示
            let errorMessage = error.message;
            if (error.message.includes('timeout')) {
                errorMessage = 'AI分析超时（超过30分钟）。可能原因：1) 数据量极大 2) 网络连接问题 3) API服务繁忙。建议稍后重试';
            } else if (error.message.includes('Request timeout')) {
                errorMessage = 'AI分析超时。数据量较大，正在处理中，建议稍后重试';
            }
            
            setInsightError(errorMessage);
            Toast.error(`分析失败: ${errorMessage}`);
        } finally {
            setAnalyzing(false);
        }
    };

    const groupedSuggestions = {
        high: relationshipSuggestions.filter(s => s.confidence >= 80),
        medium: relationshipSuggestions.filter(s => s.confidence >= 60 && s.confidence < 80)
    };

    return (
        <div className="fixed right-0 top-0 h-full w-[960px] bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 shadow-2xl border-l border-white/10 flex flex-col z-50 animate-slide-in">
            <div className="glass-panel flex items-center justify-between p-4 border-b border-white/10">
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                    <h2 className="text-lg font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                        道术AI - 智能分析
                    </h2>
                </div>
                <div className="flex gap-2">
                    <Button
                        icon={<IconSetting />}
                        theme="borderless"
                        className="text-slate-400 hover:text-white"
                        onClick={() => setConfigMode(!configMode)}
                    />
                    <Button
                        icon={<IconClose />}
                        theme="borderless"
                        className="text-slate-400 hover:text-white"
                        onClick={onClose}
                    />
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {configMode ? (
                    <ConfigPanel
                        config={config}
                        setConfig={setConfig}
                        testing={testing}
                        testConnection={testConnection}
                        setConfigMode={setConfigMode}
                    />
                ) : (
                    <>
                        <TabSwitcher activeTab={activeTab} setActiveTab={setActiveTab} />

                        {activeTab === "data" && (
                            <DataAnalysisTab
                                tables={tables}
                                dataSampling={dataSampling}
                                setDataSampling={setDataSampling}
                                sampledData={sampledData}
                                setSampledData={setSampledData}
                                dataQuality={dataQuality}
                                setDataQuality={setDataQuality}
                            />
                        )}

                        {activeTab === "ontology" && (
                            <OntologyTab
                                tables={tables}
                                relationships={relationships}
                                ontology={ontology}
                                setOntology={setOntology}
                                ontologyLoading={ontologyLoading}
                                setOntologyLoading={setOntologyLoading}
                                graphDBStatus={graphDBStatus}
                                setGraphDBStatus={setGraphDBStatus}
                                graphDBName={graphDBName}
                                setGraphDBName={setGraphDBName}
                                sampledData={sampledData}
                            />
                        )}

                        {activeTab === "relationships" && (
                            <RelationshipsTab
                                tables={tables}
                                relationshipSuggestions={relationshipSuggestions}
                                groupedSuggestions={groupedSuggestions}
                                appliedRelationships={appliedRelationships}
                                applyRelationship={applyRelationship}
                                applyAllHighConfidence={applyAllHighConfidence}
                            />
                        )}

                        {activeTab === "insights" && (
                            <InsightsTab
                                config={config}
                                analyzing={analyzing}
                                insights={insights}
                                insightError={insightError}
                                analyzeInsights={analyzeInsights}
                                setConfigMode={setConfigMode}
                                useIterative={useIterative}
                                setUseIterative={setUseIterative}
                                sampledData={sampledData}
                                ontology={ontology}
                                downloadPDFReport={downloadPDFReport}
                                downloadingPDF={downloadingPDF}
                                graphDBName={graphDBName}
                                analysisProgress={analysisProgress}
                            />
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

function ConfigPanel({ config, setConfig, testing, testConnection, setConfigMode }) {
    return (
        <div className="glass-panel p-5 rounded-lg space-y-5">
            <h3 className="font-semibold text-slate-200 border-b border-white/10 pb-2">模型配置</h3>

            <div className="space-y-2">
                <label className="text-xs text-slate-400">API Key</label>
                <Input
                    type="password"
                    value={config.apiKey}
                    onChange={v => setConfig({ ...config, apiKey: v })}
                    placeholder="sk-..."
                    className="bg-slate-800 border-slate-600 text-white"
                />
            </div>

            <div className="space-y-2">
                <label className="text-xs text-slate-400">Base URL</label>
                <Input
                    value={config.baseUrl}
                    onChange={v => setConfig({ ...config, baseUrl: v })}
                    placeholder="https://api.openai.com/v1"
                    className="bg-slate-800 border-slate-600 text-white"
                />
            </div>

            <div className="space-y-2">
                <label className="text-xs text-slate-400">Model</label>
                <Input
                    value={config.model}
                    onChange={v => setConfig({ ...config, model: v })}
                    placeholder="gpt-4"
                    className="bg-slate-800 border-slate-600 text-white"
                />
            </div>

            <div className="pt-2 space-y-2">
                <Button
                    theme="solid"
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                    onClick={testConnection}
                    loading={testing}
                >
                    测试连接
                </Button>
                <Button
                    theme="solid"
                    className="w-full bg-indigo-600 hover:bg-indigo-700"
                    onClick={() => setConfigMode(false)}
                >
                    保存并返回
                </Button>
            </div>
        </div>
    );
}

function TabSwitcher({ activeTab, setActiveTab }) {
    return (
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-800/50 rounded-lg">
            <button
                onClick={() => setActiveTab("data")}
                className={`py-2 text-xs font-medium rounded-md transition-all ${activeTab === "data"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-400 hover:text-slate-200"
                    }`}
            >
                📊 数据采样（智能采样+全量统计）
            </button>
            <button
                onClick={() => setActiveTab("ontology")}
                className={`py-2 text-xs font-medium rounded-md transition-all ${activeTab === "ontology"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-400 hover:text-slate-200"
                    }`}
            >
                🧠 本体建模
            </button>
            <button
                onClick={() => setActiveTab("relationships")}
                className={`py-2 text-xs font-medium rounded-md transition-all ${activeTab === "relationships"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-400 hover:text-slate-200"
                    }`}
            >
                🔗 关系推断
            </button>
            <button
                onClick={() => setActiveTab("insights")}
                className={`py-2 text-xs font-medium rounded-md transition-all ${activeTab === "insights"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-400 hover:text-slate-200"
                    }`}
            >
                🔍 AI洞察
            </button>
        </div>
    );
}

function RelationshipsTab({
    tables,
    relationshipSuggestions,
    groupedSuggestions,
    appliedRelationships,
    applyRelationship,
    applyAllHighConfidence
}) {
    return (
        <div className="space-y-4">
            <div className="glass-panel p-4 rounded-lg">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-slate-200">智能关系检测</h3>
                    <Tag color="blue" size="small">{relationshipSuggestions.length} 个建议</Tag>
                </div>

                {tables.length < 2 ? (
                    <Empty description="至少需要2个表才能分析关系" className="py-8" />
                ) : relationshipSuggestions.length === 0 ? (
                    <Empty description="未发现新的关系" className="py-8" />
                ) : (
                    <>
                        <Button
                            theme="solid"
                            className="w-full mb-4 bg-green-600 hover:bg-green-700"
                            onClick={applyAllHighConfidence}
                            disabled={groupedSuggestions.high.filter(s => !appliedRelationships.has(s.id)).length === 0}
                        >
                            一键应用高置信度关系 ({groupedSuggestions.high.filter(s => !appliedRelationships.has(s.id)).length})
                        </Button>

                        {groupedSuggestions.high.length > 0 && (
                            <div className="mb-4">
                                <div className="text-xs text-green-400 mb-2 font-semibold">✓ 高置信度 (80%+)</div>
                                {groupedSuggestions.high.map(suggestion => (
                                    <RelationshipCard
                                        key={suggestion.id}
                                        suggestion={suggestion}
                                        applied={appliedRelationships.has(suggestion.id)}
                                        onApply={applyRelationship}
                                    />
                                ))}
                            </div>
                        )}

                        {groupedSuggestions.medium.length > 0 && (
                            <div>
                                <div className="text-xs text-yellow-400 mb-2 font-semibold">⚠ 中置信度 (60-79%)</div>
                                {groupedSuggestions.medium.map(suggestion => (
                                    <RelationshipCard
                                        key={suggestion.id}
                                        suggestion={suggestion}
                                        applied={appliedRelationships.has(suggestion.id)}
                                        onApply={applyRelationship}
                                    />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

function RelationshipCard({ suggestion, applied, onApply }) {
    const getConfidenceColor = (confidence) => {
        if (confidence >= 90) return "text-green-400";
        if (confidence >= 80) return "text-green-500";
        if (confidence >= 70) return "text-yellow-400";
        return "text-orange-400";
    };

    return (
        <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 mb-2 hover:border-indigo-500/50 transition-all">
            <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                    <div className="text-sm font-medium text-slate-200 mb-1">
                        {suggestion.sourceTable.name}.{suggestion.sourceField.name}
                        <span className="text-slate-500 mx-2">→</span>
                        {suggestion.targetTable.name}.{suggestion.targetField.name}
                    </div>
                    <div className="text-xs text-slate-400">{suggestion.reason}</div>
                </div>
                <div className={`text-xs font-bold ${getConfidenceColor(suggestion.confidence)}`}>
                    {suggestion.confidence}%
                </div>
            </div>
            <div className="flex gap-2">
                <Button
                    size="small"
                    theme={applied ? "light" : "solid"}
                    className={applied ? "bg-green-600/20 text-green-400" : "bg-indigo-600"}
                    onClick={() => !applied && onApply(suggestion)}
                    disabled={applied}
                    icon={applied ? <IconCheckCircleStroked /> : null}
                >
                    {applied ? "已应用" : "应用"}
                </Button>
            </div>
        </div>
    );
}

function InsightsTab({ config, analyzing, insights, insightError, analyzeInsights, setConfigMode, useIterative, setUseIterative, sampledData, ontology, downloadPDFReport, downloadingPDF, analysisProgress }) {
    return (
        <div className="space-y-4">
            <div className="glass-panel p-4 rounded-lg">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-slate-200">AI业务洞察</h3>
                    <div className="flex gap-2">
                        {insights && (
                            <Button
                                theme="solid"
                                size="small"
                                className="bg-green-600 hover:bg-green-700"
                                onClick={downloadPDFReport}
                                loading={downloadingPDF}
                                icon={<IconDownload />}
                            >
                                下载PDF报告
                            </Button>
                        )}
                        <Button
                            theme="solid"
                            size="small"
                            className="bg-purple-600 hover:bg-purple-700"
                            onClick={analyzeInsights}
                            loading={analyzing}
                        >
                            {insights ? "重新分析" : "开始分析"}
                        </Button>
                    </div>
                </div>

                {/* 分析模式选择 */}
                {sampledData && (
                    <div className="mb-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="text-sm font-medium text-blue-400 mb-1">
                                    🧠 本体精炼分析（推荐）
                                </div>
                                <div className="text-xs text-slate-400">
                                    5步精炼：① 确定范围 → ② 枚举术语 → ③ 构建层级 → ④ 加约束 → ⑤ 放实例，将Neo4j混沌图转化为结构化本体
                                </div>
                            </div>
                            <label className="flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={useIterative}
                                    onChange={e => setUseIterative(e.target.checked)}
                                    className="mr-2"
                                />
                                <span className="text-xs text-slate-300">启用</span>
                            </label>
                        </div>
                    </div>
                )}

                {!config.apiKey ? (
                    <div className="text-center py-8">
                        <p className="text-slate-400 mb-3">请先配置API Key</p>
                        <Button onClick={() => setConfigMode(true)}>前往配置</Button>
                    </div>
                ) : analyzing ? (
                    <div className="text-center py-12">
                        <Spin size="large" />
                        <p className="text-slate-400 mt-4">
                            {useIterative && sampledData ?
                                'AI正在进行4层迭代分析...' :
                                'AI正在深度分析...'}
                        </p>
                        
                        {/* 🔥 AI分析进度条 */}
                        {analysisProgress && analysisProgress.total > 0 && (
                            <div className="mt-4 max-w-md mx-auto">
                                <div className="flex justify-between text-xs text-slate-400 mb-2">
                                    <span>{analysisProgress.message}</span>
                                    <span>{Math.round(analysisProgress.current)}%</span>
                                </div>
                                <div className="w-full bg-slate-700 rounded-full h-2">
                                    <div
                                        className="bg-purple-500 h-2 rounded-full transition-all duration-500"
                                        style={{ width: `${Math.min(analysisProgress.current, 100)}%` }}
                                    ></div>
                                </div>
                                <div className="text-xs text-slate-500 mt-2">
                                    预计需要5-15分钟，大数据量可能需要更长时间，请耐心等待...
                                </div>
                            </div>
                        )}
                        
                        {useIterative && sampledData && (
                            <div className="mt-4 text-xs text-slate-500">
                                <div>第1层：描述性分析（发生了什么？）</div>
                                <div>第2层：诊断性分析（为什么发生？）</div>
                                <div>第3层：预测性分析（将会发生什么？）</div>
                                <div>第4层：指导性分析（应该做什么？）</div>
                            </div>
                        )}
                    </div>
                ) : insightError ? (
                    <div className="bg-red-500/10 border border-red-500/30 rounded p-4">
                        <p className="text-red-400">{insightError}</p>
                    </div>
                ) : insights ? (
                    <MarkdownInsightsDisplay insights={insights} />
                ) : (
                    <Empty description="点击开始分析让AI分析您的数据库" className="py-8" />
                )}
            </div>
        </div>
    );
}

/**
 * 迭代式洞察展示组件
 */
function IterativeInsightsDisplay({ insights }) {
    const [expandedLayer, setExpandedLayer] = useState('prescriptive'); // 默认展开第4层

    const layers = [
        { key: 'descriptive', title: '第1层：描述性分析', subtitle: '发生了什么？', icon: '📊', color: 'blue' },
        { key: 'diagnostic', title: '第2层：诊断性分析', subtitle: '为什么发生？', icon: '🔍', color: 'yellow' },
        { key: 'predictive', title: '第3层：预测性分析', subtitle: '将会发生什么？', icon: '🔮', color: 'purple' },
        { key: 'prescriptive', title: '第4层：指导性分析', subtitle: '应该做什么？', icon: '🎯', color: 'green' }
    ];

    const toggleLayer = (key) => {
        setExpandedLayer(expandedLayer === key ? null : key);
    };

    return (
        <div className="space-y-4">
            {/* 分析摘要 */}
            <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/30 rounded-lg p-4">
                <div className="text-sm font-bold text-blue-400 mb-2">🔄 4层迭代分析完成</div>
                <div className="text-xs text-slate-300">
                    已完成从描述到指导的完整分析链路，点击各层查看详细洞察
                </div>
            </div>

            {/* 各层分析结果 */}
            {layers.map((layer, idx) => {
                const layerData = insights.finalInsights?.layers?.[layer.key];
                const isExpanded = expandedLayer === layer.key;
                const isLast = idx === layers.length - 1;

                return (
                    <div key={layer.key} className={`border rounded-lg overflow-hidden transition-all ${isLast ? 'border-green-500/50 bg-green-500/5' : 'border-slate-700 bg-slate-800/30'
                        }`}>
                        {/* 层标题 */}
                        <div
                            className={`p-3 cursor-pointer hover:bg-slate-700/30 transition-colors ${isExpanded ? 'bg-slate-700/50' : ''
                                }`}
                            onClick={() => toggleLayer(layer.key)}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <span className="text-2xl">{layer.icon}</span>
                                    <div>
                                        <div className="text-sm font-medium text-slate-200">{layer.title}</div>
                                        <div className="text-xs text-slate-400">{layer.subtitle}</div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    {isLast && <Tag color="green" size="small">最终建议</Tag>}
                                    <span className="text-slate-500 text-xs">
                                        {isExpanded ? '▼' : '▶'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 层内容 */}
                        {isExpanded && layerData && (
                            <div className="p-4 border-t border-slate-700 bg-slate-900/30">
                                {layer.key === 'descriptive' && <DescriptiveLayerDisplay data={layerData} />}
                                {layer.key === 'diagnostic' && <DiagnosticLayerDisplay data={layerData} />}
                                {layer.key === 'predictive' && <PredictiveLayerDisplay data={layerData} />}
                                {layer.key === 'prescriptive' && <PrescriptiveLayerDisplay data={layerData} />}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

// 第1层：描述性分析展示
function DescriptiveLayerDisplay({ data }) {
    return (
        <div className="space-y-3">
            {data.current_state && (
                <div className="bg-blue-500/10 border border-blue-500/20 rounded p-3">
                    <div className="text-xs text-blue-400 font-bold mb-1">当前状态</div>
                    <div className="text-sm text-slate-300">{data.current_state}</div>
                </div>
            )}

            {data.key_metrics && data.key_metrics.length > 0 && (
                <div>
                    <div className="text-xs text-slate-400 font-bold mb-2">关键指标</div>
                    <div className="grid grid-cols-2 gap-2">
                        {data.key_metrics.map((metric, idx) => (
                            <div key={idx} className="bg-slate-800/50 border border-slate-700 rounded p-2">
                                <div className="text-xs text-slate-400">{metric.name}</div>
                                <div className="text-sm font-bold text-slate-200">{metric.value}</div>
                                <div className="text-xs text-slate-500">{metric.significance}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {data.anomalies && data.anomalies.length > 0 && (
                <div>
                    <div className="text-xs text-red-400 font-bold mb-2">异常现象</div>
                    {data.anomalies.map((anomaly, idx) => (
                        <div key={idx} className="bg-red-500/10 border border-red-500/20 rounded p-2 mb-2">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-sm text-red-300">{anomaly.type}</span>
                                <Tag size="small" color="red">{anomaly.severity}</Tag>
                            </div>
                            <div className="text-xs text-slate-400">{anomaly.description}</div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// 第2层：诊断性分析展示
function DiagnosticLayerDisplay({ data }) {
    return (
        <div className="space-y-3">
            {data.root_causes && data.root_causes.length > 0 && (
                <div>
                    <div className="text-xs text-yellow-400 font-bold mb-2">根因分析</div>
                    {data.root_causes.map((cause, idx) => (
                        <div key={idx} className="bg-yellow-500/10 border border-yellow-500/20 rounded p-3 mb-2">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-sm font-medium text-slate-200">{cause.phenomenon}</span>
                                <Tag size="small" color="yellow">{cause.confidence}</Tag>
                            </div>
                            <div className="text-xs text-slate-400 mb-1">
                                <span className="text-yellow-400">根因：</span>{cause.root_cause}
                            </div>
                            <div className="text-xs text-slate-500">
                                <span className="text-slate-400">证据：</span>{cause.evidence}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {data.bottlenecks && data.bottlenecks.length > 0 && (
                <div>
                    <div className="text-xs text-orange-400 font-bold mb-2">瓶颈识别</div>
                    {data.bottlenecks.map((bottleneck, idx) => (
                        <div key={idx} className="bg-orange-500/10 border border-orange-500/20 rounded p-2 mb-2">
                            <div className="flex items-center justify-between">
                                <span className="text-sm text-slate-200">{bottleneck.location}</span>
                                <Tag size="small" color="orange">{bottleneck.priority}</Tag>
                            </div>
                            <div className="text-xs text-slate-400 mt-1">{bottleneck.description}</div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// 第3层：预测性分析展示
function PredictiveLayerDisplay({ data }) {
    return (
        <div className="space-y-3">
            {data.trends && data.trends.length > 0 && (
                <div>
                    <div className="text-xs text-purple-400 font-bold mb-2">趋势预测</div>
                    {data.trends.map((trend, idx) => (
                        <div key={idx} className="bg-purple-500/10 border border-purple-500/20 rounded p-3 mb-2">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-sm font-medium text-slate-200">{trend.metric}</span>
                                <div className="flex gap-2">
                                    <Tag size="small" color={
                                        trend.predicted_direction === '上升' ? 'green' :
                                            trend.predicted_direction === '下降' ? 'red' : 'blue'
                                    }>
                                        {trend.predicted_direction}
                                    </Tag>
                                    <Tag size="small" color="purple">{trend.confidence}</Tag>
                                </div>
                            </div>
                            <div className="text-xs text-slate-400">
                                当前: {trend.current_value} | 时间范围: {trend.timeframe}
                            </div>
                            <div className="text-xs text-slate-500 mt-1">{trend.reasoning}</div>
                        </div>
                    ))}
                </div>
            )}

            {data.risks && data.risks.length > 0 && (
                <div>
                    <div className="text-xs text-red-400 font-bold mb-2">风险预警</div>
                    {data.risks.map((risk, idx) => (
                        <div key={idx} className="bg-red-500/10 border border-red-500/20 rounded p-2 mb-2">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-sm text-red-300">{risk.risk}</span>
                                <div className="flex gap-1">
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
            )}

            {data.opportunities && data.opportunities.length > 0 && (
                <div>
                    <div className="text-xs text-green-400 font-bold mb-2">机会识别</div>
                    {data.opportunities.map((opp, idx) => (
                        <div key={idx} className="bg-green-500/10 border border-green-500/20 rounded p-2 mb-2">
                            <div className="text-sm text-green-300 mb-1">{opp.opportunity}</div>
                            <div className="text-xs text-slate-400">
                                潜在价值: {opp.potential_value} | 时间窗口: {opp.window}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// 第4层：指导性分析展示（最重要）
function PrescriptiveLayerDisplay({ data }) {
    return (
        <div className="space-y-4">
            {data.immediate_actions && data.immediate_actions.length > 0 && (
                <div>
                    <div className="text-xs text-green-400 font-bold mb-2 flex items-center gap-2">
                        <span>🚀 立即行动</span>
                        <Tag size="small" color="red">高优先级</Tag>
                    </div>
                    {data.immediate_actions.map((action, idx) => (
                        <div key={idx} className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 mb-3">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-bold text-green-300">{action.action}</span>
                                <Tag size="small" color={
                                    action.priority === 'critical' ? 'red' :
                                        action.priority === 'high' ? 'orange' : 'blue'
                                }>
                                    {action.priority}
                                </Tag>
                            </div>
                            <div className="space-y-2 text-xs">
                                <div className="text-slate-300">
                                    <span className="text-slate-500">原因：</span>{action.reason}
                                </div>
                                <div className="text-green-400 bg-green-500/10 rounded px-2 py-1">
                                    <span className="text-slate-500">预期收益：</span>{action.expected_benefit}
                                </div>
                                <div className="text-slate-400">
                                    <span className="text-slate-500">实施方法：</span>{action.implementation}
                                </div>
                                <div className="text-slate-500">
                                    时间要求: {action.timeline}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {data.optimization_strategies && data.optimization_strategies.length > 0 && (
                <div>
                    <div className="text-xs text-blue-400 font-bold mb-2">📈 优化策略</div>
                    {data.optimization_strategies.map((strategy, idx) => (
                        <div key={idx} className="bg-blue-500/10 border border-blue-500/20 rounded p-3 mb-2">
                            <div className="text-sm font-medium text-slate-200 mb-2">{strategy.strategy}</div>
                            <div className="text-xs text-slate-400 mb-2">
                                <span className="text-slate-500">问题：</span>{strategy.current_problem}
                            </div>
                            <div className="text-xs text-blue-300 mb-2">
                                <span className="text-slate-500">方案：</span>{strategy.solution}
                            </div>
                            {strategy.steps && strategy.steps.length > 0 && (
                                <div className="text-xs text-slate-400 space-y-1">
                                    {strategy.steps.map((step, i) => (
                                        <div key={i} className="flex items-start gap-2">
                                            <span className="text-blue-400">▸</span>
                                            <span>{step}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {data.implementation_roadmap && (
                <div>
                    <div className="text-xs text-purple-400 font-bold mb-2">🗺️ 实施路线图</div>
                    <div className="space-y-2">
                        {Object.entries(data.implementation_roadmap).map(([key, phase]) => (
                            <div key={key} className="bg-purple-500/10 border border-purple-500/20 rounded p-3">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-medium text-purple-300">{phase.name}</span>
                                    <Tag size="small" color="purple">{phase.duration}</Tag>
                                </div>
                                <div className="text-xs text-slate-400 space-y-1">
                                    {phase.actions && phase.actions.map((action, i) => (
                                        <div key={i}>• {action}</div>
                                    ))}
                                </div>
                                <div className="text-xs text-green-400 mt-2 bg-green-500/10 rounded px-2 py-1">
                                    成功标准: {phase.success_criteria}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function InsightsDisplay({ insights }) {
    return (
        <div className="space-y-4">
            {insights.ontology_overview && (
                <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                    <div className="text-xs text-blue-400 mb-1 font-bold">本体网络概览</div>
                    <div className="text-sm text-slate-200">{insights.ontology_overview}</div>
                </div>
            )}

            {insights.core_objects && insights.core_objects.length > 0 && (
                <div>
                    <div className="text-xs text-slate-400 mb-2 font-bold">核心对象 (Core Objects)</div>
                    <div className="flex flex-wrap gap-2">
                        {insights.core_objects.map((obj, idx) => (
                            <div key={idx} className="bg-slate-800/80 border border-slate-700 rounded px-3 py-2 text-xs flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full ${obj.importance === 'high' ? 'bg-red-500' : 'bg-blue-500'}`}></div>
                                <span className="text-slate-200 font-bold">{obj.name}</span>
                                <span className="text-slate-500">|</span>
                                <span className="text-slate-400">{obj.role}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {insights.reasoning_scenarios && insights.reasoning_scenarios.length > 0 && (
                <div>
                    <div className="text-xs text-purple-400 mb-2 font-bold flex items-center gap-2">
                        <i className="bi bi-diagram-3-fill"></i> 跨对象推理场景 (Reasoning Scenarios)
                    </div>
                    <div className="space-y-3">
                        {insights.reasoning_scenarios.map((scenario, idx) => (
                            <div key={idx} className="bg-slate-800/40 border border-purple-500/20 rounded-lg overflow-hidden">
                                <div className="bg-purple-500/10 p-3 border-b border-purple-500/10">
                                    <div className="font-bold text-slate-200 text-sm">{scenario.title}</div>
                                </div>
                                <div className="p-3 space-y-3">
                                    <div className="flex items-start gap-2 text-xs">
                                        <span className="text-slate-500 min-w-[40px]">触发:</span>
                                        <span className="text-slate-300 bg-slate-700/50 px-1 rounded">{scenario.trigger}</span>
                                    </div>
                                    <div className="flex items-start gap-2 text-xs">
                                        <span className="text-slate-500 min-w-[40px]">路径:</span>
                                        <span className="text-indigo-300 font-mono">{scenario.path}</span>
                                    </div>
                                    <div className="flex items-start gap-2 text-xs">
                                        <span className="text-slate-500 min-w-[40px]">影响:</span>
                                        <span className="text-slate-300">{scenario.impact}</span>
                                    </div>
                                    {scenario.actionable_insight && (
                                        <div className="mt-2 bg-green-500/10 border border-green-500/20 rounded p-2 text-xs">
                                            <div className="text-green-400 font-bold mb-1">💡 决策建议</div>
                                            <div className="text-slate-300">{scenario.actionable_insight}</div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {insights.potential_risks && insights.potential_risks.length > 0 && (
                <div>
                    <div className="text-xs text-red-400 mb-2 font-bold">潜在风险</div>
                    {insights.potential_risks.map((risk, idx) => (
                        <div key={idx} className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 mb-2">
                            <div className="text-sm text-red-300 font-medium mb-1">{risk.risk}</div>
                            <div className="text-xs text-slate-400 mb-1">缓解: {risk.mitigation}</div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function OntologyTab({ tables, relationships, ontology, setOntology, ontologyLoading, setOntologyLoading, graphDBStatus, setGraphDBStatus, graphDBName, setGraphDBName, sampledData }) {
    const [importProgress, setImportProgress] = useState({ current: 0, total: 0, message: '' });
    
    const buildOntology = async () => {
        if (tables.length === 0) {
            Toast.warning("请先导入数据库表结构");
            return;
        }

        setOntologyLoading(true);
        setGraphDBStatus('connecting');
        
        // 🔥 初始化进度
        setImportProgress({ current: 0, total: 100, message: '正在连接图数据库...' });
        
        // 🔥 模拟进度更新（因为后端没有实时进度反馈）
        let progressValue = 0;
        const progressInterval = setInterval(() => {
            progressValue += Math.random() * 10;
            if (progressValue < 90) {
                const messages = [
                    '正在注册图数据库...',
                    '正在导入节点数据...',
                    '正在创建关系...',
                    '正在提取语义层...',
                    '正在分析推理路径...'
                ];
                const messageIndex = Math.floor(progressValue / 20);
                setImportProgress({
                    current: Math.min(progressValue, 90),
                    total: 100,
                    message: messages[messageIndex] || '处理中...'
                });
            }
        }, 1000);
        
        // 设置友好提示
        const friendlyTimeout = setTimeout(() => {
            Toast.info("数据量较大，正在处理中，请耐心等待...", { duration: 3 });
        }, 5000);

        try {
            // 🔥 获取采样数据并转换为后端期望的格式
            let sampledDataObj = null;
            if (dataManager.cache.size > 0) {
                sampledDataObj = {};
                // 从cache中提取实际数据
                for (const [tableName, cacheData] of dataManager.cache.entries()) {
                    console.log(`📊 处理表 ${tableName}:`, {
                        hasCacheData: !!cacheData,
                        hasData: !!cacheData.data,
                        dataLength: cacheData.data ? cacheData.data.length : 0,
                        sampleSize: cacheData.sampleSize,
                        cacheKeys: Object.keys(cacheData)
                    });
                    
                    sampledDataObj[tableName] = {
                        rows: cacheData.data || [],  // 提取data数组作为rows
                        sampleSize: cacheData.sampleSize,
                        timestamp: cacheData.timestamp
                    };
                }
                console.log('📊 采样数据已准备:', Object.keys(sampledDataObj));
                
                // 🔥 打印第一个表的详细信息
                const firstTable = Object.keys(sampledDataObj)[0];
                if (firstTable) {
                    console.log(`📊 第一个表 (${firstTable}) 的数据:`, sampledDataObj[firstTable]);
                }
            }

            // 🔥 使用图数据库进行本体建模
            console.log('🚀 使用图数据库进行本体建模...');

            // 生成项目名称
            const projectName = `project_${Date.now()}`;

            // 一键完成图数据库建模（增加超时时间到5分钟）
            const buildPromise = graphDBClient.buildOntologyWithGraph(
                projectName,
                tables,
                relationships,
                sampledDataObj
            );
            
            // 设置5分钟超时（300秒），适应大数据量导入
            const timeoutPromise = new Promise((_, reject) => 
                setTimeout(() => reject(new Error('构建超时（5分钟），数据量可能过大。建议：1) 检查Neo4j是否正常运行 2) 减少采样数据量 3) 查看后台日志')), 300000)
            );
            
            const result = await Promise.race([buildPromise, timeoutPromise]);
            
            // 🔥 清理定时器和进度
            clearInterval(progressInterval);
            clearTimeout(friendlyTimeout);
            setImportProgress({ current: 100, total: 100, message: '完成！' });

            // 保存图数据库名称和真实统计数据
            setGraphDBName(result.graphDBName);
            setGraphDBStatus('connected');

            // 🔥 保存Neo4j真实图统计数据供AI使用（只保存必要的统计信息，不保存大数据）
            const neo4jRealStats = {
                nodesCount: result.importResult?.nodesCount || 0,
                edgesCount: result.importResult?.edgesCount || 0,
                // 只保存核心对象的数量和名称，不保存完整数据
                coreObjectsCount: result.semanticLayer?.coreObjects?.length || 0,
                coreObjectNames: result.semanticLayer?.coreObjects?.map(obj => obj.id).slice(0, 20) || [], // 最多20个
                relationshipsCount: result.semanticLayer?.relationships?.length || 0,
                graphDBName: result.graphDBName
            };
            console.log('📊 Neo4j真实统计:', neo4jRealStats);

            // 将真实统计存储到state（轻量级版本）
            window._neo4jRealStats = neo4jRealStats;

            // 转换为前端展示格式
            const ontologyModel = {
                // 基础信息
                entities: result.semanticLayer.coreObjects.map(obj => ({
                    id: obj.id,
                    name: obj.id,
                    displayName: obj.id,
                    type: obj.role,
                    importance: obj.importance,
                    incomingLinks: obj.inDegree,
                    outgoingLinks: obj.outDegree
                })),

                // 核心实体
                coreEntities: result.semanticLayer.coreObjects
                    .filter(obj => obj.importance > 70)
                    .map(obj => ({
                        id: obj.id,
                        displayName: obj.id,
                        importance: obj.importance,
                        type: obj.role,
                        incomingLinks: obj.inDegree,
                        outgoingLinks: obj.outDegree,
                        attributes: []
                    })),

                // 关系
                links: result.semanticLayer.relationships.map(rel => ({
                    source: rel.from,
                    target: rel.to,
                    type: rel.type,
                    strength: rel.strength
                })),

                // 推理路径
                reasoningPaths: result.semanticLayer.reasoningPaths.map(path => ({
                    from: path.from,
                    to: path.to,
                    path: path.path,
                    hops: path.hops,
                    businessMeaning: path.businessMeaning
                })),

                // 关系类型统计
                relationshipTypes: result.semanticLayer.relationships.reduce((acc, rel) => {
                    if (!acc[rel.type]) acc[rel.type] = [];
                    acc[rel.type].push(rel);
                    return acc;
                }, {}),

                // 摘要
                summary: {
                    totalEntities: result.summary.nodes,
                    coreEntities: result.semanticLayer.coreObjects.filter(o => o.importance > 70).length,
                    totalRelationships: result.summary.edges,
                    hasRealData: sampledDataObj !== null,
                    dataSource: 'Neo4j',
                    graphDBName: result.graphDBName
                },

                // 🔥 图数据库特有信息
                graphAnalysis: {
                    centrality: result.semanticLayer.coreObjects.map(obj => ({
                        node: obj.id,
                        score: obj.importance,
                        role: obj.role
                    })),
                    communities: result.semanticLayer.communities || [],
                    statistics: result.semanticLayer.statistics
                }
            };

            setOntology(ontologyModel);
            Toast.success(`✅ 图数据库本体建模完成！节点: ${result.summary.nodes}, 边: ${result.summary.edges}`);

        } catch (error) {
            clearTimeout(friendlyTimeout);
            clearTimeout(progressTimeout);
            console.error('本体建模失败:', error);
            setGraphDBStatus('error');
            
            // 根据错误类型提供更详细的提示
            if (error.message.includes('超时')) {
                Toast.error({
                    content: (
                        <div>
                            <div className="font-bold mb-1">构建超时</div>
                            <div className="text-xs">后台可能仍在处理，请稍后刷新页面查看结果</div>
                        </div>
                    ),
                    duration: 5
                });
            } else {
                Toast.error(`构建失败: ${error.message}`);
            }
        } finally {
            setOntologyLoading(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="glass-panel p-4 rounded-lg">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-slate-200">本体知识图谱</h3>
                    <div className="flex gap-2 items-center">
                        {/* 图数据库状态指示器 */}
                        {graphDBStatus === 'connected' && (
                            <Tag color="green" size="small">
                                <i className="fa-solid fa-database mr-1"></i>
                                Neo4j已连接
                            </Tag>
                        )}
                        {graphDBStatus === 'connecting' && (
                            <Tag color="blue" size="small">
                                <Spin size="small" />
                                <span className="ml-1">连接中...</span>
                            </Tag>
                        )}
                        {graphDBStatus === 'error' && (
                            <Tag color="red" size="small">
                                <i className="fa-solid fa-exclamation-triangle mr-1"></i>
                                连接失败
                            </Tag>
                        )}

                        <Button
                            theme="solid"
                            size="small"
                            className="bg-purple-600 hover:bg-purple-700"
                            onClick={buildOntology}
                            loading={ontologyLoading}
                        >
                            {ontology ? "重新分析" : "构建本体"}
                        </Button>
                    </div>
                </div>

                {/* 图数据库提示 */}
                <div className="mb-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                    <div className="text-sm font-medium text-blue-400 mb-1">
                        🚀 图数据库驱动的本体建模
                    </div>
                    <div className="text-xs text-slate-400">
                        使用Neo4j + 本体大脑架构：PageRank中心性、社区发现、路径推理、语义层提取
                    </div>
                </div>

                {ontologyLoading ? (
                    <div className="text-center py-12">
                        <Spin size="large" />
                        <p className="text-slate-400 mt-4">正在使用图数据库构建本体模型...</p>
                        {importProgress.total > 0 && (
                            <div className="mt-4 max-w-md mx-auto">
                                <div className="flex justify-between text-xs text-slate-400 mb-2">
                                    <span>{importProgress.message}</span>
                                    <span>{importProgress.current} / {importProgress.total}</span>
                                </div>
                                <div className="w-full bg-slate-700 rounded-full h-2">
                                    <div
                                        className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                                        style={{ width: `${(importProgress.current / importProgress.total * 100).toFixed(1)}%` }}
                                    ></div>
                                </div>
                                <div className="text-xs text-slate-500 mt-1 text-center">
                                    {(importProgress.current / importProgress.total * 100).toFixed(1)}% 完成
                                </div>
                            </div>
                        )}
                        <p className="text-xs text-slate-500 mt-2">执行图算法分析中...</p>
                    </div>
                ) : ontology ? (
                    <OntologyDisplay ontology={ontology} />
                ) : (
                    <Empty
                        description="点击构建本体，使用图数据库进行专业分析"
                        className="py-8"
                    />
                )}
            </div>
        </div>
    );
}

const OntologyDisplay = memo(function OntologyDisplay({ ontology }) {
    const [activeVisualizationTab, setActiveVisualizationTab] = useState('summary');
    const graphDBName = ontology.summary?.graphDBName;

    return (
        <div className="space-y-4">
            {/* 🔥 新增：可视化标签页 */}
            <Tabs
                type="button"
                activeKey={activeVisualizationTab}
                onChange={setActiveVisualizationTab}
            >
                <TabPane
                    tab={
                        <span>
                            <i className="fa-solid fa-list mr-2"></i>
                            摘要
                        </span>
                    }
                    itemKey="summary"
                >
                    {/* 摘要信息 */}
                    <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                        <div className="text-xs text-blue-400 mb-2 font-bold">📊 本体摘要</div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="text-slate-300">
                                <span className="text-slate-500">总实体数:</span> {ontology.summary.totalEntities}
                            </div>
                            <div className="text-slate-300">
                                <span className="text-slate-500">核心实体:</span> {ontology.summary.coreEntities}
                            </div>
                            <div className="text-slate-300">
                                <span className="text-slate-500">关系数:</span> {ontology.summary.totalRelationships}
                            </div>
                            <div className="text-slate-300">
                                <span className="text-slate-500">数据模式:</span> {ontology.summary.dataPatterns || 0}
                            </div>
                            {ontology.summary.hasRealData && (
                                <>
                                    <div className="text-slate-300">
                                        <span className="text-slate-500">数据量:</span> {ontology.summary.totalDataVolume} 行
                                    </div>
                                    <div className="text-slate-300">
                                        <span className="text-slate-500">数据源:</span> ✓ 真实数据
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </TabPane>

                {/* 🔥 新增：图表可视化标签页 */}
                {graphDBName && (
                    <TabPane
                        tab={
                            <span>
                                <i className="fa-solid fa-chart-pie mr-2"></i>
                                数据图表
                            </span>
                        }
                        itemKey="charts"
                    >
                        <OntologyCharts graphDBName={graphDBName} />
                    </TabPane>
                )}

                {/* 🔥 新增：分页数据列表标签页 */}
                {graphDBName && (
                    <TabPane
                        tab={
                            <span>
                                <i className="fa-solid fa-table mr-2"></i>
                                核心对象
                            </span>
                        }
                        itemKey="objects"
                    >
                        <PaginatedCoreObjects graphDBName={graphDBName} />
                    </TabPane>
                )}

                {/* 🔥 新增：Cypher查询标签页 */}
                {graphDBName && (
                    <TabPane
                        tab={
                            <span>
                                <i className="fa-solid fa-terminal mr-2"></i>
                                Cypher查询
                            </span>
                        }
                        itemKey="cypher"
                    >
                        <CypherQueryPanel graphDBName={graphDBName} />
                    </TabPane>
                )}
            </Tabs>

            {/* 数据质量评估 */}
            {ontology.dataQuality && ontology.dataQuality.overall && (
                <div className={`border rounded-lg p-3 ${ontology.dataQuality.level === 'good' ? 'bg-green-500/10 border-green-500/30' :
                    ontology.dataQuality.level === 'fair' ? 'bg-yellow-500/10 border-yellow-500/30' :
                        'bg-red-500/10 border-red-500/30'
                    }`}>
                    <div className="text-xs font-bold mb-2 flex items-center justify-between">
                        <span className={
                            ontology.dataQuality.level === 'good' ? 'text-green-400' :
                                ontology.dataQuality.level === 'fair' ? 'text-yellow-400' :
                                    'text-red-400'
                        }>
                            📈 数据质量评估
                        </span>
                        <Tag color={
                            ontology.dataQuality.level === 'good' ? 'green' :
                                ontology.dataQuality.level === 'fair' ? 'yellow' : 'red'
                        } size="small">
                            {ontology.dataQuality.overall} 分
                        </Tag>
                    </div>
                    <div className="text-xs text-slate-300">{ontology.dataQuality.message}</div>
                </div>
            )}

            {/* 业务洞察 */}
            {ontology.businessInsights && ontology.businessInsights.length > 0 && (
                <div>
                    <div className="text-xs text-purple-400 mb-2 font-bold">💡 业务洞察</div>
                    <div className="space-y-2">
                        {ontology.businessInsights.map((insight, idx) => (
                            <div key={idx} className={`border rounded-lg p-3 ${insight.severity === 'high' ? 'bg-red-500/10 border-red-500/30' :
                                insight.severity === 'medium' ? 'bg-yellow-500/10 border-yellow-500/30' :
                                    'bg-blue-500/10 border-blue-500/30'
                                }`}>
                                <div className="flex items-start justify-between mb-1">
                                    <span className="text-sm font-medium text-slate-200">{insight.title}</span>
                                    <Tag size="small" color={
                                        insight.severity === 'high' ? 'red' :
                                            insight.severity === 'medium' ? 'yellow' : 'blue'
                                    }>
                                        {insight.type}
                                    </Tag>
                                </div>
                                <div className="text-xs text-slate-400 mb-2">{insight.description}</div>
                                {insight.recommendation && (
                                    <div className="text-xs text-green-400 bg-green-500/10 rounded px-2 py-1">
                                        💡 {insight.recommendation}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 可执行建议 */}
            {ontology.actionableRecommendations && ontology.actionableRecommendations.length > 0 && (
                <div>
                    <div className="text-xs text-green-400 mb-2 font-bold">🎯 可执行建议</div>
                    <div className="space-y-2">
                        {ontology.actionableRecommendations.map((rec, idx) => (
                            <div key={idx} className="bg-slate-800/40 border border-green-500/20 rounded-lg p-3">
                                <div className="flex items-start justify-between mb-2">
                                    <span className="text-sm font-medium text-slate-200">{rec.title}</span>
                                    <Tag size="small" color={
                                        rec.priority === 'critical' ? 'red' :
                                            rec.priority === 'high' ? 'orange' : 'blue'
                                    }>
                                        {rec.priority}
                                    </Tag>
                                </div>
                                <div className="text-xs text-slate-400 mb-2">{rec.description}</div>
                                {rec.actions && rec.actions.length > 0 && (
                                    <div className="space-y-1 mb-2">
                                        {rec.actions.map((action, i) => (
                                            <div key={i} className="text-xs text-slate-300 flex items-start gap-2">
                                                <span className="text-green-400">▸</span>
                                                <span>{action}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <div className="text-xs text-blue-400 bg-blue-500/10 rounded px-2 py-1">
                                    预期收益: {rec.expectedBenefit}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 数据模式 */}
            {ontology.dataPatterns && ontology.dataPatterns.length > 0 && (
                <div>
                    <div className="text-xs text-cyan-400 mb-2 font-bold">🔍 数据模式发现</div>
                    <div className="space-y-1">
                        {ontology.dataPatterns.slice(0, 5).map((pattern, idx) => (
                            <div key={idx} className="bg-slate-800/40 border border-cyan-500/20 rounded p-2 text-xs">
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-slate-300">{pattern.entity}.{pattern.column}</span>
                                    <Tag size="small" color="cyan">{pattern.type}</Tag>
                                </div>
                                <div className="text-slate-400">{pattern.insight}</div>
                            </div>
                        ))}
                        {ontology.dataPatterns.length > 5 && (
                            <div className="text-xs text-slate-500 text-center py-1">
                                还有 {ontology.dataPatterns.length - 5} 个模式...
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* 核心实体 */}
            {ontology.coreEntities && ontology.coreEntities.length > 0 && (
                <div>
                    <div className="text-xs text-green-400 mb-2 font-bold">⭐ 核心主体 (Core Entities)</div>
                    <div className="space-y-2">
                        {ontology.coreEntities.map((entity) => (
                            <div key={entity.id} className="bg-slate-800/80 border border-slate-700 rounded-lg p-3">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-slate-200 font-bold">{entity.displayName}</span>
                                    <div className="flex gap-2">
                                        <Tag size="small" color="blue">
                                            {entity.type}
                                        </Tag>
                                        <Tag size="small" color="green">
                                            重要性: {entity.importance}
                                        </Tag>
                                    </div>
                                </div>
                                <div className="text-xs text-slate-400">
                                    入链: {entity.incomingLinks} | 出链: {entity.outgoingLinks} |
                                    属性: {entity.attributes.length}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 推理路径 */}
            {ontology.reasoningPaths && ontology.reasoningPaths.length > 0 && (
                <div>
                    <div className="text-xs text-purple-400 mb-2 font-bold flex items-center gap-2">
                        <i className="bi bi-diagram-3-fill"></i> 跨主体推理路径 (Reasoning Paths)
                    </div>
                    <div className="space-y-2">
                        {ontology.reasoningPaths.map((path, idx) => (
                            <div key={idx} className="bg-slate-800/40 border border-purple-500/20 rounded-lg p-3">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="text-sm font-medium text-slate-200">
                                        {path.from} ⟷ {path.to}
                                    </div>
                                    <Tag size="small" color="purple">
                                        {path.hops} 跳
                                    </Tag>
                                </div>
                                <div className="text-xs text-indigo-300 font-mono mb-2">
                                    {path.path}
                                </div>
                                <div className="text-xs text-slate-400">
                                    💡 {path.businessMeaning}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 关系类型统计 */}
            {ontology.relationshipTypes && Object.keys(ontology.relationshipTypes).length > 0 && (
                <div>
                    <div className="text-xs text-yellow-400 mb-2 font-bold">🔗 关系类型分布</div>
                    <div className="flex flex-wrap gap-2">
                        {Object.entries(ontology.relationshipTypes).map(([type, links]) => (
                            <Tag key={type} size="small" color="cyan">
                                {type}: {links.length}
                            </Tag>
                        ))}
                    </div>
                </div>
            )}

            {/* 提示信息 */}
            {!ontology.summary.hasRealData && (
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                    <div className="text-xs text-yellow-400 font-bold mb-1">💡 提示</div>
                    <div className="text-xs text-slate-300">
                        当前分析仅基于表结构。建议先在"数据分析"标签页采样真实数据，
                        以获得更准确的业务洞察和决策建议。
                    </div>
                </div>
            )}
        </div>
    );
});

function DataAnalysisTab({
    tables,
    dataSampling,
    setDataSampling,
    sampledData,
    setSampledData,
    dataQuality,
    setDataQuality
}) {
    const [expandedTables, setExpandedTables] = useState(new Set());

    const startSampling = async () => {
        if (tables.length === 0) {
            Toast.warning("请先导入数据库表结构");
            return;
        }

        // 检查是否有数据库连接信息
        const connection = localStorage.getItem('db_connection');
        if (!connection) {
            Toast.error("未找到数据库连接信息，请重新连接数据库");
            return;
        }

        try {
            const connInfo = JSON.parse(connection);
            dataManager.setConnection(connInfo);
        } catch (error) {
            Toast.error("数据库连接信息格式错误");
            return;
        }

        setDataSampling(true);
        try {
            const tableNames = tables.map(t => t.name);
            // 🔥 全量数据采集：不设置LIMIT，读取数据库全部数据
            const results = await dataManager.sampleAllTables(tableNames, null);

            setSampledData(results);

            // 生成数据质量报告
            const qualityReports = {};
            tableNames.forEach(tableName => {
                const report = dataManager.generateDataQualityReport(tableName);
                if (report) {
                    qualityReports[tableName] = report;
                }
            });
            setDataQuality(qualityReports);

            Toast.success(`成功采样 ${Object.keys(results).length} 个表！`);
        } catch (error) {
            console.error('Sampling error:', error);
            Toast.error(`采样失败: ${error.message}`);
        } finally {
            setDataSampling(false);
        }
    };

    const toggleTableExpand = (tableName) => {
        const newExpanded = new Set(expandedTables);
        if (newExpanded.has(tableName)) {
            newExpanded.delete(tableName);
        } else {
            newExpanded.add(tableName);
        }
        setExpandedTables(newExpanded);
    };

    // 🔥 使用useMemo缓存分析摘要，避免重复计算
    const summary = useMemo(() => {
        if (!sampledData) return null;
        return dataManager.generateAnalysisSummary();
    }, [sampledData]);

    return (
        <div className="space-y-4">
            <div className="glass-panel p-4 rounded-lg">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-slate-200">数据采样与分析</h3>
                    <Button
                        theme="solid"
                        size="small"
                        className="bg-blue-600 hover:bg-blue-700"
                        onClick={startSampling}
                        loading={dataSampling}
                    >
                        {sampledData ? "重新采样" : "开始采样"}
                    </Button>
                </div>

                {dataSampling ? (
                    <div className="text-center py-12">
                        <Spin size="large" />
                        <p className="text-slate-400 mt-4">正在采样数据...</p>
                    </div>
                ) : sampledData ? (
                    <div className="space-y-4">
                        {/* 数据分析摘要 */}
                        {summary && (
                            <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                                <div className="text-xs text-blue-400 mb-2 font-bold">📊 数据分析摘要</div>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div className="text-slate-300">
                                        <span className="text-slate-500">总表数:</span> {summary.totalTables}
                                    </div>
                                    <div className="text-slate-300">
                                        <span className="text-slate-500">总字段数:</span> {summary.totalColumns}
                                    </div>
                                    <div className="text-slate-300">
                                        <span className="text-slate-500">平均质量分:</span> {summary.avgQualityScore}
                                    </div>
                                    <div className="text-slate-300">
                                        <span className="text-slate-500">问题数:</span> {summary.topIssues.length}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 空值率分布 */}
                        {summary && (
                            <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3">
                                <div className="text-xs text-slate-400 mb-2 font-bold">空值率分布</div>
                                <div className="flex gap-2 text-xs">
                                    <div className="flex-1 bg-green-500/20 border border-green-500/30 rounded p-2 text-center">
                                        <div className="text-green-400 font-bold">{summary.nullRateDistribution.low}</div>
                                        <div className="text-slate-400">低 (&lt;10%)</div>
                                    </div>
                                    <div className="flex-1 bg-yellow-500/20 border border-yellow-500/30 rounded p-2 text-center">
                                        <div className="text-yellow-400 font-bold">{summary.nullRateDistribution.medium}</div>
                                        <div className="text-slate-400">中 (10-30%)</div>
                                    </div>
                                    <div className="flex-1 bg-red-500/20 border border-red-500/30 rounded p-2 text-center">
                                        <div className="text-red-400 font-bold">{summary.nullRateDistribution.high}</div>
                                        <div className="text-slate-400">高 (&gt;30%)</div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 数据质量问题 */}
                        {summary && summary.topIssues.length > 0 && (
                            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                                <div className="text-xs text-red-400 mb-2 font-bold">⚠️ 数据质量问题</div>
                                <div className="space-y-1">
                                    {summary.topIssues.slice(0, 5).map((issue, idx) => (
                                        <div key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                                            <IconAlertCircle className="text-red-400 mt-0.5 flex-shrink-0" size="small" />
                                            <span>{issue.message}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* 表详情列表 */}
                        <div>
                            <div className="text-xs text-slate-400 mb-2 font-bold">表详情</div>
                            <div className="space-y-2">
                                {Object.entries(sampledData).map(([tableName, result]) => {
                                    if (result.error) {
                                        return (
                                            <div key={tableName} className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                                                <div className="text-sm text-red-300 font-medium">{tableName}</div>
                                                <div className="text-xs text-slate-400 mt-1">错误: {result.error}</div>
                                            </div>
                                        );
                                    }

                                    const quality = dataQuality?.[tableName];
                                    const isExpanded = expandedTables.has(tableName);

                                    return (
                                        <div key={tableName} className="bg-slate-800/50 border border-slate-700 rounded-lg overflow-hidden">
                                            <div
                                                className="p-3 cursor-pointer hover:bg-slate-700/30 transition-colors"
                                                onClick={() => toggleTableExpand(tableName)}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-slate-200 font-medium text-sm">{tableName}</span>
                                                        <Tag size="small" color="blue">
                                                            {result.sampleSize} 行
                                                        </Tag>
                                                        {quality && (
                                                            <Tag
                                                                size="small"
                                                                color={quality.overallQuality >= 80 ? "green" : quality.overallQuality >= 60 ? "yellow" : "red"}
                                                            >
                                                                质量: {quality.overallQuality}
                                                            </Tag>
                                                        )}
                                                    </div>
                                                    <span className="text-slate-500 text-xs">
                                                        {isExpanded ? "▼" : "▶"}
                                                    </span>
                                                </div>
                                            </div>

                                            {isExpanded && (
                                                <div className="border-t border-slate-700 p-3 bg-slate-900/30">
                                                    {/* 获取统计信息和真实数据 */}
                                                    {(() => {
                                                        const stats = dataManager.getStatistics(tableName);
                                                        const cachedData = dataManager.getCachedData(tableName);
                                                        
                                                        // 🔥 优先显示真实数据表格（用户喜欢的样式）
                                                        if (cachedData && cachedData.data && cachedData.data.length > 0) {
                                                            const sampleRows = cachedData.data.slice(0, 10);
                                                            const columns = Object.keys(sampleRows[0] || {});
                                                            
                                                            return (
                                                                <div className="space-y-3">
                                                                    <div className="text-xs text-blue-400 font-medium">
                                                                        📋 真实数据示例 (前 {sampleRows.length} 行)
                                                                    </div>
                                                                    <div className="max-h-96 overflow-auto">
                                                                        <table className="w-full text-xs">
                                                                            <thead className="bg-slate-800 sticky top-0">
                                                                                <tr>
                                                                                    {columns.map(col => (
                                                                                        <th key={col} className="px-2 py-1 text-left text-slate-300 font-medium border-b border-slate-700">
                                                                                            {col}
                                                                                        </th>
                                                                                    ))}
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody>
                                                                                {sampleRows.map((row, idx) => (
                                                                                    <tr key={idx} className="border-b border-slate-800 hover:bg-slate-800/30">
                                                                                        {columns.map(col => (
                                                                                            <td key={col} className="px-2 py-1 text-slate-400">
                                                                                                {row[col] === null ? (
                                                                                                    <span className="text-slate-600 italic">NULL</span>
                                                                                                ) : (
                                                                                                    <span className="truncate block max-w-xs">
                                                                                                        {String(row[col])}
                                                                                                    </span>
                                                                                                )}
                                                                                            </td>
                                                                                        ))}
                                                                                    </tr>
                                                                                ))}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                    
                                                                    {/* 🔥 显示统计信息摘要 */}
                                                                    {stats && Object.keys(stats).length > 0 && (
                                                                        <div className="bg-slate-800/50 rounded p-3 space-y-2">
                                                                            <div className="text-xs text-slate-400 font-medium mb-2">📊 字段统计信息</div>
                                                                            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                                                                                {Object.entries(stats).map(([column, columnStats]) => (
                                                                                    <div key={column} className="text-xs bg-slate-900/50 rounded p-2">
                                                                                        <div className="text-slate-300 font-medium mb-1">{column}</div>
                                                                                        <div className="text-slate-500 space-y-0.5">
                                                                                            <div>类型: {columnStats.dataType || 'unknown'}</div>
                                                                                            <div>空值率: {columnStats.nullRate || '0%'}</div>
                                                                                            <div>唯一值: {columnStats.uniqueCount || 0}</div>
                                                                                            {columnStats.avg !== undefined && columnStats.avg !== null && (
                                                                                                <div>平均: {typeof columnStats.avg === 'number' ? columnStats.avg.toFixed(2) : columnStats.avg}</div>
                                                                                            )}
                                                                                        </div>
                                                                                    </div>
                                                                                ))}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                    
                                                                    <div className="text-xs text-slate-500 text-center">
                                                                        共采样 {cachedData.sampleSize} 行数据
                                                                    </div>
                                                                </div>
                                                            );
                                                        }
                                                        
                                                        // 如果只有统计信息没有真实数据，显示统计信息
                                                        if (stats && Object.keys(stats).length > 0) {
                                                            return (
                                                                <div className="space-y-2 max-h-96 overflow-y-auto">
                                                                    <div className="text-xs text-blue-400 font-medium mb-2">📊 字段统计信息</div>
                                                                    {Object.entries(stats).map(([column, columnStats]) => (
                                                                        <div key={column} className="text-xs bg-slate-800/50 rounded p-2">
                                                                            <div className="flex items-center justify-between mb-1">
                                                                                <span className="text-slate-300 font-medium">{column}</span>
                                                                                <div className="flex gap-2">
                                                                                    <Tag size="small" color="cyan">{columnStats.dataType || 'unknown'}</Tag>
                                                                                    <span className="text-slate-500">
                                                                                        空值: {columnStats.nullRate || '0%'}
                                                                                    </span>
                                                                                </div>
                                                                            </div>
                                                                            <div className="text-slate-500 flex gap-3 flex-wrap">
                                                                                <span>唯一值: {columnStats.uniqueCount || 0}</span>
                                                                                {columnStats.min !== undefined && columnStats.min !== null && (
                                                                                    <span>最小: {columnStats.min}</span>
                                                                                )}
                                                                                {columnStats.max !== undefined && columnStats.max !== null && (
                                                                                    <span>最大: {columnStats.max}</span>
                                                                                )}
                                                                                {columnStats.avg !== undefined && columnStats.avg !== null && (
                                                                                    <span>平均: {typeof columnStats.avg === 'number' ? columnStats.avg.toFixed(2) : columnStats.avg}</span>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            );
                                                        }
                                                        
                                                        // 都没有，显示提示
                                                        return (
                                                            <div className="text-xs text-slate-500 text-center py-4">
                                                                <div className="mb-2">暂无详细数据</div>
                                                                <div className="text-slate-600">请先进行数据采样</div>
                                                            </div>
                                                        );
                                                    })()}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                ) : (
                    <Empty
                        description="点击开始采样，分析数据库中的真实数据"
                        className="py-8"
                    />
                )}
            </div>
        </div>
    );
}
