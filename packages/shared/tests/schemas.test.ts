import { describe, expect, it } from "vitest";
import {
  AspectRatioSchema,
  CapabilitySchema,
  GenerationStatusSchema,
  PlatformSchema,
  slugSchema,
  uuidSchema,
} from "../src/index";

describe("uuidSchema", () => {
  it("accepts a canonical UUID", () => {
    const value = "3f2b8a1c-9d4e-4f6a-8b2c-1a2b3c4d5e6f";
    expect(uuidSchema.safeParse(value).success).toBe(true);
  });

  it("rejects a non-UUID", () => {
    expect(uuidSchema.safeParse("not-a-uuid").success).toBe(false);
  });
});

describe("slugSchema", () => {
  it("accepts lowercase kebab-case", () => {
    expect(slugSchema.safeParse("acme-coffee").success).toBe(true);
  });

  it("rejects uppercase and spaces", () => {
    expect(slugSchema.safeParse("Acme Coffee").success).toBe(false);
  });
});

describe("domain enums", () => {
  it("platform enum includes the V1 surfaces", () => {
    const platforms = PlatformSchema.options;
    expect(platforms).toContain("instagram_post");
    expect(platforms).toContain("instagram_story");
  });

  it("capability enum is provider-independent", () => {
    expect(CapabilitySchema.options).toEqual([
      "text",
      "image_generation",
      "image_editing",
      "reference_understanding",
      "video_generation",
    ]);
  });

  it("generation status includes the ambiguous unknown state", () => {
    expect(GenerationStatusSchema.options).toContain("unknown");
  });

  it("aspect ratio enum is a closed set", () => {
    expect(AspectRatioSchema.options).toHaveLength(5);
  });
});
