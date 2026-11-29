'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { m, AnimatePresence } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import { useSidebar } from './SidebarProvider'
import { 
  SquaresFour, 
  FileText, 
  Calendar, 
  Stack as Layers, 
  Users, 
  Image as ImageIcon, 
  PaperPlaneTilt, 
  Trophy, 
  Bell, 
  UserPlus, 
  ChartBar, 
  ClockCounterClockwise as History,
  SignOut,
  PlusCircle,
  Books,
  Globe,
  CaretRight,
  CaretLeft,
  List,
  X,
  Calculator,
  Envelope,
  CircleNotch,
  ClipboardText,
  ShieldCheck
} from '@phosphor-icons/react'

const navGroups = [
  {
    title: 'Overview',
    roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'],
    links: [
      { name: 'Dashboard', href: '/admin', icon: <SquaresFour size={20} /> },
    ]
  },
  {
    title: 'Intake & Applications',
    roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'],
    links: [
      { name: 'Applicants Pipeline', href: '/admin/applications', icon: <UserPlus size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'Task Bank', href: '/admin/tasks', icon: <ClipboardText size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'Form Blueprints', href: '/admin/applications/builder', icon: <Layers size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'Email Formats', href: '/admin/emails', icon: <Envelope size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'Intake Waitlist', href: '/admin/settings/waitlist', icon: <Bell size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'Inquiries', href: '/admin/inquiries', icon: <PaperPlaneTilt size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'Pop-up Notices', href: '/admin/notices', icon: <Bell size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'WEBSITE_MANAGER', 'HR'] },
    ]
  },
  {
    title: 'Content',
    roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WRITER', 'WEBSITE_MANAGER', 'HR'],
    links: [
      { name: 'Library', href: '/admin/content', icon: <Books size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WRITER', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'Submissions', href: '/admin/submissions', icon: <PaperPlaneTilt size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WRITER', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'New Content', href: '/admin/content/new', icon: <PlusCircle size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WRITER', 'WEBSITE_MANAGER', 'HR'] },
    ]
  },
  {
    title: 'Management',
    roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'WRITER', 'HR'],
    links: [
      { name: 'Programs', href: '/admin/programs', icon: <Layers size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'WRITER', 'HR'] },
      { name: 'Events', href: '/admin/events', icon: <Calendar size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'WRITER', 'HR'] },
      { name: 'Certificates', href: '/admin/certificates', icon: <Trophy size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'DMO Practice', href: '/admin/dmopractice', icon: <Calculator size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'WEBSITE_MANAGER', 'WRITER'] },
      { name: 'Real Exams', href: '/admin/exams', icon: <ShieldCheck size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'SYSTEM_ADMIN', 'WEBSITE_MANAGER'] },
      { name: 'Team', href: '/admin/team', icon: <Users size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'] },
      { name: 'Gallery', href: '/admin/gallery', icon: <ImageIcon size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'HR'] }
    ]
  },
  {
    title: 'Configuration',
    roles: ['ADMIN', 'SUPER_ADMIN', 'WEBSITE_MANAGER', 'HR'],
    links: [
      { name: 'Site Editor', href: '/admin/settings', icon: <Globe size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'WEBSITE_MANAGER'] },
      { name: 'Users & Access', href: '/admin/users', icon: <Users size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'HR'] },
      { name: 'Audit Log', href: '/admin/audit', icon: <History size={20} />, roles: ['ADMIN', 'SUPER_ADMIN', 'WEBSITE_MANAGER'] },
    ]
  }
]

