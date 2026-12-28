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

export const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

export const ArchiveIcon = () => (
  <Icon>
    <rect x="3.5" y="4.5" width="17" height="4" rx="1" />
    <path d="M5 8.5V19h14V8.5M10 12h4" />
  </Icon>
);

export const RestoreIcon = () => (
  <Icon>
    <path d="M4.5 12a7.5 7.5 0 101.9-5M4.5 4.5V9H9" />
  </Icon>
);

export const MessageIcon = () => (
  <Icon>
    <path d="M4.5 5.5h15v10.5h-8L7.5 19.5V16h-3z" />
  </Icon>
);

export const InboxIcon = () => (
  <Icon>
    <path d="M3.5 13.5L6 5.5h12l2.5 8v5h-17z" />
    <path d="M3.5 13.5h5l1 2h5l1-2h5" />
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

export const ChevronIcon = () => (
  <Icon>
    <path d="M9.5 6l6 6-6 6" />
  </Icon>
);

export const BackIcon = () => (
  <Icon>
    <path d="M14.5 6l-6 6 6 6" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);

export const PhotosIcon = () => (
  <Icon>
    <rect x="3.5" y="5" width="17" height="14" rx="2" />
    <circle cx="9" cy="10" r="1.5" />
    <path d="M20.5 15l-4.5-4.5L8 18.5" />
  </Icon>
);

export const CollageIcon = () => (
  <Icon>
    <rect x="3.5" y="6" width="9" height="10" rx="1" transform="rotate(-6 8 11)" />
    <rect x="11.5" y="8" width="9" height="10" rx="1" transform="rotate(5 16 13)" />
    <circle cx="7.8" cy="5.8" r="1" />
    <circle cx="16.2" cy="7.8" r="1" />
  </Icon>
);

export const PenIcon = () => (
  <Icon>
    <path d="M4.5 19.5h4l10-10-4-4-10 10z" />
  </Icon>
);

export const LockIcon = () => (
  <Icon>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8.5 11V8a3.5 3.5 0 017 0v3" />
  </Icon>
);

export const TrashIcon = () => (
  <Icon>
    <path d="M4.5 7h15M10 4h4M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
  </Icon>
);

export const LogOutIcon = () => (
  <Icon>
    <path d="M10 4.5H5.5v15H10M14 8l4 4-4 4M9 12h9" />
  </Icon>
);
