"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import { formatDateTime } from "@/lib/format";
import type { NotaAptoRow } from "@/lib/notas";

import { enviarMensajeVecino, type NotaFormState } from "./actions";

const initialState: NotaFormState = {};

type Props = {
  roleLabel: string;
  notas: NotaAptoRow[];
  periodosPorId: Record<string, string>;
  notice: {
    guardado: string | null;
    fallo: string | null;
  };
};

export function NotasVecino({
  roleLabel,
  notas,
  periodosPorId,
  notice,
}: Props) {
  const [state, formAction, pending] = useActionState(
    enviarMensajeVecino,
    initialState,
  );
  const [mensaje, setMensaje] = useState("");

  const canSubmit = Boolean(!pending && mensaje.trim() !== "");

  return (
    <Stack spacing={3}>
      <Stack spacing={0.75}>
        <Typography
          variant="overline"
          color="primary.main"
          sx={{ letterSpacing: 1.5 }}
        >
          {roleLabel}
        </Typography>
        <Typography variant="h4" component="h1">
          Mensajes y notas
        </Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
          Consulta las notas de la junta para tu apartamento y envía mensajes.
        </Typography>
      </Stack>

      {notice.guardado === "enviado" ? (
        <Alert severity="success">Mensaje enviado a la junta.</Alert>
      ) : null}

      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" component="h2">
            Enviar mensaje a la junta
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Tu mensaje es interno; la junta lo revisa y te responde con notas
            visibles.
          </Typography>
          <Box
            component="form"
            action={formAction}
            noValidate
            onSubmit={(event) => {
              if (!canSubmit) event.preventDefault();
            }}
          >
            <Stack spacing={2}>
              {state.error ? <Alert severity="error">{state.error}</Alert> : null}
              <TextField
                name="nota"
                label="Mensaje"
                value={mensaje}
                onChange={(event) => setMensaje(event.target.value)}
                multiline
                minRows={3}
                required
                fullWidth
                disabled={pending}
              />
              <Button
                type="submit"
                variant="contained"
                disabled={!canSubmit}
                sx={{ alignSelf: "flex-start" }}
              >
                {pending ? "Enviando..." : "Enviar mensaje"}
              </Button>
            </Stack>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography variant="h6" component="h2">
              Notas de la junta
            </Typography>
            <Chip
              size="small"
              variant="outlined"
              label={`${notas.length} notas`}
            />
          </Stack>
          {notas.length === 0 ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              Aún no hay notas visibles para tu apartamento.
            </Alert>
          ) : (
            <Stack spacing={1.5} sx={{ mt: 2 }}>
              {notas.map((nota) => (
                <Card key={nota.id} variant="outlined">
                  <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      spacing={1}
                      sx={{
                        justifyContent: "space-between",
                        alignItems: { xs: "flex-start", sm: "center" },
                        mb: 1,
                      }}
                    >
                      <Typography variant="subtitle2" component="h3">
                        {nota.periodo_id
                          ? (periodosPorId[nota.periodo_id] ?? "Periodo")
                          : "General"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDateTime(nota.created_at)}
                      </Typography>
                    </Stack>
                    <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                      {nota.nota}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
