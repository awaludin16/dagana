import {
  ChartColumn,
  ChevronDown,
  CircleUserRound,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  MailCheck,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  ShoppingBasket,
  Store,
  Tags,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'

import { useMutation } from '@tanstack/react-query'

import { useSession } from '@/auth/SessionContext'
import { useAccess } from '@/auth/useAccess'
import { BrandLogo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { requestPosDisplayMode } from '@/lib/pos-mode'
import { cn } from '@/lib/utils'

type NavItem = {
  to?: string
  label: string
  icon: typeof LayoutDashboard
  permission?: string[]
  children?: NavItem[]
}

const navGroups: { label: string | null; items: NavItem[] }[] = [
  {
    label: null,
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Operasional',
    items: [
      { to: '/pos', label: 'POS Mode', icon: ShoppingBasket, permission: ['orders.create'] },
      {
        to: '/catalog',
        label: 'Katalog',
        icon: Tags,
        children: [
          {
            to: '/catalog',
            label: 'Kategori dan menu',
            icon: Tags,
            permission: ['categories.read', 'products.read'],
          },
          {
            to: '/catalog/stock',
            label: 'Stok menu',
            icon: Tags,
            permission: ['products.update_stock'],
          },
        ],
      },
      { to: '/orders', label: 'Transaksi', icon: Receipt, permission: ['orders.read'] },
      { to: '/cash', label: 'Kas', icon: Wallet, permission: ['cash.read'] },
    ],
  },
  {
    label: 'Analitik',
    items: [{ to: '/reports', label: 'Laporan', icon: ChartColumn, permission: ['reports.read'] }],
  },
  {
    label: 'Pengaturan',
    items: [
      { to: '/outlets', label: 'Outlet', icon: Store, permission: ['outlets.read'] },
      { to: '/members', label: 'Anggota', icon: Users, permission: ['members.read'] },
      { to: '/profile', label: 'Profil', icon: CircleUserRound },
    ],
  },
]

export function AppLayout() {
  const { user, startSession, endSession } = useSession()
  const access = useAccess()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const [catalogOverride, setCatalogOverride] = useState<{ path: string; open: boolean } | null>(
    null,
  )
  const catalogOpen =
    catalogOverride?.path === location.pathname
      ? catalogOverride.open
      : location.pathname.startsWith('/catalog')
  const resend = useMutation({ mutationFn: api.resendVerification })
  const refresh = useMutation({
    mutationFn: async () => {
      const profile = await api.profile()
      if (profile) startSession(profile)
    },
  })

  async function handleLogout() {
    let notice: string | undefined

    try {
      await api.logout()
    } catch {
      notice = 'Sesi di perangkat ini sudah ditutup, tetapi server belum mengonfirmasi logout.'
    } finally {
      endSession(notice)
      navigate('/login', { replace: true, state: notice ? { notice } : undefined })
    }
  }

  const closeMobile = () => setMobileOpen(false)

  return (
    <div className="min-h-svh bg-muted/30 text-foreground">
      <a
        href="#main"
        className="sr-only rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Lewati ke konten utama
      </a>

      <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b bg-white px-4 backdrop-blur supports-[backdrop-filter]:bg-white/95 lg:hidden">
        <Link
          to="/dashboard"
          onClick={closeMobile}
          aria-label="Beranda Dagana"
          className="inline-flex min-h-11 items-center rounded-sm"
        >
          <BrandLogo mode="full" className="h-10" />
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          aria-expanded={mobileOpen}
          aria-controls="app-sidebar"
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? (
            <X aria-hidden="true" className="size-5" />
          ) : (
            <Menu aria-hidden="true" className="size-5" />
          )}
        </Button>
      </header>

      <div
        aria-hidden="true"
        onClick={closeMobile}
        className={cn(
          'fixed inset-0 z-30 bg-foreground/40 backdrop-blur-sm transition-opacity duration-200 lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      <aside
        id="app-sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-card transition-[transform,width] duration-200 lg:translate-x-0',
          mobileOpen ? 'visible translate-x-0' : 'invisible -translate-x-full lg:visible',
          collapsed ? 'lg:w-[4.50rem]' : 'lg:w-64',
        )}
      >
        <div className="flex min-h-16 items-center justify-between gap-2 border-b px-4">
          <Link
            to="/dashboard"
            onClick={closeMobile}
            aria-label="Beranda Dagana"
            className="inline-flex min-h-11 items-center rounded-sm"
          >
            <BrandLogo mode="full" className={cn('h-10', collapsed && 'lg:hidden')} />
            <BrandLogo mode="icon" className={cn('size-8', !collapsed && 'hidden')} />
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden absolute -right-6 lg:inline-flex"
            aria-label={collapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
            aria-pressed={collapsed}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden="true" className="size-5" />
            ) : (
              <PanelLeftClose aria-hidden="true" className="size-5" />
            )}
          </Button>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 space-y-4 overflow-y-auto p-3">
          {navGroups.map((group) => {
            const items = group.items.filter(
              ({ permission }) => !permission || permission.some((item) => access.can(item)),
            )
            if (items.length === 0) return null

            return (
              <div key={group.label ?? 'utama'} className="space-y-1">
                {group.label && (
                  <p
                    className={cn(
                      'px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground/70',
                      collapsed && 'lg:hidden',
                    )}
                  >
                    {group.label}
                  </p>
                )}
                {items.map(({ to, label, icon: Icon, children }) => {
                  const linkTo = to ?? '/'
                  const visibleChildren = children?.filter(
                    ({ permission }) => !permission || permission.some((item) => access.can(item)),
                  )
                  if (children && (!visibleChildren || visibleChildren.length === 0)) return null
                  const handleClick = () => {
                    closeMobile()
                    if (linkTo === '/pos') {
                      void requestPosDisplayMode().then((result) => {
                        window.dispatchEvent(
                          new CustomEvent('dagana:pos-display-mode', { detail: result }),
                        )
                      })
                    }
                  }

                  if (children && !collapsed && visibleChildren) {
                    return (
                      <div key={label}>
                        <button
                          type="button"
                          aria-expanded={catalogOpen}
                          aria-controls="catalog-submenu"
                          onClick={() =>
                            setCatalogOverride({ path: location.pathname, open: !catalogOpen })
                          }
                          className={cn(
                            'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition',
                            location.pathname.startsWith('/catalog')
                              ? 'bg-dagana-primary-soft text-dagana-primary'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                          )}
                        >
                          <Icon aria-hidden="true" className="size-5 shrink-0" />
                          <span className="whitespace-nowrap">{label}</span>
                          <ChevronDown
                            aria-hidden="true"
                            className={cn(
                              'ml-auto size-4 shrink-0 transition-transform',
                              !catalogOpen && '-rotate-90',
                            )}
                          />
                        </button>
                        <div
                          id="catalog-submenu"
                          hidden={!catalogOpen}
                          className="ml-5 space-y-1 border-l pl-3"
                        >
                          {visibleChildren.map((child) => {
                            // const ChildIcon = child.icon
                            return (
                              <NavLink
                                key={child.to}
                                to={child.to ?? '/'}
                                end
                                onClick={closeMobile}
                                className={({ isActive }) =>
                                  cn(
                                    'flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm transition',
                                    isActive
                                      ? 'text-dagana-primary'
                                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                  )
                                }
                              >
                                {/* <ChildIcon aria-hidden="true" className="size-4 shrink-0" /> */}
                                <span className="whitespace-nowrap">{child.label}</span>
                              </NavLink>
                            )
                          })}
                        </div>
                      </div>
                    )
                  }

                  return (
                    <NavLink
                      key={label}
                      to={linkTo}
                      onClick={handleClick}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition',
                          isActive
                            ? 'bg-dagana-primary-soft text-dagana-primary'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )
                      }
                    >
                      <Icon aria-hidden="true" className="size-5 shrink-0" />
                      <span className={cn('whitespace-nowrap', collapsed && 'lg:sr-only')}>
                        {label}
                      </span>
                    </NavLink>
                  )
                })}
              </div>
            )
          })}
        </nav>

        <div className="border-t p-3">
          <div
            className={cn(
              'mb-2 rounded-lg bg-muted/60 px-3 py-2',
              collapsed ? 'lg:hidden' : undefined,
            )}
          >
            <p className="truncate text-sm font-medium">{user?.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            className={cn(
              'w-full justify-start gap-3 px-3',
              collapsed && 'lg:justify-center lg:px-0',
            )}
            onClick={handleLogout}
            aria-label="Keluar"
          >
            <LogOut aria-hidden="true" className="size-5 shrink-0" />
            <span className={cn(collapsed && 'lg:sr-only')}>Keluar</span>
          </Button>
        </div>
      </aside>

      <div
        className={cn(
          'transition-[padding] duration-200 lg:pl-64',
          collapsed ? 'lg:pl-[4.75rem]' : undefined,
        )}
      >
        <main id="main" className="mx-auto w-full max-w-6xl p-4 sm:px-4 sm:py-6">
          {user?.email_verified_at === null && access.membership ? (
            <section
              aria-labelledby="verification-reminder-title"
              role="status"
              className="mb-4 rounded-xl border border-dagana-warning/20 bg-dagana-warning-container p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <MailCheck
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-dagana-primary"
                  />
                  <div>
                    <p
                      id="verification-reminder-title"
                      className="text-sm font-semibold text-dagana-primary"
                    >
                      Setup bisnis selesai
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Bisnis dan outlet sudah siap. Verifikasi email sebelum menggunakan fitur-fitur
                      Dagana.
                    </p>
                    {resend.isError ? (
                      <p role="alert" className="mt-2 text-sm text-destructive">
                        Tautan verifikasi belum dapat dikirim. Coba lagi.
                      </p>
                    ) : null}
                    {refresh.isError ? (
                      <p role="alert" className="mt-2 text-sm text-destructive">
                        Status verifikasi belum dapat diperbarui. Coba lagi.
                      </p>
                    ) : null}
                    {resend.data?.message ? (
                      <p className="mt-2 text-sm">{resend.data.message}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => resend.mutate()}
                    disabled={resend.isPending || refresh.isPending}
                  >
                    {resend.isPending ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin motion-reduce:animate-none"
                      />
                    ) : null}
                    Kirim ulang tautan
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => refresh.mutate()}
                    disabled={resend.isPending || refresh.isPending}
                  >
                    Sudah verifikasi? Perbarui
                  </Button>
                </div>
              </div>
            </section>
          ) : null}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
