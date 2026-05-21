import { useState, useEffect } from 'react';
import { Modal, Select, Input, Button, Toast, Tag } from '@douyinfe/semi-ui';
import axios from 'axios';
import { BASE_URL } from '../../../api/client';
import mysqlIcon from '../../../assets/mysql-icon.png';
import postgresIcon from '../../../assets/postgres-icon.png';
import oracleIcon from '../../../assets/oraclesql-icon.png';
import sqlserverIcon from '../../../assets/mssql-icon.png';
import mariadbIcon from '../../../assets/mariadb-icon.png';
import sqliteIcon from '../../../assets/sqlite-icon.png';

/**
 * 增强版数据库连接组件
 * 支持多种数据库类型：MySQL, PostgreSQL, Oracle, SQL Server, MariaDB, SQLite
 */
export default function EnhancedConnectDatabase({ visible, onClose, onSuccess }) {
  // 数据库类型配置
  const dbTypes = [
    {
      value: 'mysql',
      label: 'MySQL',
      icon: mysqlIcon,
      defaultPort: 3306,
      description: '最流行的开源关系型数据库'
    },
    {
      value: 'postgresql',
      label: 'PostgreSQL',
      icon: postgresIcon,
      defaultPort: 5432,
      description: '功能强大的开源对象关系型数据库'
    },
    {
      value: 'mariadb',
      label: 'MariaDB',
      icon: mariadbIcon,
      defaultPort: 3306,
      description: 'MySQL的分支，完全兼容MySQL'
    },
    {
      value: 'oracle',
      label: 'Oracle',
      icon: oracleIcon,
      defaultPort: 1521,
      description: '企业级商业数据库'
    },
    {
      value: 'sqlserver',
      label: 'SQL Server',
      icon: sqlserverIcon,
      defaultPort: 1433,
      description: 'Microsoft的企业级数据库'
    },
    {
      value: 'sqlite',
      label: 'SQLite',
      icon: sqliteIcon,
      defaultPort: null,
      description: '轻量级嵌入式数据库'
    }
  ];

  const [dbType, setDbType] = useState('mysql');
  const [config, setConfig] = useState({
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: '',
    database: ''
  });
  const [testing, setTesting] = useState(false);
  const [connecting, setConnecting] = useState(false);

  // 当数据库类型改变时，更新默认端口
  useEffect(() => {
    const selectedType = dbTypes.find(t => t.value === dbType);
    if (selectedType && selectedType.defaultPort) {
      setConfig(prev => ({ ...prev, port: selectedType.defaultPort }));
    }
  }, [dbType]);

  // 测试连接
  const testConnection = async () => {
    if (!config.host || !config.user) {
      Toast.warning('请填写主机和用户名');
      return;
    }

    setTesting(true);
    try {
      const response = await axios.post(`${BASE_URL}/api/connect`, {
        type: dbType,
        ...config
      });

      if (response.data.success) {
        Toast.success('连接成功！');
      } else {
        Toast.error(`连接失败: ${response.data.error}`);
      }
    } catch (error) {
      console.error('测试连接失败:', error);
      Toast.error(`连接失败: ${error.response?.data?.error || error.message}`);
    } finally {
      setTesting(false);
    }
  };

  // 连接并导入
  const connectAndImport = async () => {
    if (!config.host || !config.user || !config.database) {
      Toast.warning('请填写完整的连接信息');
      return;
    }

    setConnecting(true);
    try {
      const response = await axios.post(`${BASE_URL}/api/connect`, {
        type: dbType,
        ...config
      });

      if (response.data.success) {
        Toast.success('连接成功，正在导入数据...');
        
        // 调用成功回调，传递数据库信息
        if (onSuccess) {
          onSuccess({
            type: dbType,
            config,
            tables: response.data.tables || [],
            schema: response.data.schema || {}
          });
        }
        
        onClose();
      } else {
        Toast.error(`连接失败: ${response.data.error}`);
      }
    } catch (error) {
      console.error('连接失败:', error);
      Toast.error(`连接失败: ${error.response?.data?.error || error.message}`);
    } finally {
      setConnecting(false);
    }
  };

  const selectedDbType = dbTypes.find(t => t.value === dbType);

  return (
    <Modal
      title={
        <div className="flex items-center gap-3">
          <i className="fa-solid fa-database text-blue-500"></i>
          <span>连接数据库</span>
        </div>
      }
      visible={visible}
      onCancel={onClose}
      footer={null}
      width={600}
      bodyStyle={{ padding: '24px' }}
    >
      <div className="space-y-4">
        {/* 数据库类型选择 */}
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">
            数据库类型
          </label>
          <Select
            value={dbType}
            onChange={setDbType}
            style={{ width: '100%' }}
            size="large"
          >
            {dbTypes.map(type => (
              <Select.Option key={type.value} value={type.value}>
                <div className="flex items-center gap-3">
                  <img src={type.icon} alt={type.label} className="w-6 h-6" />
                  <div>
                    <div className="font-medium">{type.label}</div>
                    <div className="text-xs text-slate-500">{type.description}</div>
                  </div>
                </div>
              </Select.Option>
            ))}
          </Select>
        </div>

        {/* 当前选择的数据库类型信息 */}
        {selectedDbType && (
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 flex items-center gap-3">
            <img src={selectedDbType.icon} alt={selectedDbType.label} className="w-10 h-10" />
            <div>
              <div className="font-medium text-blue-400">{selectedDbType.label}</div>
              <div className="text-xs text-slate-400">{selectedDbType.description}</div>
            </div>
          </div>
        )}

        {/* SQLite特殊处理 */}
        {dbType === 'sqlite' ? (
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              数据库文件路径
            </label>
            <Input
              value={config.database}
              onChange={value => setConfig({ ...config, database: value })}
              placeholder="/path/to/database.db"
              size="large"
            />
          </div>
        ) : (
          <>
            {/* 主机和端口 */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  主机 (Host)
                </label>
                <Input
                  value={config.host}
                  onChange={value => setConfig({ ...config, host: value })}
                  placeholder="localhost"
                  size="large"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  端口 (Port)
                </label>
                <Input
                  type="number"
                  value={config.port}
                  onChange={value => setConfig({ ...config, port: parseInt(value) })}
                  placeholder={selectedDbType?.defaultPort?.toString()}
                  size="large"
                />
              </div>
            </div>

            {/* 用户名和密码 */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  用户 (User)
                </label>
                <Input
                  value={config.user}
                  onChange={value => setConfig({ ...config, user: value })}
                  placeholder={dbType === 'postgresql' ? 'postgres' : 'root'}
                  size="large"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  密码 (Password)
                </label>
                <Input
                  type="password"
                  value={config.password}
                  onChange={value => setConfig({ ...config, password: value })}
                  placeholder="password"
                  size="large"
                  mode="password"
                />
              </div>
            </div>

            {/* 数据库名 */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                数据库 (Database)
              </label>
              <Input
                value={config.database}
                onChange={value => setConfig({ ...config, database: value })}
                placeholder="target_db"
                size="large"
              />
            </div>
          </>
        )}

        {/* 操作按钮 */}
        <div className="flex gap-3 pt-4">
          <Button
            onClick={testConnection}
            loading={testing}
            disabled={connecting}
            size="large"
          >
            <i className="fa-solid fa-plug mr-2"></i>
            测试连接
          </Button>
          <Button
            theme="solid"
            type="primary"
            onClick={connectAndImport}
            loading={connecting}
            disabled={testing}
            size="large"
          >
            <i className="fa-solid fa-download mr-2"></i>
            连接并导入
          </Button>
          <Button
            onClick={onClose}
            disabled={testing || connecting}
            size="large"
          >
            取消
          </Button>
        </div>

        {/* 提示信息 */}
        <div className="bg-slate-800/50 rounded-lg p-3 text-xs text-slate-400">
          <div className="font-medium text-slate-300 mb-2">
            <i className="fa-solid fa-info-circle mr-2"></i>
            连接提示
          </div>
          <ul className="space-y-1 list-disc list-inside">
            <li>请确保数据库服务正在运行</li>
            <li>检查防火墙是否允许连接</li>
            <li>确认用户有足够的权限访问数据库</li>
            <li>建议先使用"测试连接"验证配置</li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}
