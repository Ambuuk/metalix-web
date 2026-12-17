import { ArrowIcon, CheckIcon } from '../icons';

const base = {
  'aria-hidden': true,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

// Shared site icons, at the size and weight the shop uses.
const shared = { 'aria-hidden': true, width: 16, height: 16, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const ShopArrowIcon = (props) => <ArrowIcon {...shared} {...props} />;
export const ShopCheckIcon = (props) => <CheckIcon {...shared} {...props} />;

export const ChevronDownIcon = (props) => (
  <svg {...base} width="14" height="14" strokeWidth="2" {...props}><path d="m6 9 6 6 6-6"/></svg>
);

export const ChevronLeftIcon = (props) => (
  <svg {...base} width="16" height="16" strokeWidth="2" {...props}><path d="m15 6-6 6 6 6"/></svg>
);

export const ChevronRightIcon = (props) => (
  <svg {...base} width="16" height="16" strokeWidth="2" {...props}><path d="m9 6 6 6-6 6"/></svg>
);

export const SearchIcon = (props) => (
  <svg {...base} width="16" height="16" strokeWidth="2" {...props}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
);

export const UserIcon = (props) => (
  <svg {...base} width="20" height="20" strokeWidth="1.75" {...props}><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>
);

export const BagIcon = (props) => (
  <svg {...base} width="20" height="20" strokeWidth="1.75" {...props}><path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
);

export const UploadIcon = (props) => (
  <svg {...base} width="20" height="20" strokeWidth="1.75" {...props}><path d="M12 16V4"/><path d="m6 10 6-6 6 6"/><path d="M4 20h16"/></svg>
);

export const CubeIcon = (props) => (
  <svg {...base} width="14" height="14" strokeWidth="1.75" {...props}><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5"/><path d="M12 12v9"/></svg>
);

export const PlusIcon = (props) => (
  <svg {...base} width="18" height="18" strokeWidth="2" {...props}><path d="M12 5v14M5 12h14"/></svg>
);

export const MinusIcon = (props) => (
  <svg {...base} width="18" height="18" strokeWidth="2" {...props}><path d="M5 12h14"/></svg>
);

export const SpinIcon = (props) => (
  <svg {...base} width="18" height="18" strokeWidth="2" {...props}><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>
);

export const ResetIcon = (props) => (
  <svg {...base} width="18" height="18" strokeWidth="2" {...props}><path d="M4 9V4h5"/><path d="M4 4l5 5"/><path d="M20 15v5h-5"/><path d="M20 20l-5-5"/></svg>
);

export const RotateLeftIcon = (props) => (
  <svg {...base} width="18" height="18" strokeWidth="2" {...props}><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>
);

export const RotateRightIcon = (props) => (
  <svg {...base} width="18" height="18" strokeWidth="2" {...props}><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>
);

export const CloseIcon = (props) => (
  <svg {...base} width="20" height="20" strokeWidth="1.75" {...props}><path d="M6 6l12 12M18 6 6 18"/></svg>
);

export const TrashIcon = (props) => (
  <svg {...base} width="18" height="18" strokeWidth="1.75" {...props}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>
);

export const TruckIcon = (props) => (
  <svg {...base} width="16" height="16" strokeWidth="1.75" {...props}><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>
);

export const ShieldOutlineIcon = (props) => (
  <svg {...base} width="16" height="16" strokeWidth="1.75" {...props}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/></svg>
);
