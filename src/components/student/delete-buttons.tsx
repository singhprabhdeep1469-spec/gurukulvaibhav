"use client";
import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteBookmark, deleteNote } from "@/server/actions/student";

export function DeleteBookmarkButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" aria-label="Delete bookmark" disabled={pending} onClick={() => start(async () => void (await deleteBookmark(id)))} className="rounded p-1.5 text-muted hover:text-red-700 cursor-pointer"><Trash2 className="size-4" /></button>;
}

export function DeleteNoteButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" aria-label="Delete note" disabled={pending} onClick={() => confirm("Delete this note?") && start(async () => void (await deleteNote(id)))} className="rounded p-1.5 text-muted hover:text-red-700 cursor-pointer"><Trash2 className="size-4" /></button>;
}
