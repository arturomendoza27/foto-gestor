import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/auth";

interface ClientReport {
  cedula: string;
  nombreCompleto: string;
  rh: string | null;
  hasAnyPhotoRecord: boolean;
  missingLabels: string[];
}

async function getClientsMissingPhotos(): Promise<ClientReport[]> {
  const clients = await db.client.findMany({
    include: {
      photoRecords: {
        orderBy: { createdAt: "desc" }
      }
    },
    orderBy: { createdAt: "asc" }
  });

  const report: ClientReport[] = [];

  for (const client of clients) {
    const photoRecords = client.photoRecords || [];
    const hasAnyPhotoRecord = photoRecords.length > 0;
    const missingLabels = new Set<string>();

    if (!hasAnyPhotoRecord) {
      missingLabels.add("Foto con gorra");
      missingLabels.add("Foto sin gorra");
      missingLabels.add("Foto de frente");
    } else {
      for (const record of photoRecords) {
        if (!record.fotoConGorra || !record.fotoConGorra.trim()) missingLabels.add("Foto con gorra");
        if (!record.fotoSinGorra || !record.fotoSinGorra.trim()) missingLabels.add("Foto sin gorra");
        if (!record.fotoDeFrente || !record.fotoDeFrente.trim()) missingLabels.add("Foto de frente");
      }
    }

    // Incluir en reporte si no tiene registros O le falta alguna foto
    if (!hasAnyPhotoRecord || missingLabels.size > 0) {
      report.push({
        cedula: client.cedula,
        nombreCompleto: client.nombreCompleto,
        rh: client.rh,
        hasAnyPhotoRecord,
        missingLabels: Array.from(missingLabels)
      });
    }
  }

  return report;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const report = await getClientsMissingPhotos();

    // El formato es JSON por defecto para permitir la vista en página (tabla)
    return NextResponse.json({ data: report, format: "table" });

  } catch (error: any) {
    console.error("Error al obtener el informe:", error);
    return NextResponse.json({
      error: "Error al obtener el informe",
      details: error?.message ?? String(error)
    }, { status: 500 });
  }
}