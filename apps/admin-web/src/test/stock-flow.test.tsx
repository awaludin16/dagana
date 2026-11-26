import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SessionProvider } from '@/auth/SessionProvider'
import { routes } from '@/router'

const user = {
  id: 8,
  name: 'Ayu',
  email: 'ayu@example.com',
  email_verified_at: '2026-01-01T00:00:00+00:00',
}
const business = { id: 12, name: 'Kedai Pagi' }
const outlet = {
  id: 23,
  business_id: business.id,
  name: 'Outlet Utama',
  phone: '081298765432',
  address: {
    street: 'Jl. Merdeka No. 1',
    village: 'Kelurahan Menteng',
    district: 'Kecamatan Menteng',
    regency: 'Jakarta Pusat',
    province: 'DKI JAKARTA',
    postal_code: '10310',
  },
}
const basePermissions = [
  'outlets.read',
  'products.read',
  'products.update',
  'products.update_stock',
  'categories.read',
]
const membership = {
  id: 1,
  user_id: user.id,
  business_id: business.id,
  role: 'OWNER',
  status: 'ACTIVE',
  user,
  business,
  outlets: [outlet],
  permissions: basePermissions,
}
const product = {
  id: 9,
  business_id: business.id,
  category_id: null,
  category: null,
  name: 'Es Kopi Susu',
  price: 15000,
  image_path: null,
  image_url: null,
  is_active: true,
  is_available: true,
  is_available_at_outlet: true,
  stock_quantity: null,
  low_stock_threshold: null,
  low_stock: false,
  restore_to_unlimited: null,
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderStock() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(routes, { initialEntries: ['/catalog/stock'] })
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>,
  )
}

