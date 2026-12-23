import React from 'react';

/**
 * Unified right-side detail panel:
 * - On large screens (`lg+`), docks alongside the table as a sticky split card.
 * - On smaller screens (`< lg`), renders as a clean slide-over drawer with backdrop.
 */
export default function SideDetailPanel({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  fullHeight = false,
}) {
  if (!open) return null;

  const panelInner = (
    <div className="flex flex-col h-full bg-white">
      <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0 bg-white">
        <div className="min-w-0">
          <h3 className="text-[17px] font-bold tracking-tight text-slate-900 truncate">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer shrink-0"
          aria-label="Закрыть панель"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">{children}</div>

      {footer && (
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 shrink-0">
          {footer}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop docked panel */}
      <aside
        className={`hidden lg:flex lg:flex-col w-[390px] xl:w-[430px] shrink-0 bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden ${
          fullHeight ? 'lg:self-stretch min-h-full' : 'sticky top-4 max-h-[calc(100vh-2rem)]'
        }`}
      >
        {panelInner}
      </aside>

      {/* Mobile / Tablet slide-over drawer */}
      <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          onClick={onClose}
        />
        <aside className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl flex flex-col overflow-hidden">
          {panelInner}
        </aside>
      </div>
    </>
  );
}
