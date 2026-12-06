import { randomUUID } from "node:crypto";
import { MAX_CTA_LENGTH, MAX_HEADLINE_LENGTH, type WorkspaceRole } from "@hawya/shared";
import type {
  CreateBriefInput,
  CreativeBrief,
  UpdateBriefInput,
} from "../schemas/index";
import { ForbiddenError, NotFoundError, ValidationError } from "../../../server/domain/errors";
import { canCreateContent } from "../../../server/security/authorization";
import type { BrandKit } from "../../brands/schemas/index";

/**
 * Brief validation and normalization.
 *
 * A brief is the structured contract between the user and the generation layer.
 * These rules are pure and provider-independent.
 */
export class BriefValidationService {
  /** Returns a list of human-readable issues; empty means the brief is usable. */
  validateForPlatform(input: CreateBriefInput): string[] {
    const issues: string[] = [];

    if (input.platform.endsWith("_video") && !input.aspectRatio) {
      issues.push("Video platforms require an explicit aspect ratio.");
    }
    if (input.platform === "instagram_story" && input.aspectRatio !== "9:16") {
      issues.push("Instagram stories are composed at 9:16.");
    }
    if (input.callToAction && input.callToAction.length > MAX_CTA_LENGTH) {
      issues.push(`Call to action must be ${MAX_CTA_LENGTH} characters or fewer.`);
    }
    if (input.headline && input.headline.length > MAX_HEADLINE_LENGTH) {
      issues.push(`Headline must be ${MAX_HEADLINE_LENGTH} characters or fewer.`);
    }

    return issues;
  }

  /**
   * Renders a brief into a deterministic prompt fragment.
   *
   * The output is stable for a given input, which makes generation reproducible
   * and diffable across retries.
   */
  toProviderPrompt(input: CreateBriefInput, brandKit?: BrandKit | null): string {
    const lines = [
      `Objective: ${input.objective ?? "not specified"}`,
      `Audience: ${input.audience ?? "not specified"}`,
      `Offer: ${input.offer ?? "not specified"}`,
      `Platform: ${input.platform}`,
      `Visual direction: ${input.visualDirection ?? "not specified"}`,
    ];
    if (input.headline) lines.push(`Headline: ${input.headline}`);
    if (input.callToAction) lines.push(`Call to action: ${input.callToAction}`);
    if (brandKit) {
      const colors = [
        brandKit.primaryColor ? `primary ${brandKit.primaryColor}` : null,
        brandKit.secondaryColor ? `secondary ${brandKit.secondaryColor}` : null,
        brandKit.accentColor ? `accent ${brandKit.accentColor}` : null,
      ]
        .filter(Boolean)
        .join(", ");
      lines.push(`Brand: ${brandKit.name}`);
      if (colors) lines.push(`Brand colors: ${colors}`);
      if (brandKit.toneOfVoice) lines.push(`Tone of voice: ${brandKit.toneOfVoice}`);
      if (brandKit.headingFont || brandKit.bodyFont) {
        lines.push(
          `Typography: heading ${brandKit.headingFont ?? "default"}, body ${brandKit.bodyFont ?? "default"}`,
        );
      }
      if (brandKit.guidelines) lines.push(`Brand guidelines: ${brandKit.guidelines}`);
    }
    return lines.join("\n");
  }
}

export interface CreativeBriefRepository {
  create(
    input: { workspaceId: string; createdBy: string | null } & CreateBriefInput,
  ): Promise<CreativeBrief>;
  findById(id: string): Promise<CreativeBrief | null>;
  listByWorkspace(workspaceId: string): Promise<CreativeBrief[]>;
  update(id: string, input: UpdateBriefInput): Promise<CreativeBrief>;
  delete(id: string): Promise<void>;
}

export class InMemoryCreativeBriefRepository implements CreativeBriefRepository {
  private readonly rows = new Map<string, CreativeBrief>();

