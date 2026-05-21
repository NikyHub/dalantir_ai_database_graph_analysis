import { useState, useEffect, useRef } from 'react';
import { Button, Input, Select, Slider, Tag, Tooltip, Card } from '@douyinfe/semi-ui';
import { IconClose, IconSearch, IconFilter, IconRefresh, IconExpand } from '@douyinfe/semi-icons';
import * as d3 from 'd3';

/**
 * 知识图谱可视化组件 - 全新设计
 * 参考现代化数据分析平台风格
 */
export default function KnowledgeGraphVisualization({ insights, ontology, sampledData, onClose }) {
    const svgRef = useRef(null);
    const containerRef = useRef(null);
    
    // 状态管理
    const [selectedNode, setSelectedNode] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [linkDistance, setLinkDistance] = useState(150);
    const [chargeStrength, setChargeStrength] = useState(-300);
    const [showLabels, setShowLabels] = useState(true);
    const [highlightedNodes, setHighlightedNodes] = useState(new Set());

    // 数据验证
    if (!insights || !ontology) {
        return (
            <div className="fixed inset-0 bg-slate-950 flex items-center justify-center z-50">
                <div className="text-center">
                    <div className="text-6xl mb-4">⚠️</div>
                    <h2 className="text-2xl font-bold text-white mb-4">数据未准备就绪</h2>
                    <Button onClick={onClose}>返回</Button>
                </div>
            </div>
        );
    }

    // 准备图数据
    const graphData = prepareGraphData(ontology, filterType, searchTerm);
    const stats = calculateStats(ontology, insights);

    useEffect(() => {
        if (svgRef.current && graphData.nodes.length > 0) {
            renderGraph(
                svgRef.current,
                graphData,
                {
                    linkDistance,
                    chargeStrength,
                    showLabels,
                    onNodeClick: setSelectedNode,
                    highlightedNodes
                }
            );
        }
    }, [graphData, linkDistance, chargeStrength, showLabels, highlightedNodes]);

    return (
        <div ref={containerRef} className="fixed inset-0 bg-slate-950 z-50 flex flex-col">
            {/* 顶部工具栏 */}
            <TopBar stats={stats} onClose={onClose} />

            {/* 主内容区 */}
            <div className="flex-1 flex overflow-hidden">
                {/* 左侧控制面板 */}
                <LeftPanel
                    searchTerm={searchTerm}
                    setSearchTerm={setSearchTerm}
                    filterType={filterType}
                    setFilterType={setFilterType}
                    linkDistance={linkDistance}
                    setLinkDistance={setLinkDistance}
                    chargeStrength={chargeStrength}
                    setChargeStrength={setChargeStrength}
                    showLabels={showLabels}
                    setShowLabels={setShowLabels}
                    graphData={graphData}
                    setHighlightedNodes={setHighlightedNodes}
                />

                {/* 中心图谱区域 */}
                <div className="flex-1 relative">
                    <svg
                        ref={svgRef}
                        className="w-full h-full"
                        style={{ background: 'radial-gradient(circle at center, #1e293b 0%, #0f172a 100%)' }}
                    />
                    
                    {/* 图例 */}
                    <GraphLegend />
                </div>

                {/* 右侧详情面板 */}
                {selectedNode && (
                    <RightPanel
                        node={selectedNode}
                        onClose={() => setSelectedNode(null)}
                        insights={insights}
                    />
                )}
            </div>

            {/* 底部洞察卡片 */}
            <BottomInsights insights={insights} />
        </div>
    );
}

/**
 * 顶部工具栏 - 显示关键指标
 */
function TopBar({ stats, onClose }) {
    return (
        <div className="h-20 bg-slate-900/50 backdrop-blur-sm border-b border-slate-700/50 flex items-center justify-between px-6">
            <div className="flex items-center gap-6">
                <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                    <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                        知识图谱分析
                    </h1>
                </div>

                {/* 关键指标 */}
                <div className="flex gap-6">
                    <StatCard label="实体" value={stats.nodes} color="blue" />
                    <StatCard label="关系" value={stats.edges} color="purple" />
                    <StatCard label="数据质量" value={`${stats.quality}%`} color="green" />
                    <StatCard label="核心节点" value={stats.coreNodes} color="orange" />
                </div>
            </div>

            <Button
                icon={<IconClose />}
                theme="borderless"
                size="large"
                className="text-slate-400 hover:text-white"
                onClick={onClose}
            />
        </div>
    );
}

/**
 * 统计卡片
 */
