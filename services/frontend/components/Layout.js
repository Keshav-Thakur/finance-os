import Link from 'next/link'
import { useRouter } from 'next/router'
import clsx from 'clsx'

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: '⬡' },
  { href: '/upload', label: 'Import', icon: '⤓' },
  { href: '/transactions', label: 'Transactions', icon: '⇄' },
  { href: '/accounts', label: 'Accounts', icon: '🏦' },
  { href: '/portfolio', label: 'Portfolio', icon: '◈' },
  { href: '/reports', label: 'Reports', icon: '📄' },
  { href: '/settings', label: 'Settings', icon: '⚙️' },
]

export default function Layout({ children }) {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-[#0b0f1a] flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-56 flex-col bg-[#0d1117] border-r border-slate-700/60 fixed h-full z-20">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-slate-700/60">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg gradient-brand flex items-center justify-center text-white font-bold text-sm">
              ₹
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100">finance-os</p>
              <p className="text-[10px] text-slate-500">Personal Finance</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav data-testid="main-nav" className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ href, label, icon }) => {
            const active = router.pathname === href
            return (
              <Link
                key={href}
                href={href}
                className={active ? 'nav-link-active' : 'nav-link'}
              >
                <span className="text-base w-5 text-center">{icon}</span>
                <span>{label}</span>
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-slate-700/60">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-indigo-500/30 flex items-center justify-center text-indigo-400 text-xs font-bold">
              K
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-300 truncate">Ketan</p>
              <p className="text-[10px] text-slate-600 truncate">Personal</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-20 bg-[#0d1117]/95 backdrop-blur-sm border-b border-slate-700/60 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md gradient-brand flex items-center justify-center text-white font-bold text-xs">
            ₹
          </div>
          <span className="text-sm font-bold text-slate-100">finance-os</span>
        </div>
        <nav data-testid="main-nav-mobile" className="flex items-center gap-1">
          {NAV_ITEMS.map(({ href, label, icon }) => {
            const active = router.pathname === href
            return (
              <Link
                key={href}
                href={href}
                className={clsx(
                  'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
                  active ? 'bg-indigo-500/20 text-indigo-400' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                {label}
              </Link>
            )
          })}
        </nav>
      </header>

      {/* Main content */}
      <main data-testid="dashboard-page" className="flex-1 md:ml-56 pt-16 md:pt-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </main>
    </div>
  )
}