export default function AdminSidebar({ profile, isMaintenance }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const { isCollapsed, toggleCollapse, isMobileOpen, toggleMobile } = useSidebar()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [badgeCounts, setBadgeCounts] = useState({ inquiries: 0, applications: 0, submissions: 0 })

  useEffect(() => {
    async function fetchCounts() {
      try {
        const res = await fetch('/api/admin/notifications')
        if (res.ok) {
          const data = await res.json()
          if (data?.counts) {
            setBadgeCounts(data.counts)
          }
        }
      } catch (e) {
        // silence background polling errors
      }
    }
    fetchCounts()
    const interval = setInterval(fetchCounts, 30000)
    return () => clearInterval(interval)
  }, [])

  function getBadgeCount(href) {
    if (href === '/admin/inquiries') return badgeCounts.inquiries || 0
    if (href === '/admin/applications') return badgeCounts.applications || 0
    if (href === '/admin/submissions') return badgeCounts.submissions || 0
    return 0
  }

  async function handleSignOut() {
    setIsSigningOut(true)
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const filteredGroups = navGroups.filter(group => 
    group.roles.includes(profile.role)
  ).map(group => ({
    ...group,
    links: group.links.filter(link => 
      !link.roles || link.roles.includes(profile.role)
    )
  })).filter(group => group.links.length > 0)

  const sidebarClasses = `
    fixed inset-y-0 left-0 z-50 flex flex-col bg-white dark:bg-bg-dark border-r border-border dark:border-border-dark transition-all duration-300 shadow-2xl lg:shadow-none
    ${isCollapsed ? 'w-20' : 'w-64'}
    ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
  `

  return (
    <>
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isMobileOpen && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={toggleMobile}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <aside className={sidebarClasses}>
        {/* Header */}
        <div className={`p-6 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
          <Link href="/" className="flex items-center gap-3 group min-w-0">
            <div className="w-10 h-10 flex-shrink-0 flex items-center justify-center transition-transform group-hover:scale-110 shadow-lg shadow-primary/20 rounded-full overflow-hidden bg-white/5 relative">
              <img src="/images/logo.svg" alt="MIN Logo" className="w-full h-full object-cover" />
              {isMaintenance && isCollapsed && (
                 <div className="absolute top-0 right-0 w-3 h-3 bg-rose-500 rounded-full border-2 border-white dark:border-bg-dark animate-pulse" />
              )}
            </div>
            {!isCollapsed && (
              <m.div 
                initial={{ opacity: 0, x: -10 }} 
                animate={{ opacity: 1, x: 0 }}
                className="flex flex-col overflow-hidden"
              >
                <div className="flex items-center gap-2">
                   <span className="font-bold text-lg leading-tight tracking-tight truncate">MIN Admin</span>
                   {isMaintenance && (
                      <div className="w-2 h-2 bg-rose-500 rounded-full animate-pulse shrink-0" title="Maintenance Active" />
                   )}
                </div>
                <span className="text-[10px] text-primary font-semibold uppercase tracking-widest">{profile.role}</span>
              </m.div>
            )}
          </Link>
          
          {/* Collapse Toggle for Desktop */}
          {!isCollapsed && (
            <button 
              onClick={toggleCollapse}
              className="hidden lg:flex p-1.5 rounded-lg hover:bg-bg-secondary dark:hover:bg-white/5 text-auto-tertiary hover:text-primary-dark dark:duration-75 transition-all ml-2"
            >
            <CaretLeft size={18} />
            </button>
          )}
        </div>

        {isCollapsed && (
          <button 
            onClick={toggleCollapse}
            className="hidden lg:flex mx-auto mb-4 p-2 rounded-xl bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all shadow-sm"
            title="Expand Sidebar"
          >
            <CaretRight size={18} />
          </button>
        )}

        <nav className="flex-1 overflow-y-auto px-4 py-2 space-y-8 scrollbar-hide">
          {filteredGroups.map((group) => (
            <div key={group.title} className="space-y-2">
              {!isCollapsed && (
                <h4 className="px-3 text-[10px] font-bold text-auto-tertiary uppercase tracking-widest whitespace-nowrap">
                  {group.title}
                </h4>
              )}
              {isCollapsed && <div className="h-px bg-border dark:bg-border-dark mx-2 opacity-50" />}
              
              <div className="space-y-1">
                {group.links.map((link) => {
                  const isExact = pathname === link.href
                  const isChild = link.href !== '/admin' && pathname.startsWith(link.href + '/')
                  // A sibling 'better' match exists if another link in the same group starts with the current pathname
                  // and is more specific (longer) than the current link.
                  const hasBetterMatch = group.links.some(
                    sibling => sibling.href !== link.href && pathname.startsWith(sibling.href) && sibling.href.length > link.href.length
                  )
                  const isActive = isExact || (isChild && !hasBetterMatch)
                  const count = getBadgeCount(link.href)

                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} px-3 py-2.5 rounded-xl text-sm font-medium transition-all group relative ${
                        isActive 
                          ? 'bg-primary text-white shadow-md shadow-primary/20' 
                          : 'text-auto-secondary hover:bg-bg-secondary dark:hover:bg-white/5 hover:text-primary-dark dark:duration-75'
                      }`}
                      title={isCollapsed ? link.name : ''}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative flex items-center justify-center">
                          <span className={`${isActive ? 'text-white' : 'text-auto-tertiary group-hover:text-primary-dark dark:duration-75'} flex-shrink-0 transition-colors`}>
                            {link.icon}
                          </span>
                          {/* Collapsed dot badge */}
                          {isCollapsed && count > 0 && (
                            <span className="absolute -top-1.5 -right-2 flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-[8px] font-black bg-rose-500 text-white border-2 border-white dark:border-bg-dark shadow-sm">
                              {count > 9 ? '9+' : count}
                            </span>
                          )}
                        </div>
                        {!isCollapsed && <span className="truncate">{link.name}</span>}
                      </div>

                      {!isCollapsed && (
                        <div className="flex items-center gap-2 shrink-0">
                          {/* Social media / Mobile style Red Count Indicator Badge */}
                          {count > 0 && (
                            <span className="flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-black bg-rose-500 text-white shadow-md shadow-rose-500/40 animate-pulse shrink-0">
                              {count > 99 ? '99+' : count}
                            </span>
                          )}
                          {isActive && (
                            <m.div layoutId="active-indicator">
                              <CaretRight size={14} className="opacity-50" />
                            </m.div>
                          )}
                        </div>
                      )}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-border dark:border-border-dark">
          <div className={`bg-bg-secondary dark:bg-white/5 rounded-2xl p-4 mb-4 ${isCollapsed ? 'flex flex-col items-center' : ''}`}>
            <div className={`flex items-center gap-3 ${isCollapsed ? 'mb-0' : 'mb-4'}`}>
              <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex-shrink-0 flex items-center justify-center text-primary font-bold">
                {profile.name?.[0]?.toUpperCase() || profile.email?.[0]?.toUpperCase()}
              </div>
              {!isCollapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-bold truncate">{profile.name}</span>
                  <span className="text-[10px] text-auto-tertiary truncate">{profile.email}</span>
                </div>
              )}
            </div>
            
            {!isCollapsed && (
              <button 
                onClick={handleSignOut}
                disabled={isSigningOut}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold text-coral bg-coral/10 hover:bg-coral/20 transition-all border border-coral/20 disabled:opacity-50"
              >
                {isSigningOut ? <CircleNotch size={14} className="animate-spin" /> : <SignOut size={14} />}
                {isSigningOut ? 'Signing Out...' : 'Sign Out'}
              </button>
            )}
            {isCollapsed && (
               <button 
                onClick={handleSignOut}
                disabled={isSigningOut}
                className="p-2 rounded-xl text-coral hover:bg-coral/10 transition-all mt-2 disabled:opacity-50"
                title="Sign Out"
              >
                {isSigningOut ? <CircleNotch size={18} className="animate-spin" /> : <SignOut size={18} />}
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  )
}
