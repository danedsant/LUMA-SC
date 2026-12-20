"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";

import { formatPeriodo, type PeriodoCobranza } from "@/lib/cobranza";

type Props = {
  periodos: PeriodoCobranza[];
  selectedPeriodoId: string;
};

export function PeriodFilter({ periodos, selectedPeriodoId }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <TextField
      select
      size="small"
      label="Periodo"
      value={selectedPeriodoId}
      disabled={isPending || periodos.length === 0}
      onChange={(event) => {
        const nextId = event.target.value;
        startTransition(() => {
          router.push(`/panel/cobranza?periodo=${encodeURIComponent(nextId)}`);
        });
      }}
      sx={{
        minWidth: { xs: "100%", sm: 230 },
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
  );
}
