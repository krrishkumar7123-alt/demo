import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import {
  LayoutDashboard,
  Calendar,
  Newspaper,
  Images,
  FolderOpen,
  Users,
  MessageSquare,
  Settings,
  LogOut,
  Zap,
  Layers,
  Sparkles,
  Type,
  PanelBottom,
  CreditCard,
  Orbit,
  Smartphone,
  Tv,
  type LucideIcon,
} from 'lucide-react'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end: boolean
}

interface NavGroup {
  heading: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    ],
  },
  {
    heading: 'Content',
    items: [
      { to: '/events', label: 'Events', icon: Calendar, end: true },
      { to: '/events/newspaper', label: 'GenZone Times', icon: Newspaper, end: false },
      { to: '/gallery', label: 'Gallery', icon: Images, end: false },
      { to: '/gallery/albums', label: 'Albums', icon: FolderOpen, end: false },
      { to: '/panel', label: 'Panel', icon: Users, end: true },
    ],
  },
  {
    heading: 'Site Design',
    items: [
      { to: '/settings/hero', label: 'Hero', icon: Zap, end: true },
      { to: '/text-typography', label: 'Hero Text Style', icon: Type, end: false },
      { to: '/settings/hero/3d-scroll', label: 'Hero 3D Scroll', icon: Orbit, end: false },
      { to: '/intro', label: 'Intro Splash', icon: Sparkles, end: false },
      { to: '/scene2/chat', label: 'About Chat & Cards', icon: Smartphone, end: false },
      { to: '/scene2/tv', label: 'Testimonials TV', icon: Tv, end: false },
      { to: '/panel/3d-cards', label: '3D ID Cards', icon: CreditCard, end: false },
      { to: '/settings/sections', label: 'Section Headings', icon: Layers, end: false },
      { to: '/footer', label: 'Footer', icon: PanelBottom, end: false },
    ],
  },
  {
    heading: 'Inbox',
    items: [
      { to: '/feedback', label: 'Feedback', icon: MessageSquare, end: false },
    ],
  },
  {
    heading: 'Account',
    items: [
      { to: '/settings', label: 'Settings', icon: Settings, end: true },
    ],
  },
]

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items)

export default function Layout() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const user = session?.user

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex flex-col w-60 bg-sidebar border-r border-border shrink-0 h-screen sticky top-0">
        {/* Logo */}
        <div className="px-5 py-6 border-b border-border">
          <span className="font-display text-xl font-black tracking-widest text-white">
            GEN<span className="text-cyan">ZONE</span>
          </span>
          <p className="font-mono text-[10px] text-muted-foreground mt-0.5 tracking-widest uppercase">
            Admin Panel
          </p>
        </div>

        {/* Grouped Nav */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading} className="space-y-1">
              <p className="px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
                {group.heading}
              </p>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-xl font-mono text-xs tracking-wide transition-all ${
                      isActive
                        ? 'text-cyan bg-cyan/10 border-l-2 border-cyan pl-[10px]'
                        : 'text-muted-foreground hover:text-white hover:bg-border/40 border-l-2 border-transparent pl-[10px]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon size={15} className={isActive ? 'text-cyan' : ''} />
                      {item.label}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        {/* User + logout */}
        <div className="px-3 pb-5 border-t border-border pt-4 space-y-2">
          <p className="font-mono text-[10px] text-muted-foreground px-3 truncate">
            {user?.email ?? ''}
          </p>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl font-mono text-xs text-muted-foreground hover:text-pink hover:bg-pink/10 transition-all"
          >
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-h-screen">
        <main className="flex-1 pb-24 md:pb-6">
          <Outlet />
        </main>

        {/* Bottom nav (mobile) */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 bg-sidebar border-t border-border flex items-center overflow-x-auto px-2 py-2 z-40">
          {ALL_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-lg shrink-0 transition-all ${
                  isActive ? 'text-cyan' : 'text-muted-foreground hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon size={16} className={isActive ? 'text-cyan' : ''} />
                  <span className={`font-mono text-[9px] uppercase tracking-widest ${isActive ? 'text-cyan' : ''}`}>
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
          <button
            onClick={handleLogout}
            className="flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-lg text-muted-foreground hover:text-pink transition-all shrink-0"
          >
            <LogOut size={16} />
            <span className="font-mono text-[9px] uppercase tracking-widest">Out</span>
          </button>
        </nav>
      </div>
    </div>
  )
}