function StatCard({ label, value, color }) {
    const colors = {
        blue: 'from-blue-500 to-blue-600',
        purple: 'from-purple-500 to-purple-600',
        green: 'from-green-500 to-green-600',
        orange: 'from-orange-500 to-orange-600'
    };

    return (
        <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${colors[color]} flex items-center justify-center`}>
                <span className="text-2xl font-bold text-white">{value}</span>
            </div>
            <div>
                <div className="text-xs text-slate-400">{label}</div>
                <div className="text-sm text-slate-300 font-medium">实时统计</div>
            </div>
        </div>
    );
}

/**
 * 左侧控制面板
 */
function LeftPanel({
    searchTerm,
    setSearchTerm,
    filterType,
    setFilterType,
    linkDistance,
    setLinkDistance,
    chargeStrength,
    setChargeStrength,
    showLabels,
    setShowLabels,
    graphData,
    setHighlightedNodes
}) {
    return (
        <div className="w-80 bg-slate-900/50 backdrop-blur-sm border-r border-slate-700/50 overflow-y-auto">
            <div className="p-6 space-y-6">
                {/* 搜索 */}
                <div>
                    <label className="text-sm font-medium text-slate-300 mb-2 block">🔍 搜索节点</label>
                    <Input
                        prefix={<IconSearch />}
                        placeholder="输入节点名称..."
                        value={searchTerm}
                        onChange={setSearchTerm}
                        className="bg-slate-800 border-slate-600"
                    />
                </div>

                {/* 筛选 */}
                <div>
                    <label className="text-sm font-medium text-slate-300 mb-2 block">🎯 节点类型</label>
                    <Select
                        value={filterType}
                        onChange={setFilterType}
                        className="w-full"
                        style={{ width: '100%' }}
                    >
                        <Select.Option value="all">全部类型</Select.Option>
                        <Select.Option value="table">数据表</Select.Option>
                        <Select.Option value="entity">实体</Select.Option>
                        <Select.Option value="core">核心节点</Select.Option>
                    </Select>
                </div>

                {/* 图形控制 */}
                <div className="space-y-4">
                    <div className="text-sm font-medium text-slate-300">⚙️ 图形控制</div>
                    
                    <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-2">
                            <span>连线距离</span>
                            <span>{linkDistance}px</span>
                        </div>
                        <Slider
                            value={linkDistance}
                            onChange={setLinkDistance}
                            min={50}
                            max={300}
                            className="w-full"
                        />
                    </div>

                    <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-2">
                            <span>节点排斥力</span>
                            <span>{Math.abs(chargeStrength)}</span>
                        </div>
                        <Slider
                            value={Math.abs(chargeStrength)}
                            onChange={(v) => setChargeStrength(-v)}
                            min={100}
                            max={500}
                            className="w-full"
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-400">显示标签</span>
                        <Button
                            size="small"
                            theme={showLabels ? 'solid' : 'borderless'}
                            onClick={() => setShowLabels(!showLabels)}
                        >
                            {showLabels ? '开启' : '关闭'}
                        </Button>
                    </div>
                </div>

                {/* 节点列表 */}
                <div>
                    <div className="text-sm font-medium text-slate-300 mb-3">📋 节点列表</div>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                        {graphData.nodes.map(node => (
                            <div
                                key={node.id}
                                className="p-3 bg-slate-800/50 rounded-lg hover:bg-slate-700/50 cursor-pointer transition-all"
                                onClick={() => setHighlightedNodes(new Set([node.id]))}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-slate-200 font-medium">{node.name}</span>
                                    <Tag size="small" color={node.importance === 'high' ? 'blue' : 'purple'}>
                                        {node.type}
                                    </Tag>
                                </div>
                                <div className="text-xs text-slate-400 mt-1">
                                    连接: {node.incomingLinks + node.outgoingLinks}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

/**
 * 右侧详情面板
 */
function RightPanel({ node, onClose, insights }) {
    return (
        <div className="w-96 bg-slate-900/50 backdrop-blur-sm border-l border-slate-700/50 overflow-y-auto">
            <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-white">节点详情</h3>
                    <Button
                        icon={<IconClose />}
                        theme="borderless"
                        size="small"
                        onClick={onClose}
                    />
                </div>

                <div className="space-y-4">
                    {/* 节点信息 */}
                    <Card className="bg-slate-800/50 border-slate-700">
                        <div className="space-y-3">
                            <div>
                                <div className="text-xs text-slate-400 mb-1">节点名称</div>
                                <div className="text-lg font-bold text-white">{node.name}</div>
                            </div>
                            <div>
                                <div className="text-xs text-slate-400 mb-1">节点类型</div>
                                <Tag color="blue">{node.type}</Tag>
                            </div>
                            <div>
                                <div className="text-xs text-slate-400 mb-1">重要性</div>
                                <div className="flex items-center gap-2">
                                    <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                                            style={{ width: `${node.importance === 'high' ? 80 : 50}%` }}
                                        />
                                    </div>
                                    <span className="text-sm text-slate-300">
                                        {node.importance === 'high' ? '高' : '中'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </Card>

                    {/* 连接统计 */}
                    <Card className="bg-slate-800/50 border-slate-700">
                        <div className="text-sm font-medium text-slate-300 mb-3">连接统计</div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <div className="text-2xl font-bold text-blue-400">{node.incomingLinks}</div>
                                <div className="text-xs text-slate-400">入链</div>
                            </div>
                            <div>
                                <div className="text-2xl font-bold text-purple-400">{node.outgoingLinks}</div>
                                <div className="text-xs text-slate-400">出链</div>
                            </div>
                        </div>
                    </Card>

                    {/* 属性列表 */}
                    {node.attributes && node.attributes.length > 0 && (
                        <Card className="bg-slate-800/50 border-slate-700">
                            <div className="text-sm font-medium text-slate-300 mb-3">属性列表</div>
                            <div className="space-y-2">
                                {node.attributes.map((attr, idx) => (
                                    <div key={idx} className="flex items-center gap-2">
                                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                                        <span className="text-sm text-slate-300">{attr}</span>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    );
}

/**
 * 图例
 */
function GraphLegend() {
    return (
        <div className="absolute bottom-6 left-6 bg-slate-900/80 backdrop-blur-sm border border-slate-700 rounded-lg p-4">
            <div className="text-sm font-medium text-slate-300 mb-3">图例</div>
            <div className="space-y-2">
                <div className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full bg-gradient-to-br from-blue-400 to-blue-600"></div>
                    <span className="text-xs text-slate-400">高重要性节点</span>
                </div>
                <div className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full bg-gradient-to-br from-purple-400 to-purple-600"></div>
                    <span className="text-xs text-slate-400">普通节点</span>
                </div>
                <div className="flex items-center gap-3">
                    <div className="w-8 h-0.5 bg-slate-500"></div>
                    <span className="text-xs text-slate-400">关系连线</span>
                </div>
            </div>
        </div>
    );
}

/**
 * 底部洞察卡片
 */
function BottomInsights({ insights }) {
    const layers = insights?.finalInsights?.layers;
    const actions = layers?.prescriptive?.immediate_actions?.slice(0, 3) || [];

    if (actions.length === 0) return null;

    return (
        <div className="h-32 bg-slate-900/50 backdrop-blur-sm border-t border-slate-700/50 overflow-x-auto">
            <div className="flex gap-4 p-4 h-full">
                {actions.map((action, idx) => (
                    <div
                        key={idx}
                        className="min-w-[300px] bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-lg p-4 hover:border-blue-500 transition-all cursor-pointer"
                    >
                        <div className="flex items-start justify-between mb-2">
                            <span className="text-sm font-bold text-white">{action.action}</span>
                            <Tag size="small" color={action.priority === 'critical' ? 'red' : 'orange'}>
                                {action.priority}
                            </Tag>
                        </div>
                        <p className="text-xs text-slate-400 line-clamp-2">{action.reason}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

/**
 * 准备图数据
 */
function prepareGraphData(ontology, filterType, searchTerm) {
    let nodes = ontology.entities || ontology.coreEntities || [];
    let links = ontology.links || [];

    // 筛选节点
    if (filterType !== 'all') {
        nodes = nodes.filter(node => {
            if (filterType === 'core') return node.importance === 'high';
            if (filterType === 'table') return node.type === 'table';
            if (filterType === 'entity') return node.type === 'entity';
            return true;
        });
    }

    // 搜索过滤
    if (searchTerm) {
        nodes = nodes.filter(node =>
            node.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            node.name?.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }

    // 转换节点格式
    const formattedNodes = nodes.map(node => ({
        id: node.id,
        name: node.displayName || node.name,
        type: node.type || 'entity',
        importance: node.importance >= 80 ? 'high' : 'medium',
        incomingLinks: node.incomingLinks || 0,
        outgoingLinks: node.outgoingLinks || 0,
        attributes: node.attributes || []
    }));

    // 过滤有效的连线
    const nodeIds = new Set(formattedNodes.map(n => n.id));
    const formattedLinks = links
        .filter(link => link && link.source && link.target)
        .filter(link => {
            const sourceId = typeof link.source === 'object' ? link.source.id : link.source;
            const targetId = typeof link.target === 'object' ? link.target.id : link.target;
            return nodeIds.has(sourceId) && nodeIds.has(targetId);
        })
        .map(link => ({
            source: typeof link.source === 'object' ? link.source.id : link.source,
            target: typeof link.target === 'object' ? link.target.id : link.target,
            type: link.type || 'related_to'
        }));

    return { nodes: formattedNodes, links: formattedLinks };
}

/**
 * 计算统计数据
 */
function calculateStats(ontology, insights) {
    const nodes = ontology.entities || ontology.coreEntities || [];
    const edges = ontology.links || [];
    const quality = ontology.dataQuality?.overall || 85;
    const coreNodes = nodes.filter(n => n.importance >= 80).length;

    return {
        nodes: nodes.length,
        edges: edges.length,
        quality,
        coreNodes
    };
}

/**
 * 渲染图谱
 */
function renderGraph(svg, graphData, options) {
    const {
        linkDistance,
        chargeStrength,
        showLabels,
        onNodeClick,
        highlightedNodes
    } = options;

    // 清空SVG
    d3.select(svg).selectAll('*').remove();

    const width = svg.clientWidth;
    const height = svg.clientHeight;

    const g = d3.select(svg)
        .append('g')
        .attr('class', 'graph-container');

    // 添加缩放
    const zoom = d3.zoom()
        .scaleExtent([0.1, 4])
        .on('zoom', (event) => {
            g.attr('transform', event.transform);
        });

    d3.select(svg).call(zoom);

    // 创建力导向图
    const simulation = d3.forceSimulation(graphData.nodes)
        .force('link', d3.forceLink(graphData.links).id(d => d.id).distance(linkDistance))
        .force('charge', d3.forceManyBody().strength(chargeStrength))
        .force('center', d3.forceCenter(width / 2, height / 2))
        .force('collision', d3.forceCollide().radius(40));

    // 绘制连线
    const link = g.append('g')
        .selectAll('line')
        .data(graphData.links)
        .enter()
        .append('line')
        .attr('stroke', '#475569')
        .attr('stroke-width', 2)
        .attr('stroke-opacity', 0.6);

    // 绘制节点
    const node = g.append('g')
        .selectAll('g')
        .data(graphData.nodes)
        .enter()
        .append('g')
        .attr('class', 'node')
        .call(d3.drag()
            .on('start', dragstarted)
            .on('drag', dragged)
            .on('end', dragended))
        .on('click', (event, d) => {
            event.stopPropagation();
            onNodeClick(d);
        });

    // 节点圆圈
    node.append('circle')
        .attr('r', d => d.importance === 'high' ? 30 : 20)
        .attr('fill', d => {
            if (highlightedNodes.has(d.id)) return 'url(#highlight-gradient)';
            return d.importance === 'high' ? 'url(#high-gradient)' : 'url(#medium-gradient)';
        })
        .attr('stroke', '#1e293b')
        .attr('stroke-width', 3);

    // 节点标签
    if (showLabels) {
        node.append('text')
            .text(d => d.name)
            .attr('text-anchor', 'middle')
            .attr('dy', d => d.importance === 'high' ? 45 : 35)
            .attr('fill', '#e2e8f0')
            .attr('font-size', '12px')
            .attr('font-weight', 'bold');
    }

    // 添加渐变定义
    const defs = d3.select(svg).append('defs');
    
    const highGradient = defs.append('radialGradient').attr('id', 'high-gradient');
    highGradient.append('stop').attr('offset', '0%').attr('stop-color', '#60a5fa');
    highGradient.append('stop').attr('offset', '100%').attr('stop-color', '#3b82f6');

    const mediumGradient = defs.append('radialGradient').attr('id', 'medium-gradient');
    mediumGradient.append('stop').attr('offset', '0%').attr('stop-color', '#a78bfa');
    mediumGradient.append('stop').attr('offset', '100%').attr('stop-color', '#8b5cf6');

    const highlightGradient = defs.append('radialGradient').attr('id', 'highlight-gradient');
    highlightGradient.append('stop').attr('offset', '0%').attr('stop-color', '#fbbf24');
    highlightGradient.append('stop').attr('offset', '100%').attr('stop-color', '#f59e0b');

    // 更新位置
    simulation.on('tick', () => {
        link
            .attr('x1', d => d.source.x)
            .attr('y1', d => d.source.y)
            .attr('x2', d => d.target.x)
            .attr('y2', d => d.target.y);

        node.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    function dragstarted(event, d) {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
    }

    function dragged(event, d) {
        d.fx = event.x;
        d.fy = event.y;
    }

    function dragended(event, d) {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
    }
}
