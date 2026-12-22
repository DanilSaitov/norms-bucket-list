function Icon({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const ChecklistIcon = () => (
  <Icon>
    <path d="M3.5 6l1.5 1.5 2.5-3M3.5 12l1.5 1.5 2.5-3M10 6h10.5M10 12h10.5M10 18h10.5" />
    <circle cx="5.5" cy="18" r="1.5" />
  </Icon>
);

export const CompletedIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.5 12.5l2.5 2.5 4.5-5" />
  </Icon>
);

export const IdeaIcon = () => (
  <Icon>
    <path d="M9.5 17.5h5M10.5 20.5h3" />
    <path d="M8.5 14.5C7 13.4 6 11.6 6 9.6 6 6.5 8.7 4 12 4s6 2.5 6 5.6c0 2-1 3.8-2.5 4.9-.6.4-.9 1-.9 1.7v.3H9.4v-.3c0-.7-.3-1.3-.9-1.7z" />
  </Icon>
);

export const PersonIcon = () => (
  <Icon>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20c1.2-3.5 4-5.5 7.5-5.5s6.3 2 7.5 5.5" />
  </Icon>
);

export const HomeIcon = () => (
  <Icon>
    <path d="M4 10.5L12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />
  </Icon>
);

export const MessageIcon = () => (
  <Icon>
    <path d="M4.5 5.5h15v10.5h-8L7.5 19.5V16h-3z" />
  </Icon>
);

export const CheckIcon = () => (
  <Icon>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);

export const CameraIcon = () => (
  <Icon>
    <path d="M3.5 8.5A1.5 1.5 0 015 7h2.5L9 4.5h6L16.5 7H19a1.5 1.5 0 011.5 1.5v9A1.5 1.5 0 0119 19H5a1.5 1.5 0 01-1.5-1.5z" />
    <circle cx="12" cy="12.5" r="3.5" />
  </Icon>
);

export const SearchIcon = () => (
  <Icon>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15 15l5 5" />
  </Icon>
);

export const SlidersIcon = () => (
  <Icon>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);
