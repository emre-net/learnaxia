import { redirect } from "next/navigation";

export default function ManualNoteRedirectPage() {
    redirect("/dashboard/notes/new");
}
