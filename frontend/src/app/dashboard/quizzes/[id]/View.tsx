"use client";
import { useRouteId } from "@/lib/route";
import { TakeQuiz } from "@/components/Quizzes";
function Page({ id }: { id: string }) { return <TakeQuiz id={id} />; }

export default function View() {
  const id = useRouteId();
  return id ? <Page key={id} id={id} /> : null;
}
