import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './Button'

export const Sheet = Dialog.Root
export const SheetTrigger = Dialog.Trigger
export const SheetClose = Dialog.Close
export const SheetContent = ({ title, children }: { title: string; children: ReactNode }) => (
  <Dialog.Portal>
    <Dialog.Overlay className="sheet-overlay" />
    <Dialog.Content data-slot="sheet-content" className="sheet" aria-describedby={undefined}>
      <div className="row">
        <Dialog.Title>{title}</Dialog.Title>
        <SheetClose asChild>
          <Button variant="quiet" aria-label="Close history">
            <X aria-hidden="true" />
          </Button>
        </SheetClose>
      </div>
      {children}
    </Dialog.Content>
  </Dialog.Portal>
)
