import React from "react";

export const PendingIcon = ({ className, title = "pending" }) => (
    <svg
        className={className}
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={title}
    >
        {title ? <title>{title}</title> : null}
        {/* Circular clock */}
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" fill="none" />
        {/* Hands */}
        <path d="M12 12V7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M12 12l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
);

export const MaskedIcon = ({ className, title = "masked" }) => (
    <svg
        className={className}
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={title}
    >
        {title ? <title>{title}</title> : null}
        <path
            d="M2.5 12s3.8-6.5 9.5-6.5S21.5 12 21.5 12 17.7 18.5 12 18.5 2.5 12 2.5 12Z"
            stroke="currentColor"
            strokeWidth="1.6"
            fill="none"
        />
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
        <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
);

export const RejectedIcon = ({ className, title = "rejected" }) => (
    <svg
        className={className}
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={title}
    >
        {title ? <title>{title}</title> : null}
        {/* No-entry style: circle with a horizontal bar */}
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" fill="none" />
        <path d="M7 12h10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
);

export const PrivateIcon = ({ className, title = "private" }) => (
    <svg
        className={className}
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={title}
    >
        {title ? <title>{title}</title> : null}
        {/* Lock icon */}
        <rect x="6" y="10" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.8" fill="none" />
        <path d="M8.5 10V7.5C8.5 5.567 10.067 4 12 4s3.5 1.567 3.5 3.5V10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="12" cy="14.5" r="1.2" fill="currentColor" />
    </svg>
);

const StatusIcons = { PendingIcon, MaskedIcon, RejectedIcon, PrivateIcon };

export default StatusIcons;
