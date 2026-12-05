import { useMemo, useState } from 'react'
import { FolderInput } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useI18n } from '@/hooks/use-i18n'
import { normalizePrefix } from '@/lib/object-prefix'

interface UploadTargetDialogProps {
  open: boolean
  fileCount: number
  defaultPrefix: string
  onOpenChange: (open: boolean) => void
  onConfirm: (prefix: string) => void
}

interface UploadTargetFormProps {
  fileCount: number
  defaultPrefix: string
  onCancel: () => void
  onConfirm: (prefix: string) => void
}

function UploadTargetForm({
  fileCount,
  defaultPrefix,
  onCancel,
  onConfirm
}: UploadTargetFormProps): React.JSX.Element {
  const { tr } = useI18n()
  // Content is unmounted while the dialog is closed, so the initial state is
  // always the prefix that was active when the upload was requested.
  const [value, setValue] = useState(defaultPrefix)
  const [invalid, setInvalid] = useState(false)

  const preview = useMemo(() => {
    const normalized = normalizePrefix(value)
    if (normalized === null) return null
    return normalized === '' ? tr('uploadTargetRoot') : normalized
  }, [value, tr])

  const submit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const prefix = normalizePrefix(value)
    if (prefix === null) {
      setInvalid(true)
      return
    }
    onConfirm(prefix)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <FolderInput className="size-5 text-primary" />
          {tr('uploadTargetTitle')}
        </DialogTitle>
        <DialogDescription>{tr('uploadTargetDescription', { count: fileCount })}</DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-2">
        <Label htmlFor="upload-target-prefix">{tr('uploadTargetPath')}</Label>
        <Input
          id="upload-target-prefix"
          autoFocus
          value={value}
          placeholder={tr('uploadTargetPlaceholder')}
          aria-invalid={invalid}
          data-testid="upload-target-prefix"
          onChange={(event) => {
            setValue(event.target.value)
            setInvalid(false)
          }}
        />
        <p className={invalid ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
          {invalid ? tr('uploadTargetInvalid') : tr('uploadTargetHint')}
        </p>
        {preview !== null && !invalid && (
          <p className="truncate text-xs text-muted-foreground" data-testid="upload-target-preview">
            {tr('uploadTargetPreview', { path: preview })}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {tr('cancel')}
        </Button>
        <Button type="submit" data-testid="confirm-upload-target">
          {tr('startUpload')}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function UploadTargetDialog({
  open,
  fileCount,
  defaultPrefix,
  onOpenChange,
  onConfirm
}: UploadTargetDialogProps): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="upload-target-dialog">
        <UploadTargetForm
          fileCount={fileCount}
          defaultPrefix={defaultPrefix}
          onCancel={() => onOpenChange(false)}
          onConfirm={onConfirm}
        />
      </DialogContent>
    </Dialog>
  )
}
