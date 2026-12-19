import React, { createContext, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SidebarLinkItem {
  label: string;
  href?: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}

interface SidebarContextProps {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  animate: boolean;
}

const SidebarContext = createContext<SidebarContextProps | undefined>(undefined);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error('useSidebar must be used within a Sidebar');
  }
  return context;
};

export const Sidebar = ({
  children,
  open: openProp,
  setOpen: setOpenProp,
  animate = true,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  const [openState, setOpenState] = useState(false);
  const open = openProp !== undefined ? openProp : openState;
  const setOpen = setOpenProp !== undefined ? setOpenProp : setOpenState;
  return <SidebarContext.Provider value={{ open, setOpen, animate }}>{children}</SidebarContext.Provider>;
};

const OPEN_WIDTH = 268;
const CLOSED_WIDTH = 76;

export const SidebarBody = ({ className, children }: { className?: string; children?: React.ReactNode }) => {
  return (
    <>
      <DesktopSidebar className={className}>{children}</DesktopSidebar>
      <MobileSidebar className={className}>{children}</MobileSidebar>
    </>
  );
};

export const DesktopSidebar = ({ className, children }: { className?: string; children?: React.ReactNode }) => {
  const { open, setOpen, animate } = useSidebar();
  return (
    <motion.aside
      className={cn(
        'relative z-20 hidden h-screen shrink-0 flex-col overflow-hidden border-r border-borderdark bg-panel/95 px-3 py-4 md:sticky md:top-0 md:flex',
        className
      )}
      animate={{ width: animate ? (open ? OPEN_WIDTH : CLOSED_WIDTH) : OPEN_WIDTH }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {children}
    </motion.aside>
  );
};

export const MobileSidebar = ({ className, children }: { className?: string; children?: React.ReactNode }) => {
  const { open, setOpen } = useSidebar();
  return (
    <div className="relative z-20 flex h-14 w-full items-center justify-between border-b border-borderdark bg-panel/95 px-4 md:hidden">
      <span className="text-sm font-semibold tracking-tight text-white">SecureLoop Console</span>
      <button
        type="button"
        aria-label="Open navigation"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-borderdark bg-slate-900/60 text-slate-300 transition-colors hover:text-white"
      >
        <Menu className="h-5 w-5" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            key="mobile-sidebar"
            initial={{ x: '-100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className={cn(
              'fixed inset-0 z-[100] flex h-full w-full flex-col justify-between overflow-y-auto bg-slatebg p-6',
              className
            )}
          >
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setOpen(false)}
              className="absolute right-5 top-5 z-50 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-borderdark bg-slate-900/60 text-slate-300 transition-colors hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const SidebarLabel = ({ children, className }: { children: React.ReactNode; className?: string }) => {
  const { open, animate } = useSidebar();
  return (
    <motion.span
      animate={{
        display: animate ? (open ? 'inline-block' : 'none') : 'inline-block',
        opacity: animate ? (open ? 1 : 0) : 1,
      }}
      transition={{ duration: 0.15 }}
      className={cn('inline-block whitespace-pre', className)}
    >
      {children}
    </motion.span>
  );
};

export const SidebarLink = ({ link, className }: { link: SidebarLinkItem; className?: string }) => {
  const { open, animate } = useSidebar();
  const classes = cn(
    'group/sidebar relative flex w-full items-center justify-start gap-3 rounded-xl border px-3 py-2.5 text-left text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-indigo-400/70',
    link.active
      ? 'border-indigo-500/40 bg-indigo-600/20 text-indigo-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
      : 'border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-white',
    className
  );
  const content = (
    <>
      <span className="shrink-0 [&>svg]:h-[18px] [&>svg]:w-[18px]">{link.icon}</span>
      <motion.span
        animate={{
          display: animate ? (open ? 'inline-block' : 'none') : 'inline-block',
          opacity: animate ? (open ? 1 : 0) : 1,
        }}
        transition={{ duration: 0.15 }}
        className="inline-block whitespace-pre !p-0 !m-0 transition-transform duration-150 group-hover/sidebar:translate-x-0.5"
      >
        {link.label}
      </motion.span>
    </>
  );

  if (link.href) {
    return (
      <a href={link.href} title={link.label} className={classes} onClick={link.onClick}>
        {content}
      </a>
    );
  }
  return (
    <button type="button" title={link.label} className={classes} onClick={link.onClick}>
      {content}
    </button>
  );
};
