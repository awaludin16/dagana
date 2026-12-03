import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'

import { useAccess } from '@/auth/useAccess'
import { ErrorState, LoadingState } from '@/components/PageFeedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api } from '@/lib/api'
import { apiErrorMessage } from '@/lib/form-errors'
import { formatRupiah } from '@/lib/order-format'
import type { Product } from '@/types'

import { Pagination } from './Pagination'
import { StockCell } from './StockCell'
import { StockDialog } from './StockDialog'

const PER_PAGE = 100
const SELECT_CLASS =
  'h-11 md:ml-2 w-full rounded-lg border border-input bg-background px-3 font-normal outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:max-w-xs'

type StockAction =
  | {
      kind: 'save'
      quantity: number | null
      threshold: number | null
      reason?: string
      restore: boolean
    }
  | { kind: 'set'; quantity: number | null; reason: string; restore?: boolean }

function isSoldOut(item: Product) {
  return (
    item.is_available === false ||
    item.is_available_at_outlet === false ||
    item.stock_quantity === 0
  )
}

function stockStatus(item: Product) {
  if (isSoldOut(item)) {
    return { label: 'Habis', className: 'border-destructive/30 bg-destructive/10 text-destructive' }
  }
  if (item.stock_quantity != null && item.low_stock) {
    return {
      label: 'Menipis',
      className: 'border-dagana-warning/40 bg-dagana-warning/10 text-dagana-warning',
    }
  }
  return {
    label: 'Cukup',
    className: 'border-dagana-success/40 bg-dagana-success/10 text-dagana-success',
  }
}

