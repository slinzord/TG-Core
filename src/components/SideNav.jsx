// src/components/SideNav.jsx
import { clsx } from 'clsx'

const NAV_ITEMS = [
  {
    id: 'dashboard',
    label: 'Resumo Carteira',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8"/>
        <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8"/>
        <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8"/>
        <rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8"/>
      </svg>
    ),
  },
  {
    id: 'dashboard_backup',
    label: 'Dashboard Backup',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M12 3v6m0 0l-3-3m3 3l3-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        <rect x="4" y="11" width="16" height="9" rx="2" stroke="currentColor" strokeWidth="1.8"/>
      </svg>
    ),
  },
  {
    id: 'ranking',
    label: 'Ranking Inadimplência',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M12 2L3 7v5c0 5.25 3.9 9.74 9 11 5.1-1.26 9-5.75 9-11V7L12 2z"
          stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
        <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    id: 'dashboard_v2',
    label: 'Dashboard UX v2',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="4" width="18" height="6" rx="2" stroke="currentColor" strokeWidth="1.8"/>
        <rect x="3" y="14" width="8" height="6" rx="2" stroke="currentColor" strokeWidth="1.8"/>
        <rect x="13" y="14" width="8" height="6" rx="2" stroke="currentColor" strokeWidth="1.8"/>
      </svg>
    ),
  },
  {
    id: 'dashboard_v4',
    label: 'Portfolio UX v4',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M4 19h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="5" y="11" width="3" height="6" rx="1" stroke="currentColor" strokeWidth="1.8" />
        <rect x="10.5" y="8" width="3" height="9" rx="1" stroke="currentColor" strokeWidth="1.8" />
        <rect x="16" y="5" width="3" height="12" rx="1" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    id: 'visao_geral',
    label: 'Visão Geral',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
        <path d="M9 22V12h6v10" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    id: 'dashboard_v5',
    label: 'Dashboard V5',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" rx="1"/>
      </svg>
    ),
  },
]

export function SideNav({ tela, onNav }) {
  return (
    <nav className="w-[200px] shrink-0 bg-white border-r border-slate-200 shadow-[1px_0_6px_rgba(0,0,0,0.04)] flex flex-col h-full z-10">
      {/* Logo */}
      <div className="px-4 py-5 pb-6 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-[#0f2d5e] rounded-lg flex items-center justify-center text-white text-[13px] font-black shrink-0">
            TG
          </div>
          <div>
            <div className="text-[#0f2d5e] text-[13px] font-bold leading-[1.2]">TG Core</div>
            <div className="text-slate-400 text-[10px] mt-0.5">Dashboard</div>
          </div>
        </div>
      </div>

      {/* Nav items */}
      <div className="flex-1 p-2 overflow-y-auto">
        {NAV_ITEMS.map(item => {
          const ativo = tela === item.id
          return (
            <button
              key={item.id}
              onClick={() => onNav(item.id)}
              className={clsx(
                'w-full flex items-center gap-2.5 px-3 py-[9px] rounded-lg border-none cursor-pointer mb-0.5 text-left relative transition-colors duration-150',
                ativo
                  ? 'bg-blue-50 text-blue-600'
                  : 'bg-transparent text-slate-700 hover:bg-slate-50'
              )}
            >
              {ativo && (
                <div className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-blue-600 rounded-r-sm" />
              )}
              <span className="shrink-0">{item.icon}</span>
              <span className={clsx('text-[13px] tracking-[0.1px]', ativo ? 'font-bold' : 'font-medium')}>
                {item.label}
              </span>
            </button>
          )
        })}
      </div>

      {/* Rodapé */}
      <div className="px-4 py-3.5 border-t border-slate-200 text-slate-300 text-[10px]">
        Financeiro · v1.0
      </div>
    </nav>
  )
}
