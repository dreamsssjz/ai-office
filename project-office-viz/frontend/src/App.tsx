// App.tsx：路由配置 + 鉴权守卫
import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import Office from './pages/Office'

// 检查 token 是否存在且未过期（解析 JWT payload 的 exp 字段）
function isTokenValid(): boolean {
  const token = localStorage.getItem('token')
  if (!token) return false
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    if (payload.exp && Date.now() / 1000 > payload.exp) {
      localStorage.removeItem('token')
      return false
    }
    return true
  } catch {
    return false
  }
}

// 鉴权守卫：未登录或 token 过期跳转 /login
function PrivateRoute({ children }: { children: React.ReactNode }) {
  return isTokenValid() ? <>{children}</> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/office"
          element={
            <PrivateRoute>
              <Office />
            </PrivateRoute>
          }
        />
        {/* 默认跳转 */}
        <Route path="*" element={<Navigate to="/office" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
