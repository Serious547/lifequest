import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "../App";

describe("App", () => {
  it("renders the LifeQuest brand", () => {
    render(<App />);

    expect(screen.getByText("LIFE//QUEST")).toBeInTheDocument();
  });
});
