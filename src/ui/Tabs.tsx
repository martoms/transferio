import * as Primitive from '@radix-ui/react-tabs'
import type { ComponentProps } from 'react'

export const Tabs = Primitive.Root
export const TabsContent = Primitive.Content
export const TabsList = (props: ComponentProps<typeof Primitive.List>) => (
  <Primitive.List data-slot="tabs-list" className="tabs-list" {...props} />
)
export const TabsTrigger = (props: ComponentProps<typeof Primitive.Trigger>) => (
  <Primitive.Trigger data-slot="tabs-trigger" className="button tab" {...props} />
)
