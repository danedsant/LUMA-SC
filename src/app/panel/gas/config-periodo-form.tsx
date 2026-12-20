"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import {
  decimalToInput,
  MODALIDAD_GAS_LABELS,
  type ModalidadGas,
  type PeriodoGasConfig,
} from "@/lib/gas";

import {
  configurarPeriodoGas,
  type ConfigPeriodoState,
} from "./actions";

const initialState: ConfigPeriodoState = {};

type Props = {
  periodoId: string;
  config: PeriodoGasConfig | null;
};

const MODALIDADES: ModalidadGas[] = [
  "fija_usd",
  "consumo_prorrateado",
  "manual",
];

export function ConfigPeriodoForm({ periodoId, config }: Props) {
  const [state, formAction, pending] = useActionState(
    configurarPeriodoGas,
    initialState,
  );
  const [modalidad, setModalidad] = useState<ModalidadGas>(
    config?.modalidad ?? "fija_usd",
  );
  const [cuotaUsd, setCuotaUsd] = useState(
    decimalToInput(config?.cuota_usd, 2),
  );
  const [tarifaLitroUsd, setTarifaLitroUsd] = useState(
    decimalToInput(config?.tarifa_litro_usd, 4),
  );
  const [litros, setLitros] = useState(decimalToInput(config?.litros, 2));
  const [fleteBs, setFleteBs] = useState(decimalToInput(config?.flete_bs, 2));
  const [totalFacturaBs, setTotalFacturaBs] = useState(
    decimalToInput(config?.total_factura_bs, 2),
  );

  return (
    <Stack
      component="form"
      action={formAction}
      spacing={2.5}
      noValidate
    >
      <input type="hidden" name="periodoId" value={periodoId} />
      <input type="hidden" name="modalidad" value={modalidad} />

      {state.error ? <Alert severity="error">{state.error}</Alert> : null}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: "repeat(2, minmax(0, 1fr))",
          },
          gap: 2,
        }}
      >
        <TextField
          id="modalidad"
          name="modalidad"
          label="Modalidad de gas"
          select
          value={modalidad}
          onChange={(event) =>
            setModalidad(event.target.value as ModalidadGas)
          }
          fullWidth
          disabled={pending}
          helperText="Define cómo se calcula la cuota del periodo."
        >
          {MODALIDADES.map((opcion) => (
            <MenuItem key={opcion} value={opcion}>
              {MODALIDAD_GAS_LABELS[opcion]}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="cuotaUsd"
          name="cuotaUsd"
          label="Cuota por apartamento (USD)"
          value={cuotaUsd}
          onChange={(event) => setCuotaUsd(event.target.value)}
          placeholder="6,60"
          fullWidth
          disabled={pending}
          required={modalidad === "fija_usd"}
          helperText={
            modalidad === "fija_usd"
              ? "Obligatoria para la cuota fija."
              : "Opcional según la modalidad."
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />
      </Box>

      {modalidad === "consumo_prorrateado" ? (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              sm: "repeat(2, minmax(0, 1fr))",
              md: "repeat(4, minmax(0, 1fr))",
            },
            gap: 2,
          }}
        >
          <TextField
            id="tarifaLitroUsd"
            name="tarifaLitroUsd"
            label="Tarifa por litro (USD)"
            value={tarifaLitroUsd}
            onChange={(event) => setTarifaLitroUsd(event.target.value)}
            placeholder="0,0000"
            fullWidth
            disabled={pending}
            required
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            id="litros"
            name="litros"
            label="Litros consumidos"
            value={litros}
            onChange={(event) => setLitros(event.target.value)}
            placeholder="0,00"
            fullWidth
            disabled={pending}
            required
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            id="fleteBs"
            name="fleteBs"
            label="Flete (Bs)"
            value={fleteBs}
            onChange={(event) => setFleteBs(event.target.value)}
            placeholder="0,00"
            fullWidth
            disabled={pending}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            id="totalFacturaBs"
            name="totalFacturaBs"
            label="Total factura (Bs)"
            value={totalFacturaBs}
            onChange={(event) => setTotalFacturaBs(event.target.value)}
            placeholder="0,00"
            fullWidth
            disabled={pending}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
        </Box>
      ) : null}

      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
        <Button type="submit" variant="contained" disabled={pending}>
          {pending ? "Guardando..." : "Guardar configuración"}
        </Button>
        <Typography variant="body2" color="text.secondary">
          {config
            ? "Actualiza la configuración del periodo de gas."
            : "Aún no hay configuración de gas para este periodo."}
        </Typography>
      </Stack>
    </Stack>
  );
}
