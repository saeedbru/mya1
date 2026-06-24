import React from "react";

function Icon({ name, size = 20, color = "#1976d2", ...props }) {
  switch (name) {
    case "project":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="none"
          {...props}
        >
          <rect x="2" y="5" width="16" height="11" rx="2" fill={color} />
          <rect x="5" y="2" width="10" height="3" rx="1" fill="#7496c7" />
          <rect x="7" y="8" width="6" height="2" rx="1" fill="#fff" />
        </svg>
      );
    case "activity":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="none"
          {...props}
        >
          <circle cx="10" cy="10" r="8" fill={color} />
          <rect x="9" y="5" width="2" height="6" rx="1" fill="#fff" />
          <rect x="9" y="12" width="2" height="2" rx="1" fill="#fff" />
        </svg>
      );
    case "material":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="none"
          {...props}
        >
          <rect x="4" y="4" width="12" height="12" rx="3" fill={color} />
          <rect x="7" y="7" width="6" height="6" rx="1" fill="#fff" />
        </svg>
      );
    case "tool":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="none"
          {...props}
        >
          <rect x="8" y="2" width="4" height="16" rx="2" fill={color} />
          <rect x="5" y="14" width="10" height="4" rx="2" fill="#7496c7" />
        </svg>
      );
    default:
      return null;
  }
}

export default Icon;
