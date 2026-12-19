import View from "./View";

// Built once as "_"; the real id is read from the address in the browser (see lib/route.ts).
export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function Page() {
  return <View />;
}
