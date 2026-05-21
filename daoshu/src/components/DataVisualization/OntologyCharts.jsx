import { useState, useEffect, useMemo, useCallback, memo, useRef } from 'react';
import { Spin, Card, Empty } from '@douyinfe/semi-ui';
import axios from 'axios';
import { BASE_URL } from '../../api/client';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

// 数据缓存 - 全局缓存，跨组件共享
const statsCache = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5分钟缓存

// 优化：使用React.lazy懒加载图表组件
const NodeRoleChart = memo(({ data, colors, pieColors }) => {
  const chartRef = useRef(null);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    if (chartRef.current) {
      observer.observe(chartRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={chartRef}>
      <Card className="glass-panel">
      <h3 className="text-lg font-semibold text-slate-200 mb-4">
        <i className="fa-solid fa-network-wired mr-2"></i>
        节点角色分布
      </h3>
      {isInView ? (
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="role"
              cx="50%"
              cy="50%"
              outerRadius={100}
              label={({ role, count }) => `${role}: ${count}`}
              animationDuration={0}
              isAnimationActive={false}
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={colors[entry.role] || pieColors[index % pieColors.length]}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#1e293b',
                border: '1px solid #475569',
                borderRadius: '8px'
              }}
            />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-[300px] flex items-center justify-center">
          <Spin />
        </div>
      )}
      </Card>
    </div>
  );
});

const ImportanceChart = memo(({ data }) => {
  const chartRef = useRef(null);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    if (chartRef.current) {
      observer.observe(chartRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={chartRef}>
      <Card className="glass-panel">
      <h3 className="text-lg font-semibold text-slate-200 mb-4">
        <i className="fa-solid fa-chart-bar mr-2"></i>
        重要性分布
      </h3>
      {isInView ? (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey="name" stroke="#9CA3AF" />
            <YAxis stroke="#9CA3AF" />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1e293b',
                border: '1px solid #475569',
                borderRadius: '8px'
              }}
            />
            <Bar dataKey="value" fill="#8B5CF6" isAnimationActive={false} animationDuration={0}>
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-[300px] flex items-center justify-center">
          <Spin />
        </div>
      )}
      </Card>
    </div>
  );
});

const RelationshipTypeChart = memo(({ data }) => {
  const chartRef = useRef(null);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    if (chartRef.current) {
      observer.observe(chartRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={chartRef}>
      <Card className="glass-panel">
      <h3 className="text-lg font-semibold text-slate-200 mb-4">
        <i className="fa-solid fa-link mr-2"></i>
        关系类型分布
      </h3>
      {isInView ? (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis
              dataKey="type"
              stroke="#9CA3AF"
              angle={-45}
              textAnchor="end"
              height={100}
            />
            <YAxis stroke="#9CA3AF" />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1e293b',
                border: '1px solid #475569',
                borderRadius: '8px'
              }}
            />
            <Bar dataKey="count" fill="#8B5CF6" isAnimationActive={false} animationDuration={0} />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-[300px] flex items-center justify-center">
          <Spin />
        </div>
      )}
      </Card>
    </div>
  );
});

const TopNodesChart = memo(({ data }) => {
  const chartRef = useRef(null);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    if (chartRef.current) {
      observer.observe(chartRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={chartRef}>
      <Card className="glass-panel">
      <h3 className="text-lg font-semibold text-slate-200 mb-4">
        <i className="fa-solid fa-star mr-2"></i>
        Top 10 连接节点
      </h3>
      {isInView ? (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data} layout="horizontal">
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis type="number" stroke="#9CA3AF" />
            <YAxis
              type="category"
              dataKey="id"
              stroke="#9CA3AF"
              width={100}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1e293b',
                border: '1px solid #475569',
                borderRadius: '8px'
              }}
            />
            <Legend />
            <Bar dataKey="inDegree" stackId="a" fill="#10B981" name="入度" isAnimationActive={false} animationDuration={0} />
            <Bar dataKey="outDegree" stackId="a" fill="#3B82F6" name="出度" isAnimationActive={false} animationDuration={0} />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-[300px] flex items-center justify-center">
          <Spin />
        </div>
      )}
      </Card>
    </div>
  );
});

const SummaryCards = memo(({ summary }) => (
  <div className="grid grid-cols-3 gap-4">
    <Card className="glass-panel">
      <div className="text-center">
        <div className="text-3xl font-bold text-blue-400">
          {summary.totalNodes}
        </div>
        <div className="text-sm text-slate-400 mt-1">总节点数</div>
      </div>
    </Card>
    <Card className="glass-panel">
      <div className="text-center">
        <div className="text-3xl font-bold text-purple-400">
          {summary.totalRelationships}
        </div>
        <div className="text-sm text-slate-400 mt-1">总关系数</div>
      </div>
    </Card>
    <Card className="glass-panel">
      <div className="text-center">
        <div className="text-3xl font-bold text-green-400">
          {summary.avgImportance.toFixed(1)}
        </div>
        <div className="text-sm text-slate-400 mt-1">平均重要性</div>
      </div>
    </Card>
  </div>
));

