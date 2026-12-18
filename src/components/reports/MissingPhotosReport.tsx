"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FileText, Printer, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface MissingPhotoRecord {
  cedula: string;
  nombreCompleto: string;
  rh: string | null;
  hasAnyPhotoRecord: boolean;
  missingLabels: string[];
}

export function MissingPhotosReport() {
  const [records, setRecords] = useState<MissingPhotoRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reports/missing-photos?format=table", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("No se pudo cargar el informe");
      const data = await res.json();
      setRecords(data.data || []);
    } catch (err: any) {
      setError(err.message || "Error al cargar el informe");
      toast({
        title: "Error",
        description: err.message || "No se pudo cargar el informe",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const printReport = () => {
    window.print();
  };

  const totalClients = records.length;
  const withoutAnyPhoto = records.filter((r) => !r.hasAnyPhotoRecord).length;
  const withMissingPhotos = records.filter(
    (r) => r.hasAnyPhotoRecord && r.missingLabels.length > 0
  ).length;

  return (
    <section className="space-y-6">
      {/* Encabezado y acciones */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Informe de Clientes con Fotos Incompletas
              </CardTitle>
              <CardDescription>
                Clientes sin fotos registradas o que faltan campos de foto
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="p-3 rounded-md bg-muted">
                  <div className="text-xs text-muted-foreground">Total en informe</div>
                  <div className="font-semibold">{totalClients}</div>
                </div>
                <div className="p-3 rounded-md bg-muted">
                  <div className="text-xs text-muted-foreground">Sin fotos registradas</div>
                  <div className="font-semibold">{withoutAnyPhoto}</div>
                </div>
                <div className="p-3 rounded-md bg-muted">
                  <div className="text-xs text-muted-foreground">Fotos incompletas</div>
                  <div className="font-semibold">{withMissingPhotos}</div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Generado el:{" "}
                {new Date().toLocaleDateString("es-CO")}{" "}
                {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-wrap gap-2 w-full sm:w-auto no-print">
          <Button
            onClick={fetchReport}
            disabled={loading}
            className="h-10 px-4"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
          <Button onClick={printReport} className="h-10 px-4">
            <Printer className="h-4 w-4 mr-2" />
            Imprimir Informe
          </Button>
        </div>
      </div>

      {/* Tabla de detalle */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <FileText className="h-12 w-12 opacity-50 mb-2" />
              <p className="text-sm">{error}</p>
            </div>
          ) : records.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <FileText className="h-12 w-12 opacity-50 mb-2" />
              <p className="text-sm">No hay clientes con fotos incompletas</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[130px] min-w-[130px]">Cédula</TableHead>
                    <TableHead className="w-[320px] min-w-[320px] max-w-[400px]">Nombre Completo</TableHead>
                    <TableHead className="hidden md:table-cell w-[80px] min-w-[80px]">RH</TableHead>
                    <TableHead className="hidden lg:table-cell w-[140px] min-w-[140px]">Registros de Foto</TableHead>
                    <TableHead className="w-[200px] min-w-[200px] max-w-[300px]">Fotos Faltantes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((record, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium font-mono text-sm">{record.cedula}</TableCell>
                      <TableCell>
                        <span className="truncate block max-w-full">{record.nombreCompleto}</span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {record.rh ? (
                          <Badge variant="secondary">{record.rh}</Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">-</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {record.hasAnyPhotoRecord ? (
                          <Badge variant="outline">Tiene registros</Badge>
                        ) : (
                          <Badge variant="destructive">Sin registros</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {record.missingLabels.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {record.missingLabels.map((label, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {label}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            Completo
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
        <div className="flex justify-between items-center border-t px-6 py-4 text-xs text-muted-foreground no-print">
          <span>{records.length} cliente(s) en el informe</span>
          <span>FotoGestor - Informe generado el {new Date().toLocaleDateString("es-CO")}</span>
        </div>
      </Card>
    </section>
  );
}