import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "../app/router";
import { TestProviders } from "./providers";

export function renderApp(initialEntry: string, state?: unknown) {
  const router = createMemoryRouter(routes, {
    initialEntries:
      state === undefined
        ? [initialEntry]
        : [{ pathname: initialEntry, state }],
  });

  return {
    router,
    ...render(<RouterProvider router={router} />, { wrapper: TestProviders }),
  };
}
