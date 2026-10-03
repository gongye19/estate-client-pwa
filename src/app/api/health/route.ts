import { NextResponse } from "next/server";
import { accessReady, accessRequired } from "@/lib/workspace-access";
export const dynamic="force-dynamic";
export function GET() { const ready=!accessRequired()||accessReady();return NextResponse.json({ok:ready},{status:ready?200:503,headers:{"Cache-Control":"no-store"}}); }
