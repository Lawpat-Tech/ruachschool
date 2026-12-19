"use client";
import { useRouteId } from "@/lib/route";
import { MessageView } from "@/components/Messages";
function Page({ id }: { id: string }) { return <MessageView id={id} />; }

export default function View() {
  const id = useRouteId();
  return id ? <Page key={id} id={id} /> : null;
}
