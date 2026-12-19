"use client";
import { use } from "react";
import { TakeQuiz } from "@/components/Quizzes";
export default function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = use(params); return <TakeQuiz id={id} />; }
