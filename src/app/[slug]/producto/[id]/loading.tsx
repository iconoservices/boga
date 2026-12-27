// Pantalla de carga inmediata para /<tienda>/producto/<id>
// Evita que la pantalla se quede congelada mientras el servidor resuelve el producto y la tienda.
export default function ProductoLoading() {
  return (
    <div className="min-h-dvh bg-[#f7f7f5] flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-white rounded-2xl border border-black/10 overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-2 animate-pulse">
        <div className="aspect-square bg-neutral-200" />
        <div className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-neutral-200" />
              <div className="h-3 w-28 rounded bg-neutral-200" />
            </div>
            <div className="h-6 w-4/5 rounded bg-neutral-200 mt-2" />
            <div className="h-8 w-32 rounded bg-neutral-200" />
            <div className="space-y-2 pt-2">
              <div className="h-3 w-full rounded bg-neutral-100" />
              <div className="h-3 w-5/6 rounded bg-neutral-100" />
              <div className="h-3 w-2/3 rounded bg-neutral-100" />
            </div>
          </div>
          <div className="h-11 w-full rounded-xl bg-neutral-200" />
        </div>
      </div>
    </div>
  );
}
