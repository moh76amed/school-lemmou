import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  userEmail?: string
  userName?: string
  userRole?: string
  onLogout?: () => void
  activePage?: string
  onNavigate?: (page: string) => void
}

export function Layout({
  children,
  userEmail,
  userName,
  userRole,
  onLogout,
  activePage = 'dashboard',
  onNavigate
}: Props) {
  // عناصر القائمة الجانبية — تُبنى حسب الدور
  const menuItems = getMenuItems(userRole)

  return (
    <div style={containerStyle}>
      {/* ============ الشريط الجانبي ============ */}
      <aside style={sidebarStyle}>
        {/* الشعار */}
        <div style={logoStyle}>
          🏫 SchoolLemmou
        </div>

        {/* القائمة */}
        <nav style={navStyle}>
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate?.(item.id)}
              style={
                activePage === item.id
                  ? { ...menuItemStyle, ...menuItemActiveStyle }
                  : menuItemStyle
              }
            >
              <span style={{ fontSize: 18 }}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* معلومات المستخدم في الأسفل */}
        <div style={userInfoStyle}>
          <div style={{ fontSize: 13, fontWeight: 'bold', marginBottom: 2 }}>
            {userName || 'مستخدم'}
          </div>
          <div style={{ fontSize: 11, opacity: 0.7, marginBottom: 8 }}>
            {userEmail}
          </div>
          <div style={roleBadgeStyle}>{getRoleLabel(userRole)}</div>
          {onLogout && (
            <button onClick={onLogout} style={logoutBtnStyle}>
              🚪 خروج
            </button>
          )}
        </div>
      </aside>

      {/* ============ المحتوى الرئيسي ============ */}
      <main style={mainStyle}>
        {children}
      </main>
    </div>
  )
}

// ============================================================
// قوائم حسب الدور
// ============================================================
function getMenuItems(role?: string) {
     if (role === 'super_admin') {
    return [
      { id: 'dashboard',    icon: '📊', label: 'لوحة التحكم' },
      { id: 'schools',      icon: '🏫', label: 'المؤسسات' },
      { id: 'school-data',  icon: '📚', label: 'بيانات المؤسسة' },
      { id: 'generate',     icon: '🚀', label: 'توليد التوقيت' },
      { id: 'users',        icon: '👥', label: 'المستخدمون' },
      { id: 'settings',     icon: '⚙️', label: 'الإعدادات' },
    ]
  }
  if (role === 'school_admin') {
    return [
      { id: 'dashboard', icon: '📊', label: 'لوحة التحكم' },
      { id: 'teachers',  icon: '👨‍🏫', label: 'الأساتذة' },
      { id: 'classes',   icon: '🎓', label: 'الأقسام' },
      { id: 'subjects',  icon: '📚', label: 'المواد' },
      { id: 'timetable', icon: '📅', label: 'التوقيت' },
      { id: 'settings',  icon: '⚙️', label: 'الإعدادات' },
    ]
  }
  if (role === 'teacher') {
    return [
      { id: 'dashboard', icon: '📊', label: 'لوحة التحكم' },
      { id: 'timetable', icon: '📅', label: 'توقيتي' },
    ]
  }
  return []
}

function getRoleLabel(role?: string) {
  switch (role) {
    case 'super_admin':  return '👑 مطوّر'
    case 'school_admin': return '🎯 مدير'
    case 'teacher':      return '👨‍🏫 أستاذ'
    case 'parent':       return '👪 ولي'
    default:             return '؟'
  }
}

// ============================================================
// الأنماط
// ============================================================
const containerStyle: React.CSSProperties = {
  display: 'flex',
  minHeight: '100vh',
  direction: 'rtl',
  fontFamily: 'Arial, sans-serif',
  background: '#f1f5f9',
}

const sidebarStyle: React.CSSProperties = {
  width: 240,
  background: '#1e293b',
  color: 'white',
  display: 'flex',
  flexDirection: 'column',
  padding: '20px 0',
  flexShrink: 0,
}

const logoStyle: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 'bold',
  textAlign: 'center',
  padding: '10px 20px 25px',
  borderBottom: '1px solid #334155',
  marginBottom: 15,
}

const navStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  padding: '0 10px',
}

const menuItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 15px',
  background: 'transparent',
  color: '#cbd5e1',
  border: 'none',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 14,
  fontFamily: 'inherit',
  textAlign: 'right',
  transition: 'all 0.15s',
}

const menuItemActiveStyle: React.CSSProperties = {
  background: '#3B82F6',
  color: 'white',
  fontWeight: 'bold',
}

const userInfoStyle: React.CSSProperties = {
  padding: '15px 20px 0',
  borderTop: '1px solid #334155',
  textAlign: 'center',
}

const roleBadgeStyle: React.CSSProperties = {
  background: '#334155',
  padding: '3px 10px',
  borderRadius: 12,
  fontSize: 11,
  display: 'inline-block',
  marginBottom: 10,
}

const logoutBtnStyle: React.CSSProperties = {
  width: '100%',
  background: '#dc2626',
  color: 'white',
  border: 'none',
  padding: '8px',
  borderRadius: 4,
  cursor: 'pointer',
  fontSize: 13,
  fontFamily: 'inherit',
  fontWeight: 'bold',
}

const mainStyle: React.CSSProperties = {
  flex: 1,
  padding: 30,
  overflowY: 'auto',
}