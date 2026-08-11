import { useQueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { AppProviders } from "./providers";

function QueryConsumer() {
  const queryClient = useQueryClient();
  return <span>{queryClient ? "数据层已连接" : "数据层未连接"}</span>;
}

it("provides one QueryClient to the application tree", () => {
  render(
    <AppProviders>
      <QueryConsumer />
    </AppProviders>,
  );

  expect(screen.getByText("数据层已连接")).toBeInTheDocument();
});
