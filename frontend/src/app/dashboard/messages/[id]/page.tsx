"use client";
import { use } from "react";
import { MessageView } from "@/components/Messages";
export default function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = use(params); return <MessageView id={id} />; }
