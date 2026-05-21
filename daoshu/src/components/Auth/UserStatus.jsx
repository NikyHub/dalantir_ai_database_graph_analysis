import { useState } from "react";
import { Tag, Tooltip, Modal, Button, Progress } from "@douyinfe/semi-ui";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function UserStatus() {
  const { user, isAuthenticated, logout } = useAuth();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const navigate = useNavigate();

  if (!isAuthenticated || !user) {
    return null;
  }

  const getPlanName = (plan) => {
    switch (plan) {
      case "free":
        return "免费版";
      case "pro":
        return "专业版";
      case "enterprise":
        return "企业版";
      default:
        return plan;
    }
  };

  const getPlanColor = (plan) => {
    switch (plan) {
      case "free":
        return "grey";
      case "pro":
        return "blue";
      case "enterprise":
        return "violet";
      default:
        return "grey";
    }
  };

  const aiUsagePercent = user.ai_analysis_limit > 0
    ? (user.ai_analysis_count / user.ai_analysis_limit) * 100
    : 0;

  const remainingAI = Math.max(0, user.ai_analysis_limit - user.ai_analysis_count);

  // 只在有付费订阅时显示（pro或enterprise）
  const hasSubscription = user.subscription_plan === "pro" || user.subscription_plan === "enterprise";

  return (
    <>
      {hasSubscription && (
        <div className="flex items-center gap-3">
          {/* 套餐标签 */}
          <Tooltip
            content={
              <div className="text-xs">
                <div><strong>当前套餐:</strong> {getPlanName(user.subscription_plan)}</div>
                <div><strong>AI分析:</strong> {user.ai_analysis_count}/{user.ai_analysis_limit}</div>
                <div><strong>最大表数:</strong> {user.max_tables}</div>
              </div>
            }
          >
            <Tag
              color={getPlanColor(user.subscription_plan)}
              size="large"
              style={{ cursor: "pointer" }}
              onClick={() => setShowUpgradeModal(true)}
            >
              {getPlanName(user.subscription_plan)}
            </Tag>
          </Tooltip>

          {/* AI使用情况 */}
          {user.subscription_plan !== "enterprise" && (
            <Tooltip
              content={
                <div className="text-xs">
                  <div>剩余 {remainingAI} 次AI分析</div>
                  <div className="mt-1">
                    <Progress
                      percent={aiUsagePercent}
                      showInfo={false}
                      stroke={aiUsagePercent > 80 ? "#EF4444" : "#6366F1"}
                      style={{ width: 120 }}
                    />
                  </div>
                </div>
              }
            >
              <Tag
                color={remainingAI === 0 ? "red" : remainingAI < 5 ? "orange" : "green"}
                size="large"
                style={{ cursor: "pointer" }}
                onClick={() => remainingAI === 0 && setShowUpgradeModal(true)}
              >
                <i className="fa-solid fa-robot mr-1" />
                {remainingAI}次
              </Tag>
            </Tooltip>
          )}
        </div>
      )}

      {/* 升级弹窗 */}
      <Modal
        title="升级套餐"
        visible={showUpgradeModal}
        onCancel={() => setShowUpgradeModal(false)}
        footer={null}
        width={600}
      >
        <div className="space-y-6">
          <div className="text-center">
            <h3 className="text-xl font-semibold mb-2">
              {remainingAI === 0 ? "AI分析次数已用完" : "升级获取更多功能"}
            </h3>
            <p className="text-gray-600">
              选择适合您的套餐，解锁更多强大功能
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 免费版 */}
            <div className={`border-2 rounded-lg p-4 ${user.subscription_plan === "free" ? "border-indigo-500 bg-indigo-50" : "border-gray-200"}`}>
              <div className="text-center mb-4">
                <h4 className="font-semibold text-lg">免费版</h4>
                <div className="text-2xl font-bold mt-2">¥0</div>
                <div className="text-sm text-gray-600">永久免费</div>
              </div>
              <ul className="space-y-2 text-sm">
                <li>✓ 3次AI分析/月</li>
                <li>✓ 最多5张表</li>
                <li>✓ 基础功能</li>
              </ul>
              {user.subscription_plan === "free" && (
                <div className="mt-4 text-center text-sm text-indigo-600 font-semibold">
                  当前套餐
                </div>
              )}
            </div>

            {/* 专业版 */}
            <div className={`border-2 rounded-lg p-4 ${user.subscription_plan === "pro" ? "border-indigo-500 bg-indigo-50" : "border-gray-200"}`}>
              <div className="text-center mb-4">
                <h4 className="font-semibold text-lg">专业版</h4>
                <div className="text-2xl font-bold mt-2">¥299</div>
                <div className="text-sm text-gray-600">/月</div>
              </div>
              <ul className="space-y-2 text-sm">
                <li>✓ 50次AI分析/月</li>
                <li>✓ 最多50张表</li>
                <li>✓ 完整功能</li>
                <li>✓ 邮件支持</li>
              </ul>
              {user.subscription_plan === "pro" ? (
                <div className="mt-4 text-center text-sm text-indigo-600 font-semibold">
                  当前套餐
                </div>
              ) : (
                <Button
                  block
                  theme="solid"
                  type="primary"
                  className="mt-4"
                  onClick={() => {
                    setShowUpgradeModal(false);
                    navigate("/payment");
                  }}
                >
                  立即升级
                </Button>
              )}
            </div>

            {/* 企业版 */}
            <div className={`border-2 rounded-lg p-4 ${user.subscription_plan === "enterprise" ? "border-indigo-500 bg-indigo-50" : "border-gray-200"}`}>
              <div className="text-center mb-4">
                <h4 className="font-semibold text-lg">企业版</h4>
                <div className="text-2xl font-bold mt-2">¥1,999</div>
                <div className="text-sm text-gray-600">/月</div>
              </div>
              <ul className="space-y-2 text-sm">
                <li>✓ 无限AI分析</li>
                <li>✓ 无限表数量</li>
                <li>✓ 所有功能</li>
                <li>✓ 优先支持</li>
              </ul>
              {user.subscription_plan === "enterprise" ? (
                <div className="mt-4 text-center text-sm text-indigo-600 font-semibold">
                  当前套餐
                </div>
              ) : (
                <Button
                  block
                  theme="solid"
                  type="primary"
                  className="mt-4"
                  onClick={() => {
                    setShowUpgradeModal(false);
                    navigate("/payment");
                  }}
                >
                  联系销售
                </Button>
              )}
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}