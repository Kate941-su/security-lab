import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { loadPage } from "@/pages";

export async function render(name: string): Promise<string> {
  const Page = await loadPage(name);
  return renderToString(
    <StrictMode>
      <Page />
    </StrictMode>,
  );
}
