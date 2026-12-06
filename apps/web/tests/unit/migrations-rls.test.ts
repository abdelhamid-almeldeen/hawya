import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "../../../..");
const HARDENING_SQL = readFileSync(
  join(ROOT, "supabase/migrations/20261206000000_v1_hardening.sql"),
  "utf8",
);
const VERIFICATION_SQL = readFileSync(join(ROOT, "supabase/tests/rls_verification.sql"), "utf8");

describe("V1 hardening SQL migration contracts", () => {
  it("provisions auth profile and workspace owner bootstrap triggers", () => {
    expect(HARDENING_SQL).toContain("create trigger on_auth_user_created");
    expect(HARDENING_SQL).toContain("after insert on auth.users");
    expect(HARDENING_SQL).toContain("create trigger on_workspace_created");
    expect(HARDENING_SQL).toContain("after insert on public.workspaces");
    expect(HARDENING_SQL).toContain("create or replace function public.set_updated_at()");
  });

  it("adds typography columns and widens secret_ref", () => {
    expect(HARDENING_SQL).toContain("heading_font");
    expect(HARDENING_SQL).toContain("body_font");
    expect(HARDENING_SQL).toContain("heading_font_asset_id");
    expect(HARDENING_SQL).toContain("body_font_asset_id");
    expect(HARDENING_SQL).toContain("char_length(secret_ref) between 1 and 1024");
  });

  it("scopes generation idempotency_key uniqueness to workspace_id", () => {
    expect(HARDENING_SQL).toContain("drop constraint if exists generations_idempotency_key_key");
    expect(HARDENING_SQL).toContain("unique (workspace_id, idempotency_key)");
  });

  it("enforces role-aware RLS and private brand-assets storage policies", () => {
    expect(HARDENING_SQL).toContain("drop policy if exists workspaces_select_member");
    expect(HARDENING_SQL).toContain("owner_id = auth.uid() or public.is_workspace_member(id)");
    expect(HARDENING_SQL).toContain("public.has_min_workspace_role(workspace_id, 'member')");
    expect(HARDENING_SQL).toContain("public.has_min_workspace_role(workspace_id, 'admin')");
    expect(HARDENING_SQL).toContain("create or replace function public.record_audit_event");
    expect(HARDENING_SQL).toContain("insert into storage.buckets (id, name, public)");
    expect(HARDENING_SQL).toContain("values ('brand-assets', 'brand-assets', false)");
    expect(HARDENING_SQL).toContain("bucket_id = 'brand-assets'");
    expect(HARDENING_SQL).toContain("public.storage_workspace_id(name)");
  });

  it("includes an automated SQL verification suite", () => {
    expect(VERIFICATION_SQL).toContain("rollback;");
    expect(VERIFICATION_SQL).toContain("returning id into _auth_ws");
    expect(VERIFICATION_SQL).toContain("Viewer should not be allowed to insert brand_kits");
    expect(VERIFICATION_SQL).toContain(
      "Member should not be allowed to insert provider_connections",
    );
  });
});
