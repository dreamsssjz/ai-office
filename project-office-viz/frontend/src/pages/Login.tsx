// 登录页：玻璃拟态卡片 + Canvas 粒子背景
import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

// 简单粒子背景（Canvas）
function ParticleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    let animId: number

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    // 粒子数据
    const PARTICLE_COUNT = 60
    const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      r: Math.random() * 2 + 1,
    }))

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // 连线
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x
          const dy = particles[i].y - particles[j].y
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist < 120) {
            ctx.beginPath()
            ctx.strokeStyle = `rgba(0, 212, 255, ${0.15 * (1 - dist / 120)})`
            ctx.lineWidth = 0.5
            ctx.moveTo(particles[i].x, particles[i].y)
            ctx.lineTo(particles[j].x, particles[j].y)
            ctx.stroke()
          }
        }
      }

      // 粒子
      particles.forEach((p) => {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(0, 212, 255, 0.5)'
        ctx.fill()

        p.x += p.vx
        p.y += p.vy
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1
      })

      animId = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}
    />
  )
}

export default function Login() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.message || '用户名或密码错误')
      }

      const { token } = await res.json()
      localStorage.setItem('token', token)
      navigate('/office')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '登录失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  // 输入框聚焦样式
  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 16px',
    background: '#0D1526',
    border: '1px solid #1E3A5F',
    borderRadius: 8,
    color: '#F1F5F9',
    fontSize: 14,
    outline: 'none',
    transition: 'border-color 0.2s, box-shadow 0.2s',
  }

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <ParticleCanvas />

      {/* 登录卡片 */}
      <div style={{
        position: 'relative', zIndex: 1,
        width: 420, padding: '40px 36px',
        background: 'rgba(26, 34, 53, 0.85)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(0, 212, 255, 0.2)',
        borderRadius: 16,
        boxShadow: '0 8px 40px rgba(0, 0, 0, 0.5), 0 0 60px rgba(0, 212, 255, 0.05)',
        animation: 'slideUp 0.4s ease-out',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🧠</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#F1F5F9', letterSpacing: '0.05em' }}>
            AI OFFICE
          </div>
          <div style={{ fontSize: 13, color: '#94A3B8', marginTop: 4 }}>智能员工管理平台</div>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* 用户名 */}
          <div>
            <input
              type="text"
              placeholder="👤  用户名"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              style={inputStyle}
              onFocus={(e) => {
                e.target.style.borderColor = '#00D4FF'
                e.target.style.boxShadow = '0 0 0 2px rgba(0, 212, 255, 0.15)'
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#1E3A5F'
                e.target.style.boxShadow = 'none'
              }}
            />
          </div>

          {/* 密码 */}
          <div>
            <input
              type="password"
              placeholder="🔒  密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={inputStyle}
              onFocus={(e) => {
                e.target.style.borderColor = '#00D4FF'
                e.target.style.boxShadow = '0 0 0 2px rgba(0, 212, 255, 0.15)'
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#1E3A5F'
                e.target.style.boxShadow = 'none'
              }}
            />
          </div>

          {/* 错误提示 */}
          {error && (
            <div style={{ fontSize: 13, color: '#F87171', padding: '8px 12px', background: 'rgba(248, 113, 113, 0.1)', borderRadius: 6, border: '1px solid rgba(248, 113, 113, 0.2)' }}>
              {error}
            </div>
          )}

          {/* 登录按钮 */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%', padding: '12px 0', marginTop: 8,
              background: loading ? '#1E3A5F' : 'linear-gradient(135deg, #00D4FF, #7C3AED)',
              border: 'none', borderRadius: 8,
              color: '#fff', fontSize: 15, fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'opacity 0.2s, transform 0.1s',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}
            onMouseEnter={(e) => { if (!loading) (e.target as HTMLButtonElement).style.opacity = '0.9' }}
            onMouseLeave={(e) => { (e.target as HTMLButtonElement).style.opacity = '1' }}
          >
            {loading ? (
              <>
                <span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite', display: 'inline-block' }} />
                验证中...
              </>
            ) : '登 录 系 统'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 24, fontSize: 12, color: '#374151' }}>
          © 2026 AI Office Platform
        </div>
      </div>
    </div>
  )
}
