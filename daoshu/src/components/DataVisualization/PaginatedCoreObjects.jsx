import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Table, Spin, Pagination, Tag, Button, Slider } from '@douyinfe/semi-ui';
import axios from 'axios';
import { BASE_URL } from '../../api/client';

/**
 * 分页加载的核心对象列表组件
 * 用于高效展示大量数据
 * 性能优化版本
 */
export default function PaginatedCoreObjects({ graphDBName }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0
  });
  const [minImportance, setMinImportance] = useState(0);
  
  // 使用ref存储防抖定时器
  const debounceTimer = useRef(null);

  // 使用useCallback缓存loadData函数
  const loadData = useCallback(async (page) => {
    setLoading(true);
    
    try {
      const response = await axios.get(
        `${BASE_URL}/api/graph/core-objects/${graphDBName}`,
        {
          params: {
            page,
            pageSize: pagination.pageSize,
            minImportance
          }
        }
      );
      
      if (response.data.success) {
        setData(response.data.data.items);
        setPagination(response.data.data.pagination);
      }
    } catch (error) {
      console.error('加载数据失败:', error);
    } finally {
      setLoading(false);
    }
  }, [graphDBName, pagination.pageSize, minImportance]);

  // 防抖加载数据
  useEffect(() => {
    if (graphDBName) {
      // 清除之前的定时器
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      
      // 设置新的定时器（300ms防抖）
      debounceTimer.current = setTimeout(() => {
        loadData(1);
      }, 300);
    }
    
    // 清理函数
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [graphDBName, minImportance, loadData]);

  // 使用useCallback缓存handlePageChange
  const handlePageChange = useCallback((page) => {
    loadData(page);
  }, [loadData]);

  // 使用useMemo缓存颜色映射
  const getRoleColor = useCallback((role) => {
    const colors = {
      hub: 'red',
      sink: 'cyan',
      source: 'green',
      bridge: 'pink',
      isolated: 'grey'
    };
    return colors[role] || 'blue';
  }, []);

  const getRoleIcon = useCallback((role) => {
    const icons = {
      hub: 'fa-star',
      sink: 'fa-arrow-down',
      source: 'fa-arrow-up',
      bridge: 'fa-link',
      isolated: 'fa-circle'
    };
    return icons[role] || 'fa-circle';
  }, []);

  // 使用useMemo缓存columns配置，避免每次渲染都创建新数组
  const columns = useMemo(() => [
    {
      title: '节点ID',
      dataIndex: 'id',
      width: 200,
      render: (text) => (
        <span className="font-mono text-sm text-slate-300">{text}</span>
      )
    },
    {
      title: '角色',
      dataIndex: 'role',
      width: 120,
      render: (role) => (
        <Tag color={getRoleColor(role)} size="small">
          <i className={`fa-solid ${getRoleIcon(role)} mr-1`}></i>
          {role}
        </Tag>
      )
    },
    {
      title: '重要性',
      dataIndex: 'importance',
      width: 150,
      sorter: (a, b) => a.importance - b.importance,
      render: (importance) => (
        <div className="flex items-center gap-2">
          <div className="flex-1 bg-slate-700 rounded-full h-2">
            <div
              className={`h-2 rounded-full ${
                importance > 70 ? 'bg-green-500' :
                importance > 40 ? 'bg-yellow-500' :
                'bg-gray-500'
              }`}
              style={{ width: `${importance}%` }}
            ></div>
          </div>
          <span className="text-xs text-slate-400 font-mono w-10">
            {importance.toFixed(0)}
          </span>
        </div>
      )
    },
    {
      title: '入度',
      dataIndex: 'inDegree',
      width: 100,
      sorter: (a, b) => a.inDegree - b.inDegree,
      render: (value) => (
        <span className="text-green-400 font-mono">{value || 0}</span>
      )
    },
    {
      title: '出度',
      dataIndex: 'outDegree',
      width: 100,
      sorter: (a, b) => a.outDegree - b.outDegree,
      render: (value) => (
        <span className="text-blue-400 font-mono">{value || 0}</span>
      )
    },
    {
      title: '总连接',
      width: 100,
      render: (_, record) => (
        <span className="text-purple-400 font-mono font-bold">
          {(record.inDegree || 0) + (record.outDegree || 0)}
        </span>
      )
    }
  ], [getRoleColor, getRoleIcon]);

  return (
    <div className="space-y-4">
      {/* 过滤器 */}
      <div className="glass-panel p-4 rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-semibold text-slate-300">
            <i className="fa-solid fa-filter mr-2"></i>
            最小重要性: {minImportance}
          </label>
          <Button
            size="small"
            onClick={() => setMinImportance(0)}
            disabled={minImportance === 0}
          >
            重置
          </Button>
        </div>
        <Slider
          value={minImportance}
          onChange={setMinImportance}
          min={0}
          max={100}
          step={5}
          marks={{
            0: '0',
            40: '40',
            70: '70',
            100: '100'
          }}
        />
      </div>

      {/* 数据表格 */}
      <div className="glass-panel rounded-lg overflow-hidden">
        <Table
          columns={columns}
          dataSource={data}
          loading={loading}
          pagination={false}
          rowKey="id"
          size="small"
          style={{
            backgroundColor: 'transparent'
          }}
          empty={
            <div className="py-8 text-center text-slate-400">
              <i className="fa-solid fa-inbox text-4xl mb-2 opacity-20"></i>
              <p>暂无数据</p>
            </div>
          }
        />
      </div>

      {/* 分页器 */}
      {pagination.total > 0 && (
        <div className="flex items-center justify-between glass-panel p-4 rounded-lg">
          <div className="text-sm text-slate-400">
            共 <span className="text-slate-200 font-semibold">{pagination.total}</span> 个节点，
            当前第 <span className="text-slate-200 font-semibold">{pagination.page}</span> 页，
            共 <span className="text-slate-200 font-semibold">{pagination.totalPages}</span> 页
          </div>
          <Pagination
            currentPage={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onChange={handlePageChange}
            showSizeChanger={false}
            size="small"
          />
        </div>
      )}
    </div>
  );
}
