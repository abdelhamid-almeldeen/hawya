import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "../../src/components/ui/button";

describe("Button", () => {
  it("renders its children", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("disables when pending", () => {
    render(<Button disabled>Saving…</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("applies a variant class", () => {
    render(<Button variant="outline">Outline</Button>);
    expect(screen.getByRole("button").className).toContain("border");
  });
});