const DetailedStats = memo(({ nodeRoles, relationshipTypes }) => (
  <Card className="glass-panel">
    <h3 className="text-lg font-semibold text-slate-200 mb-4">
      <i className="fa-solid fa-table mr-2"></i>
      详细统计
    </h3>
    <div className="grid grid-cols-2 gap-4">
      <div>
        <h4 className="text-sm font-semibold text-slate-300 mb-2">节点角色</h4>
        <div className="space-y-1">
          {nodeRoles.map((role, idx) => (
            <div key={idx} className="flex justify-between text-sm">
              <span className="text-slate-400">{role.role}:</span>
              <span className="text-slate-200 font-mono">{role.count}</span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <h4 className="text-sm font-semibold text-slate-300 mb-2">关系类型</h4>
        <div className="space-y-1 max-h-40 overflow-y-auto">
          {relationshipTypes.map((type, idx) => (
            <div key={idx} className="flex justify-between text-sm">
              <span className="text-slate-400 truncate mr-2">{type.type}:</span>
              <span className="text-slate-200 font-mono">{type.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </Card>
));

/**
 * 本体数据可视化图表组件
 * 用于快速展示大数据量的统计信息
 * 性能优化版本 v3 - 添加IntersectionObserver懒加载
 */
export default function OntologyCharts({ graphDBName }) {
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const loadTimeoutRef = useRef(null);
  const abortControllerRef = useRef(null);

  // 使用useCallback避免重复创建函数，添加缓存支持
  const loadStatistics = useCallback(async () => {
    if (!graphDBName) return;
    
    // 检查缓存
    const cacheKey = `stats_${graphDBName}`;
    const cached = statsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.log('📦 使用缓存数据');
      setStats(cached.data);
      return;
    }
    
    setLoading(true);
    setError(null);
    
    // 取消之前的请求
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    
    try {
      const response = await axios.get(
        `${BASE_URL}/api/graph/relationship-stats/${graphDBName}`,
        { signal: abortControllerRef.current.signal }
      );
      
      if (response.data.success) {
        const data = response.data.data;
        setStats(data);
        // 缓存数据
        statsCache.set(cacheKey, {
          data,
          timestamp: Date.now()
        });
      } else {
        setError(response.data.error || '加载统计数据失败');
      }
    } catch (err) {
      if (err.name !== 'CanceledError') {
        console.error('加载统计数据失败:', err);
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [graphDBName]);

  useEffect(() => {
    // 清除之前的定时器
    if (loadTimeoutRef.current) {
      clearTimeout(loadTimeoutRef.current);
    }
    
    if (graphDBName) {
      // 延迟加载，避免切换时立即加载
      loadTimeoutRef.current = setTimeout(() => {
        loadStatistics();
      }, 50); // 减少到50ms
    }
    
    return () => {
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [graphDBName, loadStatistics]);

  // 使用useMemo缓存颜色配置，避免每次渲染都创建新对象
  const COLORS = useMemo(() => ({
    hub: '#FF6B6B',
    sink: '#4ECDC4',
    source: '#95E1D3',
    bridge: '#F38181',
    isolated: '#CCCCCC',
    high: '#10B981',
    medium: '#F59E0B',
    low: '#6B7280'
  }), []);

  const PIE_COLORS = useMemo(() =>
    ['#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#3B82F6', '#6366F1'],
  []);

  // 使用useMemo缓存重要性分布数据
  const importanceData = useMemo(() => {
    if (!stats) return [];
    return [
      { name: '高 (>70)', value: stats.importanceDistribution.high, fill: COLORS.high },
      { name: '中 (40-70)', value: stats.importanceDistribution.medium, fill: COLORS.medium },
      { name: '低 (<40)', value: stats.importanceDistribution.low, fill: COLORS.low }
    ];
  }, [stats, COLORS]);

  // 使用useMemo缓存关系类型数据（只取前10个）
  const relationshipData = useMemo(() => {
    if (!stats) return [];
    return stats.relationshipTypes.slice(0, 10);
  }, [stats]);

  // 使用useMemo缓存Top连接节点数据（过滤空ID防止recharts重复key）
  const topNodesData = useMemo(() => {
    if (!stats) return [];
    return (stats.topConnectedNodes || [])
      .filter(n => n && n.id != null)
      .slice(0, 10);
  }, [stats]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spin size="large" />
        <span className="ml-3 text-slate-400">加载统计数据中...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-red-400">
        <i className="fa-solid fa-exclamation-triangle text-3xl mb-2"></i>
        <p>加载失败: {error}</p>
      </div>
    );
  }

  if (!stats) {
    return <Empty description="暂无统计数据" />;
  }

  return (
    <div className="space-y-6">
      {/* 摘要卡片 - 立即显示 */}
      <SummaryCards summary={stats.summary} />

      {/* 图表区域 - 使用IntersectionObserver懒加载 */}
      <div className="grid grid-cols-2 gap-6">
        <NodeRoleChart 
          data={stats.nodeRoles} 
          colors={COLORS} 
          pieColors={PIE_COLORS} 
        />
        <ImportanceChart data={importanceData} />
        <RelationshipTypeChart data={relationshipData} />
        <TopNodesChart data={topNodesData} />
      </div>

      {/* 详细统计表格 */}
      <DetailedStats 
        nodeRoles={stats.nodeRoles} 
        relationshipTypes={stats.relationshipTypes} 
      />
    </div>
  );
}
