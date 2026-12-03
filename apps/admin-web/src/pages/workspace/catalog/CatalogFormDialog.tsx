import { zodResolver } from '@hookform/resolvers/zod'
import { ImageIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Trash } from 'lucide-react'

import { FormField } from '@/components/FormField'
import { ToggleSwitch } from '@/components/ToggleSwitch'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { apiErrorMessage, applyApiErrors, getFieldError } from '@/lib/form-errors'
import { formatRupiahInput } from '@/lib/order-format'
import {
  categorySchema,
  productSchema,
  type CategoryFormValues,
  type ProductFormValues,
} from '@/lib/validation'
import type { Category, CategoryInput, Product, ProductInput } from '@/types'

type CategoryDialogProps = {
  kind: 'category'
  item?: Category
  isSaving: boolean
  onClose: () => void
  onSubmit: (input: CategoryInput) => Promise<void>
}

type ProductDialogProps = {
  kind: 'product'
  item?: Product
  categories: Category[]
  isSaving: boolean
  onClose: () => void
  onSubmit: (input: ProductInput, images: ProductImageChanges) => Promise<void>
}

export type ProductImageChanges = {
  imageFile?: File
  removeImage: boolean
}

export function CatalogFormDialog(props: CategoryDialogProps | ProductDialogProps) {
  if (props.kind === 'category') return <CategoryFormDialog {...props} />
  return <ProductFormDialog {...props} />
}

