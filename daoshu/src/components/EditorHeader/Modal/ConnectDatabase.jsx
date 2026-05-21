import { useState, useEffect } from "react";
import { Button, Input, Select, Toast, Banner } from "@douyinfe/semi-ui";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { STATUS } from "../../../data/constants";
import { BASE_URL } from "../../../api/client";

export default function ConnectDatabase({ onConnect, error, setError }) {
    const { t } = useTranslation();
    
    // 数据库类型配置
    const dbTypes = {
        mysql: { label: "MySQL", defaultPort: "3306" },
        postgresql: { label: "PostgreSQL", defaultPort: "5432" },
        mariadb: { label: "MariaDB", defaultPort: "3306" },
        oracle: { label: "Oracle", defaultPort: "1521" },
        sqlserver: { label: "SQL Server", defaultPort: "1433" },
        sqlite: { label: "SQLite", defaultPort: null }
    };
    
    const [config, setConfig] = useState({
        host: "localhost",
        port: "3306",
        user: "root",
        password: "",
        database: "",
        type: "mysql"
    });
    const [loading, setLoading] = useState(false);
    const [connected, setConnected] = useState(false);

    // 当数据库类型改变时，自动更新默认端口
    useEffect(() => {
        const dbType = dbTypes[config.type];
        if (dbType && dbType.defaultPort) {
            setConfig(prev => ({ ...prev, port: dbType.defaultPort }));
        }
    }, [config.type]);

    const handleChange = (key, value) => {
        setConfig((prev) => ({ ...prev, [key]: value }));
        setError({ type: STATUS.NONE, message: "" });
        setConnected(false);
    };

    const testConnection = async () => {
        setLoading(true);
        setConnected(false);
        try {
            const res = await axios.post(`${BASE_URL}/api/connect`, config);
            if (res.data.success) {
                setConnected(true);
                Toast.success("连接成功！");
                if (res.data.tables) {
                    setError({ type: STATUS.OK, message: `连接成功！发现 ${res.data.tables.length} 个对象。` });
                } else {
                    setError({ type: STATUS.OK, message: "连接成功！" });
                }
            }
        } catch (err) {
            setConnected(false);
            setError({
                type: STATUS.ERROR,
                message: err.response?.data?.error || err.message || "连接失败"
            });
        } finally {
            setLoading(false);
        }
    };

    const handleConnect = async () => {
        setLoading(true);
        try {
            const res = await axios.post(`${BASE_URL}/api/connect`, config);
            if (res.data.success && res.data.schema) {
                // 保存连接信息到localStorage，供数据采样使用
                localStorage.setItem('db_connection', JSON.stringify(config));
                onConnect(res.data.schema);
            } else {
                setError({ type: STATUS.ERROR, message: "未找到表结构数据" });
            }
        } catch (err) {
            setError({
                type: STATUS.ERROR,
                message: err.response?.data?.error || err.message || "连接失败"
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <div className="mb-1 text-sm font-semibold">类型</div>
                    <Select
                        value={config.type}
                        onChange={(v) => handleChange("type", v)}
                        style={{ width: "100%" }}
                    >
                        <Select.Option value="mysql">MySQL</Select.Option>
                        <Select.Option value="postgresql">PostgreSQL</Select.Option>
                        <Select.Option value="mariadb">MariaDB</Select.Option>
                        <Select.Option value="oracle">Oracle</Select.Option>
                        <Select.Option value="sqlserver">SQL Server</Select.Option>
                        <Select.Option value="sqlite">SQLite</Select.Option>
                    </Select>
                </div>
                <div>
                    <div className="mb-1 text-sm font-semibold">主机 (Host)</div>
                    <Input
                        value={config.host}
                        onChange={(v) => handleChange("host", v)}
                        placeholder="localhost"
                    />
                </div>
                <div>
                    <div className="mb-1 text-sm font-semibold">端口 (Port)</div>
                    <Input
                        value={config.port}
                        onChange={(v) => handleChange("port", v)}
                        placeholder="3306"
                    />
                </div>
                <div>
                    <div className="mb-1 text-sm font-semibold">用户 (User)</div>
                    <Input
                        value={config.user}
                        onChange={(v) => handleChange("user", v)}
                        placeholder="root"
                    />
                </div>
                <div>
                    <div className="mb-1 text-sm font-semibold">密码 (Password)</div>
                    <Input
                        type="password"
                        value={config.password}
                        onChange={(v) => handleChange("password", v)}
                        placeholder="password"
                    />
                </div>
                <div>
                    <div className="mb-1 text-sm font-semibold">数据库 (Database)</div>
                    <Input
                        value={config.database}
                        onChange={(v) => handleChange("database", v)}
                        placeholder="target_db"
                    />
                </div>
            </div>

            {error.type !== STATUS.NONE && (
                <Banner
                    type={error.type === STATUS.ERROR ? "danger" : "success"}
                    description={error.message}
                    icon={connected ? <i className="bi bi-check-circle-fill"></i> : null}
                />
            )}

            <div className="flex justify-between items-center gap-2 pt-4">
                <div className="flex items-center gap-2">
                    {connected && (
                        <span className="text-sm text-green-600 flex items-center gap-1">
                            <i className="bi bi-check-circle-fill"></i>
                            已连接
                        </span>
                    )}
                </div>
                <div className="flex gap-2">
                    <Button onClick={testConnection} loading={loading}>测试连接</Button>
                    <Button theme="solid" onClick={handleConnect} loading={loading}>连接并导入</Button>
                </div>
            </div>
        </div>
    );
}
