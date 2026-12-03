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
const catalogPermissions = [
  'outlets.read',
  'categories.read',
  'categories.create',
  'categories.update',
  'products.read',
  'products.create',
  'products.update',
  'products.delete',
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
  permissions: catalogPermissions,
}
const category = {
  id: 4,
  business_id: business.id,
  name: 'Minuman',
  is_active: true,
}
const product = {
  id: 9,
  business_id: business.id,
  category_id: category.id,
  category,
  name: 'Es Kopi Susu',
  price: 15000,
  image_path: null,
  image_url: null,
  is_active: true,
  is_available: true,
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderCatalog() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(routes, { initialEntries: ['/catalog'] })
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

function pageResponse<T>(items: T[], currentPage = 1, lastPage = 1, total = items.length) {
  return {
    data: items,
    meta: {
      current_page: currentPage,
      last_page: lastPage,
      per_page: 20,
      total,
    },
  }
}

async function openProductEditor(name = 'Es Kopi Susu') {
  const trigger = (await screen.findAllByRole('button', { name: `Aksi lain untuk ${name}` }))[0]
  fireEvent.pointerDown(trigger)
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }))
  return screen.findByRole('dialog')
}

describe('katalog (Phase 3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('membuat menu dari API dengan validasi harga dan feedback', async () => {
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership } })
      }
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products') && init?.method === 'POST') {
        return jsonResponse({ data: product }, 201)
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    expect(await screen.findAllByText('Es Kopi Susu')).toHaveLength(2)
    expect(screen.queryByRole('option', { name: 'Semua outlet' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tambah menu' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Nama menu'), {
      target: { value: 'Es Kopi Susu' },
    })
    fireEvent.change(within(dialog).getByLabelText('Harga (Rp)'), {
      target: { value: '' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan menu' }))
    expect(await within(dialog).findByText('Harga wajib diisi.')).toBeVisible()

    fireEvent.change(within(dialog).getByLabelText('Harga (Rp)'), {
      target: { value: '15000' },
    })
    fireEvent.change(within(dialog).getByLabelText('Kategori'), {
      target: { value: String(category.id) },
    })
    expect(within(dialog).getByLabelText('Harga (Rp)')).toHaveValue('15.000')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan menu' }))
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) => String(input).endsWith('/products') && init?.method === 'POST',
        ),
      ).toBe(true)
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Menu berhasil ditambahkan.')

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(
        ([input, init]) => String(input).endsWith('/products') && init?.method === 'POST',
      )
      expect(request).toBeDefined()
      expect(JSON.parse(String(request?.[1]?.body))).toEqual({
        name: 'Es Kopi Susu',
        price: 15000,
        category_id: category.id,
        is_active: true,
      })
    })
    const menuSection = screen.getByRole('heading', { name: 'Menu' }).closest('section')
    expect(within(menuSection as HTMLElement).getByRole('button', { name: 'Cari' })).toBeVisible()
  })

  it('memakai toggle status aktif dan tidak menampilkan input stok saat membuat menu', async () => {
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) return jsonResponse({ data: { ...user, membership } })
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products') && init?.method === 'POST') {
        return jsonResponse({ data: product }, 201)
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    fireEvent.click(await screen.findByRole('button', { name: 'Tambah menu' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByLabelText('Stok awal (opsional)')).not.toBeInTheDocument()
    expect(within(dialog).queryByLabelText('Tersedia untuk dijual')).not.toBeInTheDocument()

    const toggle = within(dialog).getByRole('switch', { name: 'Menu aktif' })
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-checked', 'false')

    fireEvent.change(within(dialog).getByLabelText('Nama menu'), {
      target: { value: 'Es Kopi Susu' },
    })
    fireEvent.change(within(dialog).getByLabelText('Harga (Rp)'), { target: { value: '15000' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan menu' }))

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(
        ([input, init]) => String(input).endsWith('/products') && init?.method === 'POST',
      )
      expect(request).toBeDefined()
      expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ is_active: false })
    })
  })

  it('memakai tab Menu dan Kategori serta tanpa aksi stok', async () => {
    mockApi(async (url) => {
      if (url.pathname.endsWith('/me')) return jsonResponse({ data: { ...user, membership } })
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    expect(await screen.findByRole('tab', { name: 'Menu' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('heading', { name: 'Menu' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Kategori' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Kategori' }))
    expect(await screen.findByRole('heading', { name: 'Kategori' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Menu' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Stok' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Ubah stok/ })).not.toBeInTheDocument()
  })

  it('mencari dan memaginasi kategori memakai filter API', async () => {
    const fetchMock = mockApi(async (url) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership } })
      }
      if (url.pathname.endsWith('/categories')) {
        if (url.searchParams.get('page') === '2') {
          return jsonResponse(
            pageResponse([{ ...category, id: 5, name: 'Minuman Hangat' }], 2, 2, 2),
          )
        }
        if (url.searchParams.get('q') === 'minuman') {
          return jsonResponse(pageResponse([category], 1, 2, 2))
        }
        return jsonResponse(pageResponse([category]))
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([]))
      return null
    })

    renderCatalog()
    await screen.findByRole('button', { name: 'Tambah menu' })
    fireEvent.click(screen.getByRole('tab', { name: 'Kategori' }))
    const categorySection = screen.getByRole('heading', { name: 'Kategori' }).closest('section')
    expect(categorySection).not.toBeNull()
    const scoped = within(categorySection as HTMLElement)
    expect(await scoped.findAllByText('Minuman')).toHaveLength(2)
    fireEvent.change(scoped.getByLabelText('Cari kategori'), {
      target: { value: 'minuman' },
    })
    fireEvent.click(scoped.getByRole('button', { name: 'Cari' }))
    await scoped.findByText(/Halaman 1 dari 2/)
    fireEvent.click(scoped.getByRole('button', { name: 'Berikutnya' }))
    expect(await scoped.findAllByText('Minuman Hangat')).toHaveLength(2)

    expect(
      fetchMock.mock.calls.some(
        ([input]) => new URL(String(input)).searchParams.get('q') === 'minuman',
      ),
    ).toBe(true)
    expect(
      fetchMock.mock.calls.some(
        ([input]) => new URL(String(input)).searchParams.get('page') === '2',
      ),
    ).toBe(true)
  })

  it('menonaktifkan menu cepat dari tabel dengan konfirmasi', async () => {
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership } })
      }
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products/9') && init?.method === 'PATCH') {
        return jsonResponse({ data: { ...product, is_active: false } })
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    await screen.findAllByText('Es Kopi Susu')
    fireEvent.click(screen.getAllByRole('button', { name: 'Nonaktifkan Es Kopi Susu' })[0])
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText(/bukan menghapus histori transaksi/)).toBeVisible()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Nonaktifkan' }))
    await waitFor(() => {
      const request = fetchMock.mock.calls.find(
        ([input, init]) => String(input).endsWith('/products/9') && init?.method === 'PATCH',
      )
      expect(request).toBeDefined()
      expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ is_active: false })
    })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Menu berhasil dinonaktifkan. Histori transaksi tidak dihapus.',
    )
  })

  it('menampilkan edit dan aksi hapus visual dari menu titik tiga', async () => {
    mockApi(async (url) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership } })
      }
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    await screen.findAllByText('Es Kopi Susu')
    // Radix membuka DropdownMenu saat pointerdown pada trigger, bukan saat click.
    fireEvent.pointerDown(
      screen.getAllByRole('button', { name: 'Aksi lain untuk Es Kopi Susu' })[0],
    )
    expect(await screen.findByRole('menuitem', { name: 'Hapus' })).toHaveAttribute('data-disabled')
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Ubah menu')
  })

  it('menangani permission baca tanpa menampilkan aksi tulis', async () => {
    const readOnlyMembership = {
      ...membership,
      permissions: ['products.read'],
    }
    mockApi(async (url) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership: readOnlyMembership } })
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    expect(await screen.findAllByText('Es Kopi Susu')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Tambah menu' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Aksi lain untuk Es Kopi Susu' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Nonaktifkan Es Kopi Susu' }),
    ).not.toBeInTheDocument()
  })

  it('tidak menampilkan pemilih outlet atau aksi stok di katalog', async () => {
    mockApi(async (url) => {
      if (url.pathname.endsWith('/me')) return jsonResponse({ data: { ...user, membership } })
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    await screen.findAllByText('Es Kopi Susu')
    expect(screen.queryByLabelText('Outlet')).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Stok' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Ubah stok/ })).not.toBeInTheDocument()

    // Regresi: daftar mobile tidak boleh berada di dalam container `hidden md:block`.
    const mobileList = screen
      .getAllByRole('list')
      .find((node) => node.textContent?.includes('Es Kopi Susu'))
    expect(mobileList).toBeDefined()
    expect(mobileList?.closest('.hidden')).toBeNull()
  })

  it('mengaktifkan kembali menu nonaktif dari tabel', async () => {
    const inactive = { ...product, is_active: false }
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership } })
      }
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products/9') && init?.method === 'PATCH') {
        return jsonResponse({ data: { ...product, is_active: true } })
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([inactive]))
      return null
    })

    renderCatalog()
    await screen.findAllByText('Es Kopi Susu')
    fireEvent.click(screen.getAllByRole('button', { name: 'Aktifkan Es Kopi Susu' })[0])

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(
        ([input, init]) => String(input).endsWith('/products/9') && init?.method === 'PATCH',
      )
      expect(request).toBeDefined()
      expect(JSON.parse(String(request?.[1]?.body))).toEqual({ is_active: true })
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Menu berhasil diaktifkan kembali.')
  })

  it('menyimpan menu tanpa kategori pada klik simpan pertama', async () => {
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership } })
      }
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products') && init?.method === 'POST') {
        return jsonResponse({ data: { ...product, category_id: null, category: null } }, 201)
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    await screen.findAllByText('Es Kopi Susu')
    fireEvent.click(screen.getByRole('button', { name: 'Tambah menu' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Nama menu'), {
      target: { value: 'Teh Manis' },
    })
    fireEvent.change(within(dialog).getByLabelText('Harga (Rp)'), {
      target: { value: '8000' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan menu' }))

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(
        ([input, init]) => String(input).endsWith('/products') && init?.method === 'POST',
      )
      expect(request).toBeDefined()
      expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ category_id: null })
    })
    expect(screen.queryByText('Kategori tidak valid.')).not.toBeInTheDocument()
    expect(await screen.findByRole('status')).toHaveTextContent('Menu berhasil ditambahkan.')
  })

  it('mengunggah gambar menu sebagai multipart dari dialog edit', async () => {
    const uploaded = {
      ...product,
      image_path: `businesses/${business.id}/products/${product.id}/foto.jpg`,
      image_url: 'https://images.example.test/foto.jpg',
    }
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership } })
      }
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products/9/image') && init?.method === 'POST') {
        return jsonResponse({ data: uploaded })
      }
      if (url.pathname.endsWith('/products/9') && init?.method === 'PATCH') {
        return jsonResponse({ data: product })
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    await screen.findAllByText('Es Kopi Susu')
    const dialog = await openProductEditor()
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'foto.jpg', {
      type: 'image/jpeg',
    })

    fireEvent.change(within(dialog).getByLabelText('Gambar menu'), {
      target: { files: [file] },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan menu' }))

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(
        ([input, init]) => String(input).endsWith('/products/9/image') && init?.method === 'POST',
      )
      expect(request).toBeDefined()
      expect(request?.[1]?.body).toBeInstanceOf(FormData)

      const body = request?.[1]?.body as FormData
      expect(body.get('image')).toBeInstanceOf(File)
      expect(new Headers(request?.[1]?.headers).get('Content-Type')).toBeNull()
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Menu berhasil diperbarui.')
  })

  it('menutup dialog saat unggah gambar gagal setelah menu baru dibuat', async () => {
    const fetchMock = mockApi(async (url, init) => {
      if (url.pathname.endsWith('/me')) {
        return jsonResponse({ data: { ...user, membership } })
      }
      if (url.pathname.endsWith('/categories')) return jsonResponse(pageResponse([category]))
      if (url.pathname.endsWith('/products') && init?.method === 'POST') {
        return jsonResponse({ data: product }, 201)
      }
      if (url.pathname.endsWith('/products/9/image') && init?.method === 'POST') {
        return jsonResponse({ message: 'Gagal mengunggah.' }, 500)
      }
      if (url.pathname.endsWith('/products')) return jsonResponse(pageResponse([product]))
      return null
    })

    renderCatalog()
    await screen.findAllByText('Es Kopi Susu')
    fireEvent.click(screen.getByRole('button', { name: 'Tambah menu' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Nama menu'), {
      target: { value: 'Es Kopi Susu' },
    })
    fireEvent.change(within(dialog).getByLabelText('Harga (Rp)'), { target: { value: '15000' } })
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'foto.jpg', {
      type: 'image/jpeg',
    })
    fireEvent.change(within(dialog).getByLabelText('Gambar menu'), { target: { files: [file] } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan menu' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Menu dibuat, tetapi gambar gagal diunggah. Buka detail menu untuk mengulang.',
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      fetchMock.mock.calls.filter(
        ([input, init]) => String(input).endsWith('/products') && init?.method === 'POST',
      ),
    ).toHaveLength(1)
  })
})
