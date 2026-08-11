import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "../App";
import { TestProviders } from "../test/providers";

describe("App", () => {
  it("renders the LifeQuest brand", async () => {
    render(<App />, { wrapper: TestProviders });

    expect(await screen.findAllByLabelText("LIFE//QUEST")).not.toHaveLength(0);
  });
});
