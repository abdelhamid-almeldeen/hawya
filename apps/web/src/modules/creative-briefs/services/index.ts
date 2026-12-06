import { MAX_CTA_LENGTH, MAX_HEADLINE_LENGTH } from "@hawya/shared";
import type { CreateBriefInput } from "../schemas/index";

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
  toProviderPrompt(input: CreateBriefInput): string {
    const lines = [
      `Objective: ${input.objective ?? "not specified"}`,
      `Audience: ${input.audience ?? "not specified"}`,
      `Offer: ${input.offer ?? "not specified"}`,
      `Platform: ${input.platform}`,
      `Visual direction: ${input.visualDirection ?? "not specified"}`,
    ];
    if (input.headline) lines.push(`Headline: ${input.headline}`);
    if (input.callToAction) lines.push(`Call to action: ${input.callToAction}`);
    return lines.join("\n");
  }
}
