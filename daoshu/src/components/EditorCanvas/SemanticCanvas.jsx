import { useDiagram } from "../../hooks";
import { motion } from "framer-motion";

export default function SemanticCanvas() {
    const { semanticGroups, tables, setViewMode, setTransform } = useDiagram();

    // Helper to get table details for a group
    const getGroupTables = (group) => {
        return group.tables.map(tableId => tables.find(t => t.id === tableId)).filter(Boolean);
    };

    if (!semanticGroups || semanticGroups.length === 0) {
        return (
            <div className="h-full w-full flex flex-col items-center justify-center text-slate-400">
                <div className="text-6xl mb-4 opacity-20">
                    <i className="fa-solid fa-network-wired" />
                </div>
                <h2 className="text-xl font-semibold mb-2">暂无语义视图</h2>
                <p className="max-w-md text-center">
                    请在右侧 "AI 分析师" 面板中运行全库体检，AI 将自动为您生成业务模块视图。
                </p>
            </div>
        );
    }

    return (
        <div className="h-full w-full overflow-auto bg-slate-900 p-8 relative">
            <div className="absolute top-6 right-8 z-10">
                <button
                    onClick={() => setViewMode("physical")}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-lg transition-colors"
                >
                    <i className="fa-solid fa-arrow-left" />
                    <span>返回画布</span>
                </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-12">
                {semanticGroups.map((group) => (
                    <motion.div
                        key={group.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="glass-panel p-6 rounded-xl border border-indigo-500/30 hover:border-indigo-400 transition-colors cursor-pointer group relative overflow-hidden"
                        onClick={() => {
                            // Zoom to this group's tables (simple implementation: switch to physical and zoom to first table)
                            // In a real implementation, we would calculate the bounding box of the group
                            if (group.tables.length > 0) {
                                const firstTable = tables.find(t => t.id === group.tables[0]);
                                if (firstTable) {
                                    setTransform(prev => ({ ...prev, pan: { x: -firstTable.x + window.innerWidth / 2, y: -firstTable.y + window.innerHeight / 2 }, zoom: 1 }));
                                    setViewMode("physical");
                                }
                            }
                        }}
                    >
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                            <i className="fa-solid fa-cube text-6xl text-indigo-500" />
                        </div>

                        <h3 className="text-xl font-bold text-indigo-300 mb-2">{group.name}</h3>
                        <p className="text-sm text-slate-400 mb-4">{group.description || "业务模块"}</p>

                        <div className="space-y-2">
                            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">包含表 ({group.tables.length})</div>
                            <div className="flex flex-wrap gap-2">
                                {getGroupTables(group).slice(0, 6).map(table => (
                                    <span key={table.id} className="px-2 py-1 bg-slate-800 rounded text-xs text-slate-300 border border-slate-700">
                                        {table.name}
                                    </span>
                                ))}
                                {group.tables.length > 6 && (
                                    <span className="px-2 py-1 bg-slate-800/50 rounded text-xs text-slate-500">
                                        +{group.tables.length - 6}
                                    </span>
                                )}
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
}
