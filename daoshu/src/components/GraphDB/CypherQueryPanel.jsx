import { useState } from 'react';
import { Input, Button, Table, Toast, Collapse, Tag, Empty, Spin } from '@douyinfe/semi-ui';
import axios from 'axios';
import { BASE_URL } from '../../api/client';

/**
 * Cypher查询面板组件
 * 用于执行Neo4j Cypher查询并显示结果
 */
export default function CypherQueryPanel({ graphDBName }) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [queryHistory, setQueryHistory] = useState([]);

  // 常用查询模板
  const queryTemplates = [
    {
      name: '查看所有节点（限制100个）',
      query: 'MATCH (n) RETURN n LIMIT 100'
    },
    {
      name: '查看所有关系类型',
      query: 'MATCH ()-[r]->() RETURN DISTINCT type(r) as relationship_type, count(r) as count ORDER BY count DESC'
    },
    {
      name: '查看节点标签统计',
      query: 'MATCH (n) RETURN DISTINCT labels(n) as labels, count(n) as count ORDER BY count DESC'
    },
    {
      name: '查看高连接度节点（Top 10）',
      query: 'MATCH (n) RETURN n, size((n)--()) as degree ORDER BY degree DESC LIMIT 10'
    },
    {
      name: '查看孤立节点',
      query: 'MATCH (n) WHERE NOT (n)--() RETURN n LIMIT 50'
    },
    {
      name: '查看最短路径示例',
      query: 'MATCH (start), (end) WHERE id(start) <> id(end) WITH start, end LIMIT 1 MATCH path = shortestPath((start)-[*]-(end)) RETURN path'
    }
  ];

  // 执行查询
  const executeQuery = async () => {
    if (!query.trim()) {
      Toast.warning('请输入Cypher查询语句');
      return;
    }

    if (!graphDBName) {
      Toast.error('请先选择图数据库');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await axios.post(`${BASE_URL}/api/graph/cypher-query`, {
        graphDBName,
        query: query.trim()
      });

      if (response.data.success) {
        setResult(response.data.data);
        // 添加到历史记录
        setQueryHistory(prev => [
          { query: query.trim(), timestamp: new Date().toLocaleString('zh-CN'), success: true },
          ...prev.slice(0, 9) // 只保留最近10条
        ]);
        Toast.success('查询执行成功');
      } else {
        setError(response.data.error || '查询执行失败');
        Toast.error(response.data.error || '查询执行失败');
      }
    } catch (err) {
      console.error('Cypher查询失败:', err);
      const errorMsg = err.response?.data?.error || err.message;
      setError(errorMsg);
      Toast.error(`查询失败: ${errorMsg}`);
      // 添加失败记录
      setQueryHistory(prev => [
        { query: query.trim(), timestamp: new Date().toLocaleString('zh-CN'), success: false, error: errorMsg },
        ...prev.slice(0, 9)
      ]);
    } finally {
      setLoading(false);
    }
  };

  // 使用模板
  const useTemplate = (templateQuery) => {
    setQuery(templateQuery);
  };

  // 从历史记录加载
  const loadFromHistory = (historyQuery) => {
    setQuery(historyQuery);
  };

  // 清空
  const clearQuery = () => {
    setQuery('');
    setResult(null);
    setError(null);
  };

  // 复制查询
  const copyQuery = () => {
    navigator.clipboard.writeText(query);
    Toast.success('已复制到剪贴板');
  };

  // 格式化结果为表格数据
  const formatResultForTable = () => {
    if (!result || !result.records || result.records.length === 0) {
      return { columns: [], dataSource: [] };
    }

    // 获取所有字段名
    const fields = result.fields || [];
    
    // 生成列定义
    const columns = fields.map(field => ({
      title: field,
      dataIndex: field,
      key: field,
      render: (value) => {
        if (value === null || value === undefined) return '-';
        if (typeof value === 'object') {
          return <pre className="text-xs">{JSON.stringify(value, null, 2)}</pre>;
        }
        return String(value);
      }
    }));

    // 生成数据源
    const dataSource = result.records.map((record, index) => ({
      key: index,
      ...record
    }));

    return { columns, dataSource };
  };

  const { columns, dataSource } = formatResultForTable();

  return (
    <div className="space-y-4">
      {/* 查询输入区 */}
      <div className="glass-panel p-4 rounded-lg">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-slate-200 flex items-center gap-2">
            <i className="fa-solid fa-terminal"></i>
            Cypher查询控制台
          </h3>
          {graphDBName && (
            <Tag color="green">
              <i className="fa-solid fa-database mr-1"></i>
              {graphDBName}
            </Tag>
          )}
        </div>

        <div className="space-y-3">
          {/* 查询输入框 */}
          <Input.TextArea
            value={query}
            onChange={setQuery}
            placeholder="输入Cypher查询语句，例如: MATCH (n) RETURN n LIMIT 10"
            rows={4}
            className="font-mono"
            style={{
              backgroundColor: '#1e293b',
              color: '#e2e8f0',
              border: '1px solid #475569'
            }}
          />

          {/* 操作按钮 */}
          <div className="flex gap-2">
            <Button
              theme="solid"
              type="primary"
              onClick={executeQuery}
              loading={loading}
              disabled={!graphDBName}
            >
              <i className="fa-solid fa-play mr-2"></i>
              执行查询
            </Button>
            <Button
              onClick={clearQuery}
            >
              <i className="fa-solid fa-eraser mr-2"></i>
              清空
            </Button>
            <Button
              onClick={copyQuery}
              disabled={!query}
            >
              <i className="fa-solid fa-copy mr-2"></i>
              复制
            </Button>
          </div>
        </div>
      </div>

      {/* 查询模板 */}
      <Collapse defaultActiveKey={[]}>
        <Collapse.Panel header="📚 常用查询模板" itemKey="templates">
          <div className="grid grid-cols-2 gap-2">
            {queryTemplates.map((template, index) => (
              <Button
                key={index}
                size="small"
                onClick={() => useTemplate(template.query)}
                className="text-left justify-start"
              >
                {template.name}
              </Button>
            ))}
          </div>
        </Collapse.Panel>

        {/* 查询历史 */}
        {queryHistory.length > 0 && (
          <Collapse.Panel header={`📜 查询历史 (${queryHistory.length})`} itemKey="history">
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {queryHistory.map((item, index) => (
                <div
                  key={index}
                  className="p-3 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer transition-colors"
                  onClick={() => loadFromHistory(item.query)}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-slate-400">{item.timestamp}</span>
                    <Tag color={item.success ? 'green' : 'red'} size="small">
                      {item.success ? '成功' : '失败'}
                    </Tag>
                  </div>
                  <code className="text-xs text-slate-300 block truncate">
                    {item.query}
                  </code>
                  {item.error && (
                    <div className="text-xs text-red-400 mt-1">{item.error}</div>
                  )}
                </div>
              ))}
            </div>
          </Collapse.Panel>
        )}
      </Collapse>

      {/* 查询结果 */}
      {loading && (
        <div className="glass-panel p-8 rounded-lg text-center">
          <Spin size="large" />
          <p className="text-slate-400 mt-4">正在执行查询...</p>
        </div>
      )}

      {error && (
        <div className="glass-panel p-4 rounded-lg border-l-4 border-red-500">
          <div className="flex items-start gap-3">
            <i className="fa-solid fa-exclamation-circle text-red-500 text-xl mt-1"></i>
            <div>
              <h4 className="text-red-400 font-semibold mb-2">查询错误</h4>
              <pre className="text-sm text-red-300 whitespace-pre-wrap">{error}</pre>
            </div>
          </div>
        </div>
      )}

      {result && !loading && (
        <div className="glass-panel p-4 rounded-lg">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-semibold text-slate-200">
              <i className="fa-solid fa-table mr-2"></i>
              查询结果
            </h4>
            <div className="flex items-center gap-4 text-sm text-slate-400">
              <span>
                <i className="fa-solid fa-clock mr-1"></i>
                耗时: {result.executionTime || 0}ms
              </span>
              <span>
                <i className="fa-solid fa-list mr-1"></i>
                记录数: {result.records?.length || 0}
              </span>
            </div>
          </div>

          {dataSource.length > 0 ? (
            <div className="overflow-x-auto">
              <Table
                columns={columns}
                dataSource={dataSource}
                pagination={{
                  pageSize: 20,
                  showSizeChanger: true,
                  pageSizeOpts: [10, 20, 50, 100]
                }}
                size="small"
              />
            </div>
          ) : (
            <Empty
              image={<i className="fa-solid fa-inbox text-6xl text-slate-600"></i>}
              description="查询未返回任何结果"
            />
          )}

          {/* 原始JSON结果（可选） */}
          <Collapse className="mt-4">
            <Collapse.Panel header="查看原始JSON结果" itemKey="raw">
              <pre className="text-xs bg-slate-900 p-4 rounded overflow-auto max-h-96">
                {JSON.stringify(result, null, 2)}
              </pre>
            </Collapse.Panel>
          </Collapse>
        </div>
      )}
    </div>
  );
}
