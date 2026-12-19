import View from "./View";

// Built once as "_"; the real reference is read from the address in the browser (see lib/route.ts).
export function generateStaticParams() {
  return [{ reference: "_" }];
}

export default function Page() {
  return <View />;
}
