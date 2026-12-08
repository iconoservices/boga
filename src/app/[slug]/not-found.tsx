import Link from 'next/link';

export default function StoreNotFound() {
  const wspNumber = '51987911213';
  const wspText = encodeURIComponent(
    '¡Hola! Mi tienda en Boga Network aún no aparece activada. ¿Me ayudan a activarla por favor?'
  );

  return (
    <div className="min-h-screen bg-[#f9f9ff] flex flex-col items-center justify-center p-4 sm:p-6 text-center font-sans">
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl p-6 sm:p-10 max-w-md w-full flex flex-col items-center animate-in fade-in">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
          <span className="material-symbols-outlined text-4xl">storefront</span>
        </div>

        <span className="bg-amber-100 text-amber-800 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider mb-2.5">
          Pendiente de Activación
        </span>

        <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Tu tienda aún no está activada
        </h1>

        <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
          Esta tienda aún no ha sido activada o se encuentra en revisión. Si eres el dueño, escríbenos por WhatsApp para activarla y hacerla pública.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 w-full">
          <a
            href={`https://wa.me/${wspNumber}?text=${wspText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">chat</span>
            <span>Contactar por WhatsApp</span>
          </a>

          <Link
            href="/network/panel"
            className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px]">dashboard</span>
            <span>Ir a mi Panel Network</span>
          </Link>

          <Link
            href="/market"
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px]">shopping_bag</span>
            <span>Explorar Boga Market</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
