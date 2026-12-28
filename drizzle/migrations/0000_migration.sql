CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  full_name text NOT NULL DEFAULT '',
  license_no text NOT NULL DEFAULT '',
  membership_no text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "profiles_delete_own" ON public.profiles FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  photo text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX buildings_user_created_idx ON public.buildings (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.buildings TO authenticated;
GRANT ALL ON public.buildings TO service_role;
ALTER TABLE public.buildings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "buildings_select_own" ON public.buildings FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "buildings_insert_own" ON public.buildings FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "buildings_update_own" ON public.buildings FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "buildings_delete_own" ON public.buildings FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  building_id uuid NOT NULL REFERENCES public.buildings(id) ON DELETE CASCADE,
  number text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'roczny',
  inspection_date date NOT NULL DEFAULT current_date,
  next_inspection_date date,
  inspector jsonb NOT NULL DEFAULT '{}'::jsonb,
  owner_name text NOT NULL DEFAULT '',
  owner_address text NOT NULL DEFAULT '',
  owner_phone text NOT NULL DEFAULT '',
  previous_inspection_date date,
  previous_defects text NOT NULL DEFAULT '',
  repairs_done text NOT NULL DEFAULT '',
  reported_defects text NOT NULL DEFAULT '',
  unresolved text NOT NULL DEFAULT '',
  recommendations_html text NOT NULL DEFAULT '',
  tech jsonb NOT NULL DEFAULT '{}'::jsonb,
  conclusions text NOT NULL DEFAULT '',
  signature text,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inspections_user_date_idx ON public.inspections (user_id, inspection_date DESC);
CREATE INDEX inspections_building_date_idx ON public.inspections (building_id, inspection_date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inspections TO authenticated;
GRANT ALL ON public.inspections TO service_role;
ALTER TABLE public.inspections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "inspections_select_own" ON public.inspections FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "inspections_insert_own" ON public.inspections FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "inspections_update_own" ON public.inspections FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "inspections_delete_own" ON public.inspections FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.inspection_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  inspection_id uuid NOT NULL REFERENCES public.inspections(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  element text NOT NULL DEFAULT '',
  condition text NOT NULL DEFAULT 'dobry',
  remarks text NOT NULL DEFAULT '',
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inspection_items_inspection_idx ON public.inspection_items (inspection_id, position);
CREATE INDEX inspection_items_user_idx ON public.inspection_items (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inspection_items TO authenticated;
GRANT ALL ON public.inspection_items TO service_role;
ALTER TABLE public.inspection_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "items_select_own" ON public.inspection_items FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "items_insert_own" ON public.inspection_items FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "items_update_own" ON public.inspection_items FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "items_delete_own" ON public.inspection_items FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.defect_presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  element text NOT NULL DEFAULT '',
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX defect_presets_user_idx ON public.defect_presets (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.defect_presets TO authenticated;
GRANT ALL ON public.defect_presets TO service_role;
ALTER TABLE public.defect_presets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "presets_select_own" ON public.defect_presets FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "presets_insert_own" ON public.defect_presets FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "presets_update_own" ON public.defect_presets FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "presets_delete_own" ON public.defect_presets FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);