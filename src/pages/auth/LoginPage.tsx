import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Form,
  Input,
  Button,
  Checkbox,
  Card,
  message,
  Typography,
  Alert,
  Grid,
} from "antd";
import { UserOutlined, LockOutlined } from "@ant-design/icons";
import axios from "axios";
import { useTranslation } from "react-i18next";
import { authApi } from "../../api/auth";
import { useAuthStore } from "../../store/auth";
import { useThemeStore } from "../../store/theme";

const { useBreakpoint } = Grid;

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [pendingValues, setPendingValues] = useState<{ email: string; password: string; rememberMe: boolean } | null>(null);
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { setAuth } = useAuthStore();
  const isDark = useThemeStore((s) => s.isDark);
  const screens = useBreakpoint();
  const isMobile = !screens.sm;

  const doLogin = async (values: { email: string; password: string; rememberMe: boolean; forceLogin?: boolean }) => {
    setLoading(true);
    setSessionError("");
    try {
      const { data } = await authApi.login(values);
      setAuth(data.accessToken, data.refreshToken, data.user, data.permissions);
      setPendingValues(null);
      message.success(t("common.success"));
      navigate("/");
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 403) {
        // Лимит сессий — показываем сообщение
        const responseData = err.response.data;
        const canForceLogin = responseData?.canForceLogin === true;
        setSessionError(t(responseData?.message || "auth.sessionLimitError"));
        // Кнопку принудительного входа показываем только если у пользователя есть право
        setPendingValues(canForceLogin ? values : null);
      } else if (axios.isAxiosError(err) && err.response?.data?.message) {
        message.error(t(err.response.data.message));
      } else {
        message.error(t("auth.loginError"));
      }
    } finally {
      setLoading(false);
    }
  };

  const onFinish = async (values: { email: string; password: string; rememberMe: boolean }) => {
    await doLogin(values);
  };

  const handleForceLogin = async () => {
    if (!pendingValues) return;
    await doLogin({ ...pendingValues, forceLogin: true });
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: isDark ? "#0a0a0a" : "#e8eaed",
        padding: isMobile ? 16 : 0,
      }}
    >
      <Card
        style={{
          width: isMobile ? "100%" : 400,
          maxWidth: 400,
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        }}
      >
        <Typography.Title
          level={isMobile ? 3 : 2}
          style={{ textAlign: "center", marginBottom: 32 }}
        >
          SLP CRM
        </Typography.Title>
        {sessionError && (
          <Alert
            // Кнопка под текстом, а не в action: сбоку она сжимает текст в узкий столбик
            title={
              <>
                <div>{sessionError}</div>
                {pendingValues && (
                  <Button
                    block
                    size="small"
                    danger
                    loading={loading}
                    onClick={handleForceLogin}
                    style={{ marginTop: 8, height: "auto", whiteSpace: "normal" }}
                  >
                    {t("auth.forceLogin")}
                  </Button>
                )}
              </>
            }
            type="warning"
            showIcon
            style={{ marginBottom: 16, alignItems: "flex-start" }}
            closable
            onClose={() => { setSessionError(""); setPendingValues(null); }}
          />
        )}
        <Form onFinish={onFinish} initialValues={{ rememberMe: false }}>
          <Form.Item
            name="email"
            rules={[{ required: true, type: "email", message: "Email" }]}
          >
            <Input
              prefix={<UserOutlined />}
              placeholder={t("auth.email")}
              size="large"
            />
          </Form.Item>
          <Form.Item
            name="password"
            rules={[{ required: true, message: t("auth.password") }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder={t("auth.password")}
              size="large"
            />
          </Form.Item>
          <Form.Item name="rememberMe" valuePropName="checked">
            <Checkbox>{t("auth.rememberMe")}</Checkbox>
          </Form.Item>
          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              block
              size="large"
              loading={loading}
            >
              {t("auth.loginButton")}
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}
