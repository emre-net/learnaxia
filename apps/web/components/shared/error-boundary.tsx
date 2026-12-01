"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { logger } from "@/lib/logger";
import { Button } from "@/components/ui/button";
import { AlertCircle, RotateCcw } from "lucide-react";

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
}

interface State {
    hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false
    };

    public static getDerivedStateFromError(_: Error): State {
        return { hasError: true };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        logger.critical("UI Crash - React Error Boundary caught an error", {
            metadata: {
                error: error.toString(),
                componentStack: errorInfo.componentStack,
            },
            context: "ErrorBoundary"
        });
    }

    public render() {
        if (this.state.hasError) {
            return this.props.fallback || (
                <div className="min-h-[400px] flex flex-col items-center justify-center p-8 text-center bg-[#121215] rounded-[2.5rem] border-2 border-dashed border-zinc-800">
                    <div className="h-20 w-20 rounded-full bg-rose-500/10 flex items-center justify-center mb-6">
                        <AlertCircle className="h-10 w-10 text-rose-400" />
                    </div>
                    <h2 className="text-2xl font-black text-zinc-100 mb-2">Eyvah, bir şeyler ters gitti!</h2>
                    <p className="text-zinc-400 max-w-md mb-8 font-medium">
                        Beklenmedik bir hata ile karşılaştık. Merak etmeyin, teknik ekip konu hakkında bilgilendirildi.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center gap-3">
                        <Button
                            onClick={() => {
                                this.setState({ hasError: false });
                                if (typeof window !== "undefined") {
                                    window.location.reload();
                                }
                            }}
                            className="rounded-2xl h-12 px-8 font-black bg-zinc-100 text-zinc-900 hover:bg-zinc-200 transition-all active:scale-95"
                        >
                            <RotateCcw className="mr-2 h-4 w-4" /> Tekrar Dene
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => {
                                if (typeof window !== "undefined") {
                                    window.location.href = "/dashboard";
                                }
                            }}
                            className="rounded-2xl h-12 px-6 font-bold border-zinc-700 text-zinc-200 hover:bg-zinc-800 transition-all"
                        >
                            Ana Sayfaya Dön
                        </Button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
