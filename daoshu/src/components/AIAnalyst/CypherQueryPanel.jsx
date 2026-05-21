import { useState } from 'react';
import { Button, TextArea, Spin, Toast, Table } from '@douyinfe/semi-ui';
import axios from 'axios';
import { BASE_URL } from '../../api/client';

export default function CypherQueryPanel({ graphDBName }) {
    const [query, setQuery] = useState('');
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // 预设查询示例
    const exampleQueries = [
        {
            name: '查看所有节点类型',
            query: 'MATCH (n) RETURN DISTINCT labels(n) as NodeType, count(n) as Count ORDER BY Count DESC LIMIT 10'
        },
        {
            name: '查看所有关系类型',
            query: 'MATCH ()-[r]->() RETURN DISTINCT type(r) as RelationType, count(r) as Count ORDER BY Count DESC LIMIT 10'
        },
        {
            name: '查找中心节点（Top 10）',
            query: 'MATCH (n) RETURN n, size((n)--()) as degree ORDER BY degree DESC LIMIT 10'
        },
        {
            name: '查看数据库统计',
            query: 'MATCH (n) WITH labels(n) as labels, count(*) as count RETURN labels[0] as Label, count ORDER BY count DESC'
        }
    ];

    const executeCypher = async () => {
        if (!query.trim()) {
            Toast.warning('请输入 Cypher 查询语句');
            return;
        }

        setLoading(true);
        setError(null);
        setResult(null);

        try {
            const response = await axios.post('/api/graph/cypher-query', {
                graphDBName,
                query: query.trim()
            });

            setResult(response.data);
            Toast.success('查询执行成功');
        } catch (err) {
            console.error('Cypher 查询失败:', err);
            setError(err.response?.data?.error || err.message || '查询执行失败');
            Toast.error('查询执行失败');
        } finally {
            setLoading(false);
        }
    };

    const loadExample = (exampleQuery) => {
        setQuery(exampleQuery);
        setResult(null);
        setError(null);
    };

    // 渲染查询结果
    const renderResult = () => {
        if (!result) return null;

        if (result.records && result.records.length > 0) {
            // 提取列名
            const columns = result.records[0].keys.map(key => ({
                title: key,
                dataIndex: key,
                key: key,
                render: (value) => {
                    if (typeof value === 'object' && value !== null) {
                        return JSON.stringify(value, null, 2);
                    }
                    return String(value);
                }
            }));

            // 转换数据
            const dataSource = result.records.map((record, index) => {
                const row = { key: index };
                record.keys.forEach(key => {
                    const value = record.get(key);
                    if (value && typeof value === 'object' && value.properties) {
                        // Neo4j 节点对象
                        row[key] = value.properties;
                    } else if (value && typeof value === 'object' && value.low !== undefined) {
                        // Neo4j Integer 对象
                        row[key] = value.low || value.toNumber();
                    } else {
                        row[key] = value;
                    }
                });
                return row;
            });

            return (
                <div className="mt-4">
                    <div className="text-sm text-slate-400 mb-2">
                        查询返回 {result.records.length} 条记录
                    </div>
                    <Table
                        columns={columns}
                        dataSource={dataSource}
                        pagination={{ pageSize: 10 }}
                        size="small"
                        className="bg-slate-800/50 rounded-lg"
                    />
                </div>
            );
        }

        return (
            <div className="mt-4 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                <div className="text-sm text-green-400">
                    ✅ 查询执行成功，但没有返回数据
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-4">
            {/* 标题和说明 */}
            <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <div className="text-sm font-medium text-blue-400 mb-1">
                    <i className="fa-solid fa-terminal mr-2"></i>
                    Cypher 查询控制台
                </div>
                <div className="text-xs text-slate-400">
                    直接查询 Neo4j 图数据库：{graphDBName}
                </div>
            </div>

            {/* 示例查询 */}
            <div>
                <div className="text-sm font-medium text-slate-300 mb-2">
                    📝 示例查询
                </div>
                <div className="grid grid-cols-2 gap-2">
                    {exampleQueries.map((example, index) => (
                        <Button
                            key={index}
                            size="small"
                            theme="borderless"
                            className="text-left justify-start"
                            onClick={() => loadExample(example.query)}
                        >
                            <i className="fa-solid fa-code mr-2"></i>
                            {example.name}
                        </Button>
                    ))}
                </div>
            </div>

            {/* 查询输入 */}
            <div>
                <div className="text-sm font-medium text-slate-300 mb-2">
                    💻 Cypher 查询语句
                </div>
                <TextArea
                    value={query}
                    onChange={setQuery}
                    placeholder="输入 Cypher 查询语句，例如：MATCH (n) RETURN n LIMIT 10"
                    rows={6}
                    className="font-mono text-sm"
                    style={{
                        backgroundColor: '#1e293b',
                        border: '1px solid #475569',
                        color: '#e2e8f0'
                    }}
                />
            </div>

            {/* 执行按钮 */}
            <div className="flex gap-2">
                <Button
                    type="primary"
                    onClick={executeCypher}
                    loading={loading}
                    disabled={!query.trim()}
                >
                    <i className="fa-solid fa-play mr-2"></i>
                    执行查询
                </Button>
                <Button
                    onClick={() => {
                        setQuery('');
                        setResult(null);
                        setError(null);
                    }}
                >
                    <i className="fa-solid fa-eraser mr-2"></i>
                    清空
                </Button>
            </div>

            {/* 加载状态 */}
            {loading && (
                <div className="text-center py-8">
                    <Spin size="large" />
                    <p className="text-slate-400 mt-4">正在执行查询...</p>
                </div>
            )}

            {/* 错误信息 */}
            {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                    <div className="text-sm font-medium text-red-400 mb-2">
                        <i className="fa-solid fa-exclamation-triangle mr-2"></i>
                        查询错误
                    </div>
                    <pre className="text-xs text-slate-300 whitespace-pre-wrap font-mono">
                        {error}
                    </pre>
                </div>
            )}

            {/* 查询结果 */}
            {renderResult()}
        </div>
    );
}
