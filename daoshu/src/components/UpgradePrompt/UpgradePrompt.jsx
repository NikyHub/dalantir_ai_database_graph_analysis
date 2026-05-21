import { Modal, Button } from "@douyinfe/semi-ui";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function UpgradePrompt({ visible, onClose, reason = "ai_limit" }) {
  const { user, getUpgradeSuggestion } = useAuth();
  const navigate = useNavigate();
  
  const suggestion = getUpgradeSuggestion();
  
  if (!suggestion) return null;
  
  const reasons = {
    ai_limit: {
      title: "AI 分析次数已用完",
      description: `您本月的 AI 分析次数已达到上限（${user?.ai_analysis_limit || 0}次）`,
      icon: "🤖"
    },
    table_limit: {
      title: "表数量已达上限",
      description: `您的套餐最多支持 ${user?.max_tables || 0} 张表`,
      icon: "📊"
    },
    collaboration: {
      title: "需要协作功能",
      description: "团队协作功能仅在专业版及以上可用",
      icon: "👥"
    },
    export: {
      title: "无水印导出",
      description: "免费版导出会包含水印，升级后可去除",
      icon: "📤"
    }
  };
  
  const currentReason = reasons[reason] || reasons.ai_limit;
  
  const plans = {
    pro: {
      name: "专业版",
      price: "¥299",
      period: "/月",
      color: "from-blue-500 to-purple-500"
    },
    enterprise: {
      name: "企业版",
      price: "¥1,999",
      period: "/月",
      color: "from-purple-500 to-pink-500"
    }
  };
  
  const suggestedPlan = plans[suggestion.suggested];
  
  return (
    <Modal
      visible={visible}
      onCancel={onClose}
      footer={null}
      width={500}
      centered
      bodyStyle={{ padding: '32px' }}
    >
      <div className="text-center">
        {/* Icon */}
        <div className="text-6xl mb-4">{currentReason.icon}</div>
        
        {/* Title */}
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {currentReason.title}
        </h2>
        
        {/* Description */}
        <p className="text-gray-600 mb-6">
          {currentReason.description}
        </p>
        
        {/* Upgrade Card */}
        <div className="bg-gradient-to-br from-gray-50 to-white border border-gray-200 rounded-xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xl font-bold text-gray-900">
                {suggestedPlan.name}
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                {suggestion.reason}
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-500">
                {suggestedPlan.price}
              </div>
              <div className="text-sm text-gray-500">{suggestedPlan.period}</div>
            </div>
          </div>
          
          {/* Benefits */}
          <div className="space-y-2 text-left">
            {suggestion.benefits.map((benefit, index) => (
              <div key={index} className="flex items-start">
                <svg
                  className="w-5 h-5 text-green-500 mr-2 mt-0.5 flex-shrink-0"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                <span className="text-sm text-gray-700">{benefit}</span>
              </div>
            ))}
          </div>
        </div>
        
        {/* Actions */}
        <div className="flex gap-3">
          <Button
            block
            size="large"
            onClick={onClose}
            style={{
              background: 'white',
              color: '#6B7280',
              border: '1px solid #E5E7EB'
            }}
          >
            稍后再说
          </Button>
          <Button
            block
            size="large"
            theme="solid"
            onClick={() => {
              navigate('/#pricing');
              onClose();
            }}
            style={{
              background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
              border: 'none'
            }}
          >
            立即升级
          </Button>
        </div>
        
        {/* Footer */}
        <p className="text-xs text-gray-500 mt-4">
          升级后立即生效 · 随时可以取消
        </p>
      </div>
    </Modal>
  );
}