function mockApi(handler: (url: URL, init?: RequestInit) => Promise<Response | null>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    if (url.pathname.endsWith('/sanctum/csrf-cookie')) return new Response(null, { status: 204 })
    const response = await handler(url, init)
    if (response) return response
    throw new Error(`Unexpected request: ${init?.method ?? 'GET'} ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function pageResponse<T>(items: T[]) {
  return {
    data: items,
    meta: { current_page: 1, last_page: 1, per_page: 100, total: items.length },
  }
}

function stockCall(fetchMock: ReturnType<typeof mockApi>) {
  return fetchMock.mock.calls.find(
    ([input, init]) => String(input).endsWith('/products/9/stock') && init?.method === 'PATCH',
  )
}

describe('stok menu (Phase 3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('mengharuskan isi stok saat mengaktifkan atur stok penjualan', async () => {
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) return jsonResponse({ data: { ...user, membership } })
      if (url.pathname.endsWith('/products/9/stock') && init?.method === 'PATCH') {
        return jsonResponse({ data: { ...product, stock_quantity: 5, low_stock_threshold: 10 } })
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderStock()
    expect(await screen.findByRole('columnheader', { name: 'Status stok' })).toBeVisible()
    expect(screen.getAllByText('Cukup').length).toBeGreaterThan(0)
    expect(screen.queryByRole('columnheader', { name: 'Atur stok penjualan' })).toBeNull()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Atur stok' }))[0])

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Atur stok penjualan' })).toBeVisible()
    expect(within(dialog).getByText('Es Kopi Susu')).toBeVisible()
    expect(within(dialog).getByText(/Rp\s*15\.000/)).toBeVisible()
    fireEvent.click(within(dialog).getByRole('switch', { name: 'Atur stok penjualan' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan stok' }))
    expect(
      await within(dialog).findByText('Stok tersedia wajib diisi saat fitur stok diaktifkan.'),
    ).toBeVisible()
    expect(stockCall(fetchMock)).toBeUndefined()

    fireEvent.change(within(dialog).getByLabelText('Stok tersedia'), { target: { value: '5' } })
    expect(within(dialog).getByLabelText('Alasan (opsional)')).toHaveValue('Mulai memantau stok')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan stok' }))

    await waitFor(() => expect(stockCall(fetchMock)).toBeDefined())
    expect(JSON.parse(String(stockCall(fetchMock)?.[1]?.body))).toEqual({
      outlet_id: outlet.id,
      quantity: 5,
      low_stock_threshold: 10,
      restore_to_unlimited: false,
      reason: 'Mulai memantau stok',
    })
  })

  it('menandai habis dari menu tanpa stok lalu mengembalikannya ke tanpa batas', async () => {
    let soldOut = false
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) return jsonResponse({ data: { ...user, membership } })
      if (url.pathname.endsWith('/products/9/stock') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init?.body)) as { quantity: number | null }
        soldOut = body.quantity === 0
        return jsonResponse({
          data: {
            ...product,
            stock_quantity: body.quantity,
            is_available_at_outlet: body.quantity !== 0,
            restore_to_unlimited: soldOut,
          },
        })
      }
      if (url.pathname.endsWith('/products')) {
        return jsonResponse(
          pageResponse([
            {
              ...product,
              stock_quantity: soldOut ? 0 : null,
              is_available_at_outlet: !soldOut,
              restore_to_unlimited: soldOut,
            },
          ]),
        )
      }
      return null
    })

    renderStock()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Tandai habis' }))[0])
    await waitFor(() => expect(stockCall(fetchMock)).toBeDefined())
    expect(JSON.parse(String(stockCall(fetchMock)?.[1]?.body))).toEqual({
      outlet_id: outlet.id,
      quantity: 0,
      restore_to_unlimited: true,
      reason: 'Ditandai habis',
    })

    fireEvent.click((await screen.findAllByRole('button', { name: 'Batalkan habis' }))[0])
    await waitFor(() => {
      const calls = fetchMock.mock.calls.filter(
        ([input, init]) => String(input).endsWith('/products/9/stock') && init?.method === 'PATCH',
      )
      expect(calls).toHaveLength(2)
      expect(JSON.parse(String(calls[1]?.[1]?.body))).toEqual({
        outlet_id: outlet.id,
        quantity: null,
        reason: 'Habis dibatalkan',
      })
    })
  })

  it('meminta isi ulang stok saat habis dibatalkan pada menu yang dipantau', async () => {
    const tracked = {
      ...product,
      stock_quantity: 0,
      low_stock_threshold: 10,
      low_stock: true,
      restore_to_unlimited: false,
      is_available_at_outlet: false,
    }
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) return jsonResponse({ data: { ...user, membership } })
      if (url.pathname.endsWith('/products/9/stock') && init?.method === 'PATCH') {
        return jsonResponse({
          data: { ...tracked, stock_quantity: 8, is_available_at_outlet: true },
        })
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([tracked]))
      return null
    })

    renderStock()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Batalkan habis' }))[0])
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Alasan (opsional)')).toHaveValue('Habis dibatalkan')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan stok' }))
    expect(
      await within(dialog).findByText('Stok tersedia wajib diisi saat fitur stok diaktifkan.'),
    ).toBeVisible()

    fireEvent.change(within(dialog).getByLabelText('Stok tersedia'), { target: { value: '8' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan stok' }))
    await waitFor(() => expect(stockCall(fetchMock)).toBeDefined())
    expect(JSON.parse(String(stockCall(fetchMock)?.[1]?.body))).toEqual({
      outlet_id: outlet.id,
      quantity: 8,
      low_stock_threshold: 10,
      restore_to_unlimited: false,
      reason: 'Habis dibatalkan',
    })
  })

  it('memberi kasir akses ke Stok Menu tanpa izin tulis katalog lain', async () => {
    const cashierMembership = {
      ...membership,
      role: 'CASHIER',
      permissions: ['outlets.read', 'products.read', 'products.update_stock'],
    }
    mockApi(async (url) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership: cashierMembership } })
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderStock()
    expect(await screen.findAllByRole('button', { name: 'Atur stok' })).not.toHaveLength(0)
    const stockNav = screen.getByRole('link', { name: 'Stok menu' })
    expect(stockNav).toHaveAttribute('href', '/catalog/stock')
    expect(stockNav).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Kategori dan menu' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('menawarkan tautan ke katalog bila belum ada menu', async () => {
    mockApi(async (url) => {
      if (url.pathname.endsWith('/me')) return jsonResponse({ data: { ...user, membership } })
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([]))
      return null
    })

    renderStock()
    expect(await screen.findByText('Belum ada menu untuk diatur stoknya.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Buka Kategori dan menu' })).toHaveAttribute(
      'href',
      '/catalog',
    )
  })
})
