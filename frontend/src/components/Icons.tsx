import type { ReactNode } from 'react'

/** Line icons drawn in the current text colour; decorative, so hidden from assistive tech. */
function Icon({ children, filled = false }: { children: ReactNode; filled?: boolean }) {
  return (
    <svg className="icon" width="24" height="24" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}

export const HashIcon = () => <Icon><path d="M9 4 7 20M17 4l-2 16M4.5 9h16M3.5 15h16" /></Icon>
export const UserIcon = () => <Icon><circle cx="12" cy="8" r="3.6" /><path d="M5 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5" /></Icon>
export const UsersIcon = () => <Icon><circle cx="9" cy="8.5" r="3.2" /><path d="M3 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.5 14.4c2.1.7 3.5 2.5 3.5 5.1" /></Icon>
export const CapIcon = () => <Icon><path d="m2.5 9.5 9.5-4.5 9.5 4.5-9.5 4.5z" /><path d="M6.5 11.8v4.4c1.4 1.4 3.3 2.1 5.5 2.1s4.1-.7 5.5-2.1v-4.4M21.5 9.5v5" /></Icon>
export const SmileIcon = () => <Icon><circle cx="12" cy="12" r="8.5" /><path d="M8.5 14.2c.9 1.3 2.1 1.9 3.5 1.9s2.6-.6 3.5-1.9M9.2 9.8v.2M14.8 9.8v.2" /></Icon>
export const BriefcaseIcon = () => <Icon><rect x="3" y="7.5" width="18" height="12" rx="2.5" /><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3 13h18M12 12v2" /></Icon>
export const TagIcon = () => <Icon><path d="M3.5 12.3V5.5a2 2 0 0 1 2-2h6.8a2 2 0 0 1 1.4.6l6.2 6.2a2 2 0 0 1 0 2.8l-6.8 6.8a2 2 0 0 1-2.8 0l-6.2-6.2a2 2 0 0 1-.6-1.4Z" /><circle cx="8.2" cy="8.2" r="1.2" /></Icon>
export const ChevronIcon = () => <Icon><path d="m6 9.5 6 6 6-6" /></Icon>
export const CheckIcon = () => <Icon><path d="m5 12.5 4.5 4.5L19 7.5" /></Icon>
export const ArrowIcon = () => <Icon><path d="M5 12h14M13 6l6 6-6 6" /></Icon>
export const CloseIcon = () => <Icon><path d="m6 6 12 12M18 6 6 18" /></Icon>
export const ShieldIcon = () => <Icon><path d="M12 3.2 5 6v5.5c0 4.3 2.9 7.7 7 9.3 4.1-1.6 7-5 7-9.3V6z" /><path d="m9.3 12 1.9 1.9 3.5-3.7" /></Icon>
export const LockIcon = () => <Icon><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2" /></Icon>
export const DocumentIcon = () => <Icon><path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z" /><path d="M14 3.5v4h4M9 12.5h6M9 16h6" /></Icon>
export const AccessibilityIcon = () => <Icon><circle cx="12" cy="12" r="9" /><circle cx="12" cy="7.6" r=".9" fill="currentColor" /><path d="M7.5 10.2c3 .9 6 .9 9 0M12 10.9v3.3l-2.3 3.8M12 14.2l2.3 3.8" /></Icon>
export const BoltIcon = () => <Icon filled><path d="M13.5 2 5 13.5h5.5L9.5 22 19 10h-6z" /></Icon>
export const PlayIcon = () => <Icon filled><path d="M7 4.7v14.6a1 1 0 0 0 1.5.9l12-7.3a1 1 0 0 0 0-1.8l-12-7.3A1 1 0 0 0 7 4.7Z" /></Icon>
export const SparklesIcon = () => <Icon filled><path d="M10 3c.7 4.4 2.6 6.3 7 7-4.4.7-6.3 2.6-7 7-.7-4.4-2.6-6.3-7-7 4.4-.7 6.3-2.6 7-7ZM18.5 14c.4 2.2 1.3 3.1 3.5 3.5-2.2.4-3.1 1.3-3.5 3.5-.4-2.2-1.3-3.1-3.5-3.5 2.2-.4 3.1-1.3 3.5-3.5Z" /></Icon>
