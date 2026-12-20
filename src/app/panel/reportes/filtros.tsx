"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

import { formatPeriodo } from "@/lib/cobranza";

type PeriodoItem = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};

type AptoItem = { id: string; codigo: string };

type Props = {
  periodos: PeriodoItem[];
  selectedPeriodoId: string;
  aptos: AptoItem[];
  selectedAptoId: string;
};

export function ReportesFiltros({
  periodos,
  selectedPeriodoId,
  aptos,
  selectedAptoId,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function navegar(nextPeriodoId: string, nextAptoId: string) {
    const query = new URLSearchParams();
    if (nextPeriodoId) query.set("periodo", nextPeriodoId);
    if (nextAptoId) query.set("apto", nextAptoId);
    startTransition(() => {
      router.push(`/panel/reportes?${query.toString()}`);
    });
  }

  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={1.5}
      sx={{ alignItems: { xs: "stretch", sm: "center" }, flexWrap: "wrap" }}
    >
      <TextField
        select
        size="small"
        label="Periodo"
        value={selectedPeriodoId}
        disabled={isPending || periodos.length === 0}
        onChange={(event) => navegar(event.target.value, selectedAptoId)}
        sx={{
          minWidth: { xs: "100%", sm: 240 },
          "& .MuiInputBase-root": { bgcolor: "background.paper" },
        }}
      >
        {periodos.map((periodo) => (
          <MenuItem key={periodo.id} value={periodo.id}>
            {formatPeriodo(periodo.anio, periodo.mes)}
            {periodo.estado === "cerrado" ? " · Cerrado" : ""}
          </MenuItem>
        ))}
      </TextField>

      <TextField
        select
        size="small"
        label="Apartamento (RF-49)"
        value={selectedAptoId}
        disabled={isPending || aptos.length === 0}
        onChange={(event) => navegar(selectedPeriodoId, event.target.value)}
        sx={{
          minWidth: { xs: "100%", sm: 240 },
          "& .MuiInputBase-root": { bgcolor: "background.paper" },
        }}
      >
        <MenuItem value="">
          <em>Selecciona un apartamento</em>
        </MenuItem>
        {aptos.map((apto) => (
          <MenuItem key={apto.id} value={apto.id}>
            Apto {apto.codigo}
          </MenuItem>
        ))}
      </TextField>
    </Stack>
  );
}
