/* eslint-disable react/prop-types */
import { forwardRef } from "react";

const Card = forwardRef(({ skin = "bordered", children, className = "", ...rest }, ref) => (
  <div ref={ref} className={`rounded-xl bg-white ${skin === "bordered" ? "border border-slate-200" : skin === "shadow-sm" ? "shadow-sm" : ""} ${className}`} {...rest}>
    {children}
  </div>
));
Card.displayName = "Card";
export { Card };
export default Card;
