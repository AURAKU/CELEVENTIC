import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 aria-busy:pointer-events-none cursor-pointer touch-manipulation min-w-0 max-w-full text-center leading-snug whitespace-normal sm:whitespace-nowrap [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-r from-brand-600 to-brand-500 text-white hover:from-brand-500 hover:to-brand-400 shadow-md btn-glow",
        destructive: "bg-gradient-to-r from-red-600 to-red-500 text-white hover:from-red-500 hover:to-red-400 shadow-md",
        outline:
          "border-2 border-brand-500/30 text-brand-700 bg-white hover:bg-brand-50 hover:border-brand-500/50",
        secondary:
          "bg-gradient-to-r from-gold-500 to-gold-400 text-slate-900 hover:from-gold-400 hover:to-gold-300 shadow-md",
        ghost:
          "text-brand-800 hover:bg-brand-50 hover:text-brand-700 dark:text-brand-400 dark:hover:bg-brand-500/15 dark:hover:text-brand-300",
        link: "text-brand-700 underline-offset-4 hover:underline min-h-0 dark:text-brand-400 dark:hover:text-brand-300",
      },
      size: {
        default: "min-h-11 px-5 py-2.5",
        sm: "min-h-10 rounded-lg px-3.5 py-2 text-sm",
        lg: "min-h-12 rounded-xl px-6 py-3 sm:px-8 text-base",
        icon: "h-11 w-11 min-h-11 min-w-11 shrink-0 p-0 whitespace-nowrap",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
