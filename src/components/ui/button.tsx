import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron-500 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-saffron-600 text-white shadow-sm hover:bg-saffron-700 active:translate-y-px",
        maroon: "bg-maroon-700 text-ivory shadow-sm hover:bg-maroon-800",
        outline: "border border-sand bg-parchment text-charcoal hover:border-gold-400 hover:bg-cream",
        secondary: "bg-cream text-maroon-800 hover:bg-sand",
        ghost: "text-charcoal hover:bg-cream",
        link: "text-saffron-700 underline-offset-4 hover:underline rounded-none px-0",
        destructive: "bg-red-700 text-white hover:bg-red-800",
        gold: "bg-gradient-to-b from-gold-400 to-gold-500 text-maroon-900 shadow-sm hover:from-gold-300 hover:to-gold-400",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-12 px-7 text-base",
        icon: "size-10",
        "icon-sm": "size-8",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = "Button";
