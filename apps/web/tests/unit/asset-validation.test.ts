import { describe, expect, it } from "vitest";
import { AssetValidationService } from "../../src/modules/assets/services";

const service = new AssetValidationService();

describe("AssetValidationService", () => {
  it("accepts a valid PNG upload", () => {
    expect(() =>
      service.validateUpload({ contentType: "image/png", byteSize: 1024 }),
    ).not.toThrow();
  });

  it("rejects an oversized file", () => {
    expect(() =>
      service.validateUpload({ contentType: "image/png", byteSize: 100 * 1024 * 1024 }),
    ).toThrow(/exceeds/);
  });

  it("rejects an unsupported content type", () => {
    expect(() =>
      service.validateUpload({ contentType: "application/x-msdownload", byteSize: 10 }),
    ).toThrow(/not supported/);
  });

  it("returns platform export dimensions", () => {
    expect(service.exportDimensions("instagram_story")).toEqual({
      width: 1080,
      height: 1920,
      label: "Instagram Story",
    });
  });
});
