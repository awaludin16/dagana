import { Eye } from 'lucide-react'

import { ProductStatus, ProductThumbnail } from '@/components/ProductPresentation'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatRupiah } from '@/lib/order-format'
import type { Product } from '@/types'

export function ProductList({
  items,
  onView,
}: {
  items: Product[]
  onView: (item: Product) => void
}) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="p-4">Menu</TableHead>
              <TableHead className="p-4">Kategori</TableHead>
              <TableHead className="p-4">Harga</TableHead>
              <TableHead className="p-4">Status</TableHead>
              <TableHead className="p-4">Tindakan</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="p-4">
                  <div className="flex items-center gap-3">
                    <ProductThumbnail item={item} />
                    <span className="font-medium">{item.name}</span>
                  </div>
                </TableCell>
                <TableCell className="p-4 text-muted-foreground">
                  {item.category?.name ?? 'Tanpa kategori'}
                </TableCell>
                <TableCell className="p-4 tabular-nums">{formatRupiah(item.price)}</TableCell>
                <TableCell className="p-4">
                  <ProductStatus item={item} outletSelected={false} />
                </TableCell>
                <TableCell className="p-4">
                  <Button
                    type="button"
                    variant="original"
                    size="icon"
                    className="text-muted-foreground hover:text-foreground"
                    aria-label={`Lihat detail ${item.name}`}
                    onClick={() => onView(item)}
                  >
                    <Eye aria-hidden="true" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="space-y-3 md:hidden">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onView(item)}
              aria-label={`Lihat detail ${item.name}`}
              className="w-full space-y-3 rounded-lg border p-4 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              <div className="flex items-center gap-3">
                <ProductThumbnail item={item} />
                <span className="min-w-0 flex-1 break-words font-semibold">{item.name}</span>
                <ProductStatus item={item} outletSelected={false} />
              </div>
              <span className="font-semibold tabular-nums">{formatRupiah(item.price)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
