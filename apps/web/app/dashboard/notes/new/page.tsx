import { NoteEditorDynamic } from "@/components/notes/note-editor-dynamic";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NewNotePage() {
    return (
        <div className="flex flex-col min-h-screen mx-auto max-w-5xl">
            <div className="py-4 px-6 flex items-center border-b border-white/[0.06]">
                <Link
                    href="/dashboard/library?tab=notes"
                    className="flex items-center text-sm font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
                >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Notlara Dön
                </Link>
            </div>
            <div className="flex-1 overflow-hidden">
                <NoteEditorDynamic />
            </div>
        </div>
    );
}
