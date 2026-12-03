import { Archive, EllipsisVertical, Pencil, RotateCcw, Trash2 } from 'lucide-react'

import { ProductStatus, ProductThumbnail } from '@/components/ProductPresentation'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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

function ProductActions({
  item,
  canUpdate,
  onEdit,
  onDeactivate,
  onActivate,
}: {
  item: Product
  canUpdate: boolean
  onEdit: (item: Product) => void
  onDeactivate: (item: Product) => void
  onActivate: (item: Product) => void
}) {
  if (!canUpdate) return null

  return (
    <div className="flex justify-start gap-2">
      <Button
        type="button"
        variant="original"
        size="icon"
        className="text-muted-foreground hover:text-foreground"
        aria-label={`${item.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${item.name}`}
        onClick={() => (item.is_active ? onDeactivate(item) : onActivate(item))}
      >
        {item.is_active ? <Archive aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="original"
            size="icon"
            className="text-muted-foreground hover:text-foreground"
            aria-label={`Aksi lain untuk ${item.name}`}
          >
            <EllipsisVertical aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => onEdit(item)}>
            <Pencil aria-hidden="true" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {/* visual only: hard delete belum diaktifkan, katalog masih memakai deaktivasi */}
          <DropdownMenuItem disabled className="text-destructive">
            <Trash2 aria-hidden="true" />
            Hapus
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export function ProductList({
  items,
  canUpdate,
  onEdit,
  onDeactivate,
  onActivate,
}: {
  items: Product[]
  canUpdate: boolean
  onEdit: (item: Product) => void
  onDeactivate: (item: Product) => void
  onActivate: (item: Product) => void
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
                  <ProductActions
                    item={item}
                    canUpdate={canUpdate}
                    onEdit={onEdit}
                    onDeactivate={onDeactivate}
                    onActivate={onActivate}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="space-y-3 md:hidden">
        {items.map((item) => (
          <li key={item.id} className="space-y-3 rounded-lg border p-4">
            <div className="flex items-center gap-3">
              <ProductThumbnail item={item} />
              <span className="min-w-0 flex-1 break-words font-semibold">{item.name}</span>
              <ProductStatus item={item} outletSelected={false} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold tabular-nums">{formatRupiah(item.price)}</span>
              <ProductActions
                item={item}
                canUpdate={canUpdate}
                onEdit={onEdit}
                onDeactivate={onDeactivate}
                onActivate={onActivate}
              />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
