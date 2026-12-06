import {
  ALLOWED_UPLOAD_CONTENT_TYPES,
  MAX_UPLOAD_BYTES,
  PLATFORM_DIMENSIONS,
  type Platform,
} from "@hawya/shared";
import type { UploadConstraints } from "../schemas/index";
import { ValidationError } from "../../../server/domain/errors";

export const DEFAULT_UPLOAD_CONSTRAINTS: UploadConstraints = {
  maxBytes: MAX_UPLOAD_BYTES,
  allowedContentTypes: [...ALLOWED_UPLOAD_CONTENT_TYPES],
};

export class AssetValidationService {
  validateUpload(
    meta: { contentType: string; byteSize: number },
    constraints: UploadConstraints = DEFAULT_UPLOAD_CONSTRAINTS,
  ): void {
    const issues: string[] = [];

    if (meta.byteSize > constraints.maxBytes) {
      issues.push(`File exceeds the ${constraints.maxBytes}-byte limit`);
    }
    if (meta.byteSize <= 0) {
      issues.push("File is empty");
    }
    if (!constraints.allowedContentTypes.includes(meta.contentType)) {
      issues.push(`Content type "${meta.contentType}" is not supported`);
    }

    if (issues.length > 0) {
      throw new ValidationError(`Invalid asset upload: ${issues.join("; ")}`);
    }
  }

  exportDimensions(platform: Platform): { width: number; height: number; label: string } {
    return PLATFORM_DIMENSIONS[platform];
  }
}
