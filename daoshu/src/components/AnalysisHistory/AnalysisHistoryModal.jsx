import { useState, useEffect } from 'react';
import { Modal, Table, Button, Tag, Empty, Spin, Toast, Tabs, TabPane, Input, Select } from '@douyinfe/semi-ui';
import { IconDelete, IconStar, IconSearch, IconFilter } from '@douyinfe/semi-icons';
import axios from 'axios';
import { BASE_URL } from '../../api/client';

/**
 * AI分析历史记录组件
 * 用于查看和管理用户的分析历史
 */
export default function AnalysisHistoryModal({ visible, onClose }) {
  const [loading, setLoading] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  const [favoritesList, setFavoritesList] = useState([]);
  const [currentTab, setCurrentTab] = useState('all');
  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({
    analysisType: '',
    searchText: ''
  });

  // 分析类型映射
  const analysisTypeMap = {
    'data_sampling': '数据采样',
    'relationship_inference': '关系推断',
    'ontology_modeling': '本体建模',
    'ai_insights': 'AI洞察'
  };

  // 分析类型颜色映射
  const typeColorMap = {
    'data_sampling': 'blue',
    'relationship_inference': 'purple',
    'ontology_modeling': 'green',
    'ai_insights': 'orange'
  };

  // 加载历史记录
  const loadHistory = async (page = 1) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        Toast.error('请先登录');
        return;
      }

      const params = {
        page,
        pageSize: pagination.pageSize,
        ...(filters.analysisType && { analysisType: filters.analysisType })
      };

      const response = await axios.get(`${BASE_URL}/api/analysis/history`, {
        headers: { Authorization: `Bearer ${token}` },
        params
      });

      if (response.data.success) {
        const { list, total } = response.data.data;
        setHistoryList(list);
        setPagination(prev => ({ ...prev, currentPage: page, total }));
      }
    } catch (error) {
      console.error('加载历史记录失败:', error);
      Toast.error('加载历史记录失败');
    } finally {
      setLoading(false);
    }
  };

  // 加载收藏列表
  const loadFavorites = async (page = 1) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        Toast.error('请先登录');
        return;
      }

      const response = await axios.get(`${BASE_URL}/api/analysis/favorites/list`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { page, pageSize: pagination.pageSize }
      });

      if (response.data.success) {
        const { list, total } = response.data.data;
        setFavoritesList(list);
        setPagination(prev => ({ ...prev, currentPage: page, total }));
      }
    } catch (error) {
      console.error('加载收藏列表失败:', error);
      Toast.error('加载收藏列表失败');
    } finally {
      setLoading(false);
    }
  };

  // 删除分析记录
  const handleDelete = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(`${BASE_URL}/api/analysis/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        Toast.success('删除成功');
        if (currentTab === 'all') {
          loadHistory(pagination.currentPage);
        } else {
          loadFavorites(pagination.currentPage);
        }
      }
    } catch (error) {
      console.error('删除失败:', error);
      Toast.error('删除失败');
    }
  };

  // 收藏/取消收藏
  const handleFavorite = async (id, isFavorited) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${BASE_URL}/api/analysis/${id}/favorite`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        Toast.success(isFavorited ? '已取消收藏' : '已收藏');
        if (currentTab === 'all') {
          loadHistory(pagination.currentPage);
        } else {
          loadFavorites(pagination.currentPage);
        }
      }
    } catch (error) {
      console.error('收藏操作失败:', error);
      Toast.error('收藏操作失败');
    }
  };

  // 查看详情
  const handleViewDetail = (record) => {
    Modal.info({
      title: record.analysis_title || '分析详情',
      width: 800,
      content: (
        <div className="space-y-4">
          <div>
            <div className="text-sm text-slate-400 mb-1">分析类型</div>
            <Tag color={typeColorMap[record.analysis_type]}>
              {analysisTypeMap[record.analysis_type]}
            </Tag>
          </div>
          <div>
            <div className="text-sm text-slate-400 mb-1">图数据库</div>
            <div className="text-slate-200">{record.graph_db_name}</div>
          </div>
          <div>
            <div className="text-sm text-slate-400 mb-1">分析时间</div>
            <div className="text-slate-200">
              {new Date(record.created_at).toLocaleString('zh-CN')}
            </div>
          </div>
          {record.tags && record.tags.length > 0 && (
            <div>
              <div className="text-sm text-slate-400 mb-1">标签</div>
              <div className="flex gap-2">
                {record.tags.map((tag, idx) => (
                  <Tag key={idx}>{tag}</Tag>
                ))}
              </div>
            </div>
          )}
          <div>
            <div className="text-sm text-slate-400 mb-1">分析结果</div>
            <pre className="bg-slate-800 p-4 rounded text-sm overflow-auto max-h-96">
              {JSON.stringify(record.analysis_result, null, 2)}
            </pre>
          </div>
        </div>
      )
    });
  };

  // 表格列定义
  const columns = [
    {
      title: '分析类型',
      dataIndex: 'analysis_type',
      width: 120,
      render: (type) => (
        <Tag color={typeColorMap[type]}>{analysisTypeMap[type]}</Tag>
      )
    },
    {
      title: '标题',
      dataIndex: 'analysis_title',
      width: 200,
      render: (title, record) => (
        <div className="truncate" title={title}>
          {title || `${analysisTypeMap[record.analysis_type]} - ${record.graph_db_name}`}
        </div>
      )
    },
    {
      title: '图数据库',
      dataIndex: 'graph_db_name',
      width: 150
    },
    {
      title: '标签',
      dataIndex: 'tags',
      width: 150,
      render: (tags) => (
        <div className="flex gap-1 flex-wrap">
          {tags && tags.length > 0 ? (
            tags.slice(0, 2).map((tag, idx) => (
              <Tag key={idx} size="small">{tag}</Tag>
            ))
          ) : (
            <span className="text-slate-500 text-xs">无标签</span>
          )}
          {tags && tags.length > 2 && (
            <span className="text-slate-400 text-xs">+{tags.length - 2}</span>
          )}
        </div>
      )
    },
    {
      title: '分析时间',
      dataIndex: 'created_at',
      width: 160,
      render: (time) => new Date(time).toLocaleString('zh-CN')
    },
    {
      title: '操作',
      width: 150,
      render: (_, record) => (
        <div className="flex gap-2">
          <Button
            size="small"
            type="tertiary"
            icon={<IconStar />}
            theme={record.is_favorited ? 'solid' : 'borderless'}
            onClick={() => handleFavorite(record.id, record.is_favorited)}
          />
          <Button
            size="small"
            type="primary"
            onClick={() => handleViewDetail(record)}
          >
            查看
          </Button>
          <Button
            size="small"
            type="danger"
            icon={<IconDelete />}
            onClick={() => {
              Modal.confirm({
                title: '确认删除',
                content: '确定要删除这条分析记录吗？',
                onOk: () => handleDelete(record.id)
              });
            }}
          />
        </div>
      )
    }
  ];

  // 切换标签页
  const handleTabChange = (key) => {
    setCurrentTab(key);
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  // 监听标签页变化
  useEffect(() => {
    if (visible) {
      if (currentTab === 'all') {
        loadHistory(1);
      } else {
        loadFavorites(1);
      }
    }
  }, [visible, currentTab]);

  // 监听筛选条件变化
  useEffect(() => {
    if (visible && currentTab === 'all') {
      loadHistory(1);
    }
  }, [filters.analysisType]);

  return (
    <Modal
      title={
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-clock-rotate-left"></i>
          <span>使用记录</span>
        </div>
      }
      visible={visible}
      onCancel={onClose}
      footer={null}
      width={1200}
      bodyStyle={{ padding: '20px' }}
    >
      <Tabs activeKey={currentTab} onChange={handleTabChange}>
        <TabPane tab="全部记录" itemKey="all">
          <div className="mb-4 flex gap-3">
            <Select
              prefix={<IconFilter />}
              placeholder="筛选分析类型"
              style={{ width: 200 }}
              value={filters.analysisType}
              onChange={(value) => setFilters(prev => ({ ...prev, analysisType: value }))}
              allowClear
            >
              <Select.Option value="data_sampling">数据采样</Select.Option>
              <Select.Option value="relationship_inference">关系推断</Select.Option>
              <Select.Option value="ontology_modeling">本体建模</Select.Option>
              <Select.Option value="ai_insights">AI洞察</Select.Option>
            </Select>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Spin size="large" />
            </div>
          ) : historyList.length === 0 ? (
            <Empty
              image={<i className="fa-solid fa-inbox text-6xl text-slate-600"></i>}
              description="暂无分析记录"
            />
          ) : (
            <Table
              columns={columns}
              dataSource={historyList}
              rowKey="id"
              pagination={{
                currentPage: pagination.currentPage,
                pageSize: pagination.pageSize,
                total: pagination.total,
                onChange: (page) => loadHistory(page)
              }}
            />
          )}
        </TabPane>

        <TabPane tab="我的收藏" itemKey="favorites">
          {loading ? (
            <div className="flex justify-center py-12">
              <Spin size="large" />
            </div>
          ) : favoritesList.length === 0 ? (
            <Empty
              image={<i className="fa-solid fa-star text-6xl text-slate-600"></i>}
              description="暂无收藏"
            />
          ) : (
            <Table
              columns={columns}
              dataSource={favoritesList}
              rowKey="id"
              pagination={{
                currentPage: pagination.currentPage,
                pageSize: pagination.pageSize,
                total: pagination.total,
                onChange: (page) => loadFavorites(page)
              }}
            />
          )}
        </TabPane>
      </Tabs>
    </Modal>
  );
}
