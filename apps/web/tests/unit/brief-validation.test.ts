import { describe, expect, it } from "vitest";
import { BriefValidationService } from "../../src/modules/creative-briefs/services";

const service = new BriefValidationService();

describe("BriefValidationService", () => {
  it("requires an aspect ratio for video platforms", () => {
    const issues = service.validateForPlatform({
      title: "Launch",
      platform: "tiktok_video",
    });
    expect(issues).toContain("Video platforms require an explicit aspect ratio.");
  });

  it("accepts a complete brief without issues", () => {
    const issues = service.validateForPlatform({
      title: "Launch",
      platform: "instagram_post",
      aspectRatio: "4:5",
      callToAction: "Shop now",
    });
    expect(issues).toEqual([]);
  });

  it("renders a deterministic prompt", () => {
    const input = {
      title: "Launch",
      objective: "Drive signups",
      audience: "Small business owners",
      offer: "Free trial",
      platform: "instagram_post" as const,
      headline: "Grow faster",
      callToAction: "Start free",
    };
    const first = service.toProviderPrompt(input);
    const second = service.toProviderPrompt(input);
    expect(first).toBe(second);
    expect(first).toContain("Objective: Drive signups");
    expect(first).toContain("Call to action: Start free");
  });
});
