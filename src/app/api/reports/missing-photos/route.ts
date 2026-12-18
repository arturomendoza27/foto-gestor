import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/auth";
import PDFKit from "pdfkit";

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

    // Crear documento PDF
    const doc = new PDFKit({
      margin: 40,
      size: "A4"
    });

    const chunks: Buffer[] = [];

    return new NextResponse(new Promise((resolve, reject) => {
      // Capturar chunks del stream
      doc.on("data", (chunk: Buffer) => {
        chunks.push(chunk);
      });
      doc.on("error", reject);

      // --- Contenido del PDF ---
      doc.fontSize(18).text("INFORME DE CLIENTES CON FOTOS INCOMPLETAS", { align: "center" });
      doc.moveDown(0.5);
      doc.fontSize(12).text(
        `Generado el: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`,
        { align: "center" }
      );
      doc.moveDown(1);

      // Resumen
      const totalClients = report.length;
      const clientsWithoutAnyPhoto = report.filter(r => !r.hasAnyPhotoRecord).length;
      const clientsWithMissingPhotos = report.filter(r => r.hasAnyPhotoRecord && r.missingLabels.length > 0).length;

      doc.fontSize(13).text("RESUMEN");
      doc.moveDown(0.3);
      doc.fontSize(12).text(`Total de clientes en informe: ${totalClients}`);
      doc.fontSize(12).text(`Clientes sin fotos registradas: ${clientsWithoutAnyPhoto}`);
      doc.fontSize(12).text(`Clientes con fotos incompletas: ${clientsWithMissingPhotos}`);
      doc.moveDown(1);

      // Detalle
      doc.fontSize(13).text("DETALLE DE CLIENTES");
      doc.moveDown(0.5);

      // Encabezados
      let y = doc.y;
      doc.fontSize(10).fillColor("#333");
      doc.text("Cédula", 45, y, { width: 80 });
      doc.text("Nombre Completo", 125, y, { width: 180 });
      doc.text("RH", 305, y, { width: 40 });
      doc.text("Fotos Faltantes", 345, y, { width: 210 });

      // Línea debajo de encabezados
      y += 18;
      doc.moveTo(40, y);
      doc.lineTo(555, y);
      doc.strokeColor("#ccc");
      doc.stroke();
      y += 5;

      // Filas
      for (let i = 0; i < report.length; i++) {
        const client = report[i];

        // Fondo alternado
        if (i % 2 === 0) {
          doc.fillColor("#f5f5f5");
          doc.rect(40, y, 515, 22);
          doc.fill();
        }

        doc.fillColor("black");
        doc.fontSize(9);
        doc.text(client.cedula, 45, y + 3, { width: 80 });
        doc.text(client.nombreCompleto, 125, y + 3, { width: 180 });
        doc.text(client.rh || "-", 305, y + 3, { width: 40 });

        // Fotos faltantes
        const missingText = client.missingLabels.length > 0
          ? client.missingLabels.join(", ")
          : "Completo";
        doc.text(missingText, 345, y + 3, { width: 210 });

        y += 25;

        // Salto de página si necesario
        if (y > 750) {
          doc.addPage();
          y = 40;
        }
      }

      doc.moveDown(1);
      doc.fontSize(10).fillColor("#888").text(
        `Informe generado por FotoGestor | ${new Date().toLocaleDateString()}`,
        { align: "center" }
      );

      // Finalizar documento y devolver buffer
      doc.end();
      doc.on("finish", () => {
        try {
          const pdfBuffer = Buffer.concat(chunks);
          resolve(pdfBuffer);
        } catch (e) {
          reject(e);
        }
      });
    })).set({
      headers: {
        "Content-Disposition": "attachment; filename=reporte-clientes-fotos-incompletas.pdf",
        "Content-Type": "application/pdf"
      }
    });

  } catch (error: any) {
    console.error("Error al generar el informe:", error);
    return NextResponse.json({
      error: "Error al generar el informe",
      details: error?.message ?? String(error)
    }, { status: 500 });
  }
}