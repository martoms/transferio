import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import type { ComponentProps } from 'react'

const button = cva('button inline-flex items-center justify-center gap-2', {
  variants: { variant: { primary: 'primary', outline: 'outline-button', quiet: 'quiet' } },
  defaultVariants: { variant: 'primary' },
})

type Props = ComponentProps<'button'> & {
  variant?: 'primary' | 'outline' | 'quiet'
  asChild?: boolean
}

export const Button = ({
  variant,
  className,
  asChild = false,
  type = 'button',
  ...props
}: Props) => {
  const Component = asChild ? Slot : 'button'
  return (
    <Component
      className={button({ variant, className })}
      type={asChild ? undefined : type}
      {...props}
    />
  )
}