  async create(
    input: { workspaceId: string; createdBy: string | null } & CreateBriefInput,
  ): Promise<CreativeBrief> {
    const now = new Date().toISOString();
    const brief: CreativeBrief = {
      id: randomUUID(),
      workspaceId: input.workspaceId,
      brandKitId: input.brandKitId ?? null,
      title: input.title,
      objective: input.objective,
      audience: input.audience,
      offer: input.offer,
      platform: input.platform,
      aspectRatio: input.aspectRatio,
      language: input.language ?? "en",
      headline: input.headline,
      callToAction: input.callToAction,
      visualDirection: input.visualDirection,
      createdBy: input.createdBy,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(brief.id, brief);
    return brief;
  }

  async findById(id: string): Promise<CreativeBrief | null> {
    return this.rows.get(id) ?? null;
  }

  async listByWorkspace(workspaceId: string): Promise<CreativeBrief[]> {
    return [...this.rows.values()].filter((brief) => brief.workspaceId === workspaceId);
  }

  async update(id: string, input: UpdateBriefInput): Promise<CreativeBrief> {
    const existing = this.rows.get(id);
    if (!existing) throw new NotFoundError("Creative brief not found", { id });
    const updated: CreativeBrief = {
      ...existing,
      ...input,
      brandKitId: input.brandKitId !== undefined ? input.brandKitId : existing.brandKitId,
      updatedAt: new Date().toISOString(),
    };
    this.rows.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.rows.delete(id);
  }
}

export class CreativeBriefService {
  private readonly validator = new BriefValidationService();

  constructor(private readonly repository: CreativeBriefRepository) {}

  private assertWritable(role?: WorkspaceRole): void {
    if (role && !canCreateContent(role)) {
      throw new ForbiddenError("Viewers have read-only access to creative briefs");
    }
  }

  async create(
    workspaceId: string,
    createdBy: string | null,
    input: CreateBriefInput,
    role?: WorkspaceRole,
  ): Promise<CreativeBrief> {
    this.assertWritable(role);
    const issues = this.validator.validateForPlatform(input);
    if (issues.length > 0) {
      throw new ValidationError(issues.join(" "), { issues });
    }
    return this.repository.create({ workspaceId, createdBy, ...input });
  }

  async get(workspaceId: string, id: string): Promise<CreativeBrief> {
    const brief = await this.repository.findById(id);
    if (!brief) throw new NotFoundError("Creative brief not found", { id });
    if (brief.workspaceId !== workspaceId) {
      throw new ForbiddenError("Creative brief belongs to another workspace", { id });
    }
    return brief;
  }

  async list(workspaceId: string): Promise<CreativeBrief[]> {
    return this.repository.listByWorkspace(workspaceId);
  }

  async update(
    workspaceId: string,
    id: string,
    input: UpdateBriefInput,
    role?: WorkspaceRole,
  ): Promise<CreativeBrief> {
    this.assertWritable(role);
    const existing = await this.get(workspaceId, id);
    const merged: CreateBriefInput = {
      title: input.title ?? existing.title,
      brandKitId: input.brandKitId !== undefined ? input.brandKitId : existing.brandKitId,
      objective: input.objective !== undefined ? input.objective : existing.objective,
      audience: input.audience !== undefined ? input.audience : existing.audience,
      offer: input.offer !== undefined ? input.offer : existing.offer,
      platform: input.platform ?? existing.platform,
      aspectRatio: input.aspectRatio !== undefined ? input.aspectRatio : existing.aspectRatio,
      language: input.language ?? existing.language,
      headline: input.headline !== undefined ? input.headline : existing.headline,
      callToAction:
        input.callToAction !== undefined ? input.callToAction : existing.callToAction,
      visualDirection:
        input.visualDirection !== undefined ? input.visualDirection : existing.visualDirection,
    };
    const issues = this.validator.validateForPlatform(merged);
    if (issues.length > 0) {
      throw new ValidationError(issues.join(" "), { issues });
    }
    return this.repository.update(id, input);
  }

  async delete(workspaceId: string, id: string, role?: WorkspaceRole): Promise<void> {
    this.assertWritable(role);
    await this.get(workspaceId, id);
    await this.repository.delete(id);
  }

  renderPrompt(brief: CreativeBrief, brandKit?: BrandKit | null): string {
    return this.validator.toProviderPrompt(brief, brandKit);
  }
}
