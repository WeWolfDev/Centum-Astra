-- Centum Notes (#54): tareas hechas en Canva que suben maestros y
-- administradores. Por ahora los alumnos solo las ven; no entregan nada
-- (reunión con el cliente, #121). Son material de una clase con su marca, así
-- que reutilizan el bucket `materiales`, su límite de 50 MB, la RLS que deja
-- al alumno ver solo lo publicado de sus módulos y los avisos de reemplazo.

alter table public.materials
  add column is_note boolean not null default false,
  -- Solo PDF, Word y PowerPoint. La ruta conserva la extensión al
  -- reemplazar, así que basta revisarla aquí.
  add constraint materials_note_format check (
    not is_note
    or (
      kind = 'document'
      and lower(substring(rtrim(storage_path, '. ') from '\.([^./]+)$'))
        = any (array['pdf', 'doc', 'docx', 'ppt', 'pptx'])
    )
  );

-- Para la lista de Centum Notes del alumno.
create index materials_is_note_idx on public.materials (session_id) where is_note;
