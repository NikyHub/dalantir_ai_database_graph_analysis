import { useState, useEffect, useContext } from "react";
import { IconHome, IconSetting, IconUser, IconApps } from "@douyinfe/semi-icons";
import { Link } from "react-router-dom";
import { LayoutContext } from "../../context/LayoutContext";
import AIAnalystPanel from "../AIAnalyst/AIAnalystPanel";
import { MODAL } from "../../data/constants";

export default function DesktopLayout({ children, onOpenConnectDatabase }) {
    const [time, setTime] = useState(new Date());
    const { layout, setLayout } = useContext(LayoutContext);
    const [dbConnection, setDbConnection] = useState(null);

    useEffect(() => {
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // 监听数据库连接状态
    useEffect(() => {
        const checkConnection = () => {
            try {
                const connStr = localStorage.getItem('db_connection');
                if (connStr) {
                    const conn = JSON.parse(connStr);
                    setDbConnection(conn);
                } else {
                    setDbConnection(null);
                }
            } catch (error) {
                console.error('Failed to parse db_connection:', error);
                setDbConnection(null);
            }
        };

        // 初始检查
        checkConnection();

        // 监听 storage 事件（跨标签页同步）
        window.addEventListener('storage', checkConnection);

        // 定期检查（每2秒）
        const interval = setInterval(checkConnection, 2000);

        return () => {
            window.removeEventListener('storage', checkConnection);
            clearInterval(interval);
        };
    }, []);

    const handleDatabaseClick = () => {
        if (onOpenConnectDatabase) {
            onOpenConnectDatabase();
        }
    };

    return (
        <div className="h-screen w-screen overflow-hidden bg-[#2e2b3c] text-white flex flex-col font-sans">
            {/* Main Desktop Area (Window Manager) */}
            <div className="flex-1 relative overflow-hidden">
                {/* Background Elements for "Tech" feel */}
                <div className="absolute inset-0 pointer-events-none opacity-20">
                    <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600 rounded-full blur-[120px]" />
                    <div className="absolute bottom-1/3 right-1/4 w-64 h-64 bg-indigo-600 rounded-full blur-[100px]" />
                </div>

                {/* Window Container */}
                <div className="absolute inset-2 bottom-14 bg-[#2e2b3c]/80 backdrop-blur-md rounded-xl border border-white/5 shadow-2xl overflow-hidden flex flex-col">
                    {/* Window Title Bar (Simulated) */}
                    <div className="h-8 bg-white/5 border-b border-white/5 flex items-center px-4 justify-between select-none">
                        <div className="flex items-center gap-2">
                            <span className="text-xl font-bold text-white tracking-widest font-serif">道数科技</span>
                        </div>
                    </div>

                    {/* Window Content */}
                    <div className="flex-1 relative overflow-hidden">
                        {children}

                        {/* Floating AI Analyst Window */}
                        {layout.showAIAnalyst && (
                            <AIAnalystPanel onClose={() => setLayout(prev => ({ ...prev, showAIAnalyst: false }))} />
                        )}
                    </div>
                </div>
            </div>

            {/* Taskbar / Dock */}
            <div className="h-12 bg-slate-950/80 backdrop-blur-xl border-t border-white/10 flex items-center justify-between px-4 z-50">
                {/* Start / Menu */}
                <div className="flex items-center gap-4">
                    <button
                        onClick={handleDatabaseClick}
                        className="p-2 rounded-lg hover:bg-white/10 transition-all duration-200 group relative"
                        title={dbConnection ? `已连接: ${dbConnection.database}` : "连接数据库"}
                    >
                        <div className="flex items-center gap-2">
                            <div className="text-lg font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-violet-400 group-hover:scale-105 transition-transform">
                                道数据库
                            </div>
                            {dbConnection ? (
                                <div className="flex items-center gap-1">
                                    <i className="fa-solid fa-database text-green-400 text-sm animate-pulse" />
                                    <span className="text-xs text-green-400 font-medium">{dbConnection.database}</span>
                                </div>
                            ) : (
                                <i className="fa-solid fa-database text-slate-500 text-sm group-hover:text-indigo-400 transition-colors" />
                            )}
                        </div>
                    </button>
                </div>

                {/* System Tray - Empty as requested */}
                <div className="flex items-center gap-4 text-slate-400">
                </div>
            </div>
        </div>
    );
}
