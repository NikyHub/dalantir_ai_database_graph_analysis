import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Modal, Input, Button, Toast } from "@douyinfe/semi-ui";
import { useAuth } from "../../context/AuthContext";

export default function LoginRegisterModal({ visible, onCancel }) {
  const [phone, setPhone] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSendCode = async () => {
    if (!phone) {
      Toast.error("请输入手机号");
      return;
    }
    
    // 验证手机号格式
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!phoneRegex.test(phone)) {
      Toast.error("请输入正确的手机号");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/send-sms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone }),
      });

      const data = await response.json();
      
      if (response.ok) {
        Toast.success("验证码已发送");
        setCountdown(60);
      } else {
        Toast.error(data.message || "发送失败，请稍后重试");
      }
    } catch (error) {
      console.error("发送验证码失败:", error);
      Toast.error("发送失败，请检查网络连接");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!phone || !verifyCode) {
      Toast.error("请输入手机号和验证码");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/verify-sms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone, code: verifyCode }),
      });

      const data = await response.json();
      
      if (response.ok) {
        Toast.success("登录成功");
        login(data.user, data.token);
        onCancel();
        setPhone("");
        setVerifyCode("");
        // 跳转到用户中心
        setTimeout(() => {
          navigate('/dashboard');
        }, 500);
      } else {
        Toast.error(data.message || "验证失败，请重试");
      }
    } catch (error) {
      console.error("登录失败:", error);
      Toast.error("登录失败，请检查网络连接");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      onCancel={onCancel}
      footer={null}
      width={420}
      centered
      bodyStyle={{ 
        padding: '32px', 
        background: '#1A1A2E', 
        border: '1px solid rgba(255,255,255,0.1)' 
      }}
    >
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-white mb-2">欢迎使用道数科技</h2>
        <p className="text-sm text-gray-400 mb-6">使用手机号验证码登录/注册</p>
        
        <div className="space-y-4">
          <Input
            placeholder="请输入手机号"
            value={phone}
            onChange={setPhone}
            size="large"
            maxLength={11}
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: 'white'
            }}
          />
          
          <div className="flex gap-2">
            <Input
              placeholder="请输入验证码"
              value={verifyCode}
              onChange={setVerifyCode}
              size="large"
              maxLength={6}
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: 'white',
                flex: 1
              }}
            />
            <Button
              onClick={handleSendCode}
              disabled={countdown > 0 || loading}
              size="large"
              style={{
                background: countdown > 0 ? 'rgba(255,255,255,0.1)' : 'rgba(147, 51, 234, 0.2)',
                border: '1px solid rgba(147, 51, 234, 0.3)',
                color: 'white',
                minWidth: '100px'
              }}
            >
              {countdown > 0 ? `${countdown}秒` : '获取验证码'}
            </Button>
          </div>

          <Button
            onClick={handleLogin}
            loading={loading}
            block
            size="large"
            style={{
              background: 'linear-gradient(to right, rgb(147, 51, 234), rgb(59, 130, 246))',
              border: 'none',
              color: 'white',
              fontWeight: '500',
              marginTop: '16px'
            }}
          >
            登录/注册
          </Button>

          <p className="text-xs text-gray-500 mt-4">
            登录即表示同意
            <a href="#" className="text-purple-400 hover:text-purple-300"> 用户协议 </a>
            和
            <a href="#" className="text-purple-400 hover:text-purple-300"> 隐私政策</a>
          </p>
        </div>
      </div>
    </Modal>
  );
}
