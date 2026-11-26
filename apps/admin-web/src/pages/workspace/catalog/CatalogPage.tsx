import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CirclePlus, Search } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { useAccess } from '@/auth/useAccess'
import { FormField } from '@/components/FormField'
import { ErrorState, LoadingState } from '@/components/PageFeedback'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { apiErrorMessage } from '@/lib/form-errors'
import type { Category, CategoryInput, Product, ProductInput } from '@/types'

import { CatalogFormDialog, type ProductImageChanges } from './CatalogFormDialog'
import { CategoryList } from './CategoryList'
import { EmptyState } from './EmptyState'
import { Pagination } from './Pagination'
import { ProductList } from './ProductList'

type DialogState =
  { kind: 'product'; item?: Product } | { kind: 'category'; item?: Category } | null
type ArchiveTarget =
  { kind: 'product'; item: Product } | { kind: 'category'; item: Category } | null

const PER_PAGE = 20
const CATEGORY_OPTIONS_LIMIT = 100
const SELECT_CLASS =
  'h-11 w-full rounded-lg border border-input bg-background px-3 font-normal outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40'

function activeFilter(value: string): boolean | undefined {
  if (value === 'active') return true
  if (value === 'inactive') return false
  return undefined
}

export function CatalogPage() {
  const access = useAccess()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<'menu' | 'category'>('menu')
  const [productPage, setProductPage] = useState(1)
  const [categoryPage, setCategoryPage] = useState(1)
  const [productSearch, setProductSearch] = useState('')
  const [productQuery, setProductQuery] = useState('')
  const [categorySearch, setCategorySearch] = useState('')
  const [categoryQuery, setCategoryQuery] = useState('')
  const [productActive, setProductActive] = useState('all')
  const [productAvailable, setProductAvailable] = useState('all')
  const [productCategory, setProductCategory] = useState('all')
  const [categoryActive, setCategoryActive] = useState('all')
  const [dialog, setDialog] = useState<DialogState>(null)
  const [archiveTarget, setArchiveTarget] = useState<ArchiveTarget>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const canReadCategories = access.can('categories.read')
  const canReadProducts = access.can('products.read')

  const categories = useQuery({
    queryKey: ['categories', 'list', categoryPage, categoryQuery, categoryActive],
    queryFn: () =>
      api.categories({
        page: categoryPage,
        per_page: PER_PAGE,
        q: categoryQuery,
        is_active: activeFilter(categoryActive),
      }),
    enabled: canReadCategories,
  })

  const categoryOptions = useQuery({
    queryKey: ['categories', 'options'],
    queryFn: () => api.categories({ per_page: CATEGORY_OPTIONS_LIMIT }),
    enabled: canReadCategories,
  })

  const products = useQuery({
    queryKey: [
      'products',
      'list',
      productPage,
      productQuery,
      productActive,
      productAvailable,
      productCategory,
    ],
    queryFn: () =>
      api.products({
        page: productPage,
        per_page: PER_PAGE,
        q: productQuery,
        is_active: activeFilter(productActive),
        is_available: activeFilter(productAvailable),
        category_id: productCategory === 'all' ? undefined : Number(productCategory),
      }),
    enabled: canReadProducts,
  })

  const saveCategory = useMutation({
    mutationFn: ({ item, input }: { item?: Category; input: CategoryInput }) =>
      item ? api.updateCategory(item.id, input) : api.createCategory(input),
    onSuccess: async (_, { item }) => {
      await queryClient.invalidateQueries({ queryKey: ['categories'] })
      setNotice(item ? 'Kategori berhasil diperbarui.' : 'Kategori berhasil ditambahkan.')
      setDialog(null)
    },
  })

  const saveProduct = useMutation({
    mutationFn: async ({
      item,
      input,
      images,
    }: {
      item?: Product
      input: ProductInput
      images: ProductImageChanges
    }) => {
      const saved = item ? await api.updateProduct(item.id, input) : await api.createProduct(input)

      if (images.imageFile || (item && images.removeImage)) {
        try {
          if (images.imageFile) await api.uploadProductImage(saved.id, images.imageFile)
          else await api.deleteProductImage(saved.id)

          return { imageFailed: false }
        } catch (error) {
          // Produk baru sudah tersimpan: jangan biarkan Simpan diulang dan membuat duplikat.
          if (item) throw error

          return { imageFailed: true }
        }
      }

      return { imageFailed: false }
    },
    onSuccess: async ({ imageFailed }, { item }) => {
      await queryClient.invalidateQueries({ queryKey: ['products'] })
      if (imageFailed) {
        setNotice('Menu dibuat, tetapi gambar gagal diunggah. Buka detail menu untuk mengulang.')
      } else {
        setNotice(item ? 'Menu berhasil diperbarui.' : 'Menu berhasil ditambahkan.')
      }
      setDialog(null)
    },
  })

  const deactivate = useMutation({
    mutationFn: (target: Exclude<ArchiveTarget, null>) =>
      target.kind === 'category'
        ? api.updateCategory(target.item.id, { is_active: false })
        : api.updateProduct(target.item.id, { is_active: false }),
    onSuccess: async (_, target) => {
      await queryClient.invalidateQueries({
        queryKey: [target.kind === 'category' ? 'categories' : 'products'],
      })
      setNotice(
        target.kind === 'category'
          ? 'Kategori berhasil dinonaktifkan. Menu dan histori tidak dihapus.'
          : 'Menu berhasil dinonaktifkan. Histori transaksi tidak dihapus.',
      )
      if (target.kind === 'product') setDialog(null)
      setArchiveTarget(null)
    },
  })

  const activate = useMutation({
    mutationFn: (target: Exclude<ArchiveTarget, null>) =>
      target.kind === 'category'
        ? api.updateCategory(target.item.id, { is_active: true })
        : api.updateProduct(target.item.id, { is_active: true }),
    onSuccess: async (_, target) => {
      await queryClient.invalidateQueries({
        queryKey: [target.kind === 'category' ? 'categories' : 'products'],
      })
      setNotice(
        target.kind === 'category'
          ? 'Kategori berhasil diaktifkan kembali.'
          : 'Menu berhasil diaktifkan kembali.',
      )
      if (target.kind === 'product') setDialog(null)
      setArchiveTarget(null)
    },
  })

  if (access.isPending) return <LoadingState label="Memeriksa akses katalog..." />
  if (access.isError) {
    return (
      <ErrorState
        message="Hak akses katalog belum dapat diperiksa. Periksa koneksi lalu coba lagi."
        onRetry={() => void access.refetch()}
      />
    )
  }

  if (!canReadCategories && !canReadProducts) {
    return (
      <section
        className="mx-auto max-w-2xl rounded-xl border border-destructive/30 bg-destructive/5 p-5"
        role="alert"
      >
        Anda tidak memiliki izin untuk membaca kategori maupun menu. Hubungi Owner bisnis untuk
        meminta akses katalog.
      </section>
    )
  }

  function submitSearch(event: FormEvent<HTMLFormElement>, section: 'products' | 'categories') {
    event.preventDefault()
    if (section === 'products') {
      setProductPage(1)
      setProductQuery(productSearch.trim())
    } else {
      setCategoryPage(1)
      setCategoryQuery(categorySearch.trim())
    }
  }

  function resetProductFilters() {
    setProductPage(1)
    setProductSearch('')
    setProductQuery('')
    setProductActive('all')
    setProductAvailable('all')
    setProductCategory('all')
  }

  function resetCategoryFilters() {
    setCategoryPage(1)
    setCategorySearch('')
    setCategoryQuery('')
    setCategoryActive('all')
  }

  const productFiltered = Boolean(
    productQuery ||
    productActive !== 'all' ||
    productAvailable !== 'all' ||
    productCategory !== 'all',
  )
  const categoryFiltered = Boolean(categoryQuery || categoryActive !== 'all')
  const activeTab = tab === 'menu' && !canReadProducts && canReadCategories ? 'category' : tab

  return (
    <section className="space-y-6">
      <header className="space-y-2 border-b pb-6">
        <p className="text-sm font-medium text-primary">Katalog</p>
        <h1 className="text-page-title tracking-tight">Kategori dan Menu</h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Kelola kategori, menu, dan harga. Harga berlaku sama untuk semua outlet. Stok dan
          penandaan habis ada di menu Stok Menu.
        </p>
      </header>

      {notice ? (
        <p
          role="status"
          className="rounded-lg border border-dagana-success/20 bg-dagana-success-container px-4 py-3 text-sm text-dagana-success"
        >
          {notice}
        </p>
      ) : null}

      <div role="tablist" aria-label="Jenis data katalog" className="flex flex-wrap gap-2">
        {canReadProducts ? (
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === 'menu'}
            variant={activeTab === 'menu' ? 'default' : 'outline'}
            className="min-h-11 px-5"
            onClick={() => setTab('menu')}
          >
            Menu
          </Button>
        ) : null}
        {canReadCategories ? (
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === 'category'}
            variant={activeTab === 'category' ? 'default' : 'outline'}
            className="min-h-11 px-5"
            onClick={() => setTab('category')}
          >
            Kategori
          </Button>
        ) : null}
      </div>

      {activeTab === 'menu' && canReadProducts ? (
        <section role="tabpanel" className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Menu</h2>
            {access.can('products.create') ? (
              <Button
                type="button"
                className="min-h-11 gap-2 px-5"
                onClick={() => setDialog({ kind: 'product' })}
              >
                <CirclePlus aria-hidden="true" className="size-4" />
                Tambah menu
              </Button>
            ) : null}
          </div>
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(event) => submitSearch(event, 'products')}
          >
            <FormField
              id="menu-search"
              label="Cari menu"
              className="h-11"
              containerClassName="flex-1"
              placeholder="Ketik nama..."
              value={productSearch}
              onChange={(event) => setProductSearch(event.target.value)}
            />
            <Button type="submit" variant="outline" className="mt-auto min-h-11 gap-2">
              <Search aria-hidden="true" className="size-4" />
              Cari
            </Button>
          </form>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1.5 text-sm font-medium">
              Status menu
              <select
                className={SELECT_CLASS}
                value={productActive}
                onChange={(event) => {
                  setProductPage(1)
                  setProductActive(event.target.value)
                }}
              >
                <option value="all">Semua</option>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              Ketersediaan
              <select
                className={SELECT_CLASS}
                value={productAvailable}
                onChange={(event) => {
                  setProductPage(1)
                  setProductAvailable(event.target.value)
                }}
              >
                <option value="all">Semua</option>
                <option value="active">Tersedia</option>
                <option value="inactive">Habis</option>
              </select>
            </label>
            {canReadCategories ? (
              <label className="space-y-1.5 text-sm font-medium">
                Kategori
                <select
                  className={SELECT_CLASS}
                  value={productCategory}
                  onChange={(event) => {
                    setProductPage(1)
                    setProductCategory(event.target.value)
                  }}
                >
                  <option value="all">Semua kategori</option>
                  {categoryOptions.data?.data.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          {canReadCategories && categoryOptions.isError ? (
            <ErrorState
              message="Daftar kategori belum dapat dimuat. Anda masih dapat membuat menu tanpa kategori atau mencoba lagi."
              onRetry={() => void categoryOptions.refetch()}
            />
          ) : null}
          {products.isPending ? (
            <LoadingState label="Memuat menu..." />
          ) : products.isError ? (
            <ErrorState
              message={apiErrorMessage(
                products.error,
                'Menu belum dapat dimuat. Periksa koneksi lalu coba lagi.',
              )}
              onRetry={() => void products.refetch()}
            />
          ) : products.data?.data.length ? (
            <ProductList
              items={products.data.data}
              onView={(item) => setDialog({ kind: 'product', item })}
            />
          ) : (
            <EmptyState
              label={
                productFiltered
                  ? 'Tidak ada menu yang cocok dengan pencarian atau filter.'
                  : 'Belum ada menu. Tambahkan menu pertama untuk memulai katalog.'
              }
              onReset={resetProductFilters}
              canReset={productFiltered}
            />
          )}
          {!products.isPending && !products.isError && products.data ? (
            <Pagination
              currentPage={products.data.meta.current_page}
              lastPage={products.data.meta.last_page}
              total={products.data.meta.total}
              onChange={setProductPage}
            />
          ) : null}
        </section>
      ) : null}

      {activeTab === 'category' && canReadCategories ? (
        <section role="tabpanel" className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Kategori</h2>
            {access.can('categories.create') ? (
              <Button
                type="button"
                className="min-h-11 gap-2 px-5"
                onClick={() => setDialog({ kind: 'category' })}
              >
                <CirclePlus aria-hidden="true" className="size-4" />
                Tambah kategori
              </Button>
            ) : null}
          </div>
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(event) => submitSearch(event, 'categories')}
          >
            <FormField
              id="category-search"
              label="Cari kategori"
              className="h-11"
              containerClassName="flex-1"
              placeholder="Ketik nama..."
              value={categorySearch}
              onChange={(event) => setCategorySearch(event.target.value)}
            />
            <Button type="submit" variant="outline" className="mt-auto min-h-11 gap-2">
              <Search aria-hidden="true" className="size-4" />
              Cari
            </Button>
          </form>
          <label className="block max-w-sm space-y-1.5 text-sm font-medium">
            Status kategori
            <select
              className={SELECT_CLASS}
              value={categoryActive}
              onChange={(event) => {
                setCategoryPage(1)
                setCategoryActive(event.target.value)
              }}
            >
              <option value="all">Semua</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </label>
          {categories.isPending ? (
            <LoadingState label="Memuat kategori..." />
          ) : categories.isError ? (
            <ErrorState
              message={apiErrorMessage(
                categories.error,
                'Kategori belum dapat dimuat. Periksa koneksi lalu coba lagi.',
              )}
              onRetry={() => void categories.refetch()}
            />
          ) : categories.data?.data.length ? (
            <CategoryList
              items={categories.data.data}
              canUpdate={access.can('categories.update')}
              canDelete={access.can('categories.delete')}
              onEdit={(item) => setDialog({ kind: 'category', item })}
              onDeactivate={(item) => setArchiveTarget({ kind: 'category', item })}
              onActivate={(item) => activate.mutate({ kind: 'category', item })}
            />
          ) : (
            <EmptyState
              label={
                categoryFiltered
                  ? 'Tidak ada kategori yang cocok dengan pencarian atau filter.'
                  : 'Belum ada kategori. Menu tetap dapat dibuat tanpa kategori.'
              }
              onReset={resetCategoryFilters}
              canReset={categoryFiltered}
            />
          )}
          {!categories.isPending && !categories.isError && categories.data ? (
            <Pagination
              currentPage={categories.data.meta.current_page}
              lastPage={categories.data.meta.last_page}
              total={categories.data.meta.total}
              onChange={setCategoryPage}
            />
          ) : null}
        </section>
      ) : null}

      {dialog?.kind === 'product' ? (
        <CatalogFormDialog
          key={`product-${dialog.item?.id ?? 'new'}`}
          kind="product"
          item={dialog.item}
          categories={categoryOptions.data?.data ?? []}
          canUpdate={access.can('products.update')}
          isSaving={saveProduct.isPending}
          onClose={() => setDialog(null)}
          onDeactivate={(item) => setArchiveTarget({ kind: 'product', item })}
          onActivate={(item) => activate.mutate({ kind: 'product', item })}
          onSubmit={async (input, images) => {
            await saveProduct.mutateAsync({ item: dialog.item, input, images })
          }}
        />
      ) : null}
      {dialog?.kind === 'category' ? (
        <CatalogFormDialog
          key={`category-${dialog.item?.id ?? 'new'}`}
          kind="category"
          item={dialog.item}
          isSaving={saveCategory.isPending}
          onClose={() => setDialog(null)}
          onSubmit={async (input) => {
            await saveCategory.mutateAsync({ item: dialog.item, input })
          }}
        />
      ) : null}

      <AlertDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogTitle>
            Nonaktifkan {archiveTarget?.kind === 'category' ? 'kategori' : 'menu'}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {archiveTarget?.kind === 'category'
              ? 'Kategori akan disembunyikan dari daftar aktif. Menu dan histori transaksi tidak dihapus.'
              : 'Menu tidak akan ditawarkan untuk transaksi baru. Tindakan ini mengarsipkan/nonaktifkan data, bukan menghapus histori transaksi.'}
          </AlertDialogDescription>
          {deactivate.isError ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {apiErrorMessage(deactivate.error, 'Data belum dapat dinonaktifkan. Coba lagi.')}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button type="button" variant="outline" disabled={deactivate.isPending}>
                Batal
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                variant="destructive"
                disabled={deactivate.isPending}
                onClick={(event) => {
                  event.preventDefault()
                  if (archiveTarget) deactivate.mutate(archiveTarget)
                }}
              >
                {deactivate.isPending ? 'Menonaktifkan...' : 'Nonaktifkan'}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
