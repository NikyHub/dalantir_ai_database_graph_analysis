import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Card, Avatar, Button, Progress, Toast, Tabs, TabPane, Empty } from "@douyinfe/semi-ui";
import { useAuth } from "../context/AuthContext";
import { motion } from "framer-motion";

export default function UserDashboard() {
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [usageHistory, setUsageHistory] = useState([]);
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      Toast.warning("请先登录");
      navigate("/");
      return;
    }
    
    fetchUserData();
  }, [isAuthenticated, navigate]);

  const fetchUserData = async () => {
    try {
      const token = localStorage.getItem("auth_token");
      
      // 获取订阅信息
      const subResponse = await fetch("/api/payments/subscription", {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      const subData = await subResponse.json();
      setSubscription(subData.subscription);

      // TODO: 获取使用历史
      // const historyResponse = await fetch("/api/users/usage-history", {
      //   headers: { "Authorization": `Bearer ${token}` }
      // });
      // const historyData = await historyResponse.json();
      // setUsageHistory(historyData.history);

    } catch (error) {
      console.error("获取用户数据失败:", error);
      Toast.error("加载数据失败");
    } finally {
      setLoading(false);
    }
  };

  const getDaysRemaining = () => {
    if (!subscription || !subscription.end_date) return 0;
    const endDate = new Date(subscription.end_date);
    const today = new Date();
    const diffTime = endDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  };

  const getSubscriptionStatus = () => {
    if (!subscription) return { text: "未订阅", color: "text-gray-400", bgColor: "bg-gray-500/20" };
    
    const daysRemaining = getDaysRemaining();
    
    if (subscription.status === "expired" || daysRemaining === 0) {
      return { text: "已过期", color: "text-red-400", bgColor: "bg-red-500/20" };
    } else if (daysRemaining <= 7) {
      return { text: "即将到期", color: "text-orange-400", bgColor: "bg-orange-500/20" };
    } else {
      return { text: "正常", color: "text-green-400", bgColor: "bg-green-500/20" };
    }
  };

  const handleRenew = () => {
    navigate("/payment");
  };

  const status = getSubscriptionStatus();
  const daysRemaining = getDaysRemaining();
  const progressPercent = subscription && subscription.end_date 
    ? Math.max(0, Math.min(100, (daysRemaining / 30) * 100))
    : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0A1B] flex items-center justify-center">
        <div className="text-white">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A1B] text-white">
      {/* Header */}
      <nav className="border-b border-white/5 bg-[#0A0A1B]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
                <span className="text-white font-bold text-sm">道</span>
              </div>
              <span className="text-lg font-medium text-white">道数科技</span>
            </Link>
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate("/editor")}
                className="px-6 py-3 bg-gradient-to-r from-lime-400 to-emerald-400 text-gray-900 rounded-lg text-base font-bold hover:from-lime-500 hover:to-emerald-500 transition-all shadow-lg shadow-lime-500/50 hover:shadow-lime-500/70 hover:scale-105 flex items-center gap-2"
              >
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
                  <span className="text-white font-bold text-xs">道</span>
                </div>
                入道
              </button>
              <Button onClick={logout} theme="borderless" style={{ color: "#ef4444" }}>
                退出登录
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-12">
        {/* User Info Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              marginBottom: "24px"
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Avatar
                  size="large"
                  src={user?.avatar_url}
                  style={{ background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" }}
                >
                  {user?.nickname?.charAt(0) || "U"}
                </Avatar>
                <div>
                  <h2 className="text-2xl font-bold text-white">{user?.nickname || "用户"}</h2>
                  <p className="text-gray-400 text-sm">{user?.phone}</p>
                </div>
              </div>
              <div className={`px-4 py-2 rounded-lg ${status.bgColor}`}>
                <span className={`text-sm font-medium ${status.color}`}>{status.text}</span>
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Subscription Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <Card
            title={<span className="text-white text-lg font-semibold">订阅信息</span>}
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              marginBottom: "24px"
            }}
            headerStyle={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}
          >
            {subscription ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <p className="text-gray-400 text-sm mb-1">当前套餐</p>
                    <p className="text-white text-xl font-bold">
                      {subscription.plan_type === "professional" ? "专业版" : "免费版"}
                    </p>
                  </div>
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <p className="text-gray-400 text-sm mb-1">剩余天数</p>
                    <p className="text-white text-xl font-bold">{daysRemaining} 天</p>
                  </div>
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <p className="text-gray-400 text-sm mb-1">到期日期</p>
                    <p className="text-white text-xl font-bold">
                      {subscription.end_date 
                        ? new Date(subscription.end_date).toLocaleDateString("zh-CN")
                        : "-"}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400 text-sm">订阅进度</span>
                    <span className="text-gray-400 text-sm">{Math.round(progressPercent)}%</span>
                  </div>
                  <Progress
                    percent={progressPercent}
                    stroke={daysRemaining <= 7 ? "#f97316" : "#8b5cf6"}
                    showInfo={false}
                    style={{ height: "8px" }}
                  />
                </div>

                {daysRemaining <= 7 && daysRemaining > 0 && (
                  <div className="bg-orange-500/10 border border-orange-500/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <svg className="w-5 h-5 text-orange-400 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <div>
                        <p className="text-orange-400 font-medium">订阅即将到期</p>
                        <p className="text-gray-400 text-sm mt-1">
                          您的订阅将在 {daysRemaining} 天后到期，请及时续费以继续使用所有功能
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {daysRemaining === 0 && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <svg className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                      </svg>
                      <div>
                        <p className="text-red-400 font-medium">订阅已过期</p>
                        <p className="text-gray-400 text-sm mt-1">
                          您的订阅已过期，请续费以继续使用所有功能
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex gap-4">
                  <Button
                    onClick={handleRenew}
                    style={{
                      background: "linear-gradient(to right, rgb(147, 51, 234), rgb(59, 130, 246))",
                      border: "none",
                      color: "white"
                    }}
                  >
                    {daysRemaining > 0 ? "续费订阅" : "立即续费"}
                  </Button>
                  <Button
                    onClick={() => navigate("/payment")}
                    theme="borderless"
                    style={{ color: "white", border: "1px solid rgba(255,255,255,0.2)" }}
                  >
                    查看套餐详情
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Empty
                  image={<div className="text-6xl">📦</div>}
                  title={<span className="text-white">暂无订阅</span>}
                  description={<span className="text-gray-400">您还没有订阅任何套餐</span>}
                />
                <Button
                  onClick={() => navigate("/payment")}
                  style={{
                    background: "linear-gradient(to right, rgb(147, 51, 234), rgb(59, 130, 246))",
                    border: "none",
                    color: "white",
                    marginTop: "16px"
                  }}
                >
                  查看套餐
                </Button>
              </div>
            )}
          </Card>
        </motion.div>

        {/* Usage History */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <Card
            title={<span className="text-white text-lg font-semibold">使用记录</span>}
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)"
            }}
            headerStyle={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}
          >
            <Tabs type="line" style={{ color: "white" }}>
              <TabPane tab="AI分析记录" itemKey="1">
                <div className="py-4">
                  <Empty
                    image={<div className="text-6xl">🤖</div>}
                    title={<span className="text-white">暂无记录</span>}
                    description={<span className="text-gray-400">您还没有使用AI分析功能</span>}
                  />
                </div>
              </TabPane>
              <TabPane tab="项目历史" itemKey="2">
                <div className="py-4">
                  <Empty
                    image={<div className="text-6xl">📊</div>}
                    title={<span className="text-white">暂无项目</span>}
                    description={<span className="text-gray-400">您还没有创建任何项目</span>}
                  />
                </div>
              </TabPane>
              <TabPane tab="支付记录" itemKey="3">
                <div className="py-4">
                  <Empty
                    image={<div className="text-6xl">💳</div>}
                    title={<span className="text-white">暂无记录</span>}
                    description={<span className="text-gray-400">您还没有任何支付记录</span>}
                  />
                </div>
              </TabPane>
            </Tabs>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
