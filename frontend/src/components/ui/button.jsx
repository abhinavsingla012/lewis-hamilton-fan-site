import * as React from "react";

const classes = (...names) => names.filter(Boolean).join(" ");

/** Styles live in src/ui.css. `variant`: plain (default) | ghost | outline; `size`: default | sm | lg | icon. */
const Button = React.forwardRef(
  ({ className, variant = "default", size = "default", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={classes(
        "ui-button",
        variant !== "default" && `ui-button--${variant}`,
        `ui-button--${size === "default" ? "md" : size}`,
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export { Button };
