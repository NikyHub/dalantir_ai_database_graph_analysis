import { createContext, useState, useEffect, useContext } from "react";
import { Toast } from "@douyinfe/semi-ui";
import { userAPI, setAuthToken, clearAuth } from "../api/client";

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // 从 localStorage 加载用户信息并验证
  useEffect(() => {
    const loadUser = async () => {
      try {
        const token = localStorage.getItem("auth_token");
        const userData = localStorage.getItem("user_data");
        
        if (token && userData) {
          const parsedUser = JSON.parse(userData);
          setUser(parsedUser);
          setIsAuthenticated(true);
          
          // 尝试刷新用户信息（验证 token 是否有效）
          try {
            const freshUser = await userAPI.getMe();
            if (freshUser.success && freshUser.user) {
              const updatedUser = freshUser.user;
              localStorage.setItem("user_data", JSON.stringify(updatedUser));
              setUser(updatedUser);
            }
          } catch (error) {
            // Token 可能过期，但保持本地状态
            console.warn("Failed to refresh user:", error);
          }
        }
      } catch (error) {
        console.error("Failed to load user:", error);
        clearAuth();
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, []);

  // 手机号验证码登录（新增）
  const login = async (userData, token) => {
    try {
      // 保存 token 和用户信息
      localStorage.setItem("auth_token", token);
      localStorage.setItem("user_data", JSON.stringify(userData));
      
      setUser(userData);
      setIsAuthenticated(true);
      
      return userData;
    } catch (error) {
      console.error("Login error:", error);
      throw error;
    }
  };

  // 邮箱密码登录（保留旧方法）
  const emailLogin = async (email, password) => {
    try {
      const response = await userAPI.login(email, password);
      
      if (!response.success) {
        throw new Error(response.error || "Login failed");
      }
      
      // 保存 token 和用户信息
      setAuthToken(response.token);
      localStorage.setItem("user_data", JSON.stringify(response.user));
      
      setUser(response.user);
      setIsAuthenticated(true);
      
      Toast.success("登录成功");
      return response.user;
    } catch (error) {
      console.error("Login error:", error);
      Toast.error(error.message || "登录失败，请重试");
      throw error;
    }
  };

  // 注册
  const register = async (email, password, nickname, subscription_plan = "free") => {
    try {
      const response = await userAPI.register({
        email,
        password,
        nickname,
        subscription_plan
      });
      
      if (!response.success) {
        throw new Error(response.error || "Registration failed");
      }
      
      // 保存 token 和用户信息
      setAuthToken(response.token);
      localStorage.setItem("user_data", JSON.stringify(response.user));
      
      setUser(response.user);
      setIsAuthenticated(true);
      
      Toast.success("注册成功");
      return response.user;
    } catch (error) {
      console.error("Register error:", error);
      Toast.error(error.message || "注册失败，请重试");
      throw error;
    }
  };

  // 模拟登录（开发用）
  const mockLogin = async (plan = "free") => {
    try {
      const response = await userAPI.mockLogin(plan);
      
      if (!response.success) {
        throw new Error(response.error || "Mock login failed");
      }
      
      // 保存 token 和用户信息
      setAuthToken(response.token);
      localStorage.setItem("user_data", JSON.stringify(response.user));
      
      setUser(response.user);
      setIsAuthenticated(true);
      
      const planName = plan === "free" ? "免费版" : plan === "pro" ? "专业版" : "企业版";
      Toast.success(`已使用${planName}登录`);
      return response.user;
    } catch (error) {
      console.error("Mock login error:", error);
      Toast.error(error.message || "模拟登录失败");
      throw error;
    }
  };

  // 登出
  const logout = () => {
    clearAuth();
    setUser(null);
    setIsAuthenticated(false);
    Toast.success("已退出登录");
  };

  // 更新用户信息
  const updateProfile = async (data) => {
    try {
      const response = await userAPI.updateMe(data);
      
      if (!response.success) {
        throw new Error(response.error || "Update failed");
      }
      
      const updatedUser = response.user;
      localStorage.setItem("user_data", JSON.stringify(updatedUser));
      setUser(updatedUser);
      
      Toast.success("信息更新成功");
      return updatedUser;
    } catch (error) {
      console.error("Update error:", error);
      Toast.error(error.message || "更新失败，请重试");
      throw error;
    }
  };

  // 刷新用户信息
  const refreshUser = async () => {
    try {
      const response = await userAPI.getMe();
      
      if (!response.success) {
        throw new Error(response.error || "Refresh failed");
      }
      
      const updatedUser = response.user;
      localStorage.setItem("user_data", JSON.stringify(updatedUser));
      setUser(updatedUser);
      
      return updatedUser;
    } catch (error) {
      console.error("Refresh error:", error);
      // 如果刷新失败，可能token过期，清除登录状态
      if (error.status === 401 || error.status === 403) {
        logout();
      }
      throw error;
    }
  };

  // 增加AI使用次数（本地更新，后端会在 AI 分析时自动增加）
  const incrementAIUsage = () => {
    if (!user) return;

    const updatedUser = {
      ...user,
      ai_analysis_count: user.ai_analysis_count + 1,
    };
    
    localStorage.setItem("user_data", JSON.stringify(updatedUser));
    setUser(updatedUser);
    
    return updatedUser;
  };

  // 检查AI使用限制
  const checkAILimit = () => {
    if (!user) return false;
    return user.ai_analysis_count < user.ai_analysis_limit;
  };

  // 检查表数量限制
  const checkTableLimit = (currentCount) => {
    if (!user) return false;
    return currentCount <= user.max_tables;
  };

  // 获取剩余AI次数
  const getRemainingAI = () => {
    if (!user) return 0;
    return Math.max(0, user.ai_analysis_limit - user.ai_analysis_count);
  };

  // 获取用户统计信息
  const getUserStats = async () => {
    try {
      const response = await userAPI.getStats();
      
      if (!response.success) {
        throw new Error(response.error || "Failed to get stats");
      }
      
      return response.stats;
    } catch (error) {
      console.error("Get stats error:", error);
      throw error;
    }
  };

  // 检查是否需要升级
  const needsUpgrade = (feature) => {
    if (!user) return true;
    
    const plan = user.subscription_plan;
    
    // 根据不同功能检查是否需要升级
    switch (feature) {
      case 'ai_analysis':
        return !checkAILimit();
      case 'tables':
        return false; // 需要传入当前表数量
      case 'collaboration':
        return plan === 'free';
      case 'export':
        return plan === 'free';
      default:
        return false;
    }
  };

  // 获取升级建议
  const getUpgradeSuggestion = () => {
    if (!user) return null;
    
    const plan = user.subscription_plan;
    
    if (plan === 'free') {
      return {
        current: 'free',
        suggested: 'pro',
        reason: '解锁更多 AI 分析次数和协作功能',
        benefits: [
          '50次 AI 分析/月',
          '最多 50 张表',
          '团队协作（3人）',
          '无水印导出'
        ]
      };
    } else if (plan === 'pro') {
      return {
        current: 'pro',
        suggested: 'enterprise',
        reason: '获得无限制使用和优先支持',
        benefits: [
          '无限 AI 分析',
          '无限表数量',
          '无限团队协作',
          '优先技术支持',
          'API 访问'
        ]
      };
    }
    
    return null;
  };

  const value = {
    user,
    loading,
    isAuthenticated,
    login,
    emailLogin,
    register,
    mockLogin,
    logout,
    updateProfile,
    refreshUser,
    incrementAIUsage,
    checkAILimit,
    checkTableLimit,
    getRemainingAI,
    getUserStats,
    needsUpgrade,
    getUpgradeSuggestion,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;