import type { ComponentType } from "react";

type Module = { default: ComponentType };

const modules = {
  ...import.meta.glob<Module>("./*.tsx"),
  ...import.meta.glob<Module>(["/labs/*/page.tsx", "!/labs/_template/page.tsx"]),
};

// "home" → ./home.tsx、"labs/csrf" → /labs/csrf/page.tsx
export async function loadPage(name: string): Promise<ComponentType> {
  const load = modules[name.startsWith("labs/") ? `/${name}/page.tsx` : `./${name}.tsx`];
  if (!load) throw new Error(`ページがありません: ${name}`);
  return (await load()).default;
}
