"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User } from "lucide-react";
import { BrandLoader } from "@/components/ui/brand-loader";
import { useToast } from "@/components/ui/use-toast";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

interface EditProfileDialogProps {
    user: {
        name?: string | null;
        handle?: string | null;
        image?: string | null;
    };
    trigger?: React.ReactNode;
}

export function EditProfileDialog({ user, trigger }: EditProfileDialogProps) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState(user.name || "");
    const [handle, setHandle] = useState(user.handle || "");
    const [image, setImage] = useState(user.image || "");
    const [isLoading, setIsLoading] = useState(false);
    const { toast } = useToast();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { update: updateSession } = useSession();

    // Sync state with prop when user data loads or clears
    useEffect(() => {
        setName(user.name || "");
        setHandle(user.handle || "");
        setImage(user.image || "");
    }, [user.name, user.handle, user.image]);

    const handleSave = async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/user/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, handle, image }),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(errData?.error || (await res.text().catch(() => "Profil güncellenemedi")));
            }

            await updateSession({ name, handle, image }).catch(() => {});
            await queryClient.invalidateQueries({ queryKey: ["profile"] });
            toast({ title: "Başarılı", description: "Profil güncellendi." });
            router.refresh();
            setOpen(false);
        } catch (error: unknown) {
            const err = error as Error;
            toast({
                title: "Hata",
                description: err.message || "Bir hata oluştu.",
                variant: "destructive"
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger || <Button variant="outline">Profili Düzenle</Button>}
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Profili Düzenle</DialogTitle>
                    <DialogDescription>
                        Profil bilgilerinizi buradan güncelleyebilirsiniz.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                        <Label htmlFor="name">Ad Soyad</Label>
                        <Input
                            id="name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Adınız ve Soyadınız"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="handle">Kullanıcı Adı (Handle)</Label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
                            <Input
                                id="handle"
                                type="text"
                                value={handle}
                                onChange={(e) => setHandle(e.target.value)}
                                className="pl-8"
                                placeholder="kullaniciadi"
                            />
                        </div>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="image">Profil Resmi URL</Label>
                        <Input
                            id="image"
                            type="url"
                            value={image}
                            onChange={(e) => setImage(e.target.value)}
                            placeholder="https://example.com/photo.jpg"
                        />
                        <p className="text-xs text-muted-foreground">
                            Resminizin URL&apos;sini buraya yapıştırın.
                        </p>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)} disabled={isLoading}>
                        İptal
                    </Button>
                    <Button onClick={handleSave} disabled={isLoading || !handle}>
                        {isLoading && <BrandLoader size="sm" className="mr-2" />}
                        Kaydet
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
