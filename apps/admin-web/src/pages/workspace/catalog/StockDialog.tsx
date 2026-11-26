import { useState, type FormEvent } from 'react'

import { ToggleSwitch } from '@/components/ToggleSwitch'
import { ProductThumbnail } from '@/components/ProductPresentation'
import { FormField } from '@/components/FormField'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { apiErrorMessage } from '@/lib/form-errors'
import { formatRupiah } from '@/lib/order-format'
import type { Product } from '@/types'

export function StockDialog({
  item,
  outletName,
  clearQuantity,
  restoreToUnlimited,
  defaultReason,
  isSaving,
  onClose,
  onSubmit,
}: {
  item: Product
  outletName: string
  clearQuantity?: boolean
  restoreToUnlimited: boolean
  defaultReason?: string
  isSaving: boolean
  onClose: () => void
  onSubmit: (
    quantity: number | null,
    lowStockThreshold: number | null,
    reason: string | undefined,
    restoreToUnlimited: boolean,
  ) => Promise<void>
}) {
  const [tracking, setTracking] = useState(clearQuantity || item.stock_quantity != null)
  const [quantity, setQuantity] = useState(
    clearQuantity || item.stock_quantity == null ? '' : String(item.stock_quantity),
  )
  const [threshold, setThreshold] = useState(
    item.low_stock_threshold == null ? '10' : String(item.low_stock_threshold),
  )
  const [reason, setReason] = useState(defaultReason ?? '')
  const [error, setError] = useState<string | null>(null)
  const wasUntracked = item.stock_quantity == null || restoreToUnlimited

  function changeTracking(next: boolean) {
    setTracking(next)
    setReason((current) => current || (next ? 'Mulai memantau stok' : 'Stok tidak lagi dipantau'))
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!tracking) {
      setError(null)
      try {
        await onSubmit(null, null, reason.trim() || 'Stok tidak lagi dipantau', false)
      } catch (cause) {
        setError(apiErrorMessage(cause, 'Stok belum dapat disimpan. Coba lagi.'))
      }
      return
    }

    const value = quantity.trim()
    if (value === '') {
      setError('Stok tersedia wajib diisi saat fitur stok diaktifkan.')
      return
    }

    const parsed = Number(value)
    if (!Number.isInteger(parsed) || parsed < 0) {
      setError('Stok harus berupa bilangan bulat mulai dari 0.')
      return
    }

    let thresholdValue: number | null = null
    if (threshold.trim() !== '') {
      thresholdValue = Number(threshold)
      if (!Number.isInteger(thresholdValue) || thresholdValue < 0) {
        setError('Batas stok harus bilangan bulat mulai dari 0.')
        return
      }
    }

    setError(null)
    try {
      await onSubmit(
        parsed,
        thresholdValue,
        reason.trim() || undefined,
        wasUntracked && parsed === 0,
      )
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Stok belum dapat disimpan. Coba lagi.'))
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Atur stok penjualan</DialogTitle>
          <DialogDescription>
            Tentukan stok menu ini di {outletName}. Isi 0 untuk menandai menu habis.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={save} noValidate>
          {error ? (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
            <ProductThumbnail item={item} />
            <div className="min-w-0">
              <p className="truncate font-medium">{item.name}</p>
              <p className="text-sm text-muted-foreground">{formatRupiah(item.price)}</p>
            </div>
          </div>

          <ToggleSwitch
            label="Atur stok penjualan"
            ariaLabel="Atur stok penjualan"
            checked={tracking}
            disabled={isSaving}
            onChange={changeTracking}
          />

          {tracking ? (
            <>
              <FormField
                id="stock-quantity"
                label="Stok tersedia"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                required
                hint="Wajib diisi. Isi 0 untuk menandai habis."
              />
              <FormField
                id="stock-threshold"
                label="Peringatan stok menipis (opsional)"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={threshold}
                onChange={(event) => setThreshold(event.target.value)}
                hint="Default 10 porsi. Kosongkan untuk memakai default."
              />
              <FormField
                id="stock-reason"
                label="Alasan (opsional)"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Misalnya: stok awal, stok rusak"
              />
            </>
          ) : (
            <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
              Stok tidak dipantau. Menu dapat dijual tanpa batas di outlet ini.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              Batal
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Menyimpan...' : 'Simpan stok'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