function CategoryFormDialog({ item, isSaving, onClose, onSubmit }: CategoryDialogProps) {
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: item?.name ?? '', is_active: item?.is_active ?? true },
  })
  const isActive = useWatch({ control: form.control, name: 'is_active' })

  async function save(values: CategoryFormValues) {
    try {
      await onSubmit(values)
    } catch (error) {
      if (!applyApiErrors(error, form.setError)) {
        form.setError('root.server', {
          message: apiErrorMessage(error, 'Kategori belum dapat disimpan. Coba lagi.'),
        })
      }
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item ? 'Ubah kategori' : 'Tambah kategori'}</DialogTitle>
          <DialogDescription>Kelompokkan menu tanpa pengaturan tambahan.</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={form.handleSubmit(save)} noValidate>
          {form.formState.errors.root?.server ? (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {form.formState.errors.root.server.message}
            </p>
          ) : null}
          <FormField
            id="category-name"
            label="Nama kategori"
            autoComplete="off"
            {...form.register('name')}
            error={getFieldError(form.formState.errors, 'name')}
          />
          <ToggleSwitch
            label="Kategori aktif"
            checked={isActive}
            onChange={(next) =>
              form.setValue('is_active', next, { shouldValidate: true, shouldDirty: true })
            }
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              Batal
            </Button>
            <Button type="submit" disabled={isSaving} className="min-h-11">
              {isSaving ? 'Menyimpan...' : 'Simpan kategori'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ProductFormDialog({ item, categories, isSaving, onClose, onSubmit }: ProductDialogProps) {
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const previewUrl = useRef<string | null>(null)

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: item?.name ?? '',
      price: item?.price ?? 0,
      category_id: item?.category_id ?? null,
      is_active: item?.is_active ?? true,
    },
  })
  const price = useWatch({ control: form.control, name: 'price' })
  const categoryId = useWatch({ control: form.control, name: 'category_id' })
  const isActive = useWatch({ control: form.control, name: 'is_active' })

  useEffect(() => {
    return () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
    }
  }, [])

  const currentImage = preview ?? (removeImage ? null : (item?.image_url ?? null))

  function updatePreview(file: File | null) {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
    previewUrl.current = file ? URL.createObjectURL(file) : null
    setPreview(previewUrl.current)
  }

  function chooseImage(file: File | null) {
    setImageError(null)
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageError('Format gambar harus JPEG, PNG, atau WebP.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError('Ukuran gambar maksimal 5 MB.')
      return
    }

    setRemoveImage(false)
    setImageFile(file)
    updatePreview(file)
  }

  function clearImage() {
    setImageError(null)
    setImageFile(null)
    setRemoveImage(true)
    updatePreview(null)
    if (imageInput.current) imageInput.current.value = ''
  }

  async function save(values: ProductFormValues) {
    try {
      await onSubmit(
        {
          name: values.name,
          price: values.price,
          category_id: values.category_id,
          is_active: values.is_active,
        },
        { imageFile: imageFile ?? undefined, removeImage: item ? removeImage : false },
      )
    } catch (error) {
      if (!applyApiErrors(error, form.setError)) {
        form.setError('root.server', {
          message: apiErrorMessage(error, 'Menu belum dapat disimpan. Coba lagi.'),
        })
      }
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item ? 'Ubah menu' : 'Tambah menu'}</DialogTitle>
          <DialogDescription>
            Harga menggunakan Rupiah utuh dan berlaku untuk semua outlet.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={form.handleSubmit(save)} noValidate>
          {form.formState.errors.root?.server ? (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {form.formState.errors.root.server.message}
            </p>
          ) : null}
          <FormField
            id="product-name"
            label="Nama menu"
            autoComplete="off"
            {...form.register('name')}
            error={getFieldError(form.formState.errors, 'name')}
          />
          <FormField
            id="product-price"
            label="Harga (Rp)"
            inputMode="numeric"
            autoComplete="off"
            value={formatRupiahInput(String(price ?? ''))}
            onChange={(event) => {
              // Empty string jadi NaN agar tetap gagal validasi "Harga wajib diisi."
              const digits = event.target.value.replace(/\D/g, '')
              form.setValue('price', digits === '' ? Number.NaN : Number(digits))
            }}
            error={getFieldError(form.formState.errors, 'price')}
            hint="Masukkan angka Rupiah utuh, tanpa desimal."
          />
          <div className="space-y-2">
            <label htmlFor="product-image" className="text-sm font-medium">
              Gambar menu
            </label>
            <div className="flex items-center gap-3">
              {currentImage ? (
                <div className="flex flex-col items-center gap-2">
                  <img
                    src={currentImage}
                    alt="Pratinjau gambar menu"
                    className="size-20 rounded-lg border object-cover"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 w-20"
                    onClick={clearImage}
                    disabled={isSaving}
                  >
                    <Trash aria-hidden="true" className="size-4 text-destructive" />
                  </Button>
                </div>
              ) : (
                <div className="flex size-20 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
                  <ImageIcon aria-hidden="true" className="size-6" />
                </div>
              )}
              <div className="max-w-full flex-1">
                <label
                  className="flex justify-center w-full h-32 px-4 transition border-2 border-gray-300 border-dashed rounded-md appearance-none cursor-pointer hover:border-gray-400 focus:outline-none"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault()
                    chooseImage(event.dataTransfer.files?.[0] ?? null)
                  }}
                >
                  <span className="flex flex-col justify-center items-center space-x-2">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-6 h-6 text-gray-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                      />
                    </svg>
                    <span className="text-sm font-medium text-gray-600 text-center">
                      <span className="text-blue-600 underline">Klik untuk mengunggah</span> atau
                      seret dan lepas
                      <p className="pt-2 text-muted-foreground font-normal text-xs">
                        JPEG, PNG, atau WebP (maksimal 5 MB).
                      </p>
                    </span>
                  </span>
                  <input
                    ref={imageInput}
                    id="product-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(event) => chooseImage(event.target.files?.[0] ?? null)}
                  ></input>
                </label>
              </div>
            </div>
          </div>
          {imageError ? (
            <p role="alert" className="text-sm text-destructive">
              {imageError}
            </p>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="product-category" className="text-sm font-medium">
              Kategori
            </label>
            <select
              id="product-category"
              className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              value={categoryId ?? ''}
              onChange={(event) =>
                form.setValue(
                  'category_id',
                  event.target.value === '' ? null : Number(event.target.value),
                  { shouldValidate: true, shouldDirty: true },
                )
              }
              aria-invalid={Boolean(form.formState.errors.category_id)}
              aria-describedby={
                form.formState.errors.category_id ? 'product-category-error' : undefined
              }
            >
              <option value="">Tanpa kategori</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.is_active ? '' : ' (nonaktif)'}
                </option>
              ))}
            </select>
            {form.formState.errors.category_id ? (
              <p id="product-category-error" role="alert" className="text-sm text-destructive">
                Kategori tidak valid.
              </p>
            ) : null}
          </div>
          <ToggleSwitch
            label="Menu aktif"
            checked={isActive}
            onChange={(next) =>
              form.setValue('is_active', next, { shouldValidate: true, shouldDirty: true })
            }
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={item ? () => onClose() : onClose}
              disabled={isSaving}
            >
              {item ? 'Kembali' : 'Batal'}
            </Button>
            <Button type="submit" disabled={isSaving} className="min-h-11">
              {isSaving ? 'Menyimpan...' : 'Simpan menu'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
