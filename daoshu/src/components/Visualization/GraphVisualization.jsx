import { useState, useEffect, useRef } from 'react';
import { Button, Input, Toast, Spin } from '@douyinfe/semi-ui';
import { IconClose, IconSearch, IconRefresh } from '@douyinfe/semi-icons';

/**
 * Neo4j知识图谱可视化 - 完整布局版本
 * 顶部:统计栏 | 中间:Neovis图谱 | 底部:道术AI洞察
 */
export default function GraphVisualization({ insights, ontology, sampledData, onClose }) {
    const vizRef = useRef(null);
    const [viz, setViz] = useState(null);
    const [cypherQuery, setCypherQuery] = useState('MATCH (n) RETURN n LIMIT 50');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [nodeCount, setNodeCount] = useState(0);
    const [edgeCount, setEdgeCount] = useState(0);
    const [neovisLoaded, setNeovisLoaded] = useState(false);

    // 数据验证
    if (!insights || !ontology) {
        return (
            <div className="fixed inset-0 bg-slate-950 flex items-center justify-center z-50">
                <div className="text-center">
                    <div className="text-6xl mb-4">⚠️</div>
                    <h2 className="text-2xl font-bold text-white mb-4">数据未准备就绪</h2>
                    <p className="text-slate-400 mb-6">请先完成数据分析和本体构建</p>
                    <Button onClick={onClose}>返回</Button>
                </div>
            </div>
        );
    }

    // 计算统计数据
    const stats = calculateStats(ontology, insights, sampledData);
    const aiInsights = extractAIInsights(insights);

    // 加载neovis.js CDN
    useEffect(() => {
        if (typeof window.NeoVis !== 'undefined') {
            setNeovisLoaded(true);
            return;
        }

        console.log('📦 加载Neovis.js CDN...');
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/neovis.js@2.1.0/dist/neovis.js';
        script.async = true;
        script.onload = () => {
            console.log('✅ Neovis.js CDN加载成功');
            setNeovisLoaded(true);
        };
        script.onerror = () => {
            console.error('❌ Neovis.js CDN加载失败');
            setError('Neovis.js库加载失败,请检查网络连接');
            setLoading(false);
        };
        document.head.appendChild(script);

        return () => {
            // 不移除script标签,保持加载状态
        };
    }, []);

    // 初始化Neovis
    useEffect(() => {
        if (!vizRef.current || !neovisLoaded || !window.NeoVis) return;

        const initNeovis = () => {
            try {
                setLoading(true);
                setError(null);

                console.log('📊 初始化Neovis...');

                const config = {
                    containerId: vizRef.current.id,
                    neo4j: {
                        serverUrl: "bolt://localhost:7687",
                        serverUser: "neo4j",
                        serverPassword: "daoshu_password_2024"
                    },
                    labels: {
                        "Entity": {
                            "caption": "name",
                            "size": "pagerank",
                            "community": "community"
                        },
                        "Table": {
                            "caption": "name",
                            "size": 30,
                            "community": "database"
                        },
                        "Column": {
                            "caption": "name",
                            "size": 20,
                            "community": "data_type"
                        }
                    },
                    relationships: {
                        "HAS_COLUMN": {
                            "caption": true,
                            "thickness": 2
                        },
                        "REFERENCES": {
                            "caption": true,
                            "thickness": 2
                        },
                        "RELATES_TO": {
                            "caption": true,
                            "thickness": 2
                        }
                    },
                    initial_cypher: cypherQuery,
                    visConfig: {
                        nodes: {
                            shape: 'dot',
                            font: {
                                size: 18,
                                color: '#ffffff',
                                face: 'Arial, sans-serif',
                                background: 'rgba(15,23,42,0.95)',
                                strokeWidth: 3,
                                strokeColor: '#000000'
                            },
                            borderWidth: 3,
                            borderWidthSelected: 4,
                            color: {
                                border: '#2563eb',
                                background: '#3b82f6',
                                highlight: {
                                    border: '#1d4ed8',
                                    background: '#60a5fa'
                                }
                            }
                        },
                        edges: {
                            arrows: {
                                to: {
                                    enabled: true,
                                    scaleFactor: 0.8
                                }
                            },
                            color: {
                                color: '#64748b',
                                highlight: '#3b82f6',
                                hover: '#60a5fa'
                            },
                            width: 2,
                            smooth: {
                                type: 'continuous'
                            },
                            font: {
                                size: 14,
                                color: '#e2e8f0',
                                background: 'rgba(15,23,42,0.95)',
                                align: 'top',
                                strokeWidth: 0
                            }
                        },
                        physics: {
                            enabled: true,
                            barnesHut: {
                                gravitationalConstant: -8000,
                                centralGravity: 0.3,
                                springLength: 120,
                                springConstant: 0.04
                            },
                            stabilization: {
                                iterations: 150
                            }
                        },
                        interaction: {
                            hover: true,
                            tooltipDelay: 100,
                            hideEdgesOnDrag: true
                        }
                    },
                    initialCypher: cypherQuery
                };

                console.log('创建NeoVis实例...');
                console.log('window.NeoVis:', window.NeoVis);

                // 尝试不同的构造方式
                let neoViz;
                if (typeof window.NeoVis === 'function') {
                    neoViz = new window.NeoVis(config);
                } else if (window.NeoVis?.default) {
                    neoViz = new window.NeoVis.default(config);
                } else if (window.NeoVis?.NeoVis) {
                    neoViz = new window.NeoVis.NeoVis(config);
                } else {
                    throw new Error('无法找到NeoVis构造函数');
                }

                neoViz.registerOnEvent('completed', () => {
                    console.log('✅ 渲染完成');
                    setLoading(false);
                    try {
                        const network = neoViz._network;
                        if (network?.body?.data) {
                            const nodesDataSet = network.body.data.nodes;
                            const edgesDataSet = network.body.data.edges;

                            // 获取实际节点和边数组
                            const allNodes = nodesDataSet.get();
                            const allEdges = edgesDataSet.get();

                            setNodeCount(allNodes.length);
                            setEdgeCount(allEdges.length);

                            console.log('📊 图谱统计:');
                            console.log('  - 节点总数:', allNodes.length);
                            console.log('  - 边总数:', allEdges.length);

                            // 调试:打印第一个节点的完整信息
                            if (allNodes.length > 0) {
                                const firstNode = allNodes[0];
                                console.log('\n📊 第一个节点详细信息:');
                                console.log('  - id:', firstNode.id);
                                console.log('  - label:', firstNode.label);
                                console.log('  - title:', firstNode.title);
                                console.log('  - group:', firstNode.group);
                                console.log('  - color:', firstNode.color);
                                console.log('\n📊 第一个节点完整JSON:');
                                console.log(JSON.stringify(firstNode, null, 2));

                                if (firstNode.raw) {
                                    console.log('\n📊 Neo4j原始数据:');
                                    console.log('  - labels:', firstNode.raw.labels);
                                    console.log('  - properties:', firstNode.raw.properties);
                                }
                            }

                            // 打印第一条边
                            if (allEdges.length > 0) {
                                const firstEdge = allEdges[0];
                                console.log('\n📊 第一条边信息:');
                                console.log('  - id:', firstEdge.id);
                                console.log('  - label:', firstEdge.label);
                                console.log('  - from:', firstEdge.from);
                                console.log('  - to:', firstEdge.to);
                            }
                        }
                    } catch (err) {
                        console.error('❌ 获取节点数失败:', err);
                        console.error('错误堆栈:', err.stack);
                    }
                });

                neoViz.registerOnEvent('error', (e) => {
                    console.error('❌ Neovis错误:', e);
                    setError(e.error_msg || '连接Neo4j失败');
                    setLoading(false);
                });

                neoViz.render();
                setViz(neoViz);

            } catch (err) {
                console.error('❌ 初始化失败:', err);
                setError(`初始化失败: ${err.message}`);
                setLoading(false);
            }
        };

        initNeovis();
    }, [neovisLoaded, cypherQuery]);

    const handleQuery = () => {
        if (!viz || !cypherQuery) {
            Toast.warning('请输入Cypher查询');
            return;
        }
        try {
            setLoading(true);
            viz.updateWithCypher(cypherQuery);
        } catch (err) {
            Toast.error(`查询失败: ${err.message}`);
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-slate-950 z-50 flex flex-col">
            {/* 顶部标题栏 */}
            <div className="bg-slate-900 border-b border-slate-700 px-6 py-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <span className="text-2xl">📊</span>
                        <div>
                            <h2 className="text-lg font-bold text-white">知识图谱分析</h2>
                            <p className="text-xs text-slate-400">Neo4j实时可视化 + AI深度洞察</p>
                        </div>
                    </div>
                    <Button icon={<IconClose />} theme="borderless"
                        className="text-slate-400 hover:text-white" onClick={onClose} />
                </div>
            </div>

            {/* 统计栏 */}
            <div className="bg-slate-900 border-b border-slate-700 px-6 py-4">
                <div className="grid grid-cols-4 gap-4">
                    <StatCard icon="🔷" label="实体统计" value={stats.totalEntities}
                        subtitle={`核心: ${stats.coreEntities}`} color="blue" />
                    <StatCard icon="🔗" label="关系统计" value={stats.totalRelationships}
                        subtitle={`${stats.relationshipTypes} 种`} color="purple" />
                    <StatCard icon="📊" label="数据采样" value={`${stats.totalTables} 表`}
                        subtitle={`${stats.totalColumns} 列`} color="green" />
                    <StatCard icon="✓" label="数据质量" value={`${stats.dataQuality}%`}
                        subtitle={stats.dataSource} color="cyan" />
                </div>
            </div>

            {/* Cypher查询栏 */}
            <div className="bg-slate-900 border-b border-slate-700 px-6 py-3">
                <div className="flex gap-2">
                    <Input prefix={<IconSearch />}
                        placeholder="Cypher: MATCH (n) RETURN n LIMIT 100"
                        value={cypherQuery} onChange={setCypherQuery}
                        onEnterPress={handleQuery} className="flex-1" size="small" />
                    <Button theme="solid" className="bg-blue-600"
                        onClick={handleQuery} loading={loading} size="small">执行</Button>
                    <Button icon={<IconRefresh />} theme="borderless"
                        onClick={() => viz?.reload()} size="small">刷新</Button>
                </div>
                <div className="flex gap-2 mt-2 text-xs">
                    <span className="text-slate-500">快捷:</span>
                    {[
                        { label: '全部节点', query: 'MATCH (n) RETURN n LIMIT 100' },
                        { label: '全部关系', query: 'MATCH (n)-[r]->(m) RETURN n,r,m LIMIT 50' }
                    ].map((item, idx) => (
                        <Button key={idx} size="small" theme="borderless"
                            className="text-slate-400 hover:text-white"
                            onClick={() => { setCypherQuery(item.query); }}
                        >{item.label}</Button>
                    ))}
                    <div className="flex-1"></div>
                    <span className="text-slate-500">
                        <span className="text-blue-400">{nodeCount}</span> 节点 •
                        <span className="text-purple-400">{edgeCount}</span> 关系
                    </span>
                </div>
            </div>

            {/* 中间:Neovis图谱 */}
            <div className="flex-1 relative bg-slate-900" style={{ minHeight: '300px' }}>
                {error ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center max-w-lg">
                            <div className="text-6xl mb-4">⚠️</div>
                            <h3 className="text-xl font-bold text-red-400 mb-2">连接失败</h3>
                            <p className="text-slate-400 mb-4">{error}</p>
                            <div className="text-sm text-slate-500 bg-slate-800/50 rounded p-4">
                                <p className="font-bold mb-2">请检查:</p>
                                <ul className="text-left space-y-1">
                                    <li>✓ Neo4j服务: start-neo4j.bat</li>
                                    <li>✓ 访问 http://localhost:7474</li>
                                    <li>✓ 密码: daoshu_password_2024</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        <div id="neo4j-viz" ref={vizRef} className="w-full h-full"
                            style={{ background: '#1e293b' }} />
                        {loading && (
                            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">
                                <div className="text-center">
                                    <Spin size="large" />
                                    <p className="text-slate-300 mt-4">
                                        {neovisLoaded ? '正在从Neo4j加载图谱...' : '正在加载Neovis.js...'}
                                    </p>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* 底部:道术AI洞察 */}
            <div className="h-56 bg-slate-900 border-t border-slate-700 overflow-y-auto">
                <div className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                        <span className="text-lg">🧠</span>
                        <h3 className="text-sm font-bold text-white">道术AI洞察</h3>
                        <span className="text-xs text-slate-500">
                            ({aiInsights.anomalies?.length || 0} 异常, {aiInsights.trends?.length || 0} 趋势, {aiInsights.actions?.length || 0} 建议)
                        </span>
                    </div>

                    {(!aiInsights.anomalies?.length && !aiInsights.trends?.length && !aiInsights.actions?.length) ? (
                        <div className="text-center py-8 text-slate-500">
                            <div className="text-4xl mb-2">💡</div>
                            <p>暂无AI洞察数据</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-3 gap-4">
                            {aiInsights.anomalies?.length > 0 && (
                                <div className="bg-gradient-to-br from-orange-500/10 to-red-500/10 border-l-4 border-orange-400 rounded-lg p-4 shadow-lg">
                                    <div className="flex items-center gap-2 mb-3">
                                        <span className="text-xl">💡</span>
                                        <div className="text-sm font-bold text-orange-300">
                                            异常发现
                                            <span className="ml-2 px-2 py-0.5 bg-orange-500/20 rounded-full text-xs">
                                                {aiInsights.anomalies.length}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="space-y-2 max-h-32 overflow-y-auto pr-2 custom-scrollbar">
                                        {aiInsights.anomalies.map((item, idx) => (
                                            <div key={idx} className="bg-slate-800/50 rounded px-3 py-2 border-l-2 border-orange-400/50">
                                                <div className="text-xs text-orange-100 leading-relaxed">
                                                    {formatInsightText(item)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {aiInsights.trends?.length > 0 && (
                                <div className="bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border-l-4 border-blue-400 rounded-lg p-4 shadow-lg">
                                    <div className="flex items-center gap-2 mb-3">
                                        <span className="text-xl">📈</span>
                                        <div className="text-sm font-bold text-blue-300">
                                            趋势预测
                                            <span className="ml-2 px-2 py-0.5 bg-blue-500/20 rounded-full text-xs">
                                                {aiInsights.trends.length}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="space-y-2 max-h-32 overflow-y-auto pr-2 custom-scrollbar">
                                        {aiInsights.trends.map((item, idx) => (
                                            <div key={idx} className="bg-slate-800/50 rounded px-3 py-2 border-l-2 border-blue-400/50">
                                                <div className="text-xs text-blue-100 leading-relaxed">
                                                    {formatInsightText(item)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {aiInsights.actions?.length > 0 && (
                                <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 border-l-4 border-green-400 rounded-lg p-4 shadow-lg">
                                    <div className="flex items-center gap-2 mb-3">
                                        <span className="text-xl">🚀</span>
                                        <div className="text-sm font-bold text-green-300">
                                            行动建议
                                            <span className="ml-2 px-2 py-0.5 bg-green-500/20 rounded-full text-xs">
                                                {aiInsights.actions.length}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="space-y-2 max-h-32 overflow-y-auto pr-2 custom-scrollbar">
                                        {aiInsights.actions.map((item, idx) => (
                                            <div key={idx} className="bg-slate-800/50 rounded px-3 py-2 border-l-2 border-green-400/50">
                                                <div className="text-xs text-green-100 leading-relaxed">
                                                    {formatInsightText(item)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function StatCard({ icon, label, value, subtitle, color }) {
    const colors = {
        blue: 'bg-blue-500/10 border-blue-500/30',
        purple: 'bg-purple-500/10 border-purple-500/30',
        green: 'bg-green-500/10 border-green-500/30',
        cyan: 'bg-cyan-500/10 border-cyan-500/30'
    };
    return (
        <div className={`${colors[color]} border rounded-lg p-3`}>
            <div className="flex items-center gap-2">
                <span className="text-2xl">{icon}</span>
                <div className="flex-1">
                    <div className="text-xs text-slate-400">{label}</div>
                    <div className="text-xl font-bold text-white">{value}</div>
                    {subtitle && <div className="text-xs text-slate-500">{subtitle}</div>}
                </div>
            </div>
        </div>
    );
}

function calculateStats(ontology, insights, sampledData) {
    const entities = ontology.entities || [];
    const relationships = ontology.links || [];
    const stats = {
        totalEntities: ontology.summary?.totalEntities || entities.length,
        coreEntities: ontology.summary?.coreEntities || entities.filter(e => e.importance > 70).length,
        totalRelationships: ontology.summary?.totalRelationships || relationships.length,
        relationshipTypes: ontology.relationshipTypes ? Object.keys(ontology.relationshipTypes).length :
            new Set(relationships.map(r => r.type)).size,
        dataQuality: ontology.dataQuality?.overall || ontology.summary?.dataQuality || 0,
        dataSource: ontology.summary?.dataSource || 'Neo4j',
        totalTables: sampledData ? Object.keys(sampledData).length : 0,
        totalColumns: 0
    };
    if (sampledData) {
        Object.values(sampledData).forEach(tableData => {
            if (tableData?.statistics) {
                stats.totalColumns += Object.keys(tableData.statistics).length;
            }
        });
    }
    return stats;
}

function extractAIInsights(insights) {
    const layers = insights?.finalInsights?.layers;
    return {
        anomalies: layers?.descriptive?.anomalies || [],
        trends: layers?.predictive?.trends || [],
        actions: layers?.prescriptive?.immediate_actions || []
    };
}

function formatInsightText(item) {
    // 提取有意义的文本
    if (typeof item === 'string') return item;
    if (item.description) return item.description;
    if (item.message) return item.message;
    if (item.trend) return item.trend;
    if (item.action) return item.action;
    if (item.finding) return item.finding;

    // 如果是对象,尝试提取关键信息
    if (typeof item === 'object') {
        const text = Object.entries(item)
            .filter(([key]) => !key.startsWith('_'))
            .map(([key, value]) => {
                if (typeof value === 'string') return value;
                if (typeof value === 'number') return `${key}: ${value}`;
                return null;
            })
            .filter(Boolean)
            .join(' | ');
        return text || JSON.stringify(item);
    }

    return JSON.stringify(item);
}
