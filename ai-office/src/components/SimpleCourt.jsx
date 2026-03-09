export default function SimpleCourt() {
  return (
    <div style={{ padding: 20, background: '#1a0f0a', minHeight: '100vh', color: '#d4a574' }}>
      <h1>🏛️ AI 朝廷</h1>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginTop: 20 }}>
        <div style={{ background: '#722F37', padding: 20, borderRadius: 8, border: '2px solid #8b7355' }}>
          <h2>朝堂</h2>
          <div style={{ fontSize: 40 }}>🪭 丞相</div>
          <div style={{ fontSize: 40 }}>📜 翰林</div>
        </div>
        <div style={{ background: '#2F4F4F', padding: 20, borderRadius: 8, border: '2px solid #8b7355' }}>
          <h2>御书房</h2>
          <div style={{ fontSize: 40 }}>🏮 礼部</div>
        </div>
        <div style={{ background: '#556B2F', padding: 20, borderRadius: 8, border: '2px solid #8b7355' }}>
          <h2>演武场</h2>
          <div style={{ fontSize: 40 }}>⚔️ 兵侍</div>
          <div style={{ fontSize: 40 }}>🗡️ 兵尚</div>
        </div>
        <div style={{ background: '#8B4513', padding: 20, borderRadius: 8, border: '2px solid #8b7355' }}>
          <h2>厢房</h2>
          <div style={{ fontSize: 40 }}>⚖️ 御史</div>
        </div>
      </div>
    </div>
  )
}
