-- ==============================================================================
-- Tabla: search_logs
-- Registra cada búsqueda que hacen los usuarios en Boga Market / BogaHub.
-- Sirve para:
--   1. Saber qué busca más la gente (segmentación de demanda por intención/categoría).
--   2. Detectar búsquedas fallidas (results_count = 0) para mejorar sinónimos
--      y salir a afiliar negocios faltantes en Pucallpa.
-- ==============================================================================

create table if not exists public.search_logs (
  id bigint generated always as identity primary key,
  query_raw text not null,              -- tal cual la escribió el usuario
  query_norm text not null,             -- normalizada (sin tildes, minúsculas)
  results_count integer not null default 0,
  products_count integer not null default 0,
  stores_count integer not null default 0,
  categoria_detectada text,             -- intención/categoría detectada (ej: 'Bienestar y Relax')
  origen text default '/explore',       -- URL / pantalla de origen
  metadata jsonb default '{}'::jsonb,   -- términos expandidos, sugerencias, etc.
  user_agent text,
  created_at timestamptz default now()
);

-- Índices para consultas rápidas en el Superadmin
create index if not exists idx_search_logs_created_at on public.search_logs (created_at desc);
create index if not exists idx_search_logs_query_norm on public.search_logs (query_norm);
create index if not exists idx_search_logs_results_count on public.search_logs (results_count);
create index if not exists idx_search_logs_categoria on public.search_logs (categoria_detectada);

-- Habilitar seguridad por fila (RLS)
alter table public.search_logs enable row level security;

-- Cualquier visitante puede registrar una búsqueda (incluso sin iniciar sesión)
drop policy if exists "Cualquiera puede registrar una busqueda" on public.search_logs;
create policy "Cualquiera puede registrar una busqueda"
  on public.search_logs
  for insert
  with check (true);

-- Lectura para mostrar métricas en el panel
drop policy if exists "Lectura de busquedas para superadmin y anon" on public.search_logs;
create policy "Lectura de busquedas para superadmin y anon"
  on public.search_logs
  for select
  using (true);