export function StockPage() {
  const access = useAccess()
  const queryClient = useQueryClient()
  const outlets = access.membership?.outlets ?? []
  const [outletValue, setOutletValue] = useState('')
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<{
    item: Product
    clearQuantity?: boolean
    defaultReason?: string
  } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const outletId = Number(outletValue || outlets[0]?.id || 0)
  const outletName = outlets.find((outlet) => outlet.id === outletId)?.name ?? 'outlet terpilih'

  const products = useQuery({
    queryKey: ['products', 'stock', outletId, page],
    queryFn: () => api.products({ page, per_page: PER_PAGE, outlet_id: outletId }),
    enabled: outletId > 0,
  })

  const saveStock = useMutation({
    mutationFn: ({ item, action }: { item: Product; action: StockAction }) =>
      api.updateProductStock(item.id, {
        outlet_id: outletId,
        quantity: action.quantity,
        ...(action.kind === 'save' ? { low_stock_threshold: action.threshold } : {}),
        ...(action.restore !== undefined ? { restore_to_unlimited: action.restore } : {}),
        reason: action.reason,
      }),
    onSuccess: async (product, { action }) => {
      await queryClient.invalidateQueries({ queryKey: ['products', 'stock'] })
      await queryClient.invalidateQueries({ queryKey: ['products', 'list'] })
      setNotice(
        action.quantity === null
          ? `Stok ${product.name} tidak lagi dipantau di ${outletName}.`
          : action.quantity === 0
            ? `${product.name} ditandai habis di ${outletName}.`
            : `Stok ${product.name} di ${outletName} menjadi ${action.quantity}.`,
      )
      setDialog(null)
    },
  })

  if (access.isPending) return <LoadingState label="Memeriksa akses stok..." />
  if (access.isError) {
    return (
      <ErrorState
        message="Hak akses stok belum dapat diperiksa. Periksa koneksi lalu coba lagi."
        onRetry={() => void access.refetch()}
      />
    )
  }

  function run(item: Product, action: StockAction) {
    setNotice(null)
    saveStock.mutate({ item, action })
  }

  function toggleSoldOut(item: Product) {
    if (isSoldOut(item)) {
      if (item.restore_to_unlimited) {
        run(item, { kind: 'set', quantity: null, reason: 'Habis dibatalkan' })
        return
      }
      setDialog({
        item,
        clearQuantity: true,
        defaultReason: 'Habis dibatalkan',
      })
      return
    }

    run(item, {
      kind: 'set',
      quantity: 0,
      reason: 'Ditandai habis',
      restore: item.stock_quantity == null,
    })
  }

  function actions(item: Product) {
    const soldOut = isSoldOut(item)
    return (
      <div className="flex flex-wrap justify-end md:justify-start gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={saveStock.isPending}
          onClick={() => setDialog({ item })}
        >
          Atur stok
        </Button>
        <Button
          type="button"
          variant={soldOut ? 'default' : 'outline'}
          className="min-h-11"
          disabled={saveStock.isPending}
          onClick={() => toggleSoldOut(item)}
        >
          {soldOut ? 'Batalkan habis' : 'Tandai habis'}
        </Button>
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <header className="space-y-2 border-b pb-6">
        <p className="text-sm font-medium text-primary">Katalog</p>
        <h1 className="text-page-title tracking-tight">Stok Menu</h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Atur stok menu yang sudah dibuat. Menu tanpa stok tetap dapat dijual tanpa batas sampai
          ditandai habis.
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
      {saveStock.isError ? (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {apiErrorMessage(saveStock.error, 'Stok belum dapat disimpan. Coba lagi.')}
        </p>
      ) : null}

      <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <label className="block space-y-1.5 text-sm font-medium">
          Outlet
          <select
            className={SELECT_CLASS}
            value={outletValue || String(outlets[0]?.id ?? '')}
            onChange={(event) => {
              setOutletValue(event.target.value)
              setPage(1)
            }}
          >
            {outlets.map((outlet) => (
              <option key={outlet.id} value={outlet.id}>
                {outlet.name}
              </option>
            ))}
          </select>
        </label>

        {products.isPending ? (
          <LoadingState label="Memuat stok menu..." />
        ) : products.isError ? (
          <ErrorState
            message={apiErrorMessage(products.error, 'Stok menu belum dapat dimuat. Coba lagi.')}
            onRetry={() => void products.refetch()}
          />
        ) : products.data?.data.length ? (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="p-4">Nama</TableHead>
                    <TableHead className="p-4">Harga</TableHead>
                    <TableHead className="p-4">Stok</TableHead>
                    <TableHead className="p-4">Status stok</TableHead>
                    <TableHead className="p-4">Tindakan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.data.data.map((item) => {
                    const status = stockStatus(item)
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="p-4 font-medium">{item.name}</TableCell>
                        <TableCell className="p-4 tabular-nums">
                          {formatRupiah(item.price)}
                        </TableCell>
                        <TableCell className="p-4">
                          <StockCell item={item} />
                        </TableCell>
                        <TableCell className="p-4">
                          <Badge variant="outline" className={status.className}>
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="p-4">{actions(item)}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
            <ul className="space-y-3 md:hidden">
              {products.data.data.map((item) => {
                const status = stockStatus(item)
                return (
                  <li key={item.id} className="space-y-3 rounded-lg border p-4">
                    <div className="flex flex-wrap items-center justify-between mb-2 gap-2">
                      <span className="font-semibold">{item.name}</span>
                      <Badge variant="outline" className={status.className}>
                        {status.label}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between mb-4 gap-2">
                      <span className="text-sm">{formatRupiah(item.price)}</span>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">Stok</span>
                        <StockCell item={item} />
                      </div>
                    </div>
                    {actions(item)}
                  </li>
                )
              })}
            </ul>
            <Pagination
              currentPage={products.data.meta.current_page}
              lastPage={products.data.meta.last_page}
              total={products.data.meta.total}
              onChange={setPage}
            />
          </>
        ) : (
          <div className="rounded-lg border border-dashed px-5 py-12 text-center">
            <p className="text-sm text-muted-foreground">Belum ada menu untuk diatur stoknya.</p>
            <Button asChild variant="outline" className="mt-4 min-h-11">
              <Link to="/catalog">Buka Kategori dan menu</Link>
            </Button>
          </div>
        )}
      </section>

      {dialog ? (
        <StockDialog
          key={`${dialog.item.id}-${dialog.clearQuantity ?? false}`}
          item={dialog.item}
          outletName={outletName}
          clearQuantity={dialog.clearQuantity}
          restoreToUnlimited={Boolean(dialog.item.restore_to_unlimited)}
          isSaving={saveStock.isPending}
          defaultReason={dialog.defaultReason}
          onClose={() => setDialog(null)}
          onSubmit={async (quantity, threshold, reason, restore) => {
            run(dialog.item, {
              kind: 'save',
              quantity,
              threshold,
              reason,
              restore,
            })
          }}
        />
      ) : null}
    </section>
  )
}
