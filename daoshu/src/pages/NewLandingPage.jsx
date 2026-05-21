import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, Modal, Select, Avatar, Dropdown, Toast } from "@douyinfe/semi-ui";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import LoginRegisterModal from "../components/Auth/LoginRegisterModal";

export default function NewLandingPage() {
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState("free");
  const navigate = useNavigate();
  const { user, isAuthenticated, mockLogin, logout } = useAuth();

  const handleSubscribe = () => {
    if (!isAuthenticated) {
      Toast.warning("请先登录后再订阅");
      setShowLoginModal(true);
    } else {
      // 跳转到支付页面
      navigate('/payment');
    }
  };

  const handleEnterpriseContact = () => {
    // 滚动到页面底部联系方式
    const footer = document.querySelector('footer');
    if (footer) {
      footer.scrollIntoView({ behavior: 'smooth' });
      Toast.success("请通过下方邮箱联系我们");
    }
  };

  const coreFeatures = [
    {
      icon: "🔌",
      title: "一键连接数据库",
      description: "重构数据库结构如此简单",
      gradient: "from-blue-500 to-cyan-500"
    },
    {
      icon: "🧠",
      title: "道数算法【自研】",
      description: "载入数据供算法建模，让高维世界不再神秘",
      gradient: "from-purple-500 to-pink-500"
    },
    {
      icon: "🤖",
      title: "多LLM模型接入",
      description: '支持多个LLM模型接入，AI洞察"天机"易如反掌',
      gradient: "from-orange-500 to-red-500"
    },
    {
      icon: "⚡",
      title: "智能决策执行",
      description: "决策自动执行与人工审批，让效率更效率（功能更新中）",
      gradient: "from-green-500 to-emerald-500"
    }
  ];

  const plans = [
    {
      name: "专业版",
      price: "799",
      period: "/月",
      features: [
        "无限AI分析",
        "无限表数量",
        "所有功能",
        "优先技术支持",
        "一键连接数据库",
        "道数算法建模",
        "多LLM模型接入",
        "智能决策执行"
      ],
      cta: "立即订阅",
      popular: true,
      type: "subscription"
    },
    {
      name: "企业定制版",
      price: "联系咨询",
      period: "",
      features: [
        "本地化私有部署",
        "1v1专属服务",
        "定制化功能开发",
        "AI Agent智能体搭建",
        "决策落地与执行支持",
        "专属技术团队对接",
        "数据安全保障",
        "长期技术支持"
      ],
      cta: "联系咨询",
      popular: false,
      type: "enterprise"
    }
  ];

  return (
    <div className="min-h-screen bg-[#0A0A1B] text-white">
      {/* Navbar */}
      <nav className="fixed top-0 w-full bg-[#0A0A1B]/80 backdrop-blur-md border-b border-white/5 z-50">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
                <span className="text-white font-bold text-sm">道</span>
              </div>
              <span className="text-lg font-medium text-white">道数科技</span>
            </Link>
            <div className="flex items-center space-x-4">
              <a href="#features" className="hidden md:block text-sm text-gray-400 hover:text-white transition-colors">
                产品
              </a>
              <a href="#pricing" className="hidden md:block text-sm text-gray-400 hover:text-white transition-colors">
                定价
              </a>
              {isAuthenticated ? (
                <Dropdown
                  render={
                    <Dropdown.Menu>
                      <Dropdown.Item onClick={() => navigate('/dashboard')}>
                        用户中心
                      </Dropdown.Item>
                      <Dropdown.Item onClick={() => navigate('/editor')}>
                        入道
                      </Dropdown.Item>
                      <Dropdown.Divider />
                      <Dropdown.Item onClick={logout} type="danger">
                        退出登录
                      </Dropdown.Item>
                    </Dropdown.Menu>
                  }
                >
                  <div className="flex items-center gap-2 cursor-pointer px-3 py-2 rounded-lg hover:bg-white/5 transition-colors">
                    <span className="text-sm text-gray-300">
                      用户{user?.phone ? user.phone.slice(-4) : (user?.email ? user.email.split('@')[0] : user?.nickname)}
                    </span>
                  </div>
                </Dropdown>
              ) : (
                <button
                  onClick={() => setShowLoginModal(true)}
                  className="px-6 py-2 bg-gradient-to-r from-lime-400 to-emerald-400 text-gray-900 rounded-lg text-sm font-bold hover:from-lime-500 hover:to-emerald-500 transition-all shadow-lg shadow-lime-500/50 hover:shadow-lime-500/70 animate-pulse"
                >
                  登录/注册
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section with Glow Effect */}
      <section className="relative pt-32 pb-20 px-6 overflow-hidden">
        {/* Glow Effect */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[400px]">
          <div className="absolute inset-0 bg-gradient-to-r from-purple-600/30 via-blue-500/30 to-purple-600/30 blur-[120px] rounded-full"></div>
        </div>
        
        <div className="relative max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-full mb-8"
          >
            <span className="text-sm text-gray-300">✨ 使用国产大模型进行数据重构</span>
          </motion.div>
          
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-6xl md:text-7xl font-bold mb-6 leading-tight"
          >
            用道数科技
            <br />
            洞见高维数据
          </motion.h1>
          

        </div>
      </section>

      {/* Data Insight Section */}
      <section className="py-32 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
          >
            <div className="inline-block px-6 py-3 bg-gradient-to-r from-blue-500/20 to-purple-500/20 border border-blue-500/30 rounded-full mb-8">
              <span className="text-lg text-blue-200">打破部门数据孤岛</span>
            </div>
            <h2 className="text-5xl md:text-6xl font-bold mb-16 bg-gradient-to-r from-white via-blue-100 to-purple-100 bg-clip-text text-transparent leading-tight">
              数据到执行不再止于表格
            </h2>
          </motion.div>
        </div>
      </section>

      {/* Video Section */}
      <section className="py-16 px-6">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
          >
            <video
              className="w-full aspect-video rounded-2xl shadow-2xl"
              controls
            >
              <source src="/宣传片.mp4" type="video/mp4" />
              您的浏览器不支持视频播放
            </video>
          </motion.div>
        </div>
      </section>

      {/* Core Features Section */}
      <section id="features" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <div className="inline-block px-6 py-3 bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-full mb-6">
              <span className="text-sm text-blue-300">核心功能</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
              强大的功能，简单的操作
            </h2>
            <p className="text-lg text-gray-400 max-w-2xl mx-auto">
              道数科技为您提供全方位的数据分析和决策支持
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {coreFeatures.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="group relative bg-white/5 border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-all duration-300"
              >
                {/* Gradient Background on Hover */}
                <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-5 rounded-2xl transition-opacity duration-300`}></div>
                
                <div className="relative">
                  <div className={`w-16 h-16 rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center text-3xl mb-6 group-hover:scale-110 transition-transform duration-300`}>
                    {feature.icon}
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-3">
                    {feature.title}
                  </h3>
                  <p className="text-gray-400 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <div className="inline-block px-6 py-3 bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/20 rounded-full mb-6">
              <span className="text-sm text-purple-300">灵活定价</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
              简单透明的定价
            </h2>
            <p className="text-lg text-gray-400 max-w-2xl mx-auto">
              选择适合您的方案，从个人到企业，我们都能满足您的需求
            </p>
          </motion.div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            {plans.map((plan, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                className={`relative bg-white/5 rounded-2xl p-8 ${
                  plan.popular
                    ? 'border-2 border-purple-500/50 shadow-lg shadow-purple-500/20'
                    : plan.type === 'enterprise'
                    ? 'border-2 border-blue-500/50 shadow-lg shadow-blue-500/20'
                    : 'border border-white/10'
                }`}
              >
                {plan.popular && (
                  <div className="bg-gradient-to-r from-purple-500 to-blue-500 text-white text-xs font-medium px-3 py-1 rounded-full inline-block mb-4">
                    推荐
                  </div>
                )}
                {plan.type === 'enterprise' && (
                  <div className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-xs font-medium px-3 py-1 rounded-full inline-block mb-4">
                    企业首选
                  </div>
                )}
                <h3 className="text-2xl font-bold text-white mb-2">
                  {plan.name}
                </h3>
                <div className="mb-6">
                  {plan.type === 'enterprise' ? (
                    <span className="text-4xl font-bold text-white">
                      {plan.price}
                    </span>
                  ) : (
                    <>
                      {/* 🔥 限时免费标签 */}
                      <div className="inline-block bg-gradient-to-r from-red-500 to-orange-500 text-white px-3 py-1 rounded-full text-xs font-bold mb-3 animate-pulse">
                        🎉 限时免费
                      </div>
                      {/* 🔥 原价划线 + 免费价格 */}
                      <div className="flex items-center justify-start gap-3 mb-1">
                        <span className="text-3xl font-bold text-gray-500 line-through">
                          ¥{plan.price}
                        </span>
                        <span className="text-5xl font-bold text-green-400">
                          ¥0
                        </span>
                      </div>
                      <span className="text-gray-400 text-sm">公测期间免费使用</span>
                    </>
                  )}
                </div>
                <ul className="space-y-3 mb-8">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-start text-sm">
                      <svg
                        className={`w-5 h-5 mr-2 mt-0.5 flex-shrink-0 ${
                          plan.type === 'enterprise' ? 'text-blue-400' : 'text-purple-400'
                        }`}
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="text-gray-300">{feature}</span>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={plan.type === 'enterprise' ? handleEnterpriseContact : handleSubscribe}
                  className={`w-full py-3 rounded-lg text-sm font-medium transition-colors ${
                    plan.type === 'enterprise'
                      ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white hover:from-blue-600 hover:to-cyan-600'
                      : 'bg-white text-[#0A0A1B] hover:bg-gray-100'
                  }`}
                >
                  {plan.cta}
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8 max-w-md mx-auto">
            <div>
              <h3 className="text-sm font-semibold text-white mb-3">联系</h3>
              <ul className="space-y-2">
                <li><a href="mailto:llf22134@gmail.com" className="text-sm text-gray-400 hover:text-white transition-colors">llf22134@gmail.com</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white mb-3">商务合作</h3>
              <ul className="space-y-2">
                <li><a href="mailto:llf22134@gmail.com" className="text-sm text-gray-400 hover:text-white transition-colors">llf22134@gmail.com</a></li>
              </ul>
            </div>
          </div>
        </div>
      </footer>

      {/* Login Modal */}
      <LoginRegisterModal
        visible={showLoginModal}
        onCancel={() => setShowLoginModal(false)}
      />
    </div>
  );
}
