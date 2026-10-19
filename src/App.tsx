import { useEffect, useState } from 'react'
import './App.css'
import { supabase } from './lib/supabase'
import { Layout } from './components/Layout'
import { SchoolsList } from './components/SchoolsList'
import { SchoolDataPage } from './components/SchoolDataPage'
import { GeneratePage } from './components/GeneratePage'

type Profile = {
  id: string
  email: string
  full_name: string | null
  role: string
  school_id: string | null
}

function App() {
  const [session, setSession] = useState<any>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [, setLoading] = useState(true)
  const [activePage, setActivePage] = useState('dashboard')

  // 1) الجلسة
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  // 2) البروفايل
  useEffect(() => {
    if (!session?.user) {
      setProfile(null)
      return
    }
    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => setProfile(data))
  }, [session])

  // 3) صفحة تسجيل الدخول
  if (!session) {
    return <LoginPage />
  }

  // 4) الواجهة الرئيسية
  return (
    <Layout
      userName={profile?.full_name || undefined}
      userEmail={session.user.email}
      userRole={profile?.role}
      activePage={activePage}
      onNavigate={setActivePage}
      onLogout={() => supabase.auth.signOut()}
    >
      {activePage === 'schools' ? (
        <SchoolsList />
      ) : activePage === 'school-data' ? (
        <SchoolDataPage />
      ) : activePage === 'generate' ? (
        <GeneratePage />
      ) : (
        <DashboardPlaceholder page={activePage} role={profile?.role} />
      )}
          </Layout>
  )
}

// ============================================================
// واجهة Placeholder مؤقتة — لعرض الصفحة الحالية
// ============================================================
function DashboardPlaceholder({ page, role }: { page: string; role?: string }) {
  return (
    <div>
      <h1 style={{ fontSize: 28, marginBottom: 10 }}>
        {getPageTitle(page)}
      </h1>
      <p style={{ color: '#64748b', marginBottom: 25 }}>
        مرحبًا بك في لوحة التحكم — دورك الحالي: <strong>{role}</strong>
      </p>

      <div style={cardStyle}>
        <h2 style={{ margin: 0, marginBottom: 10, fontSize: 18 }}>
          📌 هذه الصفحة قيد البناء
        </h2>
        <p style={{ margin: 0, color: '#64748b' }}>
          سنبنيها في الخطوة القادمة.
        </p>
      </div>
    </div>
  )
}

function getPageTitle(page: string): string {
  const titles: { [key: string]: string } = {
    dashboard: '📊 لوحة التحكم',
    schools:   '🏫 إدارة المؤسسات',
    users:     '👥 إدارة المستخدمين',
    teachers:  '👨‍🏫 إدارة الأساتذة',
    classes:   '🎓 إدارة الأقسام',
    subjects:  '📚 إدارة المواد',
    timetable: '📅 التوقيت المدرسي',
    settings:  '⚙️ الإعدادات',
  }
  return titles[page] || page
}

// ============================================================
// صفحة تسجيل الدخول — ضُمّت هنا مؤقتًا
// ============================================================
function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    setSubmitting(false)
    if (err) setError(err.message)
  }

  return (
    <div style={loginContainerStyle}>
      <form onSubmit={handleLogin} style={loginBoxStyle}>
        <h1 style={{ textAlign: 'center', color: '#1e293b', marginTop: 0 }}>
          🏫 SchoolLemmou
        </h1>
        <p style={{ textAlign: 'center', color: '#64748b', marginBottom: 25 }}>
          نظام تسيير المؤسسات التربوية
        </p>

        <label style={labelStyle}>
          البريد الإلكتروني
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={inputStyle}
            dir="ltr"
            required
          />
        </label>

        <label style={labelStyle}>
          كلمة السر
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={inputStyle}
            dir="ltr"
            required
          />
        </label>

        {error && <div style={errorStyle}>{error}</div>}

        <button type="submit" disabled={submitting} style={buttonStyle}>
          {submitting ? '...' : 'دخول'}
        </button>
      </form>
    </div>
  )
}

// ============================================================
// الأنماط
// ============================================================
const loginContainerStyle: React.CSSProperties = {
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
  padding: 20,
  direction: 'rtl',
  fontFamily: 'Arial',
}

const loginBoxStyle: React.CSSProperties = {
  background: 'white',
  padding: 35,
  borderRadius: 12,
  width: 400,
  maxWidth: '100%',
  boxShadow: '0 20px 50px rgba(0,0,0,0.3)',
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  marginBottom: 15,
  fontWeight: 'bold',
  fontSize: 14,
  color: '#1e293b',
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  padding: 10,
  marginTop: 6,
  fontSize: 15,
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  boxSizing: 'border-box',
}

const errorStyle: React.CSSProperties = {
  background: '#fee2e2',
  color: '#991b1b',
  padding: 10,
  borderRadius: 6,
  fontSize: 13,
  marginBottom: 10,
  textAlign: 'center',
}

const buttonStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  background: '#3B82F6',
  color: 'white',
  border: 'none',
  padding: 12,
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 16,
  fontWeight: 'bold',
  marginTop: 8,
}

const cardStyle: React.CSSProperties = {
  background: 'white',
  padding: 20,
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
}

export default App