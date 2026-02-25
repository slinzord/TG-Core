// src/components/LoadingSpinner.jsx

export function LoadingSpinner() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-5">
      <div className="w-14 h-14 border-4 border-slate-200 border-t-slate-700 rounded-full animate-spin" />
      <p className="text-slate-700 text-base font-semibold m-0">
        Carregando dados...
      </p>
    </div>
  )
}

export function ErrorMessage({ message }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-4 p-10 text-center">
      <div className="text-[64px] mb-2">⚠️</div>
      <h2 className="text-red-500 text-2xl m-0 font-semibold">
        Erro ao Carregar Dados
      </h2>
      <p className="text-slate-400 text-base m-0 max-w-[500px]">
        {message || 'Ocorreu um erro ao carregar os dados. Por favor, tente novamente.'}
      </p>
      <button
        onClick={() => window.location.reload()}
        className="mt-5 px-6 py-3 bg-slate-800 border-none rounded-lg text-white text-sm font-semibold cursor-pointer transition-colors hover:bg-slate-900"
      >
        Recarregar Página
      </button>
    </div>
  )
}
