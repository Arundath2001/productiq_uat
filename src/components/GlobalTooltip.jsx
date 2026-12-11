import { Tooltip as ReactTooltip } from "react-tooltip";
import "react-tooltip/dist/react-tooltip.css";

/**
 * Global tooltip provider that binds to any element with `data-tooltip`
 * and `data-tooltip-content="..."`.
 */
const GlobalTooltip = () => {
  return (
    <ReactTooltip
      anchorSelect="[data-tooltip]"
      opacity={1}
      style={{
        padding: "0.3rem 0.75rem",
        borderRadius: "0.5rem",
        zIndex: 1000,
        fontSize: "0.75rem",
      }}
    />
  );
};

export default GlobalTooltip;